import fs from 'node:fs';
import assert from 'node:assert/strict';
const {createAbqMemory,abqMemoryCommand,ABQ_MEMORY_KEY,ABQ_MEMORY_V2,abqRankMemory}=new Function(fs.readFileSync(new URL('./personal-memory.js',import.meta.url),'utf8')+'\nreturn {createAbqMemory,abqMemoryCommand,ABQ_MEMORY_KEY,ABQ_MEMORY_V2,abqRankMemory}')();
const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
const m=createAbqMemory(storage);
assert.equal(abqMemoryCommand('سجل عندك أنني أحب البرمجة'),'أنني أحب البرمجة');assert.equal(abqMemoryCommand('سجل عندك'),'');assert.equal(abqMemoryCommand('سجل عندكم اليوم'),null);assert.equal(abqMemoryCommand('هل تتذكر أنني أحب البرمجة؟'),null);
assert.deepEqual(m.context(),[]);m.add('أحب البرمجة');m.add('أحب البرمجة');assert.deepEqual(m.context(),['أحب البرمجة']);
const id=m.load().notes[0].id;m.edit(id,'أحب الرسم');assert.deepEqual(m.context(),['أحب الرسم']);
m.enable(false);assert.deepEqual(m.context(),[]);assert.equal(m.load().notes.length,1);m.enable(true);m.remove(id);assert.deepEqual(m.context(),[]);
for(let i=0;i<12;i++)m.add('معلومة '+i);
assert.throws(()=>m.add('زيادة'),/ممتلئة/);assert.throws(()=>m.add('x'.repeat(181)),/180/);assert.equal(m.load().notes.length,12);m.clear();assert.deepEqual(m.context(),[]);
data.set(ABQ_MEMORY_KEY,'invalid');assert.throws(()=>m.add('do not overwrite'));assert.equal(data.get(ABQ_MEMORY_KEY),'invalid');
console.log('PASS_PERSONAL_STORAGE: explicit command boundaries, duplicate prevention, edit, disable, capacity, deletion and corrupt-store preservation.');

const legacy={enabled:true,notes:[{id:'original',text:'اسم قطتي ميمي'}]};
data.set(ABQ_MEMORY_KEY,JSON.stringify(legacy));
const expanded=createAbqMemory(storage,true);
assert.equal(expanded.max,1000);assert.equal(expanded.load().notes[0].text,legacy.notes[0].text);
assert.equal(data.get(ABQ_MEMORY_KEY),JSON.stringify(legacy));
const seed=expanded.load();for(let i=0;i<998;i++)seed.notes.push({id:'n'+i,text:'معلومة رقم '+i,category:'متنوعة'});
data.set(ABQ_MEMORY_V2,JSON.stringify(seed));expanded.add('أحب الرسم','هوايات وتفضيلات');assert.equal(expanded.load().notes.length,1000);
assert.throws(()=>expanded.add('تجاوز الحد'),/ممتلئة/);
assert.equal(expanded.canSearch(),true);assert.deepEqual(expanded.context('اسم قطتي حيوان أليف'),['اسم قطتي ميمي']);
assert.ok(expanded.context('شنوة الهواية اللي نحبها؟').includes('أحب الرسم'));
assert.ok(expanded.context('معلومة').length<=12);assert.deepEqual(expanded.context('سؤال عن الفيزياء'),[]);
expanded.enable(false);assert.equal(expanded.canSearch(),false);assert.deepEqual(expanded.context('قطتي'),[]);expanded.enable(true);
expanded.clear();assert.equal(expanded.load().notes.length,0);assert.equal(data.get(ABQ_MEMORY_KEY),JSON.stringify(legacy));
console.log('PASS_EXPANDED_STORAGE: 1000 notes, old memory copied once, capacity enforced, bounded ranking and opt-out, legacy data preserved.');

// Existing v2 store, no migration or deletion. Fictional examples only.
const local=createAbqMemory(storage,true);
local.add('اسم أختي سارة');local.add('أخي اسمه أمين');local.add('أمي اسمها مريم');local.add('والدي اسمه علي');
assert.match(local.recall('ما هو اسم اختي'),/سارة/);
assert.match(local.recall('شنوة اسم شقيقتي؟'),/سارة/);
assert.doesNotMatch(local.recall('ما اسم أختي'),/أمين|مريم/);
assert.match(local.recall('شكون خويا'),/أمين/);
assert.match(local.recall('ما اسم والدتي'),/مريم/);
assert.match(local.recall('ما اسم أبي'),/علي/);
assert.match(local.recall('ماذا تعرف عن عائلتي'),/سارة/);
assert.match(local.recall('ما اسم زوجتي'),/لم أجد/);
assert.match(local.recall('ما اسم زوجتي',true),/لم أجد/);
assert.equal(local.recall('ما اسم رئيس تونس'),null);
assert.equal(local.recall('ابحث عن اسم أختي'),null);
assert.equal(local.recall('كيف أساعد أختي'),null);
const before=storage.getItem(ABQ_MEMORY_V2);local.recall('ما هو اسم اختي');assert.equal(storage.getItem(ABQ_MEMORY_V2),before);
local.enable(false);assert.match(local.recall('ما اسم اختي'),/متوقف/);local.enable(true);
console.log('PASS_LOCAL_RECALL: Arabic/Tunisian family synonyms, distinct relations, opt-out, no mutation and unrelated questions untouched.');

// Regression: the user's observed missing-space spelling must work offline.
for(const q of ['ماهو اسم اختي','ماهو اسم أختي؟','ماهي اسم اختي','مااسم اختي','ما اسم اختي','ما هو اسم اختي','هلتعرف اسم اختي','هلتتذكر اسم اختي','شنوا اسم اختي','شكون اختي']){
 assert.match(local.recall(q),/سارة/,q);
 assert.doesNotMatch(local.recall(q),/أمين|مريم/,q);
}
assert.equal(local.recall('ماهو اسم رئيس تونس'),null);
assert.equal(local.recall('ترجم اسم أختي إلى الفرنسية'),null);
assert.equal(local.recall('ابحث عن اسم أختي'),null);
console.log('PASS_LOCAL_RECALL_SPACING: joined question words, location variants and unrelated question isolation.');

local.clear();
local.add('أنني أحب البرمجة');
local.add('لا أحب الضوضاء');
local.add('موعد اختبار الفريق الخميس','متنوعة');
local.add('التصوير','هوايات وتفضيلات');
local.add('اسم أختي سارة');
for(const q of ['أنا ماذا أحب','ماذا أحب أنا','شنوة نحب','ما هي هواياتي']){
 assert.match(local.recall(q),/البرمجة/,q);
 assert.match(local.recall(q),/التصوير/,q);
 assert.doesNotMatch(local.recall(q),/الضوضاء|سارة|الخميس/,q);
}
assert.match(local.recall('ابحث في ذاكرتي عن موعد اختبار الفريق'),/الخميس/);
assert.match(local.recall('فتش في ذاكرتك على شيء غير محفوظ',true),/لم أجد/);
assert.equal(local.recall('اشرح البرمجة'),null);
local.enable(false);assert.match(local.recall('أنا ماذا أحب'),/متوقف/);local.enable(true);
console.log('PASS_PRACTICAL_RECALL: explicit topic lookup, broad preferences, negatives excluded, local opt-out and unrelated questions.');

local.clear();
for(const note of ['اسم أختي سارة','أختي تسكن في صفاقس','أختي تعمل في مدرسة','اسم أخي أمين','أمي اسمها مريم','أم صديقي اسمها نادية','اسمي مثال','عمري 40','نسكن في تونس'])local.add(note);
for(const q of ['وين تسكن اختي','أين تعيش أختي']){
 assert.match(local.recall(q),/صفاقس/,q);assert.doesNotMatch(local.recall(q),/سارة|مدرسة|أمين/,q);
}
assert.match(local.recall('ما اسم اختي'),/سارة/);assert.doesNotMatch(local.recall('ما اسم اختي'),/صفاقس|مدرسة/);
assert.match(local.recall('وين تسكن امي'),/لم أجد/);assert.doesNotMatch(local.recall('وين تسكن امي'),/مريم/);
assert.match(local.recall('ما عمل أختي'),/مدرسة/);assert.doesNotMatch(local.recall('ما عمل أختي'),/سارة|صفاقس/);
assert.match(local.recall('ما اسم أم صديقي'),/لم أتمكن/);assert.doesNotMatch(local.recall('ما اسم أم صديقي'),/نادية|مريم/);
assert.match(local.recall('ما اسم مدير أخي'),/لم أتمكن/);
assert.match(local.recall('ما اسمي'),/مثال/);assert.match(local.recall('كم عمري'),/40/);assert.match(local.recall('وين نسكن'),/تونس/);
local.add('اسم أختي ليلى');assert.match(local.recall('ما اسم اختي'),/لا أستطيع الجزم/);
assert.equal(local.recall('ما هو اسم رئيس تونس'),null);
assert.equal(local.recall('اشرح كيفية البرمجة'),null);
assert.deepEqual(local.context('الفيزياء النووية'),[]);
console.log('PASS_FIELD_GUARD: distinct fields, missing location, nested relation abstention, self facts, ambiguity and unrelated context.');

 // Regression from manual entry: exact fictional examples shown in the review screenshot.
local.clear();
const raw=local.load();
const legacyManual=['سجل عندك اسم أختي مريم','سجل عندك أختي تسكن في تونس','سجل عندك أخي اسمه أحمد','سجل عندك أنني أحب البرمجة والتصوير','سجل عندك أن لوني المفضل هو البنفسجي','سجل عندك أن سيارتي من نوع رينو'];
raw.notes=legacyManual.map((text,i)=>({id:'manual'+i,text,category:i<3?'عائلة وأصدقاء':i===4?'هوايات وتفضيلات':'متنوعة'}));
data.set(ABQ_MEMORY_V2,JSON.stringify(raw));
const saved=data.get(ABQ_MEMORY_V2);
for(const [q,expected,unwanted] of [
 ['ماهو اسم اختي',/مريم/,/تونس|أحمد/],['شنوة اسم شقيقتي',/مريم/,/تونس|أحمد/],
 ['شكون خويا',/أحمد/,/مريم|تونس/],['وين تسكن اختي',/تونس/,/مريم|أحمد/],
 ['ما اسم المدينة التي تعيش فيها أختي',/تونس/,/مريم|أحمد/],
 ['شنوة نحب',/البرمجة والتصوير/,/البنفسجي|مريم/],
 ['ما هو لوني المفضل',/البنفسجي/,/رينو/],
 ['شنوة نوع كرهبتي',/رينو/,/البنفسجي/],
 ['كم عمر أخي',/لم أجد/,/أحمد/]
]){const answer=local.recall(q);assert.match(answer,expected,q);assert.doesNotMatch(answer,unwanted,q);}
assert.equal(data.get(ABQ_MEMORY_V2),saved,'read must not mutate old data');
local.add('سجل عندك اسم أختي مريم');assert.equal(local.load().notes.length,6);
local.add('سجّل عندك أنني أحب الرسم');assert.equal(local.load().notes.at(-1).text,'أحب الرسم');
const id2=local.load().notes.at(-1).id;local.edit(id2,'سجل عندك أنني أحب القراءة');assert.equal(local.load().notes.at(-1).text,'أحب القراءة');
assert.throws(()=>local.add('سجل عندك'),/معلومة واضحة/);
assert.equal(local.recall('ما عاصمة اليابان'),null);
console.log('PASS_MANUAL_MEMORY_PREFIX: old notes preserved, direct save and edit normalized, duplicate prevention, original six facts, distinct fields and no invented age.');

local.clear();
for(const note of ['اسم أخي أحمد','أخي يسكن في قفصة','أخي يعمل مهندس','سيارتي من نوع رينو'])local.add(note);
assert.match(local.recall('شنوة نوع كرهبتك اللي سجلتها عندك؟'),/رينو/);
assert.equal(local.recall('شنوة نوع كرهبتك؟'),null);
assert.match(local.recall('أين يعمل أخي؟'),/لم أجد/);
assert.match(local.recall('وين يخدم خويا؟'),/لم أجد/);
assert.match(local.recall('ما عمل أخي؟'),/مهندس/);
local.add('أخي يعمل في شركة النور');
assert.match(local.recall('أين يعمل أخي؟'),/شركة النور/);
assert.doesNotMatch(local.recall('أين يعمل أخي؟'),/قفصة|أحمد|مهندس/);
assert.match(local.recall('وين يخدم خويا؟'),/شركة النور/);
assert.match(local.recall('وين يسكن خويا؟'),/قفصة/);
assert.equal(local.recall('ما عاصمة اليابان؟'),null);
console.log('PASS_RECORDED_CONTEXT: explicitly saved car, work location versus occupation and residence, unknown workplace, general question untouched.');

// 8.6.7: independent synthetic regression matrix, including the observed
// possession form. No actual user notes are used. All reads must be immutable.
let cases=0;
const scenarios=[
 {notes:['عندي صديقة اسمها ياسمين','عندي صديق اسمه مراد'],qs:['ما اسم صديقتي','ماهو اسم صديقتي','هل تعرف اسم صاحبتي','شنوة اسم صاحبتي','شنوا اسم رفيقتي','شكون صديقتي','صديقتي شاسمها','ما اسم صاحبتي؟'],yes:/ياسمين/,no:/مراد/},
 {notes:['لدي صديقة تدعى ياسمين','لي صديق يدعى مراد'],qs:['ما اسم صديقتي','ماهي اسم صديقتي','شكون صاحبتي','شنو اسم رفيقتي','هلتتذكر اسم صديقتي','مااسم صديقتي'],yes:/ياسمين/,no:/مراد/},
 {notes:['صديقة لي اسمها ياسمين','اسم صديقي مراد'],qs:['ما اسم صديقتي','شنوة اسم صاحبتي','هل تعرف اسم رفيقتي','شكون صاحبتي'],yes:/ياسمين/,no:/مراد/},
 {notes:['عندي صاحبة اسمها ياسمين','عندي صاحب اسمو مراد'],qs:['ما اسم صديقتي','ما اسم رفيقتي','شنوة اسم صاحبتي','شكون صاحبتي'],yes:/ياسمين/,no:/مراد/},
 {notes:['سجل عندك أن عندي أخت اسمها هند','عندي أخ اسمه نادر'],qs:['ما اسم اختي','ماهو اسم شقيقتي','شنوة اسم خويتي','هل تعرف اسم اختي','شكون اختي'],yes:/هند/,no:/نادر/},
 {notes:['لدي أخ اسمه نادر','عندي أخت اسمها هند'],qs:['ما اسم اخي','ماهو اسم شقيقي','شنوة اسم خويا','هل تعرف اسم اخي','شكون خويا'],yes:/نادر/,no:/هند/},
 {notes:['لي ابنة اسمها ريم','لي ابن اسمه مالك'],qs:['ما اسم ابنتي','شنوة اسم بنتي','شكون بنتي','هل تتذكر اسم ابنتي'],yes:/ريم/,no:/مالك/},
 {notes:['عندي ولد اسمه مالك','عندي بنت اسمها ريم'],qs:['ما اسم ابني','شنوة اسم ولدي','شكون وليدي','هل تعرف اسم ولدي'],yes:/مالك/,no:/ريم/},
 {notes:['عندي زوجة اسمها هدى','صديقتي اسمها ياسمين'],qs:['ما اسم زوجتي','شنوة اسم مرتي','شكون قرينتي','هل تتذكر اسم زوجتي'],yes:/هدى/,no:/ياسمين/},
 {notes:['عندي صديقة تسكن في نابل','عندي صديقة اسمها ياسمين','صديقي يسكن في سوسة'],qs:['وين تسكن صديقتي','أين تعيش صاحبتي','فين تسكن رفيقتي','ما اسم المدينة التي تعيش فيها صديقتي'],yes:/نابل/,no:/ياسمين|سوسة/},
 {notes:['عندي صديقة اسمها ياسمين وتعمل في مكتبة','صديقي يعمل في شركة'],qs:['ما اسم صديقتي','شنوة اسم صاحبتي','شكون صديقتي'],yes:/ياسمين/,no:/مكتبة|شركة/},
 {notes:['عندي صديقة اسمها ياسمين وتسكن في نابل','صديقي يسكن في سوسة'],qs:['وين تسكن صديقتي','أين تعيش صاحبتي','فين تسكن رفيقتي'],yes:/نابل/,no:/ياسمين|سوسة/},
 {notes:['صديقتي اسمها ياسمين، وتعمل في مكتبة','صديقي يعمل في شركة'],qs:['أين تعمل صديقتي','وين تخدم صاحبتي'],yes:/مكتبة/,no:/ياسمين|شركة/},
 {notes:['عندي صديقة عمرها 27','صديقتي اسمها ياسمين','صديقي عمره 35'],qs:['كم عمر صديقتي','قداش عمر صاحبتي','ما عمر رفيقتي'],yes:/27/,no:/35|ياسمين/},
 {notes:['عندي صديقة اسمها ياسمين','صديقي اسمه مراد'],qs:['ما عمر صديقتي','وين تسكن صاحبتي','ما عمل صديقتي','ما اسم زوجتي','كم عمر اخي','ما اسم ابنتي'],yes:/لم أجد/,no:/ياسمين|مراد/},
 {notes:['صديقة اسمها ياسمين','أم صديقي اسمها هدى','أخت صديقتي اسمها ندى'],qs:['ما اسم صديقتي','ما اسم صديقي','شنوة اسم صاحبتي'],yes:/لم أجد/,no:/ياسمين|هدى|ندى/},
 {notes:['لا توجد عندي صديقة اسمها ياسمين','كان عندي صديق اسمه مراد','صديقة أختي اسمها هند'],qs:['ما اسم صديقتي','ما اسم صديقي','ما اسم اختي'],yes:/لم أجد/,no:/ياسمين|مراد|هند/},
 {notes:['عندي صديقة اسمها ياسمين','لدي صديقة اسمها ندى'],qs:['ما اسم صديقتي','شنوة اسم صاحبتي','شكون رفيقتي'],yes:/لا أستطيع الجزم/,no:/$^/},
 {notes:['عندي صديقة اسمها ياسمين'],qs:['ما اسم رئيس تونس','ما عاصمة فرنسا','ترجم اسم صديقتي','اشرح معنى الصداقة','ابحث عن اسم صديقتي'],null:true},
];
for(const sc of scenarios){
 const mem=new Map();const st={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
 const instance=createAbqMemory(st,true);
 for(const note of sc.notes)instance.add(note);
 const frozen=st.getItem(ABQ_MEMORY_V2);
 // Recreate memory instance as on reopening the application.
 const reloaded=createAbqMemory(st,true);
 for(const q of sc.qs){
  const answer=reloaded.recall(q);cases++;
  if(sc.null)assert.equal(answer,null,q);
  else{assert.match(answer,sc.yes,q);assert.doesNotMatch(answer,sc.no,q)}
  assert.equal(st.getItem(ABQ_MEMORY_V2),frozen,'recall must not rewrite saved data');
 }
 reloaded.enable(false);
 assert.match(reloaded.recall('ما اسم صديقتي'),/متوقف/);cases++;
 reloaded.enable(true);
}
// Existing manually saved records (including the command prefix) remain untouched.
for(const note of ['عندي صديقة اسمها ياسمين','سجل عندك عندي صديقة اسمها ياسمين','سجل عندك أن عندي صديقة اسمها ياسمين','لدي صديقة تدعى ياسمين']){
 const map=new Map([[ABQ_MEMORY_V2,JSON.stringify({enabled:true,notes:[{id:'legacy-friend',text:note,category:'عائلة وأصدقاء'}]})]]);
 const st={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
 const saved=st.getItem(ABQ_MEMORY_V2),m=createAbqMemory(st,true);
 for(const q of ['ما اسم صديقتي','شنوة اسم صاحبتي','هل تعرف اسم رفيقتي']){
  assert.match(m.recall(q),/ياسمين/,q);cases++;
 }
 assert.equal(st.getItem(ABQ_MEMORY_V2),saved);
}
for(const note of ['صديقي يدعي أنه طبيب','صديقتي تدعي أنها مديرة','صديقي يسمي قطه مراد']){
 const map=new Map();const st={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};const m=createAbqMemory(st,true);m.add(note);
 assert.match(m.recall(note.startsWith('صديقتي')?'ما اسم صديقتي':'ما اسم صديقي'),/لم أجد/);cases++;
}
assert.ok(cases>=100);
console.log('PASS_867_MATRIX: '+cases+' independent question/opt-out checks, synthetic data, exact user-reported grammar, reopening, no mutation, no cross-person/field guessing.');


 // User-reported v9 device regression: explicit save followed by a fresh chat,
 // including Arabic/Tunisian question forms and privacy-preserving local recall.
 {
  const map=new Map(), st={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
  const mem=createAbqMemory(st,true);
  const command='تذكّر أن مشروعي المفضل هو BECHIR Store';
  assert.equal(abqMemoryCommand(command),'مشروعي المفضل هو BECHIR Store');
  assert.equal(abqMemoryCommand('تذكر ان مشروعي المفضل هو BECHIR Store'),'مشروعي المفضل هو BECHIR Store');
  assert.equal(abqMemoryCommand('تذكّر أنني أحب البرمجة'),'أحب البرمجة');
  assert.equal(abqMemoryCommand('هل تتذكر أن مشروعي المفضل هو BECHIR Store؟'),null);
  assert.equal(abqMemoryCommand('تذكر أنظمة التشغيل'),null);
  assert.equal(abqMemoryCommand('تذكر أن'), '');
  for(const note of ['أعمل على مشروع BECHIR Photo','مشروع صديقي المفضل هو Example','مشروعي المفضل ليس Example','مشروعي المفضل هو','مشروعي المفضل سابقاً Example','مشروعي المفضل هو ربما Example'])mem.add(note);
  assert.match(mem.recall('ما هو مشروعي المفضل؟'),/لم أجد/);
  mem.add(abqMemoryCommand(command));
  const stored=map.get(ABQ_MEMORY_V2), reloaded=createAbqMemory(st,true);
  for(const q of ['ما هو مشروعي المفضل؟','ما هو مشروعي المفضل','ماهو مشروعي المفضل','ما مشروعي المفضل','شنوة مشروعي المفضل؟','هل تتذكر مشروعي المفضل؟']){
   for(const share of [false,true]){
    const reply=reloaded.recall(q,share);
    assert.match(reply,/BECHIR Store/,q);
    assert.doesNotMatch(reply,/Example|BECHIR Photo/,q);
   }
  }
  assert.equal(reloaded.recall('ما هو المشروع المفضل؟'),null);
  assert.equal(reloaded.recall('اشرح مشروعي المفضل'),null);
  assert.equal(map.get(ABQ_MEMORY_V2),stored,'recall must not alter memory');
  reloaded.enable(false);assert.match(reloaded.recall('ما هو مشروعي المفضل؟'),/متوقف/);reloaded.enable(true);
  reloaded.add('مشروعي المفضل هو ABQARI AI');assert.match(reloaded.recall('ما هو مشروعي المفضل؟'),/لا أستطيع الجزم/);
  assert.match(reloaded.recall('ما هو مشروعي المفضل؟'),/ABQARI AI/);
  assert.match(reloaded.recall('ما هو مشروعي المفضل؟'),/BECHIR Store/);
 }
 console.log('PASS_V9_FAVORITE_PROJECT: actual device wording, fresh session, opt-out, unrelated/negative notes and ambiguity; no remote call.');
 