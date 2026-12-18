// Explicit, device-local personal memory. Not chat history, no hidden extraction.
const ABQ_MEMORY_KEY='abqari.personal-memory.v1',ABQ_MEMORY_MAX=12,ABQ_MEMORY_CHARS=180;

const ABQ_MEMORY_V2='abqari.personal-memory.v2',ABQ_MEMORY_CATEGORIES=['شخصية','هوايات وتفضيلات','عائلة وأصدقاء','عمل ومشاريع','دراسة ومعرفة','أهداف','متنوعة'];
const abqNorm=t=>String(t).normalize('NFKC').replace(/[\p{M}\u0640]/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
// Interpret old and manually entered commands without rewriting the stored record.
function abqFactText(text){
 let value=String(text).trim();
 for(let i=0;i<4;i++){const command=abqMemoryCommand(value);if(command===null)break;value=command;}
 return value.replace(/^(?:أنني|أنّي|أني|أننيّ|انني|اني|أن|ان)\s+/u,'').trim();
}
const abqStop=new Set('انا انني اني ان هو هي في من علي عن ما ماذا شنو شنوه شنوة هل الذي التي اللي و او لي عندي عندك سجل احفظ تذكر تتذكر تعرف تعرفني نحب احب يحب the a is my i me what do you about'.split(' ').map(abqNorm));
const abqTerms=t=>abqNorm(t).split(' ').filter(x=>x.length>1&&!abqStop.has(x)).map(x=>x.replace(/^(?:وال|بال|لل|ال)(?=.{3})/u,''));
const abqConcepts=[
 ['هواية','هواياتي','هواياتي المفضلة','هوايه','اهتمامات','تفضيلات','احب','نحب','نعشق','أفضل','افضل','مفضلة','hobby','hobbies','passion','loisir','préférence'],
 ['اسمي','اسم','اسمه','اسمو','تسمية','name','nom'],
 ['عمل','شغل','مهنة','خدمة','نخدم','وظيفة','مهنة','profession','job','work'],
 ['مشروع','مشاريع','تطبيق','تطبيقات','برمجة','كود','برامج','software','project','application'],
 ['عائلة','عائلتي','عايلة','أمي','والدتي','بابا','أبي','والدي','أخي','أختي','زوجة','صديق','اصدقاء','family','famille'],
 ['دراسة','أدرس','نقرا','تعلم','مدرسة','جامعة','شهادة','study','études'],
 ['هدف','اهداف','طموح','حلم','مستقبل','نخطط','أريد','اريد','goal','objectif'],
 ['ميلاد','ولدت','مولود','عمر','عمري','عيد ميلاد','birthday','age','naissance'],
 ['مدينة','نسكن','اسكن','بلد','عنوان','مكان','مدينة','location','city','ville'],
 ['لون','ألوان','الوان','color','colour','couleur'],
 ['طعام','اكل','مأكولات','نأكل','ناكل','وجبة','food','repas']
].map(g=>g.map(abqNorm));
function abqCategory(text){
 const n=abqNorm(text);
 const hits=i=>abqConcepts[i].some(x=>n.includes(x));
 return hits(4)?'عائلة وأصدقاء':hits(3)||hits(2)?'عمل ومشاريع':hits(5)?'دراسة ومعرفة':hits(6)?'أهداف':hits(0)||hits(9)||hits(10)?'هوايات وتفضيلات':hits(1)||hits(7)||hits(8)?'شخصية':'متنوعة';
}
function abqRankMemory(notes,query,limit=12){
 if(!abqNorm(query))return [];
 const terms=[...new Set(abqTerms(query))],q=abqNorm(query);
 const groups=abqConcepts.filter(g=>g.some(x=>q.includes(x)));
 return notes.map((n,i)=>{
  const t=abqNorm(abqFactText(n.text)),words=abqTerms(abqFactText(n.text));
  let score=terms.reduce((s,k)=>s+(words.includes(k)?5:k.length>=3&&words.some(w=>w.includes(k)||k.includes(w)&&w.length>=3)?2:0),0);
  for(const g of groups)if(g.some(x=>t.includes(x)))score+=2;
  if(n.category&&q.includes(abqNorm(n.category)))score+=2;
  return {text:n.text,i,score};
 }).filter(n=>n.score>0).sort((a,b)=>b.score-a.score||b.i-a.i).slice(0,limit).map(n=>n.text);
}


// Conservative local recall: return saved text verbatim, never invent family facts.
// Arabic and Tunisian relation synonyms remain distinct (sister is not wife, etc.).
const abqRelations=[
 {query:['اختي','شقيقتي','خويتي'],note:['اخت','الاخت','شقيقه','اخت شقيقه']},
 {query:['اخي','شقيقي','خويا','خوي'],note:['اخ','الاخ','شقيق']},
 {query:['امي','والدتي','ماما','يمه','يمتي'],note:['ام','الام','والده']},
 {query:['ابي','والدي','بابا','بويا'],note:['اب','الاب','والد']},
 {query:['زوجتي','مرتي','قرينتي'],note:['زوجه','الزوجه']},
 {query:['زوجي','راجلي'],note:['زوج','الزوج']},
 {query:['ابني','ولدي','وليدي'],note:['ابن','الابن','ولد']},
 {query:['ابنتي','بنتي'],note:['ابنه','الابنه','بنت']},
 {query:['جدتي'],note:['جده','الجده']},
 {query:['جدي'],note:['جد','الجد']},
 {query:['عمي'],note:['عم']},
 {query:['عمتي'],note:['عمة']},
 {query:['خالي'],note:['خال']},
 {query:['خالتي'],note:['خالة']},
 {query:['صديقي','صاحبي','رفيقي'],note:['صديق','صاحب','رفيق']},
 {query:['صديقتي','صاحبتي','رفيقتي'],note:['صديقة','صاحبة','رفيقة']},
].map(r=>({query:r.query.map(abqNorm),note:r.note.map(abqNorm)}));
const abqFamilyWords=['عائلتي','عايلتي','اسرتي','افراد عائلتي','افراد اسرتي','اهلي','عيلتي','عائله','عايله','اسره'].map(abqNorm);
const abqHas=(s,term)=>(' '+s+' ').includes(' '+term+' ');
function abqRecallQuestion(query){
 return abqNorm(query)
  .replace(/^(ما)(هو|هي|هما|اسم|اسمي|معني|معنا)(?= |$)/u,'$1 $2')
  .replace(/^(من)(هو|هي|هما)(?= |$)/u,'$1 $2')
  .replace(/^(هل)(تعرف|تعرفين|تتذكر|تذكر)(?= |$)/u,'$1 $2')
  .replace(/^(ماذا)(تعرف|تتذكر|سجلت|حفظت)(?= |$)/u,'$1 $2')
  .replace(/^(?:يا عبقري|عبقري)(?: |$)/u,'').trim();
}
// Explicit offline recall for any topic, plus broad positive preferences.
// Saved text is evidence, not an inferred answer. No remote fallback for these routes.
function abqPracticalRecall(data,query){
 const q=abqRecallQuestion(query);
 const prefix=q.match(/^(?:ابحث|فتش|ابحث لي|فتش لي) (?:في ذاكرتي|في ذاكرتك|في المعلومات المحفوظه) (?:عن|علي) (.+)$/u);
 const broad=/^(?:انا )?(?:ماذا|ما|شنو|شنوه|شنوة|شنوا|اش) (?:احب|نحب|افضل|نفضل)(?: انا)?$/u.test(q)||/^(?:ما|ماذا|شنو|شنوة|شنوه|شنوا) (?:هي |هيا )?(?:هواياتي|اهتماماتي|تفضيلاتي)(?: المفضله)?$/u.test(q);
 // An explicitly self-directed favourite-project question has a local evidence
 // route. Do not infer a preference merely from a project mention or a relative's note.
 const favoriteProject=/^(?:(?:ما|ماذا|شنو|شنوه|شنوة|شنوا|اش) (?:هو )?|هل (?:تتذكر|تعرف) )مشروعي المفضل$/u.test(q);
 if(!prefix&&!broad&&!favoriteProject)return null;
 if(!data.enabled)return 'استخدام الذاكرة الشخصية متوقف. يمكنك تفعيله من قائمة الذاكرة الشخصية.';
 if(favoriteProject){
  const matches=data.notes.filter(n=>{
   const t=abqNorm(abqFactText(n.text));
   if(!/^(?:انا )?مشروعي المفضل(?: |$)/u.test(t))return false;
   const value=t.replace(/^(?:انا )?مشروعي المفضل(?: هو)?(?= |$)/u,'').trim();
   return !!value&&!/^(?:ليس|ليست|لا|مش|موش|لم|لن|كان|كانت|ربما|قد|هل|ما|غير|هو|السابق|سابقا|سابقا كان)(?: |$)/u.test(value);
  });
  if(!matches.length)return 'لم أجد مشروعك المفضل في ذاكرتي الشخصية. يمكنك قول: تذكّر أن مشروعي المفضل هو ثم اسم المشروع.';
  const shown=matches.slice(-12).reverse();
  return (shown.length>1?'وجدت أكثر من سجل مطابق؛ لا أستطيع الجزم بأيها الحالي. هذه النصوص المحفوظة:':'حسب ما سجلته في ذاكرتي الشخصية:')+'\n'+shown.map(n=>abqFactText(n.text)).join('\n')+(matches.length>12?'\nتوجد معلومات إضافية في قائمة الذاكرة.':'');
 }
 const terms=prefix?[...new Set(abqTerms(prefix[1]))]:[];
 const matches=data.notes.filter(n=>{
  const t=abqNorm(abqFactText(n.text));
  if(prefix)return terms.length>0&&terms.every(k=>abqTerms(t).includes(k));
  // Negative statements and bare unrelated notes must never be called likes.
  if(/(?:^| )(?:لا احب|ما نحبش|ما نحب|لا افضل|اكره|نكره|كنت احب|لم اعد احب|لا اهوى)(?: |$)/u.test(t))return false;
  return /^(?:(?:انا|انني|اني|ان) )?(?:احب|نحب|اهوي|اعشق|افضل|نفضل|امارس|هوايتي|هواياتي|اهتماماتي|تفضيلاتي)(?: |$)/u.test(t)||(n.category==='هوايات وتفضيلات'&&!/^(?:لوني|طعامي|اكلي|شرابي) (?:المفضل|المفضله)(?: |$)/u.test(t));
 });
 if(!matches.length)return 'لم أجد معلومة مطابقة في ذاكرتي الشخصية. يمكنك حفظ معلومة واضحة أو البحث عنها من قائمة الذاكرة.';
 return 'هذه معلومات محفوظة مرتبطة بطلبك، دون استنتاج جديد:\n'+matches.slice(-12).reverse().map(n=>abqFactText(n.text)).join('\n')+(matches.length>12?'\nراجع الذاكرة الشخصية لبقية النتائج.':'');
}

// Small conservative evidence gate. It does not claim general semantic understanding.
const abqRecallFields={
 name:['اسم','اسمها','اسمه','اسمو','اسمي','تدعي','يدعي','تسمي','يسمي','تتسمي','يتسمي','شاسمها','شاسمه','شاسمو','شسم','شكون','من هو','من هي'],
 home:['اين','وين','فين','تسكن','يسكن','اسكن','نسكن','تعيش','يعيش','اعيش','نعيش','ساكن','ساكنه','سكن','عنوان','عنوانها','عنوانه','عنواني','مكان السكن','مقيم','مقيمه'],
 work:['عمل','عملها','عمله','عملي','تشتغل','يشتغل','اشتغل','وظيفه','وظيفتها','وظيفته','وظيفتي','مهنه','مهنتها','مهنته','مهنتي','تعمل','يعمل','اعمل','تخدم','يخدم','نخدم','خدمتها','خدمته'],
 age:['عمر','عمرها','عمره','عمري','سنها','سنه','سني'],
 birth:['ولدت','ولد','ميلاد','ميلادها','ميلاده','ميلادي'],
 study:['دراسه','دراستها','دراسته','دراستي','تدرس','يدرس','ادرس','تقرا','يقرا','نقرا'],
 phone:['هاتف','هاتفها','هاتفه','هاتفي','تليفون','تليفونها','تليفونه','تليفوني','نمره','نمرو'],
 color:['لون','لونها','لونه','لوني'],
 vehicle:['سيارتي','كرهبتى','كربهتي','كرهبتي','عربيتي'],
 preference:['تحب','يحب','احب','نحب','تفضل','يفضل','افضل','هوايتها','هوايته','هوايتي']
};
const abqFieldHits=t=>Object.entries(abqRecallFields).filter(([k,words])=>words.some(w=>abqHas(t,w))).map(([k])=>k);
const abqRoleHits=t=>abqRelations.filter(r=>r.query.some(x=>abqHas(t,x)));
// Build a read-only canonical subject from explicit possession grammar. A bare
// relative ("صديقة") is not evidence that she is the user's friend. Do not
// rewrite saved notes, infer possession from mentions, or merge different roles.
function abqCanonicalRelation(text){
 const t=abqNorm(text);
 for(const role of abqRelations){
  for(const noun of [...role.note].sort((a,b)=>b.length-a.length)){
   for(const prefix of ['عندي '+noun,'انا عندي '+noun,'لدي '+noun,'لي '+noun,'عندي واحد '+noun,'عندي وحده '+noun,noun+' لي',noun+' عندي']){
    if(t===prefix||t.startsWith(prefix+' '))return role.query[0]+t.slice(prefix.length);
   }
   for(const field of ['اسم','عمر','عنوان','هاتف','لون','عمل','مهنه','وظيفه']){
    for(const prefix of [field+' '+noun+' لي',field+' '+noun+' عندي']){
     if(t.startsWith(prefix+' '))return field+' '+role.query[0]+t.slice(prefix.length);
    }
   }
  }
 }
 return t;
}
// Preserve the exact original text; only split explicit, same-subject fields.
// Complex or uncertain compound statements are deliberately left to the
// existing conservative guard. No hidden network or model calls.
function abqEvidenceRows(notes){
 return notes.flatMap(n=>{
  const raw=abqFactText(n.text),canonical=abqCanonicalRelation(raw);
  // Distinguish the spelling يدعى (is called) from يدعي (claims).
  const spelling=raw.normalize('NFKC').replace(/[\p{M}\u0640]/gu,'');
  if(/(?:^|\s)(?:يدعي|تدعي|يسمي|تسمي)(?:\s|$)/u.test(spelling))return [{...n,matchText:canonical.replace(/(?:^| )(?:يدعي|تدعي|يسمي|تسمي)(?= |$)/gu,' __nonname__'),evidence:raw}];
  const role=abqRoleHits(canonical);
  if(role.length!==1)return [{...n,matchText:canonical,evidence:raw}];
  const fields=abqRecallFields;
  const keys=Object.values(fields).flat().filter(k=>/(?:ها|ه|و)$/.test(k)||['تسكن','يسكن','تعيش','يعيش','تعمل','يعمل','تخدم','يخدم','تشتغل','يشتغل','تدرس','يدرس','تحب','يحب','تفضل','يفضل'].includes(k));
  // Split at explicit field boundaries, not every Arabic conjunction or word.
  const pieces=raw.split(/(?:[،؛;]\s*و?|\s+و)(?=\S)/u);
  if(pieces.length<2)return [{...n,matchText:canonical,evidence:raw}];
  const first=abqCanonicalRelation(pieces[0]),r=role[0];
  if(abqRoleHits(first).length!==1||!abqFieldHits(first).length)return [{...n,matchText:canonical,evidence:raw}];
  const rest=pieces.slice(1).map(part=>{
   const t=abqNorm(part);
   return keys.some(k=>t.startsWith(k+' '))&&!abqRoleHits(t).length?{matchText:r.query[0]+' '+t,evidence:part.trim()}:null;
  });
  if(rest.some(x=>!x))return [{...n,matchText:canonical,evidence:raw}];
  return [{...n,matchText:first,evidence:pieces[0].trim()},...rest.map(x=>({...n,...x}))];
 });
}
const abqQualifier=t=>['الكبرى','الصغرى','الكبيره','الصغيره','اكبر','اصغر','الكبير','الصغير'].map(abqNorm).find(x=>abqHas(t,x));
const abqNested=t=>/(?:^| )(?:ام|اب|اخت|اخ|ابن|ابنه|زوج|زوجه|والده|والد|مدير|مديره|صديق|صديقه|جار|جاره|طبيب|طبيبه|معلم|معلمه|استاذ|استاذه)(?: |$)/u.test(t);
const abqMissing='لم أجد معلومة مطابقة في ذاكرتي الشخصية المحلية. يمكنك مراجعة المعلومات المسجلة أو صياغة السؤال بطريقة أوضح.';
function abqLocalRecall(data,query,share=false){
 const practical=abqPracticalRecall(data,query);if(practical!==null)return practical;
 const q=abqRecallQuestion(query)
  // Only reinterpret second-person car wording when it explicitly refers to a saved note.
  .replace(/^(?:شنو|شنوه|شنوا|ما|ماذا) (?:هو )?(?:نوع|ماركه) (?:كرهبتك|سيارتك|عربيتك) (?:اللي|التي) (?:سجلتها|حفظتها) (?:عندك|في ذاكرتك)$/u,'ما نوع سيارتي')
  .replace(/^(?:ما|شنو|شنوه|شنوا) اسم (?:المدينه|البلد|المكان) (?:التي|اللي) (?:تعيش|يعيش|تسكن|يسكن) فيها? /u,'وين تسكن ');
 if(!q||/^(?:ابحث|ترجم|اكتب|انشئ|اشرح|قارن|كيف|لماذا|علاش|علاشا)(?: |$)/u.test(q))return null;
 const ask=/^(?:ما|ماذا|هل|من|شنو|شنوه|شنوهما|شنوهيا|شنوهوا|شنوة|شنوما|شكون|قل|اذكر|ذكرني|تتذكر|تعرف|تعرفش|اسم|اسمي|شسم|اش|ايش|اين|وين|فين|كم|قداش|قداه|شنيه|شنهي|شني|شنوا|تذكر)(?: |$)/u.test(q)||/(?:^| )(?:شاسمها|شاسمه|شاسمو|اسمها|اسمه|اسمو|شكون)(?: |$)/u.test(q);
 if(!ask)return null;
 const roles=abqRoleHits(q);
 // 'Where does my brother work?' is a work-location question, not a residence question.
 const where=/^(?:اين|وين|فين)(?: |$)/u.test(q);
 const requested=abqFieldHits(q);
 const workPlace=where&&requested.includes('work');
 const fields=workPlace?requested.filter(f=>f!=='home'):requested;
 const family=abqFamilyWords.filter(x=>!['عائله','عايله','اسره'].includes(x)).some(x=>abqHas(q,x));
 const explicit=/^(?:ماذا سجلت|ماذا حفظت|شنوه سجلت|شنو سجلت|ذكرني بما سجلت|هل تتذكر ما سجلت|ما الذي سجلته)(?: |$)/u.test(q);
 const self=/^(?:(?:ما|ماذا|شنو|شنوه|شنوا|هل تعرف|هل تتذكر|كم|قداش|قداه) (?:هو |هي )?(?:اسمي|عمري|عملي|مهنتي|وظيفتي|عنواني|هاتفي|دراستي|ميلادي|لوني(?: المفضل)?|(?:نوع|ماركه) (?:سيارتي|كرهبتي))|(?:اين|وين|فين) (?:اسكن|نسكن|اعيش|نعيش|اعمل|نخدم))$/u.test(q);
 if(!roles.length&&!family&&!explicit&&!self)return null;
 if(!data.enabled)return 'استخدام الذاكرة الشخصية متوقف. يمكنك تفعيله من قائمة الذاكرة الشخصية.';
 const qualifier=abqQualifier(q);
 if(roles.length>1||((roles.length||self)&&abqNested(q))||fields.length>1)return 'لم أتمكن من تحديد الشخص أو المعلومة المطلوبة بدقة. اسأل عن معلومة واحدة أو ابحث في ذاكرتك عن الموضوع.';
 if((roles.length||self)&&fields.length!==1)return abqMissing;
 const field=fields[0];
 const qterms=abqTerms(q).filter(x=>!['سجلت','سجلته','حفظت','ذكرني','بما','الذي','ماذا','تتذكر'].includes(x));
 const matches=abqEvidenceRows(data.notes).filter(n=>{
  const t=n.matchText,nr=abqRoleHits(t),nf=abqFieldHits(t);
  if(roles.length||self){
   if(abqNested(t)||nf.length!==1||nf[0]!==field)return false;
   if(workPlace&&!/(?:^| )(?:تعمل|يعمل|اعمل|تخدم|يخدم|نخدم|تشتغل|يشتغل|اشتغل) (?:في|لدي|عند|ب) \S/u.test(t)&&!/(?:^| )(?:مكان العمل|مكان عملها|مكان عمله|مقر العمل|مقر عمله|مقر عملها)(?: |$)/u.test(t))return false;
   if(roles.length){
    if(nr.length!==1||nr[0]!==roles[0])return false;
    if(qualifier&&abqQualifier(t)!==qualifier)return false;
    // Avoid notes merely mentioning a relative: require the role and field next to one another.
    const names=roles[0].query;
    const keys=abqRecallFields[field].filter(x=>!['اين','وين','فين','شكون','من هو','من هي'].includes(x));
    const qf=abqQualifier(t);
    return names.some(role=>keys.some(key=>[role+' '+key,key+' '+role,...(qf?[role+' '+qf+' '+key,key+' '+role+' '+qf]:[])].some(prefix=>t===prefix||t.startsWith(prefix+' '))));
   }
   if(nr.length)return false;
   return abqRecallFields[field].filter(x=>/ي$/.test(x)||['اسكن','نسكن','اعيش','نعيش','اعمل','نخدم','ادرس','نقرا'].includes(x)).some(key=>t.startsWith(key+' ')||t.startsWith('انا '+key+' '));
  }
  if(family)return nr.length>0||abqFamilyWords.some(x=>abqHas(t,x));
  return explicit&&qterms.length>0&&qterms.every(x=>abqTerms(t).includes(x));
 });
 if(!matches.length)return abqMissing;
 const shown=matches.slice(-12).reverse();
 const heading=(roles.length||self)&&shown.length>1?'وجدت أكثر من سجل مطابق؛ لا أستطيع الجزم بأيها الحالي. هذه النصوص المحفوظة:':shown.length===1?'حسب ما سجلته في ذاكرتي الشخصية:':'وجدت هذه المعلومات في ذاكرتي الشخصية:';
 return heading+'\n'+shown.map(n=>n.evidence).join('\n')+(matches.length>12?'\nتوجد معلومات إضافية في قائمة الذاكرة.':'');
}

function abqMemoryCommand(text){
 const m=String(text).trim().match(/^(?:سج[ّ]?ل عندك|سج[ّ]?ل في ذاكرتك|احفظ في ذاكرتك|احفظ عندك|تذك[ّ]?ر (?:[أا]نني|[أا]ني|[أا]ن)|remember that)(?:\s*[:：،]\s*|\s+|$)(.*)$/iu);
 return m?m[1].trim():null;
}
function validAbqMemory(data,max=ABQ_MEMORY_MAX){
 return !!(data&&typeof data.enabled==='boolean'&&Array.isArray(data.notes)&&data.notes.length<=max&&data.notes.every(n=>n&&typeof n.id==='string'&&typeof n.text==='string'&&n.text.trim()&&n.text.length<=ABQ_MEMORY_CHARS&&(n.category===undefined||ABQ_MEMORY_CATEGORIES.includes(n.category)))&&new Set(data.notes.map(n=>n.id)).size===data.notes.length);
}
function createAbqMemory(storage,expanded=false){
 const key=expanded?ABQ_MEMORY_V2:ABQ_MEMORY_KEY,max=expanded?1000:ABQ_MEMORY_MAX;
 function load(){
  let raw=storage.getItem(key);
  if(raw===null&&expanded){const old=storage.getItem(ABQ_MEMORY_KEY);if(old!==null){const data=JSON.parse(old);if(!validAbqMemory(data))throw Error('تعذر نقل الذاكرة القديمة.');data.notes=data.notes.map(n=>({...n,category:abqCategory(n.text)}));raw=JSON.stringify(data);storage.setItem(key,raw)}}
  if(raw===null)return {enabled:true,notes:[]};
  const data=JSON.parse(raw);if(!validAbqMemory(data,max))throw Error('تعذر قراءة الذاكرة. لم يتم استبدالها.');return data;
 }
 function update(fn){const data=load();fn(data);if(!validAbqMemory(data,max))throw Error('معلومات غير صالحة للذاكرة.');storage.setItem(key,JSON.stringify(data));return data}
 function clean(text){text=abqFactText(text);if(!text||text.length>ABQ_MEMORY_CHARS)throw Error('اكتب معلومة واضحة من 1 إلى 180 حرفًا.');return text}
 return {
  load,max,recall(query,share=false){return abqLocalRecall(load(),query,share)},context(query=''){const data=load();return data.enabled?(expanded?abqRankMemory(data.notes,query):data.notes.map(n=>n.text)):[]},
  canSearch(){const d=load();return expanded&&d.enabled&&d.notes.length>12},
  add(text,category){text=clean(text);return update(d=>{if(d.notes.some(n=>abqFactText(n.text)===text))return;if(d.notes.length>=max)throw Error('الذاكرة ممتلئة. احذف معلومة قديمة أولًا.');d.notes.push({id:crypto.randomUUID(),text,...(expanded?{category:category||abqCategory(text)}:{})})})},
  edit(id,text,category){text=clean(text);return update(d=>{const n=d.notes.find(n=>n.id===id);if(n){n.text=text;if(expanded)n.category=category||abqCategory(text)}})},
  remove(id){return update(d=>{d.notes=d.notes.filter(n=>n.id!==id)})},
  clear(){return update(d=>{d.notes=[]})},
  enable(value){return update(d=>{d.enabled=!!value})}
 };
}
function mountAbqariPersonalMemory(expanded=false){
 let storage;try{storage=localStorage}catch{storage={getItem(){throw Error('التخزين المحلي غير متاح.')},setItem(){throw Error('التخزين المحلي غير متاح.')}}}
 const memory=createAbqMemory(storage,expanded),node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
 const panel=node('dialog');panel.className='abq-history-panel abq-personal-panel';panel.setAttribute('aria-label','الذاكرة الشخصية');
 const top=node('div');top.className='abq-history-head';const close=node('button','رجوع');close.type='button';top.append(node('strong','الذاكرة الشخصية'),close);
 const privacy=node('p','لا تُحفظ معلومات تلقائيًا. احفظ ما تريد أن يتذكره عبقري فقط. المعلومات محفوظة على هذا المتصفح، وعند تفعيل استخدامها تُرسل إلى محرك الذكاء الاصطناعي مع السؤال. لا تحفظ كلمات المرور أو البيانات الحساسة. حذف معلومة لا يحذف نصها من سجل المحادثات.');privacy.className='abq-history-note';
 if(expanded)privacy.textContent='الحفظ محلي حتى 1000 معلومة. استرجاع العائلة والتفضيلات المعتادة محليًا. للبحث في أي موضوع قل: ابحث في ذاكرتي عن ثم الموضوع. إرسال الملاحظات إلى المحركات يتطلب أيضًا إذن المشاركة في إعدادات الاتصال. لا تحفظ بيانات حساسة. نُسخت ذاكرة 6.9 مرة واحدة؛ حذف معلومة هنا لا يحذف النسخة السابقة أو المحادثات التي وردت فيها.';
 const label=node('label'),toggle=node('input');toggle.type='checkbox';label.append(toggle,document.createTextNode(' استخدام الذاكرة في الإجابات'));
 const status=node('p');status.className='abq-history-status';status.setAttribute('role','status');
 const list=node('div');const add=node('button','＋ إضافة معلومة'),clear=node('button','مسح الذاكرة');add.type=clear.type='button';add.className='abq-history-new';
 const search=node('input');search.type='search';search.className='abq-history-search';search.placeholder='البحث في الذاكرة…';search.setAttribute('aria-label','البحث في الذاكرة');
 const filter=node('select');filter.setAttribute('aria-label','تصنيف الذاكرة');filter.className='abq-history-search';for(const c of ['الكل',...ABQ_MEMORY_CATEGORIES]){const opt=node('option',c);opt.value=c;filter.append(opt)}
 let shown=30;panel.append(top,privacy,label,status,add);if(expanded)panel.append(search,filter);panel.append(list,clear);document.body.append(panel);
 const entry=node('button','الذاكرة الشخصية 🧠');entry.type='button';entry.className='abq-history-new';
 const chats=document.querySelector('.abq-history-panel:not(.abq-personal-panel)');chats.querySelector('.abq-history-new').after(entry);
 function run(fn){try{fn();status.textContent='';render();return true}catch(e){status.textContent=e.message||'تعذر الحفظ.';return false}}
 function editor(id,text='',category=''){
  list.querySelectorAll('.abq-history-edit').forEach(n=>n.remove());
  const box=node('div');box.className='abq-history-edit';const field=node('input');field.value=text;field.maxLength=ABQ_MEMORY_CHARS;field.placeholder='مثال: أحب البرمجة';field.setAttribute('aria-label','المعلومة الشخصية');
  const select=node('select');select.setAttribute('aria-label','تصنيف المعلومة');select.className='abq-history-search';for(const c of ['تلقائي',...ABQ_MEMORY_CATEGORIES]){const opt=node('option',c);opt.value=c;select.append(opt)}select.value=category||'تلقائي';
  const save=node('button','حفظ المعلومة'),cancel=node('button','إلغاء');save.type=cancel.type='button';save.onclick=()=>run(()=>id?memory.edit(id,field.value,select.value==='تلقائي'?undefined:select.value):memory.add(field.value,select.value==='تلقائي'?undefined:select.value));cancel.onclick=()=>box.remove();box.append(field);if(expanded)box.append(select);box.append(save,cancel);list.prepend(box);field.focus();
 }
 function confirmAction(text,fn){
  list.querySelectorAll('.abq-history-edit').forEach(n=>n.remove());
  const box=node('div');box.className='abq-history-edit';const yes=node('button','تأكيد'),no=node('button','إلغاء');yes.type=no.type='button';yes.onclick=()=>run(fn);no.onclick=()=>box.remove();box.append(node('p',text),yes,no);list.prepend(box);
 }
 function render(){
  list.replaceChildren();let data;try{data=memory.load()}catch(e){status.textContent=e.message||'تعذر قراءة الذاكرة.';toggle.disabled=add.disabled=clear.disabled=true;return}
  toggle.checked=data.enabled;
  const count=node('p',data.notes.length+' / '+memory.max+' معلومات');count.className='abq-history-note';list.append(count);
  const q=abqNorm(search.value),matched=expanded?data.notes.filter(n=>(filter.value==='الكل'||(n.category||abqCategory(n.text))===filter.value)&&(!q||abqNorm(abqFactText(n.text)).includes(q))):data.notes;
  for(const n of matched.slice(0,expanded?shown:matched.length)){
   const row=node('div');row.className='abq-history-row';const value=node('span',n.text);value.style.cssText='overflow-wrap:anywhere;white-space:pre-wrap';const edit=node('button','تعديل'),del=node('button','حذف');edit.type=del.type='button';if(expanded){const tag=node('small',n.category||abqCategory(n.text));tag.style.cssText='display:block;color:#bcb3e4;font-size:10px';value.append(tag)}edit.onclick=()=>editor(n.id,n.text,n.category);del.onclick=()=>confirmAction('حذف هذه المعلومة؟',()=>memory.remove(n.id));row.append(value,edit,del);list.append(row);
  }
  if(expanded&&matched.length>shown){const more=node('button','عرض المزيد ('+Math.min(shown,matched.length)+' / '+matched.length+')');more.type='button';more.onclick=()=>{shown+=30;render()};list.append(more)}
  if(expanded&&data.notes.length&&!matched.length)list.append(node('p','لا توجد نتائج مطابقة.'));
  if(!data.notes.length)list.append(node('p','قل لعبقري: سجل عندك أنني أحب البرمجة.'));
  clear.disabled=!data.notes.length;
 }
 search.oninput=filter.onchange=()=>{shown=30;render()};
 entry.onclick=()=>{chats.close();render();panel.showModal()};close.onclick=()=>{panel.close();chats.showModal()};
 add.onclick=()=>editor(null);clear.onclick=()=>confirmAction('مسح جميع المعلومات الشخصية؟',()=>memory.clear());
 toggle.onchange=()=>{const checked=toggle.checked;if(!run(()=>memory.enable(checked)))render()};
 return {
  recall:(query,share=false)=>{try{return memory.recall(query,share)}catch(e){status.textContent=e.message;return 'تعذر قراءة الذاكرة الشخصية. لم تُمسح المعلومات.'}},
  context:query=>{try{return memory.context(query)}catch(e){status.textContent=e.message;return []}},
  canSearch:()=>{try{return memory.canSearch()}catch{return false}},
  command(text){const value=abqMemoryCommand(text);if(value===null)return null;if(!value)return 'ما المعلومة التي تريد حفظها؟ اكتب: سجل عندك ثم المعلومة.';
   try{const data=memory.add(value);return 'حفظت المعلومة في ذاكرتي على هذا الجهاز. ❤️'+(data.enabled?' سأستخدمها عند الحاجة في الإجابات القادمة.':' استخدام الذاكرة في الإجابات متوقف حاليًا. يمكنك تفعيله من القائمة.')}
   catch(e){return e.message||'تعذر حفظ المعلومة.'}
  }
 };
}

