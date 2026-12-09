// Disabled by default. Never send private upstream credentials to a browser.
const ORIGIN='https://gueddich46-lab.github.io';
const HOST='gueddich46-lab.github.io';
const ACTION='abqari_session';
const VERIFY='https://challenges.cloudflare.com/turnstile/v0/siteverify';
const UPSTREAMS={
 '/brain': ['https://abqari-intent-preview.gueddich46.workers.dev/brain','INTENT_TOKEN'],
 '/brain-explain': ['https://abqari-intent-preview.gueddich46.workers.dev/brain-explain','INTENT_TOKEN'],
 '/memory-rag': ['https://abqari-memory-review.gueddich46.workers.dev/memory-rag','MEMORY_TOKEN']
};
const headers={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Cache-Control':'no-store','Content-Type':'application/json; charset=utf-8','Vary':'Origin'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
const enc=new TextEncoder();
const hex=bytes=>Array.from(new Uint8Array(bytes),x=>x.toString(16).padStart(2,'0')).join('');
async function signingKey(secret){return crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify'])}
async function issueSession(secret,now=Date.now()){
 const id=crypto.randomUUID(),exp=Math.floor(now/1000)+1800,payload=id+'.'+exp;
 return payload+'.'+hex(await crypto.subtle.sign('HMAC',await signingKey(secret),enc.encode(payload)));
}
async function verifySession(value,secret,now=Date.now()){
 const m=/^([0-9a-f-]{36})\.(\d{10})\.([0-9a-f]{64})$/.exec(value||'');
 if(!m||Number(m[2])<=Math.floor(now/1000)||Number(m[2])>Math.floor(now/1000)+1800)return null;
 const signature=Uint8Array.from(m[3].match(/../g),x=>parseInt(x,16));
 return await crypto.subtle.verify('HMAC',await signingKey(secret),signature,enc.encode(m[1]+'.'+m[2]))?m[1]:null;
}
function ready(env){return typeof env.INTENT_SERVICE?.fetch==='function'&&typeof env.MEMORY_SERVICE?.fetch==='function'&&typeof env.TRIAL_BUDGET?.idFromName==='function'&&typeof env.TRIAL_BUDGET?.get==='function'&&['TURNSTILE_SECRET','SESSION_SECRET','INTENT_TOKEN','MEMORY_TOKEN'].every(k=>typeof env[k]==='string'&&env[k].length>=24)&&typeof env.TURNSTILE_SITE_KEY==='string'&&env.TURNSTILE_SITE_KEY.length>=10&&['SESSION_LIMIT','IP_LIMIT','REQUEST_LIMIT'].every(k=>typeof env[k]?.limit==='function')}
function configured(env){return env.GATEWAY_ENABLED==='true'&&ready(env)}

// One persistent global budget, shared across all locations, IPs and sessions.
// Calendar day in Tunisia (UTC+01:00). Keep the same object and storage key;
// previous trial usage from the same day counts toward the daily limit.
const DAILY_MS=86400000,TUNIS_OFFSET=3600000,DAILY_SESSIONS=50,DAILY_FORWARDS=300;
const budgetDay=now=>Math.floor((now+TUNIS_OFFSET)/DAILY_MS);
function dailyBudget(data,now){
 if(data==null)return {started:now,sessions:0,forwards:0};
 if(!Number.isSafeInteger(data.started)||data.started<0||!Number.isSafeInteger(data.sessions)||data.sessions<0||!Number.isSafeInteger(data.forwards)||data.forwards<0)throw Error('Invalid budget state');
 const oldDay=budgetDay(data.started),today=budgetDay(now);
 if(oldDay>today||data.started>now)throw Error('Budget clock moved backwards');
 return oldDay===today?data:{started:now,sessions:0,forwards:0};
}
export class GatewayTrialBudget {
 constructor(state){this.storage=state.storage}
 async fetch(request){
  const path=new URL(request.url).pathname;
  if(request.method==='GET'&&path==='/inspect'){
   const data=dailyBudget(await this.storage.get('trial-v1'),Date.now());
   return new Response(null,{status:data.sessions<DAILY_SESSIONS&&data.forwards<DAILY_FORWARDS?204:429});
  }
  if(request.method!=='POST'||!['/session','/forward'].includes(path))return new Response(null,{status:404});
  const kind=path==='/session'?'sessions':'forwards';
  const cap=kind==='sessions'?DAILY_SESSIONS:DAILY_FORWARDS;
  const allowed=await this.storage.transaction(async tx=>{
   const data=dailyBudget(await tx.get('trial-v1'),Date.now());
   if(data[kind]>=cap)return false;
   data[kind]++;await tx.put('trial-v1',data);return true;
  });
  return new Response(null,{status:allowed?204:429});
 }
}
async function reserveTrial(env,kind){
 const stub=env.TRIAL_BUDGET.get(env.TRIAL_BUDGET.idFromName('abqari-6.6-first-live-trial'));
 const res=await stub.fetch('https://budget.internal/'+kind,{method:'POST'});
 if(res.status===204)return true;
 if(res.status===429)return false;
 throw Error('Trial budget unavailable');
}

async function readBounded(request,max){
 const declared=request.headers.get('content-length');if(declared&&Number(declared)>max)return null;
 if(!request.body)return '';
 const reader=request.body.getReader();let n=0;const chunks=[];
 try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>max){await reader.cancel();return null}chunks.push(value)}}
 finally{reader.releaseLock()}
 const bytes=new Uint8Array(n);let at=0;for(const c of chunks){bytes.set(c,at);at+=c.length}return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
async function handleGateway(request,env,fetcher=(...args)=>globalThis.fetch(...args),now=Date.now()){
 const path=new URL(request.url).pathname;
 if(request.method==='GET'&&path==='/health'){
  const base={service:'abqari-gateway-review',configured:configured(env),ready:ready(env),enabled:env.GATEWAY_ENABLED==='true',limitedTrial:true};
  if(new URL(request.url).searchParams.get('probe')!=='1')return reply(base);
  if(!ready(env))return reply({...base,probe:'not-ready'});
  // Read-only probe: never reserves a session, forwards a request or returns credentials.
  let budget='unavailable',signing=false;
  try{const stub=env.TRIAL_BUDGET.get(env.TRIAL_BUDGET.idFromName('abqari-6.6-first-live-trial'));const res=await stub.fetch('https://budget.internal/inspect');budget=res.status===204?'ready':res.status===429?'exhausted':'unavailable'}catch(e){console.warn('gateway-probe-budget',e instanceof Error?e.name:'Error')}
  try{const token=await issueSession(env.SESSION_SECRET,now);signing=!!await verifySession(token,env.SESSION_SECRET,now)}catch(e){console.warn('gateway-probe-signing',e instanceof Error?e.name:'Error')}
  return reply({...base,probe:'v7.1',budget,signing,transport:'service-binding',quota:'daily-tunis',dailySessions:DAILY_SESSIONS,dailyForwards:DAILY_FORWARDS});
 }
 if(request.headers.get('Origin')!==ORIGIN)return reply({error:'Forbidden origin'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(!configured(env))return reply({error:'Gateway disabled'},503);
 if(request.method==='GET'&&path==='/config')return reply({siteKey:env.TURNSTILE_SITE_KEY,action:ACTION});
 if(request.method!=='POST'||(path!=='/session'&&!Object.hasOwn(UPSTREAMS,path)))return reply({error:'Not found'},404);
 if(!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type')||''))return reply({error:'Invalid content type'},415);
 const ip=request.headers.get('CF-Connecting-IP');
 if(!ip||ip.length>64)return reply({error:'Missing client IP'},403);
 let stage='ip-limit';
 try{
  if(!(await env.IP_LIMIT.limit({key:ip})).success)return reply({error:'Rate limit'},429);
  if(path==='/session'){
   stage='read-challenge';const raw=await readBounded(request,4096);if(raw===null)return reply({error:'Request too large'},413);
   let data;try{data=JSON.parse(raw)}catch{return reply({error:'Invalid JSON'},400)}
   if(!data||Object.keys(data).join(',')!=='token'||typeof data.token!=='string'||!data.token||data.token.length>2048)return reply({error:'Invalid challenge'},400);
   stage='session-limit';if(!(await env.SESSION_LIMIT.limit({key:ip})).success)return reply({error:'Rate limit'},429);
   stage='turnstile';
   const form=new URLSearchParams({secret:env.TURNSTILE_SECRET,response:data.token,remoteip:ip});
   const controller=new AbortController();
   const timer=setTimeout(()=>controller.abort(),12000);
   let check,result;
   try{
    check=await fetcher(VERIFY,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:form.toString(),redirect:'manual',signal:controller.signal});
    if(!check.ok){
     const known=new Set(['missing-input-secret','invalid-input-secret','missing-input-response','invalid-input-response','bad-request','timeout-or-duplicate','internal-error']);
     let codes=[];let format='non-json';
     try{const body=await check.json();format='json';if(Array.isArray(body?.['error-codes']))codes=body['error-codes'].filter(c=>known.has(c));}catch{}
     console.warn('gateway-turnstile-http-v5',check.status,format,codes.join(',')||'unclassified');
     return reply({error:codes.some(c=>['invalid-input-response','missing-input-response','timeout-or-duplicate'].includes(c))?'Verification failed':'Verification unavailable'},codes.some(c=>['invalid-input-response','missing-input-response','timeout-or-duplicate'].includes(c))?403:503)
    }
    result=await check.json();
   }catch(e){
    const msg=String(e?.message||'');
    const kind=controller.signal.aborted?'timeout':/illegal invocation|incorrect this/i.test(msg)?'illegal-invocation':/redirect/i.test(msg)?'redirect':/network|fetch failed|connection|dns|tls|ssl/i.test(msg)?'network':/json|unexpected token/i.test(msg)?'response-json':/signal|abort/i.test(msg)?'abort-signal':'other';
    console.warn('gateway-turnstile-failure-v4',kind,e instanceof TypeError?'TypeError':'Error');
    return reply({error:'Verification unavailable',stage:'turnstile'},503);
   }finally{clearTimeout(timer)}

   if(result.success!==true||result.hostname!==HOST||result.action!==ACTION)return reply({error:'Verification failed'},403);
   stage='budget-session';if(!await reserveTrial(env,'session'))return reply({error:'Trial limit reached'},429);
   stage='signing';return reply({session:await issueSession(env.SESSION_SECRET,now),expiresIn:1800});
  }
  stage='verify-session';const auth=request.headers.get('Authorization')||'';
  const id=await verifySession(auth.startsWith('Bearer ')?auth.slice(7):'',env.SESSION_SECRET,now);
  if(!id)return reply({error:'Session required or expired'},401);
  stage='request-limit';if(!(await env.REQUEST_LIMIT.limit({key:id})).success)return reply({error:'Rate limit'},429);
  stage='read-request';const raw=await readBounded(request,16384);if(raw===null)return reply({error:'Request too large'},413);
  try{const data=JSON.parse(raw);if(!data||typeof data!=='object'||Array.isArray(data))return reply({error:'Invalid JSON'},400)}catch{return reply({error:'Invalid JSON'},400)}
  stage='budget-forward';if(!await reserveTrial(env,'forward'))return reply({error:'Trial limit reached'},429);
  const [url,secretName]=UPSTREAMS[path];
  stage='upstream';
  const service=path==='/memory-rag'?env.MEMORY_SERVICE:env.INTENT_SERVICE;
  const upstream=await service.fetch(new Request(url,{method:'POST',headers:{Origin:ORIGIN,'Content-Type':'application/json',Authorization:'Bearer '+env[secretName]},body:raw,redirect:'manual'}));
  // Existing private workers validate the payload, enforce their own limits and preserve the retrieval pipeline.
  if(!upstream.ok){
   let providerStatus=null;
   try{const detail=await upstream.json();if(Number.isInteger(detail?.providerStatus)&&detail.providerStatus>=400&&detail.providerStatus<=599)providerStatus=detail.providerStatus}catch{}
   console.warn('gateway-upstream-v6',path,upstream.status,providerStatus);
   return reply({error:'Upstream unavailable'},[429,502,503,504].includes(upstream.status)?upstream.status:502);
  }
  let data;try{data=await upstream.json()}catch{return reply({error:'Invalid upstream response'},502)}
  return reply(data);
 }catch(e){console.warn('gateway-stage',stage,e instanceof Error?e.name:'Error');return reply({error:stage==='turnstile'?'Verification unavailable':'Gateway unavailable',stage},503)}
}
export {handleGateway,issueSession,verifySession};
export default {fetch: (request,env)=>handleGateway(request,env)};
