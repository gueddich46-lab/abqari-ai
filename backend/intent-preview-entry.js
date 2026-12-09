import {handleSemanticIntent} from './semantic-intent-worker.js';
import {handleBrain,handleBrainExplain} from './brain-worker.js';
const ORIGIN='https://gueddich46-lab.github.io';
const headers={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
const TEST_ORIGIN='https://abqari-intent-74-test.gueddich46.workers.dev';
function mobileTestPage(){
 const nonce=crypto.randomUUID().replaceAll('-','');
 const html="<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"color-scheme\" content=\"dark\"><title>اختبار عبقري 7.7</title>\n<style nonce=\"__NONCE__\">*{box-sizing:border-box}body{font:16px system-ui,sans-serif;background:#101221;color:#f4f1ff;margin:0;padding:22px}main{max-width:520px;margin:auto}h1{font-size:25px;margin:12px 0}p{line-height:1.65;color:#c7c3db}label{display:block;margin:16px 0 7px}input,textarea,button{font:inherit;border-radius:12px;width:100%;padding:14px}input,textarea{background:#20243b;color:#fff;border:1px solid #565677}input{direction:ltr}textarea{resize:vertical;min-height:100px}button{background:#7855d9;color:#fff;border:0;font-weight:700;margin-top:14px}button:disabled{opacity:.5}button.secondary{background:#292c43;border:1px solid #5d557c}pre{background:#20243b;padding:16px;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;font:inherit}small{color:#c7c3db}#status{font-weight:700;margin-top:16px}section{border:1px solid #45445f;padding:16px;border-radius:16px;margin-top:18px}</style></head>\n<body><main><h1>عبقري AI • 7.7</h1><p>اختبار خاص بالمحرك التجريبي. لا يؤثر على التطبيق الأصلي.</p><section><label for=\"token\">رمز الحماية INTENT_TOKEN</label><input id=\"token\" type=\"password\" autocomplete=\"off\" autocapitalize=\"off\" spellcheck=\"false\" placeholder=\"الرمز السري الذي أنشأته\" minlength=\"24\"><small>لا تدخل مفتاح Groq. لا يُحفظ الرمز في المتصفح بواسطة هذه الصفحة.</small><label for=\"question\">السؤال</label><textarea id=\"question\" maxlength=\"800\">من أنت ومن قام بتطويرك؟</textarea><button id=\"send\" type=\"button\">إرسال السؤال</button><button class=\"secondary\" id=\"search\" type=\"button\">اختيار سؤال البحث</button><button class=\"secondary\" id=\"clear\" type=\"button\">مسح الرمز السري</button></section><section><div id=\"status\" role=\"status\" aria-live=\"polite\">جاهز للاختبار</div><pre id=\"answer\" dir=\"auto\">ستظهر الإجابة هنا</pre></section><p>أرسل صورة النتيجة فقط، بعد مسح الرمز السري.</p></main>\n<script nonce=\"__NONCE__\">const token=document.getElementById('token'),question=document.getElementById('question'),send=document.getElementById('send'),status=document.getElementById('status'),answer=document.getElementById('answer');\ndocument.getElementById('search').addEventListener('click',()=>{question.value='ابحث على الإنترنت عن الموقع الرسمي لتحميل Python وأعطني رابط المصدر الرسمي.';question.focus()});\ndocument.getElementById('clear').addEventListener('click',()=>{token.value=''});\nwindow.addEventListener('pagehide',()=>{token.value=''});\nsend.addEventListener('click',async()=>{const key=token.value.trim(),q=question.value.trim();if(key.length<24||!q){status.textContent='أدخل رمز الحماية والسؤال';return}send.disabled=true;status.textContent='جاري الاختبار…';answer.textContent='';const start=performance.now();const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),65000);try{const r=await fetch('/test/brain',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},body:JSON.stringify({question:q,history:[],local:null,timeZone:'Africa/Tunis'}),signal:controller.signal,cache:'no-store',credentials:'omit'});const data=await r.json();status.textContent='HTTP '+r.status+' | '+((performance.now()-start)/1000).toFixed(1)+' ثانية';answer.textContent=JSON.stringify(data,null,2);}catch(e){status.textContent='تعذر إكمال الطلب';answer.textContent=e.name==='AbortError'?'انتهت مهلة الاتصال.':'تحقق من الاتصال وحاول مجدداً.';}finally{clearTimeout(timer);send.disabled=false}});</script></body></html>".replaceAll('__NONCE__',nonce);
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
}
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 const configured=env.INTENT_ENABLED==='true'&&!!env.GROQ_API_KEY&&typeof env.INTENT_TOKEN==='string'&&env.INTENT_TOKEN.length>=24&&!!env.INTENT_LIMITER;
 if(request.method==='GET'&&path==='/health')return reply({service:'abqari-intent-74-test',configured,version:'7.7-freshness-review',searchMode:env.SEARCH_MODE==='tavily'?'tavily':'legacy',searchConfigured:!!env.TAVILY_API_KEY});
 // Isolated test-only UI. Normal application endpoints retain their original origin and token checks.
 if(path==='/test'||path==='/test/brain'){
  if(new URL(request.url).origin!==TEST_ORIGIN)return reply({error:'Not found'},404);
  if(path==='/test'&&request.method==='GET')return mobileTestPage();
  if(path!=='/test/brain'||request.method!=='POST')return reply({error:'Not found'},404);
  if(request.headers.get('Origin')!==TEST_ORIGIN)return reply({error:'Forbidden origin'},403);
  if(!configured)return reply({error:'Intent preview disabled'},503);
  if(request.headers.get('Authorization')!=='Bearer '+env.INTENT_TOKEN)return reply({error:'Unauthorized'},401);
  return handleBrain(request,env,reply);
 }
 if(request.headers.get('Origin')!==ORIGIN)return reply({error:'Forbidden origin'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST'||!['/intent','/brain','/brain-explain'].includes(path))return reply({error:'Not found'},404);
 if(!configured)return reply({error:'Intent preview disabled'},503);
 if(request.headers.get('Authorization')!=='Bearer '+env.INTENT_TOKEN)return reply({error:'Unauthorized'},401);
 if(path==='/brain')return handleBrain(request,env,reply);
 if(path==='/brain-explain')return handleBrainExplain(request,env,reply);
 return handleSemanticIntent(request,env,reply);
}};
