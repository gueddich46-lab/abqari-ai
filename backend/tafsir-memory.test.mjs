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
