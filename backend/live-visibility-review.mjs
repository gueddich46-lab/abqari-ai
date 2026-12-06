import fs from 'node:fs';
const guard=fs.readFileSync(new URL('./context-guard.js',import.meta.url),'utf8');
const {religiousContent,prepareGeneralMessage}=new Function(guard+'\nreturn {religiousContent,prepareGeneralMessage}')();
const cases=['من انت','ما هي الذرة','لا انا اسال على الذره في العلوم','كيف يعمل الحاسوب','ما عاصمة تونس','كم حاصل جمع 7 و5'];
let failed=0;
for(const q of cases){
 try{
 const res=await fetch('https://abqari-ai-server.gueddich46.workers.dev',{method:'POST',headers:{Origin:'https://gueddich46-lab.github.io','Content-Type':'application/json','User-Agent':'Abqari-internal-review/4.0'},body:JSON.stringify({message:prepareGeneralMessage(q),history:[]}),signal:AbortSignal.timeout(35000)});
 if(!res.ok){console.log('HTTP',res.status);failed++;break}
 const reply=(await res.json()).reply;
 if(typeof reply!=='string'){failed++;continue}
 const blocked=religiousContent(reply);
 console.log(JSON.stringify({q,blocked,reply:reply.slice(0,900)}));
 if(blocked)failed++;
 }catch(e){console.log('NETWORK',e.name);failed++;break}
}
if(failed)process.exitCode=1;
