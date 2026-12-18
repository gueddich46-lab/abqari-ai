import {handleAttachment} from './attachment-worker.js';
import {handlePublic} from './public-app-worker.js';
export {PublicBudget} from './public-app-worker.js';
import {handleSemanticIntent,brightDataConfigured,testBrightData,serpApiConfigured,testSerpApi} from './semantic-intent-worker.js';
import {handleBrain,handleBrainExplain,testQuotaMemory,testSearchFallback} from './brain-worker.js';
import {handleRag} from './ai-memory-rag-worker.js';
const ORIGIN='https://gueddich46-lab.github.io';
const headers={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
const APP_ORIGIN='https://appassets.androidplatform.net';
const TEST_ORIGIN='https://abqari-multi-80-test.gueddich46.workers.dev';
function mobileTestPage(){
 const nonce=crypto.randomUUID().replaceAll('-','');
 const html="<!doctype html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta name=\"color-scheme\" content=\"dark\"><title>اختبار عبقري 8.6</title>\n<style nonce=\"__NONCE__\">*{box-sizing:border-box}body{font:16px system-ui,sans-serif;background:#101221;color:#f4f1ff;margin:0;padding:22px}main{max-width:520px;margin:auto}h1{font-size:25px;margin:12px 0}p{line-height:1.65;color:#c7c3db}label{display:block;margin:16px 0 7px}input,textarea,button{font:inherit;border-radius:12px;width:100%;padding:14px}input,textarea{background:#20243b;color:#fff;border:1px solid #565677}input{direction:ltr}textarea{resize:vertical;min-height:100px}button{background:#7855d9;color:#fff;border:0;font-weight:700;margin-top:14px}button:disabled{opacity:.5}button.secondary{background:#292c43;border:1px solid #5d557c}pre{background:#20243b;padding:16px;border-radius:12px;white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.6;font:inherit}small{color:#c7c3db}#status{font-weight:700;margin-top:16px}section{border:1px solid #45445f;padding:16px;border-radius:16px;margin-top:18px}</style></head>\n<body><main><h1>عبقري AI • 8.6</h1><p>اختبار خاص بالمحرك التجريبي. لا يؤثر على التطبيق الأصلي.</p><section><label for=\"token\">رمز الحماية INTENT_TOKEN</label><input id=\"token\" type=\"password\" autocomplete=\"off\" autocapitalize=\"off\" spellcheck=\"false\" placeholder=\"الرمز السري الذي أنشأته\" minlength=\"24\"><small>لا تدخل مفتاح Groq. لا يُحفظ الرمز في المتصفح بواسطة هذه الصفحة.</small><label for=\"question\">السؤال</label><textarea id=\"question\" maxlength=\"800\">من أنت ومن قام بتطويرك؟</textarea><button id=\"send\" type=\"button\">إرسال السؤال</button><button class=\"secondary\" id=\"search\" type=\"button\">اختيار سؤال البحث</button><button class=\"secondary\" id=\"cloudflare\" type=\"button\">اختبار Cloudflare AI فقط</button><button class=\"secondary\" id=\"fallback\" type=\"button\">اختبار التحويل والذاكرة</button><button class=\"secondary\" id=\"brightdata\" type=\"button\">اختبار Bright Data فقط (دون Groq)</button><button class=\"secondary\" id=\"brightbrain\" type=\"button\">اختبار عبقري مع Bright Data</button><button class=\"secondary\" id=\"searchfallback\" type=\"button\">اختبار التحويل من Serper إلى SerpApi</button><button class=\"secondary\" id=\"serpapi\" type=\"button\">اختبار SerpApi فقط</button><button class=\"secondary\" id=\"serpapibrain\" type=\"button\">اختبار عبقري مع SerpApi</button><button class=\"secondary\" id=\"serper\" type=\"button\">اختبار Serper فقط (دون Groq)</button><button class=\"secondary\" id=\"clear\" type=\"button\">مسح الرمز السري</button></section><section><div id=\"status\" role=\"status\" aria-live=\"polite\">جاهز للاختبار</div><pre id=\"answer\" dir=\"auto\">ستظهر الإجابة هنا</pre></section><p>أرسل صورة النتيجة فقط، بعد مسح الرمز السري.</p></main>\n<script nonce=\"__NONCE__\">const token=document.getElementById('token'),question=document.getElementById('question'),send=document.getElementById('send'),status=document.getElementById('status'),answer=document.getElementById('answer');\ndocument.getElementById('search').addEventListener('click',()=>{question.value='ابحث على الإنترنت عن الموقع الرسمي لتحميل Python وأعطني رابط المصدر الرسمي.';question.focus()});\ndocument.getElementById('clear').addEventListener('click',()=>{token.value=''});\nwindow.addEventListener('pagehide',()=>{token.value=''});\nconst serper=document.getElementById('serper'),cloudflare=document.getElementById('cloudflare'),fallback=document.getElementById('fallback'),brightdata=document.getElementById('brightdata'),brightbrain=document.getElementById('brightbrain'),serpapi=document.getElementById('serpapi'),serpapibrain=document.getElementById('serpapibrain'),searchfallback=document.getElementById('searchfallback');\nasync function runTest(path){const key=token.value.trim(),q=question.value.trim();if(key.length<24||!q){status.textContent='أدخل رمز الحماية والسؤال';return}send.disabled=true;serper.disabled=true;cloudflare.disabled=true;fallback.disabled=true;brightdata.disabled=true;brightbrain.disabled=true;serpapi.disabled=true;serpapibrain.disabled=true;searchfallback.disabled=true;status.textContent='جاري الاختبار…';answer.textContent='';const start=performance.now();const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),65000);try{const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+key},body:JSON.stringify({question:q,history:[],local:null,timeZone:'Africa/Tunis'}),signal:controller.signal,cache:'no-store',credentials:'omit'});const data=await r.json();status.textContent='HTTP '+r.status+' | '+((performance.now()-start)/1000).toFixed(1)+' ثانية';answer.textContent=JSON.stringify(data,null,2);}catch(e){status.textContent='تعذر إكمال الطلب';answer.textContent=e.name==='AbortError'?'انتهت مهلة الاتصال.':'تحقق من الاتصال وحاول مجدداً.';}finally{clearTimeout(timer);send.disabled=false;serper.disabled=false;cloudflare.disabled=false;fallback.disabled=false;brightdata.disabled=false;brightbrain.disabled=false;serpapi.disabled=false;serpapibrain.disabled=false;searchfallback.disabled=false}}\nsend.addEventListener('click',()=>runTest('/test/brain'));\nserper.addEventListener('click',()=>runTest('/test/serper'));\ncloudflare.addEventListener('click',()=>runTest('/test/cloudflare'));\nfallback.addEventListener('click',()=>runTest('/test/fallback'));\nbrightdata.addEventListener('click',()=>runTest('/test/brightdata'));\nbrightbrain.addEventListener('click',()=>runTest('/test/brightdata-brain'));\nserpapi.addEventListener('click',()=>runTest('/test/serpapi'));\nserpapibrain.addEventListener('click',()=>runTest('/test/serpapi-brain'));\nsearchfallback.addEventListener('click',()=>runTest('/test/search-fallback'));</script></body></html>".replaceAll('__NONCE__',nonce);
 return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; script-src 'nonce-"+nonce+"'; style-src 'nonce-"+nonce+"'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"}});
}

async function testSerper(request,env,fetcher=fetch){
 if(!env.SERPER_API_KEY)return reply({error:'Serper not configured'},503);
 if(!(await env.INTENT_LIMITER.limit({key:'abqari-serper-test'})).success)return reply({error:'Rate limit'},429);
 try{
  const raw=await request.text();if(new TextEncoder().encode(raw).length>4000)return reply({error:'Request too large'},413);
  let d;try{d=JSON.parse(raw)}catch{return reply({error:'Invalid JSON'},400)}
  const q=typeof d?.question==='string'?d.question.trim():'';
  if(!q||q.length>400)return reply({error:'Search query must contain 1–400 characters'},400);
  const arabic=/\p{Script=Arabic}/u.test(q);
  const r=await fetcher('https://google.serper.dev/search',{method:'POST',headers:{'X-API-KEY':env.SERPER_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({q,gl:arabic?'tn':'us',hl:arabic?'ar':'en',num:5}),signal:AbortSignal.timeout(15000)});
  if(!r.ok)return reply({provider:'serper',error:'Search request failed',providerStatus:r.status},r.status===429?429:502);
  const data=await r.json();
  if(typeof data?.searchParameters?.q==='string'&&data.searchParameters.q!==q)return reply({provider:'serper',error:'Search query mismatch',query:q},502);
  const results=[];
  for(const row of Array.isArray(data?.organic)?data.organic.slice(0,10):[]){
   let u;try{u=new URL(row.link)}catch{continue}
   if(u.protocol!=='https:'||u.username||u.password||/^(?:www\.)?google\.[a-z.]+$/i.test(u.hostname)&&/^\/goto/.test(u.pathname))continue;
   const snippet=typeof row.snippet==='string'?row.snippet.slice(0,650):'';
   if(!snippet||results.some(x=>x.url===u.href))continue;
   results.push({title:typeof row.title==='string'?row.title.slice(0,180):u.hostname,url:u.href,snippet,date:typeof row.date==='string'?row.date.slice(0,80):null});
   if(results.length===5)break;
  }
  return reply({provider:'serper',query:q,groqTokens:0,credits:Number.isFinite(data.credits)?data.credits:null,results},results.length?200:502);
 }catch(e){return reply({provider:'serper',error:'Search request failed'},e?.name==='TimeoutError'||e?.name==='AbortError'?504:502)}
}

export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path.startsWith('/public/'))return handlePublic(request,env,{'/brain':handleBrain,'/brain-explain':handleBrainExplain,'/memory-rag':handleRag,'/attachment':handleAttachment});
 const configured=env.INTENT_ENABLED==='true'&&!!env.GROQ_API_KEY&&typeof env.INTENT_TOKEN==='string'&&env.INTENT_TOKEN.length>=24&&!!env.INTENT_LIMITER;
 if(request.method==='GET'&&path==='/health')return reply({service:'abqari-multi-80-test',configured,version:'8.6-search-quota-review',deviceDailyLimit:20,globalDailyLimit:100,publicEnabled:env.PUBLIC_APP_ENABLED==='true',publicReady:!!env.PUBLIC_BUDGET&&!!env.PUBLIC_IP_LIMIT&&!!env.PUBLIC_UPSTREAM_LIMITER&&!!env.GROQ_API_KEY&&env.INTENT_ENABLED==='true',serperConfigured:!!env.SERPER_API_KEY,brightDataConfigured:brightDataConfigured(env),serpApiConfigured:serpApiConfigured(env),serpApiEnabled:env.SERPAPI_ENABLED==='true',searchMode:'serper',searchConfigured:!!env.SERPER_API_KEY,cloudflareConfigured:typeof env.AI?.run==='function',multiEngineEnabled:env.MULTI_ENGINE_ENABLED==='true'});
 // Isolated test-only UI. Normal application endpoints retain their original origin and token checks.
 if(path==='/test'||path==='/test/brain'||path==='/test/serper'||path==='/test/cloudflare'||path==='/test/fallback'||path==='/test/brightdata'||path==='/test/brightdata-brain'||path==='/test/serpapi'||path==='/test/serpapi-brain'||path==='/test/search-fallback'){
  if(new URL(request.url).origin!==TEST_ORIGIN)return reply({error:'Not found'},404);
  if(path==='/test'&&request.method==='GET')return mobileTestPage();
  if(!['/test/brain','/test/serper','/test/cloudflare','/test/fallback','/test/brightdata','/test/brightdata-brain','/test/serpapi','/test/serpapi-brain','/test/search-fallback'].includes(path)||request.method!=='POST')return reply({error:'Not found'},404);
  if(request.headers.get('Origin')!==TEST_ORIGIN)return reply({error:'Forbidden origin'},403);
  if(!configured)return reply({error:'Intent preview disabled'},503);
  if(request.headers.get('Authorization')!=='Bearer '+env.INTENT_TOKEN)return reply({error:'Unauthorized'},401);
  if(path==='/test/serper')return testSerper(request,env);
  if(path==='/test/brightdata')return testBrightData(request,env,reply);
  if(path==='/test/search-fallback')return testSearchFallback(env,reply);
  if(path==='/test/serpapi')return testSerpApi(request,env,reply);
  if(path==='/test/serpapi-brain')return handleBrain(request,{...env,SEARCH_PROVIDER_MODE:'serpapi-test'},reply);
  if(path==='/test/brightdata-brain')return handleBrain(request,{...env,SEARCH_PROVIDER_MODE:'brightdata-test'},(body,status=200)=>reply({...body,requestedSearchProvider:'brightdata',...(body.route==='web'?{searchProvider:'brightdata'}:{})},status));
  if(path==='/test/fallback')return testQuotaMemory(request.method==='POST'?env:{},reply);
  if(path==='/test/cloudflare')return handleBrain(request,{...env,AI_PROVIDER_MODE:'cloudflare-test'},(body,status=200)=>reply({...body,provider:'cloudflare'},status));
  return handleBrain(request,env,reply);
 }
 if(request.headers.get('Origin')===APP_ORIGIN){
  const appHeaders={...headers,'Access-Control-Allow-Origin':APP_ORIGIN};
  const appReply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:appHeaders});
  if(!['/brain','/brain-explain','/memory-rag'].includes(path))return appReply({error:'Not found'},404);
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers:appHeaders});
  if(request.method!=='POST')return appReply({error:'Not found'},404);
  if(!configured)return appReply({error:'Intent preview disabled'},503);
  if(request.headers.get('Authorization')!=='Bearer '+env.INTENT_TOKEN)return appReply({error:'Unauthorized'},401);
  if(path==='/memory-rag')return handleRag(request,{...env,RAG_ENABLED:'true',RAG_LIMITER:env.INTENT_LIMITER},appReply);
  return path==='/brain'?handleBrain(request,env,appReply):handleBrainExplain(request,env,appReply);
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
