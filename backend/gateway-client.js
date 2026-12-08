// No upstream credentials or persistent session storage in the browser.
function createAbqariGatewayClient(endpoint, mount){
 const paths=new Set(['/brain','/brain-explain','/memory-rag']);
 let session='',expires=0,pending=null,scriptPromise=null;
 const status=document.createElement('span');status.className='abq-gateway-status';status.setAttribute('role','status');status.textContent='اتصال آمن تلقائي';
 mount.append(status);
 function message(code){return code===429?'بلغت الخدمة حد الاستخدام مؤقتًا. حاول لاحقًا.':code===503?'بوابة الاتصال غير متاحة حاليًا.':'تعذر التحقق من الاتصال الآمن ('+code+').'}
 async function jsonRequest(path,options={}){
  const res=await fetch(endpoint+path,{...options,cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(20000)});
  if(!res.ok){
   let detail={};try{detail=await res.json()}catch{}
   const allowed={'Gateway disabled':'البوابة معطلة','Verification unavailable':'خدمة التحقق غير متاحة','Verification failed':'رفض التحقق','Gateway unavailable':'خلل داخلي في البوابة','Trial limit reached':'انتهى الحد التجريبي','Rate limit':'حد الطلبات','Missing client IP':'عنوان الاتصال غير متاح','Forbidden origin':'مصدر الاتصال مرفوض','Invalid challenge':'رمز التحقق غير صالح'};
   const stage=path==='/config'?'جلب الإعدادات':'إنشاء الجلسة';
   throw Error(message(res.status)+' — '+stage+' (HTTP '+res.status+')'+(Object.hasOwn(allowed,detail.error)?' — '+allowed[detail.error]:''));
  }return res.json()
 }
 function loadTurnstile(){
  if(window.turnstile?.render)return Promise.resolve(window.turnstile);
  if(scriptPromise)return scriptPromise;
  scriptPromise=new Promise((resolve,reject)=>{
   const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
   const timer=setTimeout(()=>fail(),15000);
   function fail(){clearTimeout(timer);script.remove();reject(Error('تعذر تحميل التحقق الأمني. تحقق من الإنترنت.'))}
   script.onerror=fail;script.onload=()=>{clearTimeout(timer);if(window.turnstile?.render)resolve(window.turnstile);else fail()};
   document.head.append(script);
  }).catch(e=>{scriptPromise=null;throw e});
  return scriptPromise;
 }
 async function challenge(config){
  const api=await loadTurnstile();
  return new Promise((resolve,reject)=>{
   const dialog=document.createElement('dialog');dialog.className='abq-connection-dialog';
   const text=document.createElement('p');text.textContent='جارٍ التحقق من الاتصال الآمن. أكمل التحقق إذا طُلب منك.';
   const widget=document.createElement('div');widget.style.cssText='display:flex;justify-content:center;width:100%;max-width:100%;min-height:140px;overflow:visible;direction:ltr';
   const cancel=document.createElement('button');cancel.type='button';cancel.className='abq-close';cancel.textContent='إلغاء';
   dialog.append(text,widget,cancel);document.body.append(dialog);
   let id=null,done=false;const timeout=setTimeout(()=>finish(null,Error('انتهت مهلة التحقق الأمني. حاول مجددًا.')),45000);
   function finish(token,error){if(done)return;done=true;clearTimeout(timeout);if(id!==null)try{api.remove(id)}catch{};dialog.close();dialog.remove();if(error)reject(error);else resolve(token)}
   cancel.onclick=()=>finish(null,Error('تم إلغاء التحقق الأمني.'));dialog.addEventListener('cancel',e=>{e.preventDefault();cancel.click()});
   dialog.showModal();
   try{id=api.render(widget,{sitekey:config.siteKey,action:config.action,theme:'dark',appearance:'always',size:'compact',execution:'render',retry:'never',language:'ar',callback:token=>finish(token),'error-callback':code=>{finish(null,Error('تعذر التحقق الأمني (Turnstile '+(String(code).match(/^\d{3,8}$/)?code:'unknown')+'). حاول مجددًا.'));return true},'expired-callback':()=>finish(null,Error('انتهت صلاحية التحقق. حاول مجددًا.')),'timeout-callback':()=>finish(null,Error('انتهت مهلة التحقق. حاول مجددًا.')),'unsupported-callback':()=>finish(null,Error('المتصفح لا يدعم التحقق. افتح عبقري في Chrome.'))});if(done&&id!==null)try{api.remove(id)}catch{}}catch(e){finish(null,Error('تعذر بدء التحقق الأمني.'))}
  })
 }
 async function connect(){
  status.textContent='جارٍ تأمين الاتصال…';
  try{
   const config=await jsonRequest('/config');
   status.textContent='إعدادات الاتصال جاهزة — التحقق الأمني…';
   if(typeof config.siteKey!=='string'||config.siteKey.length<10||config.action!=='abqari_session')throw Error('إعدادات التحقق غير صالحة.');
   const token=await challenge(config);
   status.textContent='تم التحقق — جارٍ إنشاء الجلسة…';
   const data=await jsonRequest('/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token})});
   if(typeof data.session!=='string'||!/^[0-9a-f-]{36}\.\d{10}\.[0-9a-f]{64}$/.test(data.session)||data.expiresIn!==1800)throw Error('لم يتم إنشاء جلسة صالحة.');
   session=data.session;expires=Date.now()+data.expiresIn*1000-30000;status.textContent='الاتصال الآمن جاهز';
   return session;
  }catch(e){session='';expires=0;status.textContent='الاتصال غير جاهز — أعد المحاولة';throw e}
 }
 async function ensure(){if(session&&Date.now()<expires)return session;if(!pending)pending=connect().finally(()=>{pending=null});return pending}
 async function request(url,opts){
  if(!url.startsWith(endpoint)||!paths.has(url.slice(endpoint.length)))throw Error('وجهة الاتصال غير صالحة.');
  const send=async()=>{const credential=await ensure();if(opts.signal?.aborted)throw Error('انتهت مهلة السؤال أثناء التحقق؛ أعد إرسال السؤال.');return fetch(url,{...opts,headers:{'Content-Type':'application/json',Authorization:'Bearer '+credential},cache:'no-store',credentials:'omit',redirect:'error'})};
  let res=await send();if(res.status===401){session='';expires=0;res=await send()}return res
 }
 return Object.freeze({request});
}
