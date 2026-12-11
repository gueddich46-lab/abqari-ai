import assert from 'node:assert/strict';
import {handlePublic,PublicBudget} from './public-app-worker.js';
const origin='https://appassets.androidplatform.net';
let data,forwards=0,limited=false;
const storage={transaction:async fn=>fn({get:async()=>data,put:async(k,v)=>{data=v}})};
const budget=new PublicBudget({storage});
const env={PUBLIC_APP_ENABLED:'true',INTENT_ENABLED:'true',GROQ_API_KEY:'mock-only',PUBLIC_IP_LIMIT:{limit:async()=>({success:!limited})},PUBLIC_UPSTREAM_LIMITER:{limit:async()=>({success:true})},PUBLIC_BUDGET:{idFromName:x=>x,get:()=>({fetch:(u,o)=>budget.fetch(new Request(u,o))})}};
const handler=async (r,e,reply)=>{forwards++;assert.equal(r.headers.get('Authorization'),null);return reply({answer:'ok'})};
const handlers={'/brain':handler,'/brain-explain':handler,'/memory-rag':handler};
const ids=Array.from({length:6},(_,i)=>`00000000-0000-4000-8000-00000000000${i}`);
const req=(path='/public/brain',body='{"question":"test"}',ori=origin,id=ids[0])=>new Request('https://example.invalid'+path,{method:'POST',headers:{Origin:ori,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1','X-Abqari-Device':id},body});
assert.equal((await handlePublic(req(),{...env,PUBLIC_APP_ENABLED:'false'},handlers)).status,503);
assert.equal((await handlePublic(req('/public/unknown'),env,handlers)).status,404);
assert.equal((await handlePublic(req('/public/brain','{}','https://evil.invalid'),env,handlers)).status,403);
assert.equal((await handlePublic(req('/public/brain','x'.repeat(16385)),env,handlers)).status,413);
limited=true;assert.equal((await handlePublic(req(),env,handlers)).status,429);limited=false;
assert.equal((await handlePublic(req('/public/brain','{}',origin,'bad'),env,handlers)).status,400);
for(let d=0;d<5;d++){for(let i=0;i<20;i++)assert.equal((await handlePublic(req('/public/brain','{}',origin,ids[d]),env,handlers)).status,200);const denied=await handlePublic(req('/public/brain','{}',origin,ids[d]),env,handlers);assert.equal(denied.status,429);assert.match((await denied.json()).error,/20/);}
const all=await handlePublic(req('/public/brain','{}',origin,ids[5]),env,handlers);assert.equal(all.status,429);assert.match((await all.json()).error,/العامة/);
assert.equal(forwards,100);
const invalid=new Request('https://example.invalid/public/brain',{method:'POST',headers:{Origin:origin,'Content-Type':'text/plain','CF-Connecting-IP':'192.0.2.1'},body:'{}'});
assert.equal((await handlePublic(invalid,env,handlers)).status,415);
assert.deepEqual(Object.keys(data).sort(),['count','day','devices']);
assert.equal(Object.keys(data.devices).length,5);
assert.equal(data.count,100);
console.log('PASS: tokenless public route; disabled default; origin, body and IP limits; persistent global daily cap; no user data in budget.');

// Reset both device and global counts at the Tunisian calendar-day boundary.
data.day--;assert.equal((await handlePublic(req(),env,handlers)).status,200);assert.equal(data.count,1);assert.equal(data.devices[ids[0]],1);
