// Three synthetic attachment provider calls, only after explicit approval.
// No real user files, messages, memory, live Worker deployment or writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {handleAttachment,ATTACHMENT_MODEL,validateAttachment} from './attachment-worker.js';
const token=process.env.ABQARI_WAI_TEST_TOKEN?.trim();
const account=process.env.ABQARI_WAI_TEST_ACCOUNT_ID?.trim();
if(!token||!account||!/^[a-f0-9]{32}$/i.test(account)){
 console.error('Missing or invalid dedicated Workers AI test credentials. No calls sent.');
 process.exit(2);
}
const fixture=name=>readFileSync(new URL('./fixtures/'+name+'.jpeg.b64',import.meta.url),'utf8').trim();
const red=fixture('red-circle'),blue=fixture('blue-square'),green=fixture('green-triangle');
let calls=0,providerStatus=0,providerCode=null;
const env={ATTACHMENTS_ENABLED:'true',INTENT_LIMITER:{limit:async()=>({success:true})},AI:{run:async(model,input)=>{
 assert.equal(model,ATTACHMENT_MODEL);calls++;assert.ok(calls<=3,'maximum three test calls');
 const url='https://api.cloudflare.com/client/v4/accounts/'+account+'/ai/run/'+model;
 // Never include token or account ID in logs. No retries, redirects or unrelated endpoints.
 const response=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(input),redirect:'error',signal:AbortSignal.timeout(28000)});
 providerStatus=response.status;
 let envelope;try{envelope=await response.json()}catch{throw Error('Non-JSON provider response')}
 if(!response.ok||envelope.success!==true){providerCode=Number.isInteger(envelope.errors?.[0]?.code)?envelope.errors[0].code:null;throw Error('Provider request failed')}
 return envelope.result;
}}};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
const cases=[
 {name:'Arabic UTF-8 document',input:{kind:'text',question:'ما رمز الاختبار المذكور في الوثيقة؟ اذكر الرمز فقط.',text:'هذه وثيقة اختبار اصطناعية ولا تتضمن بيانات شخصية. رمز الاختبار هو BCH-4729.'},check:s=>s.includes('BCH-4729')},
 {name:'JPEG image recognition',input:{kind:'image',question:'Identify the shape and color in this synthetic picture. Answer in English.',images:[red]},check:s=>/red/i.test(s)&&/circle/i.test(s)},
 {name:'Three rasterized PDF pages',input:{kind:'pdf',question:'List the color and shape of each supplied page in order, in English. State how many pages you received and the total number of pages.',pages:5,images:[blue,red,green]},check:s=>/blue/i.test(s)&&/square/i.test(s)&&/red/i.test(s)&&/circle/i.test(s)&&/green/i.test(s)&&/triangle/i.test(s)&&/(?:3|three)/i.test(s)&&/(?:5|five)/i.test(s)}
];
for(const c of cases){
 assert.ok(validateAttachment(c.input),c.name+' fixture invalid');
 // Clear provider diagnostic per case. The production handler rejects unsupported replies/errors.
 providerStatus=0;providerCode=null;
 const result=await handleAttachment(new Request('https://synthetic.invalid/public/attachment',{method:'POST',body:JSON.stringify(c.input),headers:{'Content-Type':'application/json'}}),env,reply);
 const body=await result.json();
 if(!result.ok||typeof body.answer!=='string'||!c.check(body.answer)){
  console.error('FAIL '+c.name+': handler HTTP '+result.status+', provider HTTP '+providerStatus+(providerCode!==null?', provider code '+providerCode:'')+'. No private data or provider credentials printed.');
  process.exit(1);
 }
 console.log('PASS '+c.name+' (live Workers AI, synthetic data)');
}
assert.equal(calls,3);
console.log('PASS exactly 3 provider calls; no Worker deployment; production route remains unchanged.');
