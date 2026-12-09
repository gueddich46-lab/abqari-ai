import assert from 'node:assert/strict';
import fs from 'node:fs';
const strip=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8').replace(/^import .*;\n/gm,'').split('\nexport {')[0];
const legacy=strip('./semantic-intent-worker.js');
const brain=strip('./brain-worker.js').replace("const SYSTEM=","const BRAIN_SYSTEM=").replace("content:SYSTEM+","content:BRAIN_SYSTEM+");
const {handleBrain,handleBrainExplain,requestBrain,toolRequest,sourcesFrom}=new Function([strip('./semantic-intent.js'),strip('./ai-memory-rag.js'),legacy,brain,'return {handleBrain,handleBrainExplain,requestBrain,toolRequest,sourcesFrom}'].join('\n'))();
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

const economyEnv={...env,SEARCH_MODE:'tavily',TAVILY_API_KEY:'TAVILY_TEST_ONLY'};
let economyCalls=[];
const fixedReviewDate=new Date('2026-12-09T12:00:00Z');
const economy=await handleBrain(req(browserRequest),economyEnv,reply,async(url,opts)=>{
 economyCalls.push(url);const b=JSON.parse(opts.body);
 if(url==='https://api.tavily.com/search'){
  assert.equal(opts.headers.Authorization,'Bearer TAVILY_TEST_ONLY');
  assert.equal(b.search_depth,'basic');assert.equal(b.max_results,5);assert.match(b.query,/latest current information official source/);assert.equal(b.max_age_hours,24);assert.equal(b.start_date,'2026-09-10');assert.equal(b.include_published_date,true);assert.equal(b.auto_parameters,false);assert.equal(b.include_raw_content,false);assert.equal(b.include_answer,false);
  return {ok:true,json:async()=>({results:[{url:'https://www.python.org/downloads/',title:'Python',content:'Latest stable version 9.8.7 released December 8, 2026. '+'a'.repeat(10000)},{url:'javascript:alert(1)',title:'unsafe',content:'bad'},{url:'https://docs.python.org/3/',title:'Docs',content:'Release details'}]})};
 }
 assert.equal(url,'https://api.groq.com/openai/v1/chat/completions');
 if(b.tool_choice==='auto')return out(call('internet_search','Python latest release'));
 assert.equal(b.tools,undefined);assert.equal(b.tool_choice,undefined);assert.equal(b.reasoning_effort,'low');assert.equal(b.max_completion_tokens,1200);
 const p=JSON.parse(b.messages[1].content);assert.equal(p.sources.length,2);assert.equal(p.sources[0].excerpt.length,650);assert.equal(p.sources[1].host,'docs.python.org');
 assert.equal(b.response_format.json_schema.strict,true);return out({content:JSON.stringify({status:'supported',claims:[{text:'الإصدار 9.8.7 صدر 8 ديسمبر 2026.',source_id:1,quote:'Latest stable version 9.8.7 released December 8, 2026.'}],caveat:''})});
},fixedReviewDate);
assert.equal(economy.status,200);assert.deepEqual(economyCalls,['https://api.groq.com/openai/v1/chat/completions','https://api.tavily.com/search','https://api.groq.com/openai/v1/chat/completions']);assert.equal(economy.body.sources.length,2);
let failedCalls=0;
const noFallback=await handleBrain(req(browserRequest),economyEnv,reply,async(url,opts)=>{failedCalls++;if(url==='https://api.tavily.com/search')return {ok:false,status:429};assert.equal(JSON.parse(opts.body).tool_choice,'auto');return out(call('internet_search','Python'))});
assert.equal(noFallback.status,429);assert.equal(failedCalls,2);
const noKey=await handleBrain(req(browserRequest),{...env,SEARCH_MODE:'tavily'},reply,async(url,opts)=>{assert.equal(JSON.parse(opts.body).tool_choice,'auto');return out(call('internet_search','Python'))});
assert.equal(noKey.status,503);
const noEvidence=await handleBrain(req(browserRequest),economyEnv,reply,async(url,opts)=>url==='https://api.tavily.com/search'?{ok:true,json:async()=>({results:[]})}:out(call('internet_search','Python')));
assert.equal(noEvidence.status,502);
console.log('PASS_ECONOMY_7_5: bounded evidence, one Tavily basic search, no built-in browser fallback, no successful result without sources; mocked providers.');

assert.match(economy.body.answer,/9\.8\.7/);
const mismatched=async(claim)=>handleBrain(req(browserRequest),economyEnv,reply,async(url,opts)=>{
 if(url==='https://api.tavily.com/search')return {ok:true,json:async()=>({results:[{url:'https://example.org/latest',title:'Release',content:'Latest stable version 9.8.7 released December 8, 2026.'},{url:'https://example.org/old',title:'Old release',content:'Version 9.0.0 released October 7, 2025.'}]})};
 const b=JSON.parse(opts.body);if(b.tool_choice==='auto')return out(call('internet_search','latest release'));
 return out({content:JSON.stringify({status:'supported',claims:[claim],caveat:''})});
},fixedReviewDate);
for(const claim of [
 {text:'الإصدار 9.8.7 صدر 7 أكتوبر 2025.',source_id:1,quote:'Latest stable version 9.8.7 released December 8, 2026.'},
 {text:'الإصدار 9.8.7 صدر 8 أكتوبر 2026.',source_id:1,quote:'Latest stable version 9.8.7 released December 8, 2026.'},
 {text:'الإصدار 9.8.7 صدر 7 أكتوبر 2025.',source_id:2,quote:'Version 9.0.0 released October 7, 2025.'},
 {text:'الإصدار 9.8.7 صدر 7 أكتوبر 2025.',source_id:1,quote:'Latest stable version 9.8.7 released October 7, 2025.'}
]){
 const result=await mismatched(claim);assert.equal(result.status,200);assert.match(result.body.answer,/لم أجد/);assert.doesNotMatch(result.body.answer,/9\.8\.7/);
}
console.log('PASS_7_6: freshness query, structured evidence, literal quote and numerical/month verification, mismatched dates rejected, no extra model calls.');

const staleQuote='Latest stable version 9.1.0 released May 10, 2026.';
const freshQuote='Latest stable version 9.8.7 released December 8, 2026.';
async function freshnessMock(quote,claimText,published){
 let count=0;
 const res=await handleBrain(req({...browserRequest,question:'ما آخر إصدار مستقر من Python من الموقع الرسمي python.org؟'}),economyEnv,reply,async(url,opts)=>{
 count++;const b=JSON.parse(opts.body);
 if(url==='https://api.tavily.com/extract')return {ok:false,status:503};
 if(url==='https://api.tavily.com/search'){
  assert.deepEqual(b.include_domains,['python.org']);assert.equal(b.include_domains_mode,'restrict');assert.equal(b.max_age_hours,24);
  return {ok:true,json:async()=>({results:[{url:'https://unrelated.example/stale',title:'Unrelated',content:'Not official'},{url:'https://www.python.org/downloads/',title:'Python',content:quote,published_date:published}]})};
 }
 if(b.tool_choice==='auto')return out(call('internet_search','Python latest release site:python.org'));
 assert.equal(JSON.parse(b.messages[1].content).sources.length,1);assert.match(b.messages[0].content,/ALL claim text must be written in Arabic/);
 return out({content:JSON.stringify({status:'supported',claims:[{text:claimText,source_id:1,quote}],caveat:''})});
 },fixedReviewDate);
 assert.ok(count<=4);return res;
}
assert.match((await freshnessMock(staleQuote,'الإصدار 9.1.0 صدر 10 مايو 2026.','2026-12-09')).body.answer,/لم أجد/);
assert.match((await freshnessMock(freshQuote,'The latest release is 9.8.7, released December 8, 2026.','2026-12-08')).body.answer,/لم أجد/);
assert.match((await freshnessMock(freshQuote,'الإصدار 9.8.7 صدر 8 ديسمبر 2026.','2026-12-08')).body.answer,/9\.8\.7/);
console.log('PASS_7_7: bounded fresh search, official domain restriction, stale event and wrong-language rejection.');

let extractCalls=0,modelCalls=0;
const extractedQuote='Latest stable version 9.8.7 released December 8, 2026.';
const extractionReview=await handleBrain(req({...browserRequest,question:'ما آخر إصدار مستقر من البرنامج من الموقع الرسمي https://example.org/downloads/؟'}),economyEnv,reply,async(url,opts)=>{
 const b=JSON.parse(opts.body);
 if(url==='https://api.tavily.com/search')return {ok:true,json:async()=>({results:[{url:'https://example.org/downloads/release/old',title:'Old version',content:'Version 9.1.0 released May 10, 2026.'}]})};
 if(url==='https://api.tavily.com/extract'){
  extractCalls++;assert.ok(b.urls.includes('https://example.org/downloads/'));assert.ok(b.urls.length<=2);assert.equal(b.extract_depth,'basic');assert.equal(b.chunks_per_source,2);
  return {ok:true,json:async()=>({results:[{url:'https://example.org/downloads/',raw_content:'Official downloads. '+extractedQuote+' '+('padding '.repeat(1500))},{url:'https://untrusted.invalid/',raw_content:'False source'}]})};
 }
 modelCalls++;
 if(b.tool_choice==='auto')return out(call('internet_search','latest release site:example.org https://example.org/downloads/'));
 const payload=JSON.parse(b.messages[1].content);assert.ok(payload.sources.length<=3);assert.ok(payload.sources.every(e=>e.excerpt.length<=650));assert.equal(payload.sources[0].extracted,true);assert.match(payload.sources[0].excerpt,/9\.8\.7/);
 return out({content:JSON.stringify({status:'supported',claims:[{text:'الإصدار 9.8.7 صدر 8 ديسمبر 2026.',source_id:1,quote:extractedQuote}],caveat:''})});
},fixedReviewDate);
assert.equal(extractCalls,1);assert.equal(modelCalls,2);assert.equal(extractionReview.status,200);assert.match(extractionReview.body.answer,/9\.8\.7/);assert.equal(extractionReview.body.sources[0].url,'https://example.org/downloads/');
console.log('PASS_7_8: direct bounded official extraction, off-domain rejection and unchanged model call count.');
