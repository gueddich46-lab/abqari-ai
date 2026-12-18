import assert from 'node:assert/strict';
import {groqWithQuotaFallback} from './semantic-intent-worker.js';
const providerModels=['openai/gpt-oss-120b','openai/gpt-oss-20b','@cf/openai/gpt-oss-120b'];
const body={model:providerModels[0],messages:[{role:'user',content:'اختبار ذاكرة وهمية'}],temperature:0.2,max_completion_tokens:100,tools:[{type:'function',function:{name:'personal_memory_search'}}]};
const success={choices:[{message:{content:'رد تجريبي للاختبار'}}]};
const env={GROQ_API_KEY:'TEST-ONLY',SEARCH_MODE:'serper',MULTI_ENGINE_ENABLED:'true',V9_RESILIENT_FALLBACK:'true'};
async function run(statuses,overrides={},request=body,ms=25000){
 const calls=[];
 const cf={run:async (model,data)=>{calls.push(model);assert.deepEqual(data.messages,request.messages);assert.deepEqual(data.tools,request.tools);return success;}};
 const result=await groqWithQuotaFallback({...env,AI:cf,...overrides},async(url,opts)=>{
  assert.match(url,/api\.groq\.com\/openai\/v1\/chat\/completions$/);const data=JSON.parse(opts.body);calls.push(data.model);
  assert.deepEqual(data.messages,request.messages);assert.deepEqual(data.tools,request.tools);
  const status=statuses.shift();if(status instanceof Error)throw status;
  return {ok:status===200,status,json:async()=>success};
 },request,ms);
 return {calls,result};
}
for(const status of [429,500,502,503]){
 const r=await run([status,200]);assert.deepEqual(r.calls,providerModels.slice(0,2));assert.equal(r.result.status,200);
 const all=await run([status,status]);assert.deepEqual(all.calls,providerModels);assert.equal(all.result.status,200);
}
for(const status of [400,401,403,404,408,504]){
 const r=await run([status]);assert.deepEqual(r.calls,[providerModels[0]]);assert.equal(r.result.status,status);
}
for(const status of [500,502,503]){
 const r=await run([status],{V9_RESILIENT_FALLBACK:'false'});assert.deepEqual(r.calls,[providerModels[0]]);assert.equal(r.result.status,status);
}
const quota=await run([429,429],{V9_RESILIENT_FALLBACK:'false'});assert.deepEqual(quota.calls,providerModels);
const disabled=await run([503,503],{MULTI_ENGINE_ENABLED:'false'});assert.deepEqual(disabled.calls,providerModels.slice(0,2));assert.equal(disabled.result.status,503);
const noncompatible=await run([503],{}, {...body,tools:[{type:'browser_search'}]});assert.deepEqual(noncompatible.calls,[providerModels[0]]);
const alreadySmall=await run([503],{}, {...body,model:providerModels[1]});assert.deepEqual(alreadySmall.calls,[providerModels[1]]);
const exhausted=await run([503],{},body,10);assert.deepEqual(exhausted.calls,[providerModels[0]]);assert.equal(exhausted.result.status,503);
await assert.rejects(()=>run([Object.assign(new Error('timeout'),{name:'TimeoutError'})]),/timeout/);
console.log('PASS V9 opt-in: explicit 429/500/502/503, bounded three providers and shared time budget, same input, no retry on authentication, incompatible tools, timeout, or other errors. No live API calls.');
