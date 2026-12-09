// Semantic routing contract shared by browser and isolated preview worker.
// No keywords select a knowledge source. These checks only reject unsafe general answers.
const INTENT_ROUTES=['general','religious','clarify','web'];
function semanticOutputBlocked(value){
 const raw=String(value??'');
 const n=raw.normalize('NFKC').replace(/[\p{M}\u0640\u200b-\u200f]/gu,'').replace(/[أإآٱ]/g,'ا').toLowerCase();
 if(/[﴿﴾ﷺ]/u.test(raw))return true;
 return /(?:^|[^\p{L}])(?:القران|قران|المصحف|مصحف|الحديث النبوي|حديث نبوي|قال (?:تعالي|تعالى|الله|رسول الله|النبي)|رسول الله|فتوى|فتوي|فتاوى|شريعة|حكم شرعي|حرام|حلال|العمرة|عمرة|الاسلام|اسلام|النبوة|تلاوة|quran|koran|hadith|fatwa|sharia|bible|scripture)(?=$|[^\p{L}])/u.test(n);
}
function validateSemanticIntent(x){
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).sort().join(',')!=='answer,query,route'||!INTENT_ROUTES.includes(x.route)||typeof x.query!=='string'||typeof x.answer!=='string')return null;
 const query=x.query.trim(),answer=x.answer.trim();
 if(x.route==='general')return !query&&answer&&answer.length<=6000&&!semanticOutputBlocked(answer)?{route:x.route,query:'',answer}:null;
 if(x.route==='religious'||x.route==='web')return !answer&&query&&query.length<=800?{route:x.route,query,answer:''}:null;
 return !query&&!answer?{route:'clarify',query:'',answer:''}:null;
}
function validateWebSources(items){
 if(!Array.isArray(items))return [];
 const out=[],seen=new Set();
 for(const s of items){
  if(!s||typeof s.url!=='string'||s.url.length>2000||typeof s.title!=='string')continue;
  let u;try{u=new URL(s.url)}catch{continue}
  if(u.protocol!=='https:'||u.username||u.password)continue;
  const canonical=new URL(u.href);canonical.hash='';
  for(const key of [...canonical.searchParams.keys()])if(/^utm_/i.test(key)||/^(?:fbclid|gclid|msclkid)$/i.test(key))canonical.searchParams.delete(key);
  canonical.searchParams.sort();if(canonical.pathname!=='/')canonical.pathname=canonical.pathname.replace(/\/$/,'');
  const id=canonical.href;if(seen.has(id))continue;
  seen.add(id);out.push({url:u.href,title:s.title.trim().slice(0,180)||u.hostname});if(out.length>=8)break;
 }
 return out;
}
function validateWebAnswer(x){
 if(!x||x.route!=='web'||typeof x.answer!=='string'||!x.answer.trim()||x.answer.length>10000||semanticOutputBlocked(x.answer))return null;
 const sources=validateWebSources(x.sources);
 return sources.length?{route:'web',answer:x.answer.trim(),sources}:null;
}
function semanticIntentBody(question,history,local=null){
 if(typeof question!=='string'||!question.trim()||question.length>800)throw Error('يرجى كتابة سؤال لا يتجاوز 800 حرف.');
 const clean=[];
 for(let i=0;i+1<(history||[]).length;i+=2){
  const a=history[i],b=history[i+1];
  if(a?.role==='user'&&b?.role==='assistant'&&typeof a.content==='string'&&typeof b.content==='string')clean.push({role:'user',content:a.content.slice(0,800)},{role:'assistant',content:b.content.slice(0,1200)});
 }
 const h=clean.slice(-10);
 const context=local&&typeof local.question==='string'?{question:local.question.slice(0,800),surah:Number.isInteger(local.surah)&&local.surah>=1&&local.surah<=114?local.surah:null}:null;
 let timeZone='UTC';try{timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'}catch{}
 let body=JSON.stringify({question:question.trim(),history:h,local:context,timeZone});
 while(h.length&&new TextEncoder().encode(body).length>11000){h.splice(0,2);body=JSON.stringify({question:question.trim(),history:h,local:context,timeZone})}
 return body;
}
async function requestSemanticIntent(question,history,local,endpoint,fetcher=fetch){
 const res=await fetcher(endpoint.replace(/\/$/,'')+'/intent',{method:'POST',headers:{'Content-Type':'application/json'},body:semanticIntentBody(question,history,local),signal:AbortSignal.timeout(90000)});
 if(!res.ok){
  const messages={401:'رمز INTENT_TOKEN غير صحيح (401). تحقق منه دون مشاركته.',403:'رفض الخادم الاتصال (403).',429:'بلغت الخدمة حد الاستخدام مؤقتًا (429).',503:'محرك فهم السؤال التجريبي غير متاح حاليًا (503). تحقق من إعدادات الخادم.',502:'تعذر الحصول على استجابة صالحة من النموذج أو مصادر البحث (502).',504:'انتهت مهلة البحث أو الإجابة (504).'};
  throw Error(messages[res.status]||'تعذر الاتصال بالمحرك — HTTP '+res.status+'.');
 }
 const data=await res.json();
 const decision=data?.route==='web'?validateWebAnswer(data):validateSemanticIntent(data);
 if(!decision)throw Error('تعذر التحقق من تصنيف السؤال.');
 return decision;
}
async function requestBrain(question,history,local,endpoint,fetcher=fetch,style,memory,searchMemory,searchDone=false){
 const payload=JSON.parse(semanticIntentBody(question,history,local));if(style==='warm')payload.style='warm';
 if(Array.isArray(memory)&&memory.length)payload.memory=memory.slice(0,12);
 if(typeof searchMemory==='function')payload.memorySearch=searchDone?'done':'available';
 while(payload.history.length&&new TextEncoder().encode(JSON.stringify(payload)).length>11000)payload.history.splice(0,2);
 while(payload.memory?.length&&new TextEncoder().encode(JSON.stringify(payload)).length>11000)payload.memory.pop();
 const body=JSON.stringify(payload);
 const res=await fetcher(endpoint+'/brain',{method:'POST',headers:{'Content-Type':'application/json'},body,signal:AbortSignal.timeout(90000)});
 if(!res.ok){
  let detail={};try{detail=await res.json()}catch{}
  const messages={401:'رمز INTENT_TOKEN غير صحيح (401).',403:'رفض الخادم الاتصال (403).',429:'بلغت الخدمة حد الاستخدام مؤقتًا (429).',503:'المحرك الرئيسي غير متاح (503).',504:'انتهت مهلة الاتصال (504).'};
  const provider=Number.isInteger(detail.providerStatus)?' — رمز مزود الخدمة '+detail.providerStatus:'';
  throw Error(messages[res.status]||(detail.stage==='web'?'تعذر البحث في الإنترنت':'تعذر الحصول على إجابة من المحرك الرئيسي')+' ('+res.status+')'+provider+'.');
 }
 const d=await res.json();
 if(d?.route==='personal-memory'&&typeof searchMemory==='function'&&!searchDone&&typeof d.query==='string'&&d.query.trim()&&d.query.length<=800){
  const found=searchMemory(question+' '+d.query);
  const merged=[...new Set([...(Array.isArray(found)?found:[]),...(Array.isArray(memory)?memory:[])])].slice(0,12);
  return requestBrain(question,history,local,endpoint,fetcher,style,merged,searchMemory,true);
 }
 if(d?.route==='general'&&typeof d.answer==='string'&&d.answer.trim()&&d.answer.length<=6000&&!/[﴿﴾]|قال الله تعالى|قال رسول الله|قال النبي صلى الله/u.test(d.answer))return {route:'general',query:'',answer:d.answer.trim()};
 if(d?.route==='web'&&typeof d.answer==='string'&&d.answer.trim()&&d.answer.length<=10000){const sources=validateWebSources(d.sources);if(sources.length)return {route:'web',answer:d.answer.trim(),sources}}
 if(d?.route==='religious'){const plan=validateSemanticIntent(d);if(plan)return plan}
 throw Error('استجابة غير صالحة من المحرك الرئيسي.');
}
async function requestBrainExplanation(question,found,endpoint,fetcher=fetch){
 const candidates=found.results.map(d=>({id:evidenceId(d),text:(d.kind==='tafsir'?d.row.translation:d.row.explanation||d.row.hadeeth).slice(0,600)}));
 const res=await fetcher(endpoint+'/brain-explain',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question,candidates}),signal:AbortSignal.timeout(35000)});
 if(!res.ok)throw Error('لم ينجح المحرك الرئيسي في شرح الأدلة ('+res.status+').');
 const points=validateRagExplanation(await res.json(),candidates.map(x=>x.id));
 if(!points)throw Error('لم ينجح التحقق من شرح الأدلة.');
 return points;
}

export {validateSemanticIntent,semanticIntentBody,requestSemanticIntent,semanticOutputBlocked,validateWebSources,validateWebAnswer};
