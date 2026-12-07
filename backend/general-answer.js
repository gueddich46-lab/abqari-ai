// One shared path for chat, study, translation and writing. Never display blocked output.
// Match the worker's 2000-character message and 12000-byte request limits.
const GENERAL_BODY_MAX=11500;
function generalRequestBody(message,history){
 const h=generalHistory(history||[]).map(x=>({role:x.role,content:String(x.content).slice(0,2000)}));
 let body=JSON.stringify({message,history:h});
 while(h.length&&new TextEncoder().encode(body).length>GENERAL_BODY_MAX){h.splice(0,2);body=JSON.stringify({message,history:h})}
 if(new TextEncoder().encode(body).length>GENERAL_BODY_MAX)throw Error('النص طويل. يرجى تقسيمه إلى أجزاء.');
 return body;
}
async function requestGeneralAnswer(value,history,endpoint,fetcher=fetch){
 if(typeof value!=='string'||!value.trim())throw Error('السؤال فارغ.');
 if(religiousContent(value))return {status:'protected'};
 const first=prepareGeneralMessage(value);
 if(first.length>2000)throw Error('النص طويل. يرجى تقسيمه إلى أجزاء.');
 for(let attempt=0;attempt<2;attempt++){
  const msg=attempt===0?first:'أجب مباشرة عن الطلب الآتي مستعينًا بسياق الحوار لتحديد المقصود والضمائر، واطلب توضيحًا فقط إذا تعذر تحديد المرجع. احذف التعريف بالنفس والمقدمات والتنبيهات غير المرتبطة به. لا تنشئ نصوصًا دينية أو أحكامًا شرعية. الطلب:\n'+value;
  if(msg.length>2000)throw Error('النص طويل.');
  const res=await fetcher(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:generalRequestBody(msg,history),signal:AbortSignal.timeout(30000)});
  if(!res.ok)throw Error(res.status===429?'بلغت الخدمة حد الاستخدام مؤقتًا.':'تعذر الاتصال بخدمة الذكاء الاصطناعي.');
  const data=await res.json(),answer=data.reply;
  if(typeof answer!=='string'||!answer.trim())throw Error('لم تصل إجابة صالحة.');
  if(!religiousContent(answer))return {status:'ok',reply:answer,attempts:attempt+1};
 }
 return {status:'unverified'};
}
const GENERAL_UNVERIFIED='تعذّر التحقق من الإجابة التي أعادها النموذج. لم تُعرض؛ يمكنك إعادة صياغة الطلب أو المحاولة مرة أخرى.';
