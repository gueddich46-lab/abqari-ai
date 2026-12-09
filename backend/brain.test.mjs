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
 const body=JSON.parse(opts.body);hits++;assert.equal(body.model,'openai/gpt-oss-120b');assert.equal(body.tool_choice,'auto');assert.equal(body.response_format,undefined);assert.match(body.messages[0].content,/بشير قديش/);assert.match(body.messages[0].content,/language of the newest actual user message/);assert.match(body.messages[0].content,/not a request for information/);assert.doesNotMatch(body.messages[0].content,/zero to two context-appropriate emoji/);return out({content:'تفضل، اسألني.'});
});
assert.equal(hits,1);assert.equal(direct.body.answer,'تفضل، اسألني.');
const warmReply=await handleBrain(req({...input,question:'صباح الخير',style:'warm'}),env,reply,async(url,opts)=>{
 const b=JSON.parse(opts.body);assert.match(b.messages[0].content,/zero to two context-appropriate emoji/);assert.match(b.messages[0].content,/Avoid emoji in religious/);assert.equal(b.messages.at(-1).content,'صباح الخير');return out({content:'صباح النور! ☀️❤️'});
});
assert.equal(warmReply.body.answer,'صباح النور! ☀️❤️');
assert.equal((await handleBrain(req({...input,style:'arbitrary'}),env,reply,async()=>{throw Error('invalid style must not reach provider')})).status,400);
const warmMemory=await handleBrain(req({...input,style:'warm',question:'ماذا يعلمنا القرآن عن الصبر؟'}),env,reply,async()=>out(call('religious_memory','آيات عن الصبر')));
assert.equal(warmMemory.body.route,'religious');
const memory=await handleBrain(req({...input,question:'ماذا يعلمنا القرآن عن الصبر؟'}),env,reply,async()=>out(call('religious_memory','آيات عن الصبر')));
assert.deepEqual(memory.body,{route:'religious',query:'آيات عن الصبر',answer:''});
let stages=[];
const web=await handleBrain(req({...input,question:'ابحث عن مواقع عن الذرة'}),env,reply,async(url,opts)=>{
 const body=JSON.parse(opts.body);
 if(body.tool_choice==='auto'){stages.push('main');return out(call('internet_search','مواقع عن الذرة'))}
 stages.push('search');assert.match(body.messages[0].content,/Original question: ابحث عن مواقع عن الذرة/);assert.deepEqual(body.tools,[{type:'browser_search'}]);assert.equal(body.response_format,undefined);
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
console.log('PASS_BRAIN_CONTRACT: native function calling, identity, optional tools, provider errors, source metadata, primary grounded synthesis. Provider mocked; no live claims.');
