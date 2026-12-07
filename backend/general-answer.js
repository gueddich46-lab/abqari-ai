// One shared path for chat, study, translation and writing. Never display blocked output.
async function requestGeneralAnswer(value,history,endpoint,fetcher=fetch){
 if(typeof value!=='string'||!value.trim())throw Error('السؤال فارغ.');
 if(religiousContent(value))return {status:'protected'};
 const first=prepareGeneralMessage(value);
 if(first.length>2000)throw Error('النص طويل. يرجى تقسيمه إلى أجزاء.');
 const recent=generalHistory(history||[]);
 for(let attempt=0;attempt<2;attempt++){
  const msg=attempt===0?first:'أجب مباشرة عن الطلب الآتي فقط. احذف المقدمات والتنبيهات غير المرتبطة به. لا تنشئ نصوصًا دينية أو أحكامًا شرعية. الطلب:\n'+value;
  if(msg.length>2000)throw Error('النص طويل.');
  const res=await fetcher(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:msg,history:attempt===0?recent:[]}),signal:AbortSignal.timeout(30000)});
  if(!res.ok)throw Error(res.status===429?'بلغت الخدمة حد الاستخدام مؤقتًا.':'تعذر الاتصال بخدمة الذكاء الاصطناعي.');
  const data=await res.json(),answer=data.reply;
  if(typeof answer!=='string'||!answer.trim())throw Error('لم تصل إجابة صالحة.');
  if(!religiousContent(answer))return {status:'ok',reply:answer,attempts:attempt+1};
 }
 return {status:'unverified'};
}
const GENERAL_UNVERIFIED='تعذّر التحقق من الإجابة التي أعادها النموذج. لم تُعرض؛ يمكنك إعادة صياغة الطلب أو المحاولة مرة أخرى.';
