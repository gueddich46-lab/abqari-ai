// AI-assisted retrieval review. No arbitrary generated religious text reaches the UI.
// Client and server share validation; the model is a planner and evidence selector.
const RAG_OPS=new Set(['search','summary','verse','chapter','count','order','merit','clarify']);
function parseRagJson(raw){if(typeof raw!=='string'||raw.length>3500)return null;try{const p=JSON.parse(raw.trim().replace(/^\x60{3}(?:json)?\s*|\s*\x60{3}$/gi,''));return p&&typeof p==='object'&&!Array.isArray(p)?p:null}catch{return null}}
function validateRagPlan(p,facts){
 if(!p||!RAG_OPS.has(p.op)||Object.keys(p).some(k=>!['op','surah','ayah','scope','terms'].includes(k)))return null;
 if(p.op==='clarify')return Object.keys(p).length===1?{op:'clarify'}:null;
 if(!['quran','hadith','both'].includes(p.scope))return null;
 if(p.surah!==null&&(!Number.isInteger(p.surah)||p.surah<1||p.surah>114))return null;
 if(p.ayah!==null&&(!p.surah||!Number.isInteger(p.ayah)||p.ayah<1||p.ayah>286||facts&&p.ayah>facts.verseCount(p.surah)))return null;
 if(!Array.isArray(p.terms)||p.terms.length>5||p.terms.some(t=>typeof t!=='string'||!t.trim()||t.length>80))return null;
 if(['summary','verse','chapter','count','order'].includes(p.op)&&(!p.surah||p.scope==='hadith'))return null;
 if(p.op==='verse'&&!p.ayah||p.op!=='verse'&&p.ayah!==null)return null;
 if(['search','merit'].includes(p.op)&&!p.terms.length)return null;
 return {op:p.op,surah:p.surah,ayah:p.ayah,scope:p.scope,terms:p.terms.map(t=>t.trim())};
}
function validateRagSelection(p,ids){
 if(!p||Object.keys(p).some(k=>k!=='ids')||!Array.isArray(p.ids)||p.ids.length>5||p.ids.some(id=>typeof id!=='string'||!ids.includes(id))||new Set(p.ids).size!==p.ids.length)return null;
 return p.ids;
}
// A cited paraphrase is not a verified quotation or a guarantee of entailment.
function validateRagExplanation(p,ids){
 if(!p||Object.keys(p).length!==1||!Array.isArray(p.points)||p.points.length<1||p.points.length>4)return null;
 for(const point of p.points){
  if(!point||Object.keys(point).length!==2||typeof point.text!=='string'||point.text.trim().length<8||point.text.length>320||/[﴿﴾«»"<>]|قال الله|قال تعالى|قال رسول الله|قال النبي/u.test(point.text)||!Array.isArray(point.ids)||!point.ids.length||point.ids.length>3||new Set(point.ids).size!==point.ids.length||point.ids.some(id=>!ids.includes(id)))return null;
 }
 return p.points.map(x=>({text:x.text.trim(),ids:x.ids.slice()}));
}
async function ragCall(endpoint,body,fetcher=fetch){
 const raw=JSON.stringify(body);if(new TextEncoder().encode(raw).length>11500)throw Error('RAG request exceeds limit');
 const res=await fetcher(endpoint.replace(/\/$/,'')+'/memory-rag',{method:'POST',headers:{'Content-Type':'application/json'},body:raw,signal:AbortSignal.timeout(25000)});
 if(!res.ok){
  let code='';try{const data=await res.json();if(['RAG disabled','Private preview disabled','Unauthorized','Forbidden origin','Rate limit','RAG model unavailable','Invalid model output','RAG request failed','Invalid plan input','Invalid candidates'].includes(data.error))code=data.error}catch{}
  const e=new Error('RAG unavailable');e.ragStatus=res.status;e.ragCode=code;e.ragStage=body.stage;throw e;
 }
 return res.json();
}
function evidenceId(d){return d.kind==='tafsir'?'q:'+d.s+':'+d.a:'h:'+d.row.id}
async function requestRagEvidence(question,lastSurah,facts,evidence,endpoint,fetcher=fetch,previous='',report=()=>{},explain=false){
 if(typeof question!=='string'||!question.trim()||question.length>800)return null;
 const p=validateRagPlan(await ragCall(endpoint,{stage:'plan',question,context:Number.isInteger(lastSurah)?lastSurah:null,previous:String(previous||'').slice(0,800)},fetcher),facts);
 if(!p){report('invalid-plan');return null}if(p.op==='clarify'){report('clarify');return null}
 report('plan-ok');
 if(p.op==='count'||p.op==='order')return {type:'fact',fact:facts.fact(p.op,p.surah)};
 if(p.op==='chapter'||p.op==='verse')return {type:'quran',s:p.surah,a:p.ayah};

 const candidates=new Map();
 if(p.op==='summary'&&evidence.chapterSamples){for(const d of evidence.chapterSamples(p.surah))candidates.set(evidenceId(d),d)}
 // Retrieve using multiple model-proposed search expressions, not a predefined question list.
 for(const term of p.terms){
  const query=(p.surah?'سورة '+facts.name(p.surah)+' ':p.scope==='quran'?'القرآن ':p.scope==='hadith'?'حديث ':'')+term;
  for(const d of evidence.search(query,p.surah||lastSurah).results){if(p.surah&&(d.kind!=='tafsir'||d.s!==p.surah))continue;if(p.scope==='quran'&&d.kind!=='tafsir'||p.scope==='hadith'&&d.kind!=='hadith')continue;candidates.set(evidenceId(d),d)}
 }
 if(!candidates.size){report('no-candidates');return null}
 report('candidates-ok');
 const list=[...candidates.entries()].slice(0,10);
 const snippets=list.map(([id,d])=>({id,text:(d.kind==='tafsir'?d.row.translation:d.row.title+' '+d.row.hadeeth+' '+d.row.explanation).slice(0,280)}));
 const chosen=validateRagSelection(await ragCall(endpoint,{stage:'select',question,candidates:snippets},fetcher),list.map(([id])=>id));
 if(!chosen){report('invalid-selection');return null}if(!chosen.length){report('no-selection');return null}
 report('selection-ok');
 const found={mode:'ai-selected',scope:p.surah,results:chosen.map(id=>candidates.get(id))};
 if(explain){
  report('explain-start');
  // Only selected source excerpts, no additional history, and no generated quotes.
  const excerpts=found.results.map(d=>({id:evidenceId(d),text:(d.kind==='tafsir'?d.row.translation:d.row.explanation||d.row.hadeeth).slice(0,600)}));
  try{
   const points=validateRagExplanation(await ragCall(endpoint,{stage:'explain',question,candidates:excerpts},fetcher),chosen);
   if(points){found.explanation=points;report('explain-ok')}else report('explain-fallback');
  }catch{report('explain-fallback')}
 }
 return {type:'rag-evidence',found};
}

export {parseRagJson,validateRagPlan,validateRagSelection,validateRagExplanation,requestRagEvidence};
