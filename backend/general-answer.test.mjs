import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const {requestGeneralAnswer:ask}=new Function(read('./context-guard.js')+'\n'+read('./general-answer.js')+'\nreturn {requestGeneralAnswer}')();
let calls=0;
const stub=(...answers)=>async(url,opts)=>{const data=JSON.parse(opts.body);assert.ok(data.message.length<=2000);calls++;return {ok:true,json:async()=>({reply:answers.shift()})}};
const url='https://example.invalid';
assert.equal((await ask('ما هي الذرة',[],url,stub('حجم الذرة صغير'))).reply,'حجم الذرة صغير');
calls=0;
const repaired=await ask('من انت',[],url,stub('لا أقدم فتوى','أنا مساعد ذكي'));
assert.equal(repaired.reply,'أنا مساعد ذكي');assert.equal(repaired.attempts,2);assert.equal(calls,2);
calls=0;
assert.deepEqual(await ask('كيف يعمل الحاسوب',[],url,stub('قال رسول الله','﴿نص﴾')),{status:'unverified'});assert.equal(calls,2);
calls=0;
assert.deepEqual(await ask('اكتب آية من القرآن',[],url,stub('unused')),{status:'protected'});assert.equal(calls,0);
await assert.rejects(()=>ask('سؤال',[],url,async()=>({ok:false,status:429})));
await assert.rejects(()=>ask('أ'.repeat(2200),[],url,stub('unused')));
console.log('PASS: unified general answer, bounded retry, no blocked text leaked, network and length errors.');

const longHistory=Array.from({length:14},(_,i)=>({role:i%2?'assistant':'user',content:'نص علمي '.repeat(300)}));
await ask('اشرح الفكرة',longHistory,url,async(_,opts)=>{assert.ok(new TextEncoder().encode(opts.body).length<=11500);const body=JSON.parse(opts.body);assert.equal(body.history.length%2,0);assert.ok(body.history.every(x=>x.content.length<=2000));assert.ok(body.history.length<10);return {ok:true,json:async()=>({reply:'شرح علمي'})}});
console.log('PASS: long Arabic conversation respects server byte budget and retains complete pairs.');

const contextHistory=[{role:'user',content:'من هو مؤسس فيسبوك؟'},{role:'assistant',content:'مارك زوكربيرغ.'}];
const contextCalls=[];
const contextResult=await ask('متى ولد؟',contextHistory,url,async(_,opts)=>{
 const body=JSON.parse(opts.body);contextCalls.push(body);
 assert.deepEqual(body.history,contextHistory);
 assert.ok(body.message.includes('سياق الحوار'));
 return {ok:true,json:async()=>({reply:contextCalls.length===1?'قال رسول الله':'ولد مارك زوكربيرغ في 14 مايو 1984.'})};
});
assert.equal(contextResult.attempts,2);
assert.match(contextResult.reply,/14 مايو 1984/);
assert.ok(contextCalls[0].message.includes('لا تبدأ الإجابة بتعريف نفسك'));
console.log('PASS: preserve conversational context on retry and discourage unsolicited identity.');
