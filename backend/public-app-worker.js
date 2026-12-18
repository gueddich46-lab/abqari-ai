import {ATTACHMENT_BODY_LIMIT,validateAttachment} from './attachment-worker.js';
// Anonymous public trial. No client credential or personal profile is required.
// Origin is not authentication: quotas are enforced independently on the server.
const APP_ORIGIN='https://appassets.androidplatform.net';
const LIMIT=100, DEVICE_LIMIT=20;
const validId=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id);
const HEADERS={'Access-Control-Allow-Origin':APP_ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, X-Abqari-Device','Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:HEADERS});
const routes=new Set(['/public/brain','/public/brain-explain','/public/memory-rag','/public/attachment']);
export class PublicBudget {
 constructor(ctx){this.storage=ctx.storage}
 async fetch(request){
  if(request.method!=='POST'||new URL(request.url).pathname!=='/reserve')return new Response(null,{status:404});
  const id=request.headers.get('X-Abqari-Device');if(!validId(id))return new Response(null,{status:400});
  const day=Math.floor((Date.now()+3600000)/86400000);
  const ok=await this.storage.transaction(async tx=>{
   const old=await tx.get('daily');
   if(old&&(!Number.isSafeInteger(old.day)||!Number.isSafeInteger(old.count)||old.count<0||old.day>day))throw Error('Budget unavailable');
   const count=old?.day===day?old.count:0;
   const devices=old?.day===day?(old.devices||{}):{};
   const used=devices[id]||0;
   if(used>=DEVICE_LIMIT)return 'device';
   if(count>=LIMIT)return 'global';
   await tx.put('daily',{day,count:count+1,devices:{...devices,[id]:used+1}});return 'ok';
  });
  return new Response(null,{status:ok==='ok'?204:429,headers:{'X-Quota-Scope':ok}});
 }
}
async function readBounded(request,limit=16384){
 if(Number(request.headers.get('content-length')||0)>limit||!request.body)return null;
 const reader=request.body.getReader(),chunks=[];let total=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();return null}chunks.push(value)}}
 finally{reader.releaseLock()}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length}
 return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
export async function handlePublic(request,env,handlers){
 const path=new URL(request.url).pathname;
 if(!routes.has(path))return reply({error:'Not found'},404);
 if(request.headers.get('Origin')!==APP_ORIGIN)return reply({error:'Forbidden origin'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:HEADERS});
 if(request.method!=='POST')return reply({error:'Not found'},404);
 if(env.PUBLIC_APP_ENABLED!=='true'||env.INTENT_ENABLED!=='true'||!env.GROQ_API_KEY||!env.PUBLIC_BUDGET||!env.PUBLIC_IP_LIMIT||!env.PUBLIC_UPSTREAM_LIMITER)return reply({error:'الخدمة العامة غير مفعلة بعد.'},503);
 if(path==='/public/attachment'&&(env.ATTACHMENTS_ENABLED!=='true'||typeof env.AI?.run!=='function'))return reply({error:'تحليل المرفقات غير مفعّل بعد.'},503);
 if((request.headers.get('content-type')||'').split(';',1)[0].trim().toLowerCase()!=='application/json')return reply({error:'Invalid content type'},415);
 const ip=request.headers.get('CF-Connecting-IP');if(!ip||ip.length>64)return reply({error:'Forbidden'},403);
 try{
  if(!(await env.PUBLIC_IP_LIMIT.limit({key:ip})).success)return reply({error:'بلغت حد الطلبات المؤقت. حاول لاحقًا.'},429);
  const raw=await readBounded(request,path==='/public/attachment'?ATTACHMENT_BODY_LIMIT:16384);if(raw===null)return reply({error:'Request too large'},413);
  let data;try{data=JSON.parse(raw)}catch{return reply({error:'Invalid JSON'},400)}
  if(!data||typeof data!=='object'||Array.isArray(data))return reply({error:'Invalid JSON'},400);
  if(path==='/public/attachment'&&!validateAttachment(data))return reply({error:'صيغة المرفق غير مدعومة.'},400);
  const id=request.headers.get('X-Abqari-Device');if(!validId(id))return reply({error:'يلزم تحديث عبقري إلى الإصدار 8.6.'},400);
  const stub=env.PUBLIC_BUDGET.get(env.PUBLIC_BUDGET.idFromName('abqari-public-global-v1'));
  const quota=await stub.fetch('https://budget.internal/reserve',{method:'POST',headers:{'X-Abqari-Device':id}});
  if(quota.status===429)return reply({error:quota.headers.get('X-Quota-Scope')==='device'?'بلغت حصتك اليومية (20 طلبًا). حاول غدًا.':'انتهت الحصة العامة اليومية. حاول غدًا.'},429);
  if(quota.status!==204)return reply({error:'Service unavailable'},503);
  // Only pass bounded JSON to the existing validated handlers. No request bodies are logged or saved here.
  const safeRequest=new Request(request.url,{method:'POST',headers:{'Content-Type':'application/json'},body:raw});
  const limited={...env,INTENT_LIMITER:env.PUBLIC_UPSTREAM_LIMITER,RAG_LIMITER:env.PUBLIC_UPSTREAM_LIMITER,RAG_ENABLED:'true'};
  const handler=handlers[path.slice('/public'.length)];
  return await handler(safeRequest,limited,reply);
 }catch{return reply({error:'Service unavailable'},503)}
}
