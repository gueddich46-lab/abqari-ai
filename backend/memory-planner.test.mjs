import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const ui=read('./quran-review-ui.js');
const names=ui.match(/const names='([^']+)'/)[1].split('|');
const counts=JSON.parse(ui.match(/const counts=(\[[^\]]+\])/)[1]);
const normalize=new Function(ui.match(/const normalize=.*?;\n/)[0]+'return normalize')();
const verses=counts.flatMap((n,i)=>Array.from({length:n},(_,j)=>[i+1,j+1,'TEST ONLY']));
const facts=new Function(read('./quran-facts.js')+'\nreturn createQuranFacts')()(names,verses,normalize);
const {parseMemoryPlan:parse,requestMemoryPlan:request}=new Function(read('./memory-planner.js')+'\nreturn {parseMemoryPlan,requestMemoryPlan}')();
let n=0;
for(let i=0;i<114;i++)for(const [q,expected] of [['كم يوجد من آية في سورة '+names[i],counts[i]],['قداش من آية في سورة '+names[i],counts[i]],['ما ترتيب سورة '+names[i],i+1],['كم يبلغ عدد آيات سورة '+names[i],counts[i]],['سورة '+names[i]+' عدد آياتها',counts[i]]]){assert.equal(facts.resolve(q)?.number,expected,q);n++}
for(const q of ['كم يوجد من ايه في القران الكريم','كم يوجد في القرآن الكريم من آية؟','قداش من آية في القرآن','ما مجموع آيات المصحف الشريف']){assert.equal(facts.resolve(q)?.number,6236);n++}
for(const q of ['تفسير سورة الفرقان','كم عدد آيات سورة الفرقان التي تتحدث عن الصبر','ما سرعة الضوء','سورة الفرقان','كم عدد آيات القرآن التي تذكر موسى','هل عدد آيات الفرقان ٧٧']){assert.equal(facts.resolve(q),null,q);n++}
assert.equal(facts.resolve('كم عدد آياتها',25).number,77);
assert.equal(facts.resolve('كم سورة توجد في القرآن').number,114);
assert.equal(parse('{"op":"totalAyahs"}',facts).fact.number,6236);
assert.equal(parse('{"op":"count","surah":"الفرقان"}',facts).fact.number,77);
assert.equal(parse('{"op":"count","surah":"context"}',facts,25).fact.number,77);
assert.deepEqual(parse('{"op":"verse","surah":"الفرقان","ayah":77}',facts),{type:'quran',s:25,a:77});
assert.equal(parse('{"op":"hadith","query":"الصبر"}',facts).query,'الصبر');
for(const raw of ['{"op":"totalAyahs","number":9999}','{"op":"count","surah":"مجهولة"}','{"op":"count","surah":"context"}','{"op":"verse","surah":25,"ayah":78}','{"op":"verse","surah":25,"ayah":"1"}','{"op":"answer","text":"fake"}','{"op":"unsupported"}','not JSON','[]','{"op":"hadith","query":"x"}'])assert.equal(parse(raw,facts),null,raw);
const fake=async(url,opts)=>{const body=JSON.parse(opts.body);assert.equal(body.history.length,0);assert.ok(body.message.includes('السؤال'));return {ok:true,json:async()=>({reply:'{"op":"totalAyahs"}'})}};
assert.equal((await request('ما العدد الإجمالي',facts,null,'https://test.invalid',fake)).fact.number,6236);
await assert.rejects(()=>request('test',facts,null,'https://test.invalid',async()=>({ok:false})));
for(const q of ['كم عدد ابات القرآن الكريم','كم عدد ايات القران الكريم','كم يوجد من ايه في القران الكريم']){assert.equal(facts.resolve(q).number,6236,q);n++}
for(const q of ['ايات القرآن الكريم','آيات المصحف الشريف']){assert.equal(facts.resolve(q).number,6236,q);assert.equal(facts.resolve(q).ambiguous,true);n++}
assert.equal(facts.resolve('كم عدد ابات المنزل'),null);
console.log('PASS: '+n+' local question tests; planner contract, invalid plans rejected; simulated API only.');
