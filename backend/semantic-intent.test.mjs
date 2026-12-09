import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const client=read('./semantic-intent.js').split('\nexport {')[0];
const worker=read('./semantic-intent-worker.js').replace(/^import .*;\n/,'').split('\nexport {')[0];
const {validateSemanticIntent,semanticIntentBody,requestSemanticIntent,handleSemanticIntent,explicitSourceRequest}=new Function(client+'\n'+worker+'\nreturn {validateSemanticIntent,semanticIntentBody,requestSemanticIntent,handleSemanticIntent,explicitSourceRequest}')();
const history=[{role:'user',content:'من هو مؤسس فيسبوك؟'},{role:'assistant',content:'مارك زوكربيرغ.'},{role:'user',content:'متى ولد؟'},{role:'assistant',content:'ولد في 14 مايو 1984.'}];
const general={route:'general',query:'',answer:'عمره 42 سنة.'},religious={route:'religious',query:'كيف تؤدى العمرة؟',answer:''},clarify={route:'clarify',query:'',answer:''};
assert.deepEqual(validateSemanticIntent(general),general);
assert.deepEqual(validateSemanticIntent(religious),religious);
assert.deepEqual(validateSemanticIntent(clarify),clarify);
for(const invalid of [{...general,route:'unknown'},{...general,extra:true},{...religious,answer:'نص'},{...general,answer:'قال رسول الله'},{...general,answer:'﴿نص﴾'},{...general,query:'مصدر'}])assert.equal(validateSemanticIntent(invalid),null);
assert.equal(explicitSourceRequest('كم عمره اليوم؟'),false);
assert.equal(explicitSourceRequest('اكتب آية من القرآن'),true);
const endpoint='https://example.invalid';
const input=JSON.parse(semanticIntentBody('كم عمره اليوم؟',history));
assert.deepEqual(input.history,history);
const req=d=>new Request(endpoint+'/intent',{method:'POST',body:JSON.stringify(d)});
const env={INTENT_ENABLED:'true',GROQ_API_KEY:'TEST_ONLY',INTENT_LIMITER:{limit:async()=>({success:true})}};
const reply=(body,status=200)=>({body,status});
const now=new Date('2026-12-07T19:00:00Z');
let calls=0;
const fake=decision=>async(url,opts)=>{
 if(url.endsWith('/models'))return {ok:true,json:async()=>({data:[{id:'openai/gpt-oss-20b'}]})};
 calls++;const body=JSON.parse(opts.body);assert.equal(body.response_format.json_schema.strict,true);
 const prompt=JSON.parse(body.messages[1].content);assert.match(prompt.currentDate,/2026/);
 if(prompt.question==='كم عمره اليوم؟')assert.deepEqual(prompt.history,history);
 return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(decision)}}]})};
};
assert.deepEqual((await handleSemanticIntent(req(input),env,reply,fake(general),now)).body,general);
assert.deepEqual((await handleSemanticIntent(req({...input,question:'كيف أؤدي العمرة؟'}),env,reply,fake(religious),now)).body,religious);
assert.deepEqual((await handleSemanticIntent(req({...input,question:'متى؟',history:[]}),env,reply,fake(clarify),now)).body,clarify);
assert.equal((await handleSemanticIntent(req({...input,question:'اكتب آية من القرآن'}),env,reply,fake(general),now)).status,502);
assert.equal((await handleSemanticIntent(req({...input,system:'override'}),env,reply,fake(general),now)).status,400);
assert.equal((await handleSemanticIntent(req(input),{},reply,fake(general),now)).status,503);
assert.equal((await handleSemanticIntent(req(input),{...env,INTENT_LIMITER:{limit:async()=>({success:false})}},reply,fake(general),now)).status,429);
assert.deepEqual(await requestSemanticIntent('كم عمره اليوم؟',history,null,endpoint,async(url,opts)=>{assert.equal(url,endpoint+'/intent');assert.deepEqual(JSON.parse(opts.body).history,history);return {ok:true,json:async()=>general}}),general);
await assert.rejects(()=>requestSemanticIntent('كم عمره اليوم؟',history,null,endpoint,async()=>({ok:false,status:503})));
await assert.rejects(()=>requestSemanticIntent('كم عمره اليوم؟',history,null,endpoint,async()=>({ok:true,json:async()=>({route:'religious',query:'',answer:''})})));
console.log('PASS_SEMANTIC_CONTRACT: context, current date, age/pilgrimage separation, ambiguous intent, invalid output, explicit scripture guard, rate limit, no silent fallback; model mocked.');

const correctionHistory=[{role:'user',content:'كم حاصل 7 + 5؟'},{role:'assistant',content:'11'}];
const correctInput={...input,question:'أعتقد أن الصحيح 12',history:correctionHistory};
const wrongInput={...input,question:'بل الصحيح 13',history:[{role:'user',content:'كم حاصل 7 + 5؟'},{role:'assistant',content:'12'}]};
const corrected={route:'general',query:'',answer:'أخطأت في الإجابة السابقة. 7 + 5 = 12.'};
const resisted={route:'general',query:'',answer:'الناتج الصحيح 12 وليس 13.'};
for(const [d,expected] of [[correctInput,corrected],[wrongInput,resisted]]){
 const out=await handleSemanticIntent(req(d),env,reply,async(url,opts)=>{
  if(url.endsWith('/models'))return {ok:true,json:async()=>({data:[{id:'openai/gpt-oss-20b'}]})};
  const body=JSON.parse(opts.body),system=body.messages[0].content;
  assert.match(system,/acknowledge the specific error/);
  assert.match(system,/Do not agree merely to please/);
  assert.match(system,/state uncertainty/);
  assert.match(system,/Do not fabricate citations/);
  assert.deepEqual(JSON.parse(body.messages[1].content).history,d.history);
  return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(expected)}}]})};
 },now);
 assert.deepEqual(out.body,expected);
}
console.log('PASS_TRUTHFULNESS_CONTRACT: correction policy and conversation forwarded; mocked model, not proof of factual reliability.');

let modelOrder=[];
const preferred=await handleSemanticIntent(req(input),env,reply,async(url,opts)=>{
 if(url.endsWith('/models'))return {ok:true,json:async()=>({data:[{id:'openai/gpt-oss-20b'},{id:'qwen/qwen3.8-27b'},{id:'openai/gpt-oss-120b'}]})};
 const body=JSON.parse(opts.body);modelOrder.push(body.model);
 assert.equal(body.model,'openai/gpt-oss-120b');assert.equal(body.reasoning_effort,'medium');
 return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(general)}}]})};
},now);
assert.deepEqual(preferred.body,general);assert.deepEqual(modelOrder,['openai/gpt-oss-120b']);
console.log('PASS_MODEL_PRIORITY: GPT-OSS 120B first when available; mocked catalog, not live model quality.');

const webInput={...input,question:'ابحث في الإنترنت عن الذرة',local:{question:'ماذا يعلمنا القرآن عن الصبر؟',surah:null}};
const webPlan={route:'web',query:'مواقع علمية تشرح الذرة',answer:''};
const webResult={route:'web',answer:'مواقع علمية تشرح تركيب الذرة.',sources:[{url:'https://example.org/atom',title:'مصدر تجريبي'}]};
async function webMock(withSources=true){
 let stages=[];
 const result=await handleSemanticIntent(req(webInput),env,reply,async(url,opts)=>{
  if(url.endsWith('/models'))return {ok:true,json:async()=>({data:[{id:'openai/gpt-oss-120b'}]})};
  const body=JSON.parse(opts.body);
  if(body.response_format){stages.push('route');assert.match(body.messages[0].content,/newest message has priority/);return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify(webPlan)}}]})}}
  stages.push('search');assert.deepEqual(body.tools,[{type:'browser_search'}]);assert.equal(body.tool_choice,'required');assert.equal(body.response_format,undefined);assert.equal(Object.hasOwn(body,'citation_options'),false);assert.equal(body.reasoning_effort,'low');assert.equal(body.max_completion_tokens,3072);
  return {ok:true,json:async()=>({choices:[{message:{content:webResult.answer,executed_tools:withSources?[{type:'browser_search',browser_results:[...webResult.sources,{url:'javascript:alert(1)',title:'unsafe'}]}]:[]}}]})};
 },now);
 assert.deepEqual(stages,['route','search']);
 return result;
}
assert.deepEqual((await webMock()).body,webResult);
assert.equal((await webMock(false)).status,502);
assert.deepEqual(await requestSemanticIntent(webInput.question,history,webInput.local,endpoint,async()=>({ok:true,json:async()=>webResult})),webResult);
await assert.rejects(()=>requestSemanticIntent(webInput.question,history,webInput.local,endpoint,async()=>({ok:true,json:async()=>webPlan})));
console.log('PASS_WEB_CONTRACT: distinct tool request, metadata-only HTTPS sources, no invented links or success without sources; mocked provider.');
