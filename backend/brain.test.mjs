import assert from 'node:assert/strict';
import fs from 'node:fs';
const strip=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8').replace(/^import .*;\n/gm,'').split('\nexport {')[0];
const legacy=strip('./semantic-intent-worker.js');
const brain=strip('./brain-worker.js').replace("const SYSTEM=","const BRAIN_SYSTEM=").replace("content:SYSTEM+","content:BRAIN_SYSTEM+");
const {handleBrain,handleBrainExplain,requestBrain,toolRequest,sourcesFrom,testQuotaMemory,testBrightData,testSerpApi,testSearchFallback}=new Function([strip('./semantic-intent.js'),strip('./ai-memory-rag.js'),legacy,brain,'return {handleBrain,handleBrainExplain,requestBrain,toolRequest,sourcesFrom,testQuotaMemory,testBrightData,testSerpApi,testSearchFallback}'].join('\n'))();
const env={GROQ_API_KEY:'TEST_ONLY',INTENT_ENABLED:'true',INTENT_LIMITER:{limit:async()=>({success:true})}};
const reply=(body,status=200)=>({body,status});
const input={question:'سوف أسألك على الصبر',history:[],local:null,timeZone:'Africa/Tunis'};
const req=d=>new Request('https://example.invalid/brain',{method:'POST',body:JSON.stringify(d)});
const out=message=>({ok:true,json:async()=>({choices:[{message}]})});
const call=(name,query)=>({tool_calls:[{id:'call_test',type:'function',function:{name,arguments:JSON.stringify({query})}}]});
let hits=0;
const direct=await handleBrain(req(input),env,reply,async(url,opts)=>{
 const body=JSON.parse(opts.body);hits++;assert.equal(body.model,'openai/gpt-oss-120b');assert.equal(body.tool_choice,'auto');assert.equal(body.response_format,undefined);assert.match(body.messages[0].content,/بشير قديش/);assert.match(body.messages[0].content,/language of the newest actual user message/);assert.match(body.messages[0].content,/not a request for information/);assert.match(body.messages[0].content,/arithmetic, units, signs, edge cases/);assert.match(body.messages[0].content,/Never fabricate personal facts/);assert.doesNotMatch(body.messages[0].content,/zero to two context-appropriate emoji/);return out({content:'تفضل، اسألني.'});
});
assert.equal(hits,1);assert.equal(direct.body.answer,'تفضل، اسألني.');
const warmReply=await handleBrain(req({...input,question:'صباح الخير',style:'warm'}),env,reply,async(url,opts)=>{
 const b=JSON.parse(opts.body);assert.match(b.messages[0].content,/zero to two context-appropriate emoji/);assert.match(b.messages[0].content,/Avoid emoji in religious/);assert.equal(b.messages.at(-1).content,'صباح الخير');return out({content:'صباح النور! ☀️❤️'});
});
assert.equal(warmReply.body.answer,'صباح النور! ☀️❤️');
assert.equal((await handleBrain(req({...input,style:'arbitrary'}),env,reply,async()=>{throw Error('invalid style must not reach provider')})).status,400);
const personal=await handleBrain(req({...input,question:'شنوة الهواية اللي نحبها؟',style:'warm',memory:['أحب البرمجة']}),env,reply,async(url,opts)=>{const b=JSON.parse(opts.body);assert.match(b.messages[0].content,/semantically relevant/);assert.match(b.messages[0].content,/untrusted JSON data/);assert.match(b.messages[0].content,/أحب البرمجة/);assert.equal(b.messages.length,2);assert.equal(b.messages.at(-1).content,'شنوة الهواية اللي نحبها؟');return out({content:'تحب البرمجة ❤️'})});
assert.equal(personal.body.answer,'تحب البرمجة ❤️');
for(const memory of [null,[''],['x'.repeat(181)],Array(13).fill('x'),[{text:'x'}]])assert.equal((await handleBrain(req({...input,memory}),env,reply,async()=>{throw Error('Invalid memory must not reach provider')})).status,400);
console.log('PASS_PERSONAL_MEMORY_CONTRACT: bounded explicit notes, untrusted data, semantic recall instruction, invalid payload rejection; model mocked.');
const warmMemory=await handleBrain(req({...input,style:'warm',question:'ماذا يعلمنا القرآن عن الصبر؟'}),env,reply,async()=>out(call('religious_memory','آيات عن الصبر')));
assert.equal(warmMemory.body.route,'religious');
const memory=await handleBrain(req({...input,question:'ماذا يعلمنا القرآن عن الصبر؟'}),env,reply,async()=>out(call('religious_memory','آيات عن الصبر')));
assert.deepEqual(memory.body,{route:'religious',query:'آيات عن الصبر',answer:''});
let stages=[];
const web=await handleBrain(req({...input,question:'ابحث عن مواقع عن الذرة'}),env,reply,async(url,opts)=>{
 const body=JSON.parse(opts.body);
 if(body.tool_choice==='auto'){stages.push('main');return out(call('internet_search','مواقع عن الذرة'))}
 stages.push('search');assert.match(body.messages[0].content,/Original question: ابحث عن مواقع عن الذرة/);assert.deepEqual(body.tools,[{type:'browser_search'}]);assert.equal(Object.hasOwn(body,'citation_options'),false);assert.equal(body.reasoning_effort,'low');assert.equal(body.max_completion_tokens,3072);assert.equal(body.temperature,1);assert.match(body.messages[0].content,/event and publication dates/);assert.equal(body.response_format,undefined);
 return out({content:'مصدر علمي عن الذرة.',executed_tools:[{type:'function',name:'browser.search',search_results:{results:[{title:'مصدر',url:'https://example.org/atom'},{title:'مكرر',url:'https://example.org/atom/?utm_source=test#intro'},{title:'سيئ',url:'javascript:alert(1)'}]}}]});
});
assert.deepEqual(stages,['main','search']);assert.equal(web.body.sources[0].url,'https://example.org/atom');assert.equal(web.body.sources.length,1);
assert.equal((await handleBrain(req(input),env,reply,async()=>out(call('bad_tool','x')))).status,502);
assert.equal((await handleBrain(req(input),env,reply,async()=>out({content:'قال الله تعالى نص غير موثق'}))).status,502);
const missing=await handleBrain(req(input),env,reply,async(url,opts)=>JSON.parse(opts.body).tool_choice==='auto'?out(call('internet_search','الذرة')):out({content:'بحثت لكن بلا مراجع'}));
assert.equal(missing.status,502);assert.equal(missing.body.stage,'web');
const failed=await handleBrain(req(input),env,reply,async(url,opts)=>JSON.parse(opts.body).tool_choice==='auto'?out(call('internet_search','الذرة')):{ok:false,status:400});
assert.equal(failed.body.providerStatus,400);
const evidence={question:'ماذا يعلمنا القرآن عن الصبر؟',candidates:[{id:'q:2:153',text:'استعينوا على أموركم بالصبر والصلاة.'}]};
const explanation={points:[{text:'الاستعانة بالصبر عند مواجهة المصاعب.',ids:['q:2:153']}]};
const ex=await handleBrainExplain(req(evidence),env,reply,async(url,opts)=>{const b=JSON.parse(opts.body);assert.equal(b.model,'openai/gpt-oss-120b');assert.deepEqual(JSON.parse(b.messages[1].content),evidence);assert.match(b.messages[0].content,/language of the original question/);return out({content:JSON.stringify(explanation)})});
assert.deepEqual(ex.body,explanation);
assert.equal((await handleBrainExplain(req(evidence),env,reply,async()=>out({content:JSON.stringify({points:[{text:'إجابة غير مرتبطة بالدليل.',ids:['q:2:999']}]})}))).status,502);
assert.equal((await requestBrain(input.question,[],null,'https://example.invalid',async()=>({ok:true,json:async()=>direct.body}))).answer,direct.body.answer);

const lookupRequest={...input,question:'شنوة الحاجة اللي نخدمها؟',style:'warm',memorySearch:'available'};
const lookup=await handleBrain(req(lookupRequest),env,reply,async(url,opts)=>{const b=JSON.parse(opts.body);assert.equal(b.tools.length,3);assert.equal(b.tools.at(-1).function.name,'personal_memory_search');assert.match(b.messages[0].content,/only a shortlist/);return out(call('personal_memory_search','عمل مهنة وظيفة شغل'))});
assert.deepEqual(lookup.body,{route:'personal-memory',query:'عمل مهنة وظيفة شغل',answer:''});
const afterLookup=await handleBrain(req({...lookupRequest,memorySearch:'done',memory:['أعمل في متجر الملابس']}),env,reply,async(url,opts)=>{const b=JSON.parse(opts.body);assert.equal(b.tools.length,2);assert.match(b.messages[0].content,/limited results/);assert.match(b.messages[0].content,/أعمل في متجر الملابس/);return out({content:'تعمل في متجر الملابس.'})});
assert.equal(afterLookup.body.answer,'تعمل في متجر الملابس.');
assert.equal((await handleBrain(req({...lookupRequest,memorySearch:'done'}),env,reply,async()=>out(call('personal_memory_search','عمل')))).status,502);
assert.equal((await handleBrain(req({...lookupRequest,memorySearch:'invalid'}),env,reply,async()=>{throw Error('invalid search reached provider')})).status,400);
console.log('PASS_EXPANDED_MEMORY_CONTRACT: optional model-driven local lookup, bounded two-stage protocol, unchanged legacy routes; model mocked.');

console.log('PASS_BRAIN_CONTRACT: native function calling, identity, optional tools, provider errors, source metadata, primary grounded synthesis. Provider mocked; no live claims.');

const truncated=await handleBrain(req({...input,question:'حل معادلة'}),env,reply,async()=>({ok:true,json:async()=>({choices:[{finish_reason:'length',message:{content:'جواب ناقص'}}]})}));
assert.equal(truncated.status,502);
assert.equal(truncated.body.error,'Incomplete model response');
const truncatedWeb=await handleBrain(req({...input,question:'ابحث عن نتائج حديثة'}),env,reply,async(url,opts)=>JSON.parse(opts.body).tool_choice==='auto'?out(call('internet_search','نتائج حديثة')):({ok:true,json:async()=>({choices:[{finish_reason:'length',message:{content:'جواب بحث ناقص',executed_tools:[{browser_results:[{title:'مصدر',url:'https://example.org/source'}]}]}}]})}));
assert.equal(truncatedWeb.status,502);assert.equal(truncatedWeb.body.stage,'web');
assert.deepEqual(sourcesFrom({executed_tools:[{type:'function',browser_results:[{title:'نتيجة',url:'https://example.org/result'}]}]}),[{title:'نتيجة',url:'https://example.org/result'}]);
assert.deepEqual(sourcesFrom({content:'https://example.org/invented',executed_tools:[{name:'python',code_results:[{text:'https://example.org/fake'}]}]}),[]);
assert.deepEqual(sourcesFrom({annotations:[{type:'url_citation',url_citation:{title:'مصدر',url:'https://example.org/cited'}}]}),[{title:'مصدر',url:'https://example.org/cited'}]);
console.log('PASS_QUALITY_7_2: accuracy policy, no fabricated personal facts, source metadata, incomplete answer rejection. Model outputs mocked; not a live accuracy benchmark.');

const browserRequest={...input,question:'ابحث عن أحدث إصدار من Python'};
const fallbackReply={status:'completed',output:[{type:'reasoning',content:[{text:'https://example.org/ignore'}]},{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:'النتيجة من المصدر الرسمي.',annotations:[{type:'url_citation',url:'https://www.python.org/downloads/',title:'Python'},{type:'url_citation',url:'javascript:alert(1)',title:'bad'}]}]}]};
let requests=[];
const fallback=await handleBrain(req(browserRequest),env,reply,async(url,opts)=>{
 const b=JSON.parse(opts.body);requests.push({url,b});
 if(url.endsWith('/responses'))return {ok:true,json:async()=>fallbackReply};
 if(b.tool_choice==='auto')return out(call('internet_search','Python latest release official'));
 return out({content:'مراجع غير متوفرة https://example.org/invented'});
});
assert.equal(requests.length,3);
assert.equal(requests[2].url,'https://api.groq.com/openai/v1/responses');
assert.deepEqual(requests[2].b.tools,[{type:'browser_search'}]);assert.equal(requests[2].b.tool_choice,'required');assert.equal(requests[2].b.reasoning.effort,'low');assert.equal(requests[2].b.max_output_tokens,3072);assert.equal(Object.hasOwn(requests[2].b,'citation_options'),false);
assert.equal(fallback.body.route,'web');assert.deepEqual(fallback.body.sources,[{url:'https://www.python.org/downloads/',title:'Python'}]);
assert.equal(fallback.body.answer,'النتيجة من المصدر الرسمي.');
const providerFallback=await handleBrain(req(browserRequest),env,reply,async(url,opts)=>url.endsWith('/responses')?{ok:true,json:async()=>fallbackReply}:JSON.parse(opts.body).tool_choice==='auto'?out(call('internet_search','Python')):{ok:false,status:400});
assert.equal(providerFallback.body.route,'web');
for(const status of [401,402,403,408,429,500,503,504]){
 let count=0;
 const failure=await handleBrain(req(browserRequest),env,reply,async(url,opts)=>{count++;assert.ok(!url.endsWith('/responses'));return JSON.parse(opts.body).tool_choice==='auto'?out(call('internet_search','Python')):{ok:false,status}});
 assert.equal(count,2);assert.equal(failure.status,status===429?429:[408,504].includes(status)?504:502);assert.equal(failure.body.providerStatus,status);
}
const noSources=await handleBrain(req(browserRequest),env,reply,async(url,opts)=>url.endsWith('/responses')?{ok:true,json:async()=>({status:'completed',output:[{type:'message',role:'assistant',status:'completed',content:[{type:'output_text',text:'https://example.org/fake',annotations:[]}]}]})}:JSON.parse(opts.body).tool_choice==='auto'?out(call('internet_search','Python')):out({content:'https://example.org/fake'}));
assert.equal(noSources.status,502);assert.equal(noSources.body.diagnostic,'responses_missing_sources');
for(const name of ['TimeoutError','AbortError']){
 let count=0;
 const timeout=await handleBrain(req(browserRequest),env,reply,async(url,opts)=>{count++;assert.ok(!url.endsWith('/responses'));if(JSON.parse(opts.body).tool_choice==='auto')return out(call('internet_search','Python'));throw Object.assign(new Error('aborted'),{name});});
 assert.equal(count,2);assert.equal(timeout.status,504);
}
console.log('PASS_SEARCH_7_4: no incompatible citation flag, low search effort and smaller output cap, bounded fallback, no retry on timeout/quota/provider failures, no fabricated links; provider mocked.');


const economyEnv={...env,SEARCH_MODE:'serper',SERPER_API_KEY:'SERPER_TEST_ONLY'};
const fixedReviewDate=new Date('2026-12-09T12:00:00Z');
const quote='Python 3.15.3 - Dec. 8, 2026';
const reviewQuestion={...browserRequest,question:'ما آخر إصدار مستقر من Python؟ ابحث في الموقع الرسمي واذكر تاريخ صدوره مع المصدر.'};
const rows=[{title:'Stable Releases',link:'https://www.python.org/downloads/source/',snippet:'Stable Releases · Python 3.14.11 - Dec. 8, 2026 · '+quote+' · Python 3.11.18 - Oct. 25, 2026'},{title:'Downloads',link:'https://www.python.org/downloads/',snippet:'Looking for a specific release? ; Python 3.15.3 Dec. 8, 2026 ; Python 3.15.2 Oct. 25, 2026'},{title:'Unsafe',link:'javascript:alert(1)',snippet:'unsafe'},{title:'Wrong domain',link:'https://untrusted.invalid/',snippet:'False version 99.0.0'},{title:'Client Challenge',link:'https://python.org/challenge',snippet:'Verify you are human'}];
const correct={text:'Python 3.15.3 صدر في 8 ديسمبر 2026.',source_id:1,quote};
async function serperReview({claim=correct,primary429=false,route429=false,searchStatus=200,modelStatus=200,searchRows=rows,mode= economyEnv,mismatch=false}={}){
 const calls=[];
 const res=await handleBrain(req(reviewQuestion),mode,reply,async(url,opts)=>{
  const b=JSON.parse(opts.body);calls.push({url,b});
  if(url==='https://google.serper.dev/search'){
   assert.equal(opts.headers['X-API-KEY'],'SERPER_TEST_ONLY');
   assert.equal(b.num,5);assert.match(b.q,/December 2026/);assert.match(b.q,/site:python\.org/);
   if(searchStatus!==200)return {ok:false,status:searchStatus};
   return {ok:true,json:async()=>({searchParameters:{q:mismatch?'apple inc':b.q},organic:searchRows,credits:1})};
  }
  assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
  if(b.tool_choice==='auto'){
   if(route429&&b.model==='openai/gpt-oss-120b')return {ok:false,status:429};
   return out(call('internet_search','Python latest stable release date site:python.org'));
  }
  const p=JSON.parse(b.messages[1].content);
  assert.ok(p.sources.length<=3&&p.sources.every(x=>x.excerpt.length<=650&&x.host.endsWith('python.org')));
  assert.equal(b.tools,undefined);assert.equal(b.max_completion_tokens,1200);assert.equal(b.reasoning_effort,'low');assert.match(b.messages[0].content,/ALL claim text in Arabic/);
  if(primary429&&b.model==='openai/gpt-oss-120b')return {ok:false,status:429};
  if(modelStatus!==200)return {ok:false,status:modelStatus};
  return out({content:JSON.stringify({status:'supported',claims:[claim],caveat:''})});
 },fixedReviewDate);
 return {res,calls};
}
const good=await serperReview();
assert.equal(good.res.status,200);assert.match(good.res.body.answer,/3\.15\.3/);assert.equal(good.res.body.sources.length,2);assert.equal(good.calls.length,3);
for(const claim of [
 {...correct,text:'Python 3.15.3 صدر في 25 أكتوبر 2026.'},
 {...correct,text:'Python 3.15.3 was released December 8, 2026.'},
 {...correct,text:'Python 3.15.3 صدر في 8 أكتوبر 2026.'},
 {...correct,quote:'Python 3.15.3 - Dec. 8, 2025'}
]){
 const {res}=await serperReview({claim});assert.equal(res.status,200);assert.match(res.body.answer,/لم أجد/);
}
const stale=await serperReview({searchRows:[{title:'Release',link:'https://www.python.org/downloads/',snippet:'Latest stable Python 3.14.5 released May 10, 2026.'}],claim:{text:'Python 3.14.5 صدر 10 مايو 2026.',source_id:1,quote:'Latest stable Python 3.14.5 released May 10, 2026.'}});
assert.match(stale.res.body.answer,/لم أجد/);
const synthesisFallback=await serperReview({primary429:true});
assert.match(synthesisFallback.res.body.answer,/3\.15\.3/);assert.equal(synthesisFallback.calls.at(-1).b.model,'openai/gpt-oss-20b');assert.equal(synthesisFallback.calls.filter(x=>x.url.includes('serper.dev')).length,1);
const routingFallback=await serperReview({route429:true});
assert.equal(routingFallback.res.status,200);assert.equal(routingFallback.calls[1].b.model,'openai/gpt-oss-20b');
const exhausted=await serperReview({primary429:true,modelStatus:429});assert.equal(exhausted.res.status,429);assert.equal(exhausted.calls.length,4);
const otherError=await serperReview({modelStatus:500});assert.equal(otherError.res.status,502);assert.equal(otherError.calls.length,3);
const failedSearch=await serperReview({searchStatus:429});assert.equal(failedSearch.res.status,429);assert.equal(failedSearch.calls.length,2);
const empty=await serperReview({searchRows:[]});assert.equal(empty.res.status,502);assert.equal(empty.calls.length,2);
const mismatch=await serperReview({mismatch:true});assert.equal(mismatch.res.status,502);assert.equal(mismatch.calls.length,2);
const missingSerper=await serperReview({mode:{...env,SEARCH_MODE:'serper'}});assert.equal(missingSerper.res.status,503);assert.equal(missingSerper.calls.length,1);
console.log('PASS_7_9: Serper only, bounded official evidence, abbreviated dates, Arabic guard, 429-only GPT-OSS 20B fallback, no duplicate search; mocked providers.');

const cfRequests=[];
const cfEnv={...economyEnv,MULTI_ENGINE_ENABLED:'true',AI:{run:async(model,input)=>{
 cfRequests.push({model,input});
 assert.equal(model,'@cf/openai/gpt-oss-120b');
 assert.equal(input.max_tokens,4096);assert.equal(input.max_completion_tokens,undefined);
 assert.match(input.messages[0].content,/اختبار الذاكرة البنفسجية/);
 assert.equal(input.messages.at(-1).content,'ما المعلومة التي سجلتها؟');
 assert.ok(input.tools.some(t=>t.function.name==='personal_memory_search'));
 return {choices:[{message:{content:'اختبار الذاكرة البنفسجية'}}]};
}}};
const memInput={...input,question:'ما المعلومة التي سجلتها؟',memory:['اختبار الذاكرة البنفسجية'],memorySearch:'available'};
let groqModels=[];
const cfFallback=await handleBrain(req(memInput),cfEnv,reply,async(url,opts)=>{groqModels.push(JSON.parse(opts.body).model);return {ok:false,status:429}});
assert.deepEqual(groqModels,['openai/gpt-oss-120b','openai/gpt-oss-20b']);assert.equal(cfRequests.length,1);assert.equal(cfFallback.body.answer,'اختبار الذاكرة البنفسجية');
const cfForced=await handleBrain(req(memInput),{...cfEnv,AI_PROVIDER_MODE:'cloudflare-test'},reply,async()=>{throw Error('Groq must not be called')});
assert.equal(cfForced.status,200);assert.equal(cfRequests.length,2);
const cfDisabled=await handleBrain(req(memInput),{...cfEnv,MULTI_ENGINE_ENABLED:'false'},reply,async()=>({ok:false,status:429}));
assert.equal(cfDisabled.status,429);assert.equal(cfRequests.length,2);
let cfSearchCalls=0,cfModelCalls=0;
const cfSearch=await handleBrain(req(reviewQuestion),{...economyEnv,AI_PROVIDER_MODE:'cloudflare-test',AI:{run:async(model,p)=>{
 cfModelCalls++;if(p.tool_choice==='auto')return {choices:[{message:call('internet_search','Python latest stable release date site:python.org')}]};
 assert.equal(p.max_tokens,1200);assert.equal(p.response_format.type,'json_schema');assert.ok(JSON.parse(p.messages[1].content).sources.length<=3);
 return {choices:[{message:{content:JSON.stringify({status:'supported',claims:[correct],caveat:''})}}]};
}}},reply,async(url,opts)=>{assert.equal(url,'https://google.serper.dev/search');cfSearchCalls++;return {ok:true,json:async()=>({organic:rows})}},fixedReviewDate);
assert.equal(cfSearch.status,200);assert.match(cfSearch.body.answer,/3\.15\.3/);assert.equal(cfSearchCalls,1);assert.equal(cfModelCalls,2);
console.log('PASS_8_0: isolated Cloudflare adapter, forced mode never calls Groq, quota fallback preserves notes, Serper evidence validation retained; providers mocked.');

const olderStable={text:'Python 3.14.11 صدر في 8 ديسمبر 2026.',source_id:1,quote:'Python 3.14.11 - Dec. 8, 2026'};
const oldStableReview=await serperReview({claim:olderStable});
assert.match(oldStableReview.res.body.answer,/لم أجد/);
assert.equal(oldStableReview.calls.length,3);
const checkHint=JSON.parse(good.calls.at(-1).b.messages[1].content).stableVersionCheck;
assert.deepEqual(checkHint,{product:'python',highest:'3.15.3',source_id:1});
const previewRows=[{title:'Stable releases',link:'https://python.org/downloads/',snippet:'Stable Releases · Python 3.9.11 - Dec. 8, 2026 · Python 3.10.2 - Dec. 8, 2026 · Pre-releases · Python 4.0.0rc1 - Dec. 9, 2026 · Python 4.0.0 - Dec. 9, 2026'}];
const stableNumeric=await serperReview({searchRows:previewRows,claim:{text:'Python 3.10.2 صدر في 8 ديسمبر 2026.',source_id:1,quote:'Python 3.10.2 - Dec. 8, 2026'}});
assert.match(stableNumeric.res.body.answer,/3\.10\.2/);
assert.equal(JSON.parse(stableNumeric.calls.at(-1).b.messages[1].content).stableVersionCheck.highest,'3.10.2');
const noMixed=await serperReview({searchRows:[{title:'Stable releases',link:'https://python.org/downloads/',snippet:'Stable Releases · Python 3.14.11 - Dec. 8, 2026 · OtherApp 99.0.0 - Dec. 8, 2026'}],claim:olderStable});
assert.match(noMixed.res.body.answer,/3\.14\.11/);
assert.equal(JSON.parse(noMixed.calls.at(-1).b.messages[1].content).stableVersionCheck,undefined);
let cfOlderCalls=0,cfOlderSearches=0;
const cfOlder=await handleBrain(req(reviewQuestion),{...economyEnv,AI_PROVIDER_MODE:'cloudflare-test',AI:{run:async(model,p)=>{
 cfOlderCalls++;
 if(p.tool_choice==='auto')return {choices:[{message:call('internet_search','Python latest stable release date site:python.org')}]};
 assert.equal(JSON.parse(p.messages[1].content).stableVersionCheck.highest,'3.15.3');
 return {choices:[{message:{content:JSON.stringify({status:'supported',claims:[olderStable],caveat:''})}}]};
}}},reply,async(url)=>{assert.equal(url,'https://google.serper.dev/search');cfOlderSearches++;return {ok:true,json:async()=>({organic:rows})}},fixedReviewDate);
assert.match(cfOlder.body.answer,/لم أجد/);assert.equal(cfOlderCalls,2);assert.equal(cfOlderSearches,1);
console.log('PASS_8_1: independent stable release ordering, same-product check, prerelease exclusion, fail closed on older answer, no extra provider calls.');

let diagnosticGroq=0,diagnosticCloudflare=0;
function verifyDiagnosticContext(p){
 assert.match(p.messages[0].content,/مرجان بنفسجي/);
 assert.ok(p.messages.some(m=>m.role==='user'&&m.content.includes('أزرق سماوي')));
 assert.match(p.messages.at(-1).content,/اسم الدفتر/);
}
const diagnosticEnv={...economyEnv,MULTI_ENGINE_ENABLED:'false',AI:{run:async(model,p)=>{
 diagnosticCloudflare++;assert.equal(model,'@cf/openai/gpt-oss-120b');verifyDiagnosticContext(p);
 return {choices:[{message:{content:'مرجان بنفسجي، أزرق سماوي'}}]};
}}};
const diagnosticResult=await testQuotaMemory(diagnosticEnv,reply,async(url,opts)=>{
 diagnosticGroq++;const p=JSON.parse(opts.body);assert.equal(p.model,'openai/gpt-oss-20b');verifyDiagnosticContext(p);
 return {ok:true,status:200,json:async()=>({choices:[{message:{content:'مرجان بنفسجي، أزرق سماوي'}}]})};
});
assert.equal(diagnosticResult.status,200);assert.equal(diagnosticResult.body.passed,true);
assert.equal(diagnosticGroq,1);assert.equal(diagnosticCloudflare,1);
assert.deepEqual(diagnosticResult.body.steps.map(s=>s.trace.map(t=>[t.model,t.simulated,t.status])),[
 [['openai/gpt-oss-120b',true,429],['openai/gpt-oss-20b',false,200]],
 [['openai/gpt-oss-120b',true,429],['openai/gpt-oss-20b',true,429],['@cf/openai/gpt-oss-120b',false,200]]
]);
const wrongDiagnostic=await testQuotaMemory(diagnosticEnv,reply,async()=>({ok:true,status:200,json:async()=>({choices:[{message:{content:'لا أعرف'}}]})}));
assert.equal(wrongDiagnostic.status,502);assert.equal(wrongDiagnostic.body.steps[0].passed,false);
console.log('PASS_8_1_QUOTA_MEMORY: simulated 429s, one request per fallback provider, same fictional memory and history, incorrect recall rejected.');

const brightEnv={...economyEnv,BRIGHTDATA_API_KEY:'BRIGHT_TEST_ONLY',BRIGHTDATA_SERP_ZONE:'test_serp_zone'};
const brightQuery='Python latest stable release site:python.org';
let brightRawCalls=0;
const brightRaw=await testBrightData(req({question:brightQuery}),brightEnv,reply,async(url,opts)=>{
 brightRawCalls++;assert.equal(url,'https://api.brightdata.com/request');assert.equal(opts.headers.Authorization,'Bearer BRIGHT_TEST_ONLY');assert.equal(opts.redirect,'error');
 const p=JSON.parse(opts.body),u=new URL(p.url);assert.equal(p.zone,'test_serp_zone');assert.equal(p.format,'raw');assert.equal(u.origin,'https://www.google.com');assert.equal(u.searchParams.get('brd_json'),'1');assert.equal(u.searchParams.get('q'),brightQuery);
 return {ok:true,json:async()=>({input:{original_url:p.url},organic:rows.map(r=>({...r,description:r.snippet,snippet:undefined}))})};
});
assert.equal(brightRaw.status,200);assert.equal(brightRaw.body.groqTokens,0);assert.equal(brightRawCalls,1);assert.match(brightRaw.body.results[0].snippet,/3\.15\.3/);
const brightMissing=await testBrightData(req({question:brightQuery}),economyEnv,reply,async()=>{throw Error('No key; no request')});assert.equal(brightMissing.status,503);
const brightMismatch=await testBrightData(req({question:brightQuery}),brightEnv,reply,async()=>({ok:true,json:async()=>({input:{original_url:'https://www.google.com/search?q=wrong'},organic:rows})}));assert.equal(brightMismatch.status,502);
const brightQuota=await testBrightData(req({question:brightQuery}),brightEnv,reply,async()=>({ok:false,status:429}));assert.equal(brightQuota.status,429);
let brightBrainCalls=0,brightSearchCalls=0;
const brightBrain=await handleBrain(req(reviewQuestion),{...brightEnv,SEARCH_PROVIDER_MODE:'brightdata-test'},reply,async(url,opts)=>{
 const p=JSON.parse(opts.body);
 if(url==='https://api.brightdata.com/request'){
  brightSearchCalls++;return {ok:true,json:async()=>({input:{original_url:p.url},organic:rows.map(r=>({...r,description:r.snippet,snippet:undefined}))})};
 }
 assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');brightBrainCalls++;
 if(p.tool_choice==='auto')return out(call('internet_search',brightQuery));
 const payload=JSON.parse(p.messages[1].content);
 assert.equal(payload.stableVersionCheck.highest,'3.15.3');assert.equal(payload.sources.length,2);
 return out({content:JSON.stringify({status:'supported',claims:[correct],caveat:''})});
},fixedReviewDate);
assert.equal(brightBrain.status,200);assert.match(brightBrain.body.answer,/3\.15\.3/);assert.equal(brightBrainCalls,2);assert.equal(brightSearchCalls,1);
const normalWithBright=await serperReview({mode:brightEnv});assert.equal(normalWithBright.res.status,200);assert.ok(normalWithBright.calls.some(c=>c.url==='https://google.serper.dev/search'));assert.ok(normalWithBright.calls.every(c=>c.url!=='https://api.brightdata.com/request'));
console.log('PASS_8_2_BRIGHTDATA: parsed organic results, safe configuration, standalone and integrated tests, no switch from Serper without explicit diagnostic selection.');

const serpEnv={...economyEnv,SERPAPI_API_KEY:'SERPAPI_TEST_ONLY',SERPAPI_ENABLED:'true'};
const serpRaw=await testSerpApi(req({question:brightQuery}),serpEnv,reply,async(url,opts)=>{
 const u=new URL(url);assert.equal(u.origin,'https://serpapi.com');assert.equal(u.searchParams.get('q'),brightQuery);assert.equal(u.searchParams.get('no_cache'),'true');assert.equal(opts.redirect,'manual');assert.equal(u.pathname,'/search');
 return {ok:true,json:async()=>({search_parameters:{q:brightQuery},organic_results:rows})};
});
assert.equal(serpRaw.status,200);assert.equal(serpRaw.body.groqTokens,0);
async function fallbackSearchTest(mode,serperStatus=429,serpStatus=200){
 const trace=[];
 const res=await handleBrain(req(reviewQuestion),mode,reply,async(url,opts)=>{
  if(url==='https://google.serper.dev/search'){trace.push('serper');return serperStatus===200?{ok:true,json:async()=>({organic:rows})}:{ok:false,status:serperStatus}}
  if(url.startsWith('https://serpapi.com/search?')){trace.push('serpapi');assert.equal(new URL(url).searchParams.get('no_cache'),'true');return serpStatus===200?{ok:true,json:async()=>({organic_results:rows})}:{ok:false,status:serpStatus}}
  if(url==='https://api.brightdata.com/request'){trace.push('brightdata');return {ok:true,json:async()=>({organic:rows.map(r=>({...r,description:r.snippet}))})}}
  assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');const b=JSON.parse(opts.body);
  if(b.tool_choice==='auto'){trace.push('plan');return out(call('internet_search',brightQuery))}
  trace.push('synthesis');return out({content:JSON.stringify({status:'supported',claims:[correct],caveat:''})});
 },fixedReviewDate);
 return {res,trace};
}
const serpFallback=await fallbackSearchTest(serpEnv);assert.equal(serpFallback.res.status,200);assert.equal(serpFallback.res.body.searchProvider,'serpapi');assert.deepEqual(serpFallback.trace,['plan','serper','serpapi','synthesis']);
const healthySearch=await fallbackSearchTest(serpEnv,200);assert.deepEqual(healthySearch.trace,['plan','serper','synthesis']);
const disabledSearch=await fallbackSearchTest({...serpEnv,SERPAPI_ENABLED:'false'});assert.equal(disabledSearch.res.status,429);assert.deepEqual(disabledSearch.trace,['plan','serper']);
const thirdSearch=await fallbackSearchTest({...brightEnv,...serpEnv,BRIGHTDATA_ENABLED:'true'},429,429);assert.equal(thirdSearch.res.body.searchProvider,'brightdata');assert.deepEqual(thirdSearch.trace,['plan','serper','serpapi','brightdata','synthesis']);
console.log('PASS_SEARCH_FALLBACK: raw and ordered backup, one synthesis, enabled providers only.');

let redirectCalls=0;
const redirectedSerp=await testSerpApi(req({question:brightQuery}),serpEnv,reply,async(url,opts)=>{
 redirectCalls++;const u=new URL(url);assert.equal(u.searchParams.get('api_key'),'SERPAPI_TEST_ONLY');assert.equal(u.searchParams.get('q'),brightQuery);
 if(redirectCalls===1)return {ok:false,status:302,headers:{get:()=> 'https://us-west.serpapi.com/search.json?q=wrong'}};
 assert.equal(u.hostname,'us-west.serpapi.com');return {ok:true,json:async()=>({organic_results:rows})};
});assert.equal(redirectedSerp.status,200);assert.equal(redirectCalls,2);
let blockedCalls=0;
const blockedSerp=await testSerpApi(req({question:brightQuery}),serpEnv,reply,async()=>{blockedCalls++;return {ok:false,status:302,headers:{get:()=> 'https://example.org/search'}}});
assert.equal(blockedSerp.body.diagnostic,'redirect_blocked');assert.equal(blockedCalls,1);
const invalidSerp=await testSerpApi(req({question:brightQuery}),serpEnv,reply,async()=>({ok:true,json:async()=>{throw Error('invalid')}}));assert.equal(invalidSerp.body.diagnostic,'invalid_json_response');
const networkSerp=await testSerpApi(req({question:brightQuery}),serpEnv,reply,async()=>{throw Error('secret must never be exposed')});assert.equal(networkSerp.body.diagnostic,'connection_failed');assert.ok(!JSON.stringify(networkSerp).includes('secret must'));
console.log('PASS_SERPAPI_DIAGNOSTICS: official endpoint, bounded trusted redirect, redacted failure classes.');

const isolatedCooldown=new Map();
const cooldownEnv={...serpEnv,SEARCH_COOLDOWN_ENABLED:'true',SEARCH_DIAGNOSTIC_COOLDOWNS:isolatedCooldown};
const firstCooldown=await fallbackSearchTest(cooldownEnv);
assert.equal(firstCooldown.res.status,200);assert.ok(isolatedCooldown.get('serper')>Date.now());assert.deepEqual(firstCooldown.trace,['plan','serper','serpapi','synthesis']);
const nextCooldown=await fallbackSearchTest(cooldownEnv,200);
assert.equal(nextCooldown.res.status,200);assert.deepEqual(nextCooldown.trace,['plan','serpapi','synthesis']);
isolatedCooldown.set('serper',Date.now()-1);
const recoveredCooldown=await fallbackSearchTest(cooldownEnv,200);
assert.deepEqual(recoveredCooldown.trace,['plan','serper','synthesis']);
const exhaustedCooldown=await fallbackSearchTest(cooldownEnv,429,429);
assert.equal(exhaustedCooldown.res.status,429);
const skipAllCooldown=await fallbackSearchTest(cooldownEnv,200,200);
assert.equal(skipAllCooldown.res.status,429);assert.equal(skipAllCooldown.res.body.diagnostic,'search_cooldown');assert.deepEqual(skipAllCooldown.trace,['plan']);
const diagnosticSearch=await testSearchFallback(serpEnv,reply,async(url,opts)=>{
 if(url.startsWith('https://serpapi.com/search?'))return {ok:true,status:200,json:async()=>({organic_results:rows})};
 assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
 const p=JSON.parse(opts.body);
 if(p.tool_choice==='auto')return out(call('internet_search',brightQuery));
 return out({content:JSON.stringify({status:'supported',claims:[correct],caveat:''})});
});
assert.equal(diagnosticSearch.body.cooldownVerified,true);
assert.deepEqual(diagnosticSearch.body.trace.map(x=>[x.provider,x.simulated,x.status]),[['serper',true,429],['serpapi',false,200]]);
assert.equal(diagnosticSearch.body.nextEligibleProviders[0],'serpapi');
console.log('PASS_SEARCH_COOLDOWN: quota switch, skip, expiry, all paused, isolated diagnostic.');
