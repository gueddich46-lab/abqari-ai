import assert from 'node:assert/strict';
import {handleGateway,issueSession,verifySession} from './gateway-worker.js';
const origin='https://gueddich46-lab.github.io', now=Date.UTC(2026,11,8);
const pass={limit:async()=>({success:true})},deny={limit:async()=>({success:false})};
const env={GATEWAY_ENABLED:'true',TURNSTILE_SECRET:'test-secret-'.repeat(4),TURNSTILE_SITE_KEY:'test-public-site-key',SESSION_SECRET:'session-secret-'.repeat(4),INTENT_TOKEN:'intent-private-'.repeat(4),MEMORY_TOKEN:'memory-private-'.repeat(4),SESSION_LIMIT:pass,IP_LIMIT:pass,REQUEST_LIMIT:pass};
const request=(path,data,token='',extra={})=>new Request('https://gateway.invalid'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.10',...(token?{Authorization:'Bearer '+token}:{}),...extra},body:JSON.stringify(data)});
let hits=[];
const upstream=async(url,opts)=>{
 hits.push(url);assert.equal(opts.redirect,'error');
 if(url.includes('siteverify')){const d=JSON.parse(opts.body);assert.equal(d.secret,env.TURNSTILE_SECRET);return Response.json({success:d.response==='pass',hostname:'gueddich46-lab.github.io',action:'abqari_session'})}
 assert.equal(opts.headers.Authorization,'Bearer '+(url.endsWith('/memory-rag')?env.MEMORY_TOKEN:env.INTENT_TOKEN));assert.equal(opts.headers.Origin,origin);
 return Response.json({route:'general',answer:'test'});
};
const run=(req,e=env,f=upstream)=>handleGateway(req,e,f,now);
assert.equal((await run(request('/brain',{}))).status,401);assert.equal(hits.length,0);
assert.equal((await run(request('/session',{token:'bad'}))).status,403);
assert.equal((await run(request('/session',{token:'pass'}),{...env,GATEWAY_ENABLED:'false'})).status,503);
assert.equal((await run(request('/session',{token:'pass'},'',{Origin:'https://evil.invalid'}))).status,403);
assert.equal((await run(request('/session',{token:'pass'}),env,async()=>Response.json({success:true,hostname:'evil.invalid',action:'abqari_session'}))).status,403);
assert.equal((await run(request('/session',{token:'pass'}),env,async()=>Response.json({success:true,hostname:'gueddich46-lab.github.io',action:'other'}))).status,403);
const issued=await run(request('/session',{token:'pass'}));assert.equal(issued.status,200);const {session}=await issued.json();assert.ok(await verifySession(session,env.SESSION_SECRET,now));assert.equal(await verifySession(session,env.SESSION_SECRET,now+1801000),null);
const invalid=session.slice(0,-1)+(session.endsWith('0')?'1':'0');assert.equal((await run(request('/brain',{},invalid))).status,401);
for(const path of ['/brain','/brain-explain','/memory-rag']){const result=await run(request(path,{question:'test'},session));assert.equal(result.status,200);const body=await result.text();assert.ok(!body.includes(env.INTENT_TOKEN)&&!body.includes(env.MEMORY_TOKEN))}
assert.equal((await run(request('/brain',{x:'x'.repeat(17000)},session))).status,413);
assert.equal((await run(request('/brain',{},session),{...env,REQUEST_LIMIT:deny})).status,429);
assert.equal((await run(request('/session',{token:'pass'}),{...env,SESSION_LIMIT:deny})).status,429);
assert.equal((await run(request('/brain',{},session),{...env,IP_LIMIT:deny})).status,429);
assert.equal((await run(request('/unknown',{},session))).status,404);
assert.equal((await run(request('/brain',{},session),env,async()=>Response.json({error:env.INTENT_TOKEN},{status:401}))).status,502);
const health=()=>new Request('https://gateway.invalid/health');
const disabled={...env,GATEWAY_ENABLED:'false'};
assert.deepEqual(await (await run(health(),disabled)).json(),{service:'abqari-gateway-review',configured:false,ready:true,enabled:false});
assert.deepEqual(await (await run(health(),{...disabled,MEMORY_TOKEN:''})).json(),{service:'abqari-gateway-review',configured:false,ready:false,enabled:false});
assert.equal((await run(request('/brain',{},session),disabled)).status,503);
console.log('PASS_GATEWAY: server-verified challenge, signed expiration, fixed upstream paths, private credentials, body bounds, rate limits and disabled default; mocks only.');
