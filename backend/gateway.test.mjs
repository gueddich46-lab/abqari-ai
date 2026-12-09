import assert from 'node:assert/strict';
import {handleGateway,issueSession,verifySession,GatewayTrialBudget} from './gateway-worker.js';
const origin='https://gueddich46-lab.github.io', now=Date.UTC(2026,11,8);
const pass={limit:async()=>({success:true})},deny={limit:async()=>({success:false})};
const budget={idFromName:()=> 'trial',get:()=>({fetch:async()=>new Response(null,{status:204})})};
const env={TRIAL_BUDGET:budget,GATEWAY_ENABLED:'true',TURNSTILE_SECRET:'test-secret-'.repeat(4),TURNSTILE_SITE_KEY:'test-public-site-key',SESSION_SECRET:'session-secret-'.repeat(4),INTENT_TOKEN:'intent-private-'.repeat(4),MEMORY_TOKEN:'memory-private-'.repeat(4),SESSION_LIMIT:pass,IP_LIMIT:pass,REQUEST_LIMIT:pass};
const request=(path,data,token='',extra={})=>new Request('https://gateway.invalid'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.10',...(token?{Authorization:'Bearer '+token}:{}),...extra},body:JSON.stringify(data)});
let hits=[];
const upstream=async(url,opts)=>{
 hits.push(url);assert.equal(opts.redirect,'manual');
 if(url.includes('siteverify')){assert.equal(opts.headers['Content-Type'],'application/x-www-form-urlencoded');assert.ok(opts.signal instanceof AbortSignal);const d=new URLSearchParams(opts.body);assert.equal(d.get('secret'),env.TURNSTILE_SECRET);assert.equal(d.get('remoteip'),'192.0.2.10');return Response.json({success:d.get('response')==='pass',hostname:'gueddich46-lab.github.io',action:'abqari_session'})}
 assert.equal(opts.headers.Authorization,'Bearer '+(url.endsWith('/memory-rag')?env.MEMORY_TOKEN:env.INTENT_TOKEN));assert.equal(opts.headers.Origin,origin);
 return Response.json({route:'general',answer:'test'});
};
let bindingHits=[];
const bind=(name,f)=>({fetch:async r=>{bindingHits.push(name+new URL(r.url).pathname);return f(r.url,{method:r.method,headers:{Authorization:r.headers.get('Authorization'),Origin:r.headers.get('Origin')},body:await r.text(),redirect:r.redirect})}});
const run=(req,e=env,f=upstream)=>handleGateway(req,{INTENT_SERVICE:bind('intent',f),MEMORY_SERVICE:bind('memory',f),...e},f,now);
assert.equal((await run(request('/brain',{}))).status,401);assert.equal(hits.length,0);
assert.equal((await run(request('/session',{token:'bad'}))).status,403);
assert.equal((await run(request('/session',{token:'pass'}),{...env,GATEWAY_ENABLED:'false'})).status,503);
assert.equal((await run(request('/session',{token:'pass'},'',{Origin:'https://evil.invalid'}))).status,403);
assert.equal((await run(request('/session',{token:'pass'}),env,async()=>Response.json({success:true,hostname:'evil.invalid',action:'abqari_session'}))).status,403);
assert.equal((await run(request('/session',{token:'pass'}),env,async()=>Response.json({success:true,hostname:'gueddich46-lab.github.io',action:'other'}))).status,403);
const issued=await run(request('/session',{token:'pass'}));assert.equal(issued.status,200);const {session}=await issued.json();assert.ok(await verifySession(session,env.SESSION_SECRET,now));assert.equal(await verifySession(session,env.SESSION_SECRET,now+1801000),null);
const invalid=session.slice(0,-1)+(session.endsWith('0')?'1':'0');assert.equal((await run(request('/brain',{},invalid))).status,401);
for(const path of ['/brain','/brain-explain','/memory-rag']){const result=await run(request(path,{question:'test'},session));assert.equal(result.status,200);const body=await result.text();assert.ok(!body.includes(env.INTENT_TOKEN)&&!body.includes(env.MEMORY_TOKEN))}
assert.deepEqual(bindingHits.slice(-3),['intent/brain','intent/brain-explain','memory/memory-rag']);
const noPublicFallback=await handleGateway(request('/brain',{},session),{...env,INTENT_SERVICE:bind('intent',upstream),MEMORY_SERVICE:bind('memory',upstream)},async()=>{throw Error('Public fetch must not be used for upstream')},now);
assert.equal(noPublicFallback.status,200);
assert.equal((await run(request('/brain',{},session),{...env,INTENT_SERVICE:undefined})).status,503);
assert.equal((await run(request('/brain',{x:'x'.repeat(17000)},session))).status,413);
assert.equal((await run(request('/brain',{},session),{...env,REQUEST_LIMIT:deny})).status,429);
assert.equal((await run(request('/session',{token:'pass'}),{...env,SESSION_LIMIT:deny})).status,429);
assert.equal((await run(request('/brain',{},session),{...env,IP_LIMIT:deny})).status,429);
assert.equal((await run(request('/unknown',{},session))).status,404);
assert.equal((await run(request('/brain',{},session),env,async()=>Response.json({error:env.INTENT_TOKEN},{status:401}))).status,502);
const health=()=>new Request('https://gateway.invalid/health');
const disabled={...env,GATEWAY_ENABLED:'false'};
assert.deepEqual(await (await run(health(),disabled)).json(),{service:'abqari-gateway-review',configured:false,ready:true,enabled:false,limitedTrial:true});
assert.deepEqual(await (await run(health(),{...disabled,MEMORY_TOKEN:''})).json(),{service:'abqari-gateway-review',configured:false,ready:false,enabled:false,limitedTrial:true});
assert.equal((await run(request('/brain',{},session),disabled)).status,503);
const exhausted={idFromName:()=> 'trial',get:()=>({fetch:async()=>new Response(null,{status:429})})};
const before=hits.length;
assert.equal((await run(request('/brain',{},session),{...env,TRIAL_BUDGET:exhausted})).status,429);assert.equal(hits.length,before);
assert.equal((await run(request('/session',{token:'pass'}),{...env,TRIAL_BUDGET:exhausted})).status,429);
assert.equal((await run(request('/brain',{},session),{...env,TRIAL_BUDGET:undefined})).status,503);
const store=new Map();let tail=Promise.resolve();
const storage={get:async k=>structuredClone(store.get(k)),transaction:fn=>{const p=tail.then(()=>fn({get:async k=>structuredClone(store.get(k)),put:async(k,v)=>store.set(k,structuredClone(v))}));tail=p.catch(()=>{});return p}};
const trial=new GatewayTrialBudget({storage});
const reserve=kind=>trial.fetch(new Request('https://budget.internal/'+kind,{method:'POST'}));
const inspect=()=>trial.fetch(new Request('https://budget.internal/inspect'));
const realNow=Date.now;
let clock=Date.UTC(2026,11,8,22,0,0);
Date.now=()=>clock;
try{
 assert.equal((await inspect()).status,204);assert.equal(store.size,0);
 const sessionResults=await Promise.all(Array.from({length:60},()=>reserve('session')));assert.equal(sessionResults.filter(x=>x.status===204).length,50);
 const forwardResults=await Promise.all(Array.from({length:320},()=>reserve('forward')));assert.equal(forwardResults.filter(x=>x.status===204).length,300);
 assert.equal((await inspect()).status,429);
 const persisted=new GatewayTrialBudget({storage});
 assert.equal((await persisted.fetch(new Request('https://budget.internal/forward',{method:'POST'}))).status,429);
 clock+=1800001;
 assert.equal((await reserve('forward')).status,429); // no reset after 30 minutes
 clock=Date.UTC(2026,11,8,22,59,59,999);
 assert.equal((await reserve('forward')).status,429);
 clock++; // midnight Tunisia
 assert.equal((await inspect()).status,204);
 assert.equal(store.get('trial-v1').forwards,300); // probe is read-only
 const next=await Promise.all(Array.from({length:320},()=>reserve('forward')));assert.equal(next.filter(x=>x.status===204).length,300);
 assert.equal(store.get('trial-v1').sessions,0);
 const nextSessions=await Promise.all(Array.from({length:60},()=>reserve('session')));assert.equal(nextSessions.filter(x=>x.status===204).length,50);
 assert.equal((await inspect()).status,429);
 clock+=86400000;
 assert.equal((await reserve('session')).status,204);assert.equal(store.get('trial-v1').forwards,0);
 assert.equal((await reserve('forward')).status,204);
 clock-=86400000;
 await assert.rejects(()=>reserve('forward'),/clock moved backwards/);
 clock+=86400000;
 store.set('trial-v1',{started:clock,sessions:0,forwards:'invalid'});
 await assert.rejects(()=>reserve('forward'),/Invalid budget state/);
 assert.equal((await reserve('reset')).status,404);
}finally{Date.now=realNow}
const probe=await (await run(new Request('https://gateway.invalid/health?probe=1'))).json();
assert.equal(probe.probe,'v7.1');assert.equal(probe.quota,'daily-tunis');assert.equal(probe.dailySessions,50);assert.equal(probe.dailyForwards,300);assert.equal(probe.transport,'service-binding');assert.equal(probe.budget,'ready');assert.equal(probe.signing,true);
const broken={idFromName:()=> 'trial',get:()=>({fetch:async()=>{throw Error('private fake test data')}})};
const failure=await run(request('/session',{token:'pass'}),{...env,TRIAL_BUDGET:broken});assert.equal(failure.status,503);assert.deepEqual(await failure.json(),{error:'Gateway unavailable',stage:'budget-session'});
const failure2=await run(request('/session',{token:'pass'}),env,async()=>{throw Error('private fake test data')});assert.equal(failure2.status,503);assert.deepEqual(await failure2.json(),{error:'Verification unavailable',stage:'turnstile'});
// Older Workers reject redirect:error before sending a fetch. Manual mode must
// never follow a redirect that could disclose the private token or credentials.
let redirects=0;
const redirectResponse=async(url,opts)=>{assert.equal(opts.redirect,'manual');redirects++;return new Response(null,{status:302,headers:{Location:'https://untrusted.invalid/'}})};
assert.equal((await run(request('/session',{token:'pass'}),env,redirectResponse)).status,503);
assert.equal((await run(request('/brain',{},session),env,redirectResponse)).status,502);
assert.equal(redirects,2);
const rejected=await run(request('/session',{token:'pass'}),env,async()=>Response.json({success:false,'error-codes':['invalid-input-response','private fake data']},{status:400}));assert.equal(rejected.status,403);assert.deepEqual(await rejected.json(),{error:'Verification failed'});
const badSecret=await run(request('/session',{token:'pass'}),env,async()=>Response.json({success:false,'error-codes':['invalid-input-secret']},{status:400}));assert.equal(badSecret.status,503);
console.log('PASS_WORKER_REDIRECT_COMPAT: manual redirects rejected for verification and upstream.');
console.log('PASS_DAILY_BUDGET: 50 sessions and 300 upstream requests per Tunisia calendar day, same-day carryover, concurrent midnight renewal, no public reset, fail-closed; mocked storage.');
console.log('PASS_GATEWAY: server-verified challenge, signed expiration, fixed upstream paths, private credentials, body bounds, rate limits and disabled default; mocks only.');
