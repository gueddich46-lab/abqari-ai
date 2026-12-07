import assert from 'node:assert/strict';
import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const ui=read('./quran-review-ui.js');
const names=ui.match(/const names='([^']+)'/)[1].split('|'),counts=JSON.parse(ui.match(/const counts=(\[[^\]]+\])/)[1]);
const normal=new Function(ui.match(/const normalize=.*?;\n/)[0]+'return normalize')();
const facts=new Function(read('./quran-facts.js')+'\nreturn createQuranFacts')()(names,counts.flatMap((n,i)=>Array.from({length:n},(_,j)=>[i+1,j+1,'TEST'])),normal);
const norm=s=>normal(s).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const raw=JSON.parse(fs.readFileSync('tafsir-review/tafsir.json','utf8'));
const build=new Function(read('./tafsir-memory.js')+'\nreturn createTafsirMemory')();
const mem=build(raw,facts,norm);
for(let s=1;s<=114;s++){const name=names[s-1];for(const q of ['تفسير سورة '+name,'شرح سورة '+name,'حدثني عن سورة '+name])assert.equal(mem.resolve(q).s,s,q);assert.equal(mem.get(s).length,counts[s-1]);for(let a=1;a<=counts[s-1];a++){const row=mem.get(s,a)[0];const source=raw.records.find(r=>Number(r.sura)===s&&Number(r.aya)===a);assert.equal(row.translation,source.translation);assert.equal(row.footnotes,source.footnotes)}}
assert.deepEqual(mem.resolve('تفسير الآية 1 من سورة الفرقان'),{type:'tafsir',s:25,a:1});
assert.equal(mem.resolve('تفسير هذه السورة',18).s,18);
assert.equal(mem.resolve('تفسير سورة مجهولة').type,'tafsir-clarify');
assert.equal(mem.resolve('تفسير آية 999 من سورة الفرقان').type,'tafsir-clarify');
assert.equal(mem.resolve('ما هي الذرة'),null);
console.log('PASS_TAFSIR: 342 chapter queries, all 6236 stored commentaries and footnotes unchanged, references and followup checked.');

for(let s=1;s<=114;s++){for(const q of ['اريد اهم ما جاء في سوره '+names[s-1],'عن ماذا تتحدث سورة '+names[s-1],'ملخص سورة '+names[s-1],'ما هي موضوعات سورة '+names[s-1]])assert.deepEqual(mem.resolve(q),{type:'surah-topics',s,a:null},q);}
for(const q of ['أهم ما جاء فيها','ما هي موضوعاتها','لخصها','عن ماذا تتحدث هذه السورة'])assert.deepEqual(mem.resolve(q,18),{type:'surah-topics',s:18,a:null},q);
for(const q of ['ملخص درس الرياضيات','عن ماذا تتحدث رواية البؤساء','أهم ما جاء في قانون نيوتن','لخص موضوع الذرة'])assert.equal(mem.resolve(q),null,q);
assert.equal(mem.topics(18).length,8);
assert.equal(mem.topics(18).filter(t=>/أصحاب الكهف|صاحب الجنتين|موسى|ذو القرنين/.test(t[2])).length,4);
assert.equal(mem.topics(3),null);
for(const s of [1,2,18,25,112])for(const [a,b] of mem.topics(s))assert.equal(mem.get(s).slice(a-1,b).length,b-a+1);
console.log('PASS_TOPICS: 456 all-surah intent queries, four context followups, general-topic isolation and five indexed surahs.');
