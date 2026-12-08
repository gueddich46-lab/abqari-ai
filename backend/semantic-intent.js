// Semantic routing contract shared by browser and isolated preview worker.
// No keywords select a knowledge source. These checks only reject unsafe general answers.
const INTENT_ROUTES=['general','religious','clarify'];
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
 if(x.route==='religious')return !answer&&query&&query.length<=800?{route:x.route,query,answer:''}:null;
 return !query&&!answer?{route:'clarify',query:'',answer:''}:null;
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
 const res=await fetcher(endpoint.replace(/\/$/,'')+'/intent',{method:'POST',headers:{'Content-Type':'application/json'},body:semanticIntentBody(question,history,local),signal:AbortSignal.timeout(45000)});
 if(!res.ok){
  const messages={401:'رمز INTENT_TOKEN غير صحيح (401). تحقق منه دون مشاركته.',403:'رفض الخادم الاتصال (403).',429:'بلغت الخدمة حد الاستخدام مؤقتًا (429).',503:'محرك فهم السؤال التجريبي غير متاح حاليًا (503). تحقق من إعدادات الخادم.',502:'تعذر الحصول على استجابة صالحة من النموذج (502).'};
  throw Error(messages[res.status]||'تعذر الاتصال بالمحرك — HTTP '+res.status+'.');
 }
 const decision=validateSemanticIntent(await res.json());
 if(!decision)throw Error('تعذر التحقق من تصنيف السؤال.');
 return decision;
}
export {validateSemanticIntent,semanticIntentBody,requestSemanticIntent,semanticOutputBlocked};
