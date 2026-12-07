// Shared retrieval engine: index original Quran, commentary and hadith evidence, never invent quotations.
// Lightweight Arabic lexical retrieval, not a neural semantic model.
function createEvidenceIndex(verses,commentary,hadith,facts,normalize){
 const stop=new Set('ما ماذا من في عن على الى ان او ام هل هو هي هذا هذه ذلك التي الذي الذين التي كيف لماذا متي اين اريد اريدك اعطني اذكر اخبرني قل لي نحب نعرف شنو شنوه شنوما بالله فضلك سمحت يا عبقري اشرح تفسير شرح معني معاني معنى موضوع حول جاء ورد يقول قال تحدث تتحدث يتحدث ذكر اذكرلي دلائل ادله دليل امثله مثال بعض كل القرآن القران الكريم كتاب الله سوره السوره سور السور ايه الايه ايات الايات حديث الحديث احاديث الاحاديث النبويه الرسول النبي'.split(' '));
 const aliases=[
 ['اهم','اعظم','افضل','ابرز','فضل','فضائل','عظيم','عظمه','افضليه'],
 ['ايه','ايات','الايه','الايات'],['سوره','سور','السوره','السور'],
 ['الصبر','الصابرين','صابر','يصبر','اصبر','صبر','صابرين'],
 ['الوالدين','الوالدان','والديه','والديك','ابويه','ابويك','اباء','امهات'],
 ['رحمه','الرحمه','رحيم','يرحم','رحمت'],
 ['رزق','الرزق','ارزاق','يرزق','رزقهم'],
 ['المغفره','مغفره','يغفر','غفران','استغفار','الاستغفار','اغفر'],
 ['التوبه','توبه','تاب','يتوب','توبوا'],
 ['الظلم','ظلم','ظالم','ظالمين','الظالمين'],
 ['الصدق','صدق','صادق','الصادقين','صادقين']
 ];
 const stem=w=>w.replace(/^(?:وال|فال|بال|كال|لل|ال)(?=.{3,})/u,'').replace(/(?:هم|كم|نا|ها|ون|ين|ات)$/u,m=>w.length-m.length>=4?'':m);
 const concept=new Map();for(const group of aliases){const key=stem(group[0]);for(const w of group)concept.set(stem(w),key)}
 const token=w=>concept.get(stem(w))||stem(w);
 const words=t=>normalize(t).split(' ').filter(Boolean).map(token).filter(w=>w.length>=2);
 const ignored=new Set([...stop].map(token));
 const docs=[],postings=new Map(),verseMap=new Map(verses.map(v=>[v[0]+':'+v[1],v[2]]));
 const put=(d,fields)=>{const id=docs.length;const weights=new Map();for(const [value,weight] of fields)for(const w of new Set(words(value)))if(!ignored.has(w)||w===token('ايه')||w===token('سوره'))weights.set(w,(weights.get(w)||0)+weight);docs.push(d);for(const [w,weight] of weights){if(!postings.has(w))postings.set(w,[]);postings.get(w).push([id,weight])}};
 for(const r of commentary){const s=Number(r.sura),a=Number(r.aya),text=verseMap.get(s+':'+a);if(typeof text!=='string')throw Error('Missing verse evidence');put({kind:'tafsir',s,a,row:r,verse:text},[[text,3],[r.translation,2],[r.footnotes,1]])}
 for(const r of hadith)put({kind:'hadith',row:r},[[r.title,6],[r.hadeeth,4],[r.explanation,2],[(r.categories||[]).join(' '),1]]);
 const rankWords=new Set(aliases[0].map(stem));
 function search(question,last=null){
  const n=normalize(question),raw=n.split(' ');if(!n||n.length>800)return {results:[]};
  const quranScope=/(?:^| )(?:القران|المصحف|كتاب الله|ايه|ايات|الايه|الايات|سوره|السوره|سور|السور)(?: |$)/u.test(n);
  const hadithScope=/(?:^| )(?:حديث|الحديث|احاديث|الاحاديث|السنه|الرسول|النبي)(?: |$)/u.test(n);
  const ranking=raw.some(w=>rankWords.has(stem(w)));
  const verseRank=ranking&&raw.some(w=>aliases[1].includes(w)),surahRank=ranking&&raw.some(w=>aliases[2].includes(w));
  let scope=null;for(let i=0;i<raw.length;i++)if(['سوره','السوره'].includes(raw[i])){for(let size=3;size>=1;size--){const s=facts.surah(raw.slice(i+1,i+1+size).join(' '));if(s){scope=s;break}}}
  if(!scope&&last&&/(?:هذه السوره|هذي السوره|فيها|منها)/.test(n))scope=facts.surah(last);
  let terms=[...new Set(words(n).filter(w=>!ignored.has(w)))];
  if((verseRank||surahRank)&&!scope&&terms.every(w=>w===token('اهم'))){
   // A comparative claim requires explicit source evidence, not a popularity ranking.
   const evidence=docs.filter(d=>d.kind==='hadith'&&(!scope)&&(
    verseRank&&[65059,100079].includes(Number(d.row.id))||
    surahRank&&[10112].includes(Number(d.row.id))));
   if(evidence.length)return {mode:'reported-merit',results:evidence.slice(0,1),verseRank,surahRank};
   // If the required source is missing, no unsupported superiority claim.
   return {mode:'unverified-merit',results:[]};
  }
  if(ranking)terms=terms.filter(w=>w!==token('اهم'));
  if(!terms.length)return {results:[]};
  const scores=new Map();
  for(const w of terms){const hits=postings.get(w)||[];const idf=Math.log(1+docs.length/(1+hits.length));for(const [id,weight] of hits){const d=docs[id];if(scope&&(d.kind!=='tafsir'||d.s!==scope))continue;if(hadithScope&&!quranScope&&d.kind!=='hadith')continue;if(quranScope&&!hadithScope&&d.kind!=='tafsir')continue;const v=scores.get(id)||{id,score:0,hits:0};v.score+=idf*weight;v.hits++;scores.set(id,v)}}
  const min=terms.length>=3?2:1;
  const results=[...scores.values()].filter(v=>v.hits>=min&&v.hits/terms.length>=.45).sort((a,b)=>b.hits-a.hits||b.score-a.score||a.id-b.id).slice(0,5).map(x=>docs[x.id]);
  return {mode:'related',results,scope,terms};
 }
 const chapterSamples=s=>{const rows=docs.filter(d=>d.kind==='tafsir'&&d.s===s);const n=Math.min(6,rows.length);return Array.from({length:n},(_,i)=>rows[Math.round(i*(rows.length-1)/Math.max(1,n-1))]);};
 return Object.freeze({search,chapterSamples,documentCount:docs.length});
}

// Topic headings authored as a separate index, not alterations of the publisher's commentary.
// Each range points to the unchanged commentary; no generated religious answer at runtime.
// Reference review: https://dorar.net/tafseer/1, /2, /18, /25, /112 and QuranEnc Arabic Muyassar.
const SURAH_TOPIC_INDEX=Object.freeze({
 1:[[1,4,'الثناء على الله وبيان رحمته وملكه يوم الجزاء'],[5,5,'إفراد الله بالعبادة والاستعانة به'],[6,7,'الدعاء بالهداية إلى الطريق المستقيم']],
 2:[[1,20,'صفات المؤمنين والكافرين والمنافقين'],[30,39,'قصة آدم'],[40,123,'خطاب بني إسرائيل وتذكيرهم بالنعم والعهد'],[124,152,'إبراهيم وبناء الكعبة وتحويل القبلة'],[183,187,'الصيام وأحكامه'],[196,203,'الحج والعمرة'],[221,242,'جوانب من أحكام الأسرة'],[255,255,'آية الكرسي'],[261,283,'الإنفاق والربا وتوثيق الديون'],[284,286,'الإيمان والدعاء في خاتمة السورة']],
 18:[[1,8,'الوحي والجزاء: افتتاح السورة بالحمد على إنزال القرآن وبيان أن زينة الدنيا اختبار'],[9,26,'أصحاب الكهف: فتية آمنوا بربهم فاعتزلوا قومهم ولجؤوا إلى الكهف'],[27,31,'الثبات على الوحي وملازمة أهل الإيمان'],[32,44,'صاحب الجنتين: التحذير من الغرور بالمال ونسيان المنعم'],[45,59,'زوال متاع الدنيا ومشاهد الحساب وعاقبة الظلم'],[60,82,'موسى والعبد الصالح: التعلم والصبر وحدود المعرفة البشرية'],[83,98,'ذو القرنين: استعمال ما أُعطي من قوة في العمل الصالح ومساعدة الناس على دفع فساد يأجوج ومأجوج'],[99,110,'الجزاء والتوحيد والإخلاص في العمل في خاتمة السورة']],
 25:[[1,3,'إنزال الفرقان وتوحيد الله'],[4,20,'الرد على اعتراضات المكذبين بالقرآن والرسول'],[21,34,'مشاهد الحساب والندم والتحذير من رفقاء السوء'],[35,44,'عواقب تكذيب الرسل والأمم السابقة'],[45,62,'دلائل القدرة في الخلق والنظام الكوني'],[63,77,'صفات عباد الرحمن من التواضع والعبادة والاعتدال والتوبة والدعاء']],
 112:[[1,2,'وحدانية الله وصمديته'],[3,4,'تنزيه الله عن الولد والوالد والمثيل']]
});
function resolveSurahTopics(n,facts,last){
 const q=n.replace(/^(?:(?:من فضلك|لو سمحت|يا عبقري|اريد|اريد ان اعرف|اعطني|اذكر لي|قل لي|نحب نعرف|نحب|هل يمكنك ان) )+/u,'').replace(/ (?:باختصار|بالتفصيل|لو سمحت|من فضلك|يا عبقري)$/u,'');
 const patterns=[
 /^(?:(?:ما|ما هي|ماهي|شنو|شنوه|شنوهما) )?(?:اهم ما جاء|ابرز ما جاء|اهم ما ورد|ما جاء|ما ورد|اهم المواضيع|ابرز المواضيع|اهم الموضوعات|ابرز الموضوعات|موضوعات|مواضيع|مقاصد|محاور|ملخص|تلخيص|خلاصه|مضمون|محتوي|موضوع|مقصد|اهم القصص|القصص|اهم الدروس|الدروس المستفاده|اهم العبر|العبر)(?: (?:في|من|عن))? (.+)$/u,
 /^(?:عن ماذا تتحدث|عن ماذا تتكلم|ماذا تناولت|ماذا تتناول|ماذا جاء في|ماذا ورد في|ماذا تحكي|شنو تحكي|شنوه تحكي|اش تحكي|لخص|اختصر) (.+)$/u
 ];
 for(const p of patterns){const m=p.exec(q);if(!m)continue;const scope=m[1];
  // Require an explicit Quran scope, or a clear follow-up to a known surah.
  if(/^(?:سوره|السوره) /.test(scope)){const s=facts.surah(scope.replace(/^(?:سوره|السوره) /,''));return s?{type:'surah-topics',s,a:null}:{type:'tafsir-clarify'}}
  if(last&&/^(?:هذه السوره|هذي السوره|هاذي السوره|السوره|فيها|منها|هذه|هذي)$/.test(scope))return {type:'surah-topics',s:facts.surah(last),a:null};
 }
 if(last&&/^(?:اهم ما جاء فيها|اهم ما ورد فيها|ما هي موضوعاتها|ماهي موضوعاتها|ما موضوعاتها|موضوعاتها|مقاصدها|لخصها|اختصرها|عن ماذا تتحدث|ما اهم ما جاء فيها)$/.test(q))return {type:'surah-topics',s:facts.surah(last),a:null};
 return null;
}
// Review-only retrieval of verbatim commentary; never generate or rewrite it.
function createTafsirMemory(data,facts,normalize){
 if(!data||data.source!=='https://quranenc.com/ar/browse/arabic_moyassar/'||data.edition!=='1.0.0'||data.approved!==false||data.records.length!==6236)throw Error('Invalid tafsir manifest');
 const index=new Map();
 for(const row of data.records){
  const s=Number(row.sura),a=Number(row.aya);
  if(!Number.isInteger(s)||!Number.isInteger(a)||a<1||a>facts.verseCount(s)||typeof row.translation!=='string'||!row.translation.trim()||typeof row.footnotes!=='string')throw Error('Invalid commentary reference');
  if(!index.has(s))index.set(s,new Map());
  if(index.get(s).has(a))throw Error('Duplicate commentary');
  index.get(s).set(a,row);
 }
 for(let s=1;s<=114;s++)if(index.get(s)?.size!==facts.verseCount(s))throw Error('Incomplete commentary');
 function resolve(q,last=null){
  const n=normalize(q);
  const thematic=resolveSurahTopics(n,facts,last);if(thematic)return thematic;
  const intent=/^(?:(?:هل لديك|اريد|اعطني|هات|اعرض|اكتب|ما هو|ما معني|ما معنى) )?(?:تفسير|شرح|معني|معنى) (.+)$/u.exec(n);
  const intro=/^(?:حدثني|حدثني اكثر|حدثنا|اخبرني|كلمنا|كلمني|تكلم|معلومات|نبذه|عرفني|عرفني اكثر|اشرح لي) (?:عن )?(?:سوره|السوره) (.+)$/u.exec(n);
  if(!intent&&!intro)return null;
  let scope=(intent||intro)[1],s=null,a=null;
  let m=scope.match(/^(?:الايه|ايه) (\d+) (?:من )?(?:سوره )?(.+)$/u);
  if(m){a=Number(m[1]);s=facts.surah(m[2])}
  else if((m=scope.match(/^(?:سوره )?(.+?) (?:الايه|ايه) (\d+)$/u))){s=facts.surah(m[1]);a=Number(m[2])}
  else if(/^(?:هذه السوره|هذي السوره|السوره|هذه|ذلك)$/.test(scope)){s=facts.surah(last)}
  else s=facts.surah(scope);
  if(!s)return intro||/(?:^| )(?:سوره|السوره|ايه|الايه)(?: |$)/u.test(scope)?{type:'tafsir-clarify'}:null;
  if(a!==null&&(!Number.isInteger(a)||a<1||a>facts.verseCount(s)))return {type:'tafsir-clarify'};
  return {type:intro?'surah-info':'tafsir',s,a};
 }
 const get=(s,a=null)=>a===null?Array.from(index.get(s)?.values()||[]):index.get(s)?.has(a)?[index.get(s).get(a)]:[];
 for(const [s,topics] of Object.entries(SURAH_TOPIC_INDEX))for(const [a,b,label] of topics){if(!index.get(Number(s))?.has(a)||!index.get(Number(s))?.has(b)||a>b||!label)throw Error('Invalid topic reference')}
 const topics=s=>SURAH_TOPIC_INDEX[s]||null;
 return Object.freeze({resolve,get,topics,edition:data.edition,source:data.source});
}
function mountTafsir(facts,normalize){
 const node=document.getElementById('tafsir-review-data');
 if(!node)return null;
 const raw=JSON.parse(node.textContent);
 const memory=createTafsirMemory(raw,facts,normalize);
 const quranData=JSON.parse(document.getElementById('quran-review-data').textContent);
 const hadithData=JSON.parse(document.getElementById('hadith-review-data').textContent);
 const evidence=createEvidenceIndex(quranData.verses,raw.records,hadithData.records,facts,normalize);
 function displayEvidence(found,value){
  cancelSpeech();lastReply='';replay.disabled=true;input.value='';input.blur();chatPanel.classList.add('has-conversation');bubble(value,'user');const box=bubble('','assistant');
  const add=(tag,text,parent=box)=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e};
  if(found.mode==='reported-merit')add('strong',found.verseRank?'آية الكرسي — البقرة، الآية 255':'سورة الفاتحة');
  else add('strong',found.mode==='ai-selected'?'أدلة اختارها محرك فهم السؤال من الذاكرة':'مواد مرتبطة بسؤالك من الذاكرة المحلية');
  add('p',found.mode==='reported-merit'?'ورد بيان فضلها في الحديث أدناه. لا يعني ذلك أن بقية الآيات غير مهمة، ولا نرتب جميع الآيات دون دليل.':'هذه نتائج استرجاع من المصادر، وليست حكمًا شرعيًا أو إجابة مؤكدة على كل تفاصيل السؤال.');
  let sourceParent=box;
  if(found.mode==='ai-selected'&&Array.isArray(found.explanation)&&found.explanation.length){
   const ids=found.results.map(evidenceId);
   add('strong','شرح موجز من المصادر');
   for(const point of found.explanation){
    const p=add('p',point.text);
    p.style.cssText='line-height:1.9;margin:12px 0;white-space:pre-wrap';
    const labels=point.ids.map(id=>{const d=found.results[ids.indexOf(id)];return d.kind==='tafsir'?'سورة '+facts.name(d.s)+'، الآية '+d.a:'حديث رقم '+d.row.id});
    const ref=add('small','المراجع: '+labels.join(' • '));ref.style.cssText='display:block;opacity:.8;font-size:12px';
   }
   add('p','الشرح صياغة آلية للمقاطع المختارة، وقد يخطئ في فهمها. راجع النص والتفسير أدناه؛ ليس فتوى.');
   sourceParent=document.createElement('details');sourceParent.style.cssText='margin-top:12px;border-top:1px solid #9486dd55;padding-top:10px';box.append(sourceParent);
   add('summary','عرض الأدلة الأصلية والتفسير والمراجع ('+found.results.length+')',sourceParent);
  }
  for(const d of found.results){const section=document.createElement('section');section.style.cssText='border-top:1px solid #9486dd55;padding:10px 0;margin:8px 0';sourceParent.append(section);
   if(d.kind==='tafsir'){add('strong','سورة '+facts.name(d.s)+' — الآية '+d.a,section);const p=add('p',d.verse,section);p.style.cssText='font-family:HafsReview!important;font-size:28px;line-height:2.2;white-space:pre-wrap';p.hidden=true;p.style.display='none';document.fonts.load('28px HafsReview').then(v=>{if(v.length&&v.every(f=>f.status==='loaded')){p.hidden=false;p.style.display=''}else p.remove()}).catch(()=>p.remove());add('strong','التفسير الميسر',section);add('p',d.row.translation,section);if(d.row.footnotes)add('p',d.row.footnotes,section);const a=add('a','المصدر: التفسير الميسر '+d.s+':'+d.a,section);a.href=memory.source+d.s;a.target='_blank';a.rel='noopener noreferrer'}
   else{add('strong',d.row.title,section);add('p',d.row.hadeeth,section);add('p',d.row.grade+' — '+d.row.attribution,section);add('p',d.row.explanation,section);add('p',d.row.reference,section);const a=add('a','المصدر: موسوعة الأحاديث النبوية',section);a.href='https://hadeethenc.com/ar/browse/hadith/'+d.row.id;a.target='_blank';a.rel='noopener noreferrer'}
  }
  add('p','المصادر مسترجعة حرفيًا من الذاكرة، والمحتوى الديني لا يزال للمراجعة العلمية.');box.scrollIntoView({block:'start'});
 }

 function display(r,value){
  cancelSpeech();lastReply='';replay.disabled=true;input.value='';input.blur();chatPanel.classList.add('has-conversation');bubble(value,'user');
  const box=bubble('','assistant');
  const add=(tag,t,parent=box)=>{const e=document.createElement(tag);e.textContent=t;parent.append(e);return e};
  if(r.type==='tafsir-clarify'){add('p','حدد اسم السورة أو رقم الآية المراد تفسيرها.');return}
  if(r.type==='surah-topics'){
   add('strong','أبرز موضوعات سورة '+facts.name(r.s));
   const topics=memory.topics(r.s);
   if(topics){
    add('p','عدد آيات السورة: '+facts.verseCount(r.s)+' وفق العد الكوفي. هذه عناوين موجزة لبعض موضوعاتها، وليست نص القرآن أو فتوى.');
    for(const [a,b,label] of topics){const section=document.createElement('section');section.style.cssText='border-top:1px solid #9486dd55;padding:10px 0;margin:8px 0';box.append(section);add('strong',label,section);add('p','الآيات '+a+(a===b?'':'–'+b),section);const details=document.createElement('details');section.append(details);add('summary','عرض التفسير الميسر للآيات',details);let loaded=false;details.addEventListener('toggle',()=>{if(!details.open||loaded)return;loaded=true;for(const row of memory.get(r.s).slice(a-1,b)){add('strong','تفسير الآية '+row.aya,details);const p=add('p',row.translation,details);p.style.whiteSpace='pre-wrap';if(row.footnotes){const foot=add('p',row.footnotes,details);foot.style.whiteSpace='pre-wrap'}}});}
    const ref=add('a','مرجع الموضوعات: موسوعة التفسير — الدرر السنية');ref.href='https://dorar.net/tafseer/'+r.s;ref.target='_blank';ref.rel='noopener noreferrer';
   }else{add('p','لم يُستكمل الفهرس الموضوعي المختصر لهذه السورة بعد. التفسير الكامل متاح من الذاكرة المحلية.');}
   const full=add('button','عرض التفسير الكامل');full.type='button';full.className='reply-listen';full.onclick=()=>{if(!busy)display({type:'tafsir',s:r.s,a:null},'تفسير سورة '+facts.name(r.s))};
   const link=add('a','المصدر: التفسير الميسر — مجمع الملك فهد، QuranEnc.com، الإصدار '+memory.edition);link.href=memory.source+r.s;link.target='_blank';link.rel='noopener noreferrer';
   add('p','فهرس موضوعي أولي للمراجعة العلمية، منفصل عن نص التفسير الأصلي.');box.scrollIntoView({block:'start'});return;
  }
  add('strong','سورة '+facts.name(r.s)+' — '+(r.type==='surah-info'?'تعريف بالسورة':'التفسير الميسر'));
  if(r.type==='surah-info'){
   add('p','ترتيبها في المصحف: '+r.s+'، وعدد آياتها: '+facts.verseCount(r.s)+' وفق العد الكوفي.');
   add('p','فيما يلي التفسير الميسر للسورة، وليس ملخصًا مولدًا آليًا.');
  }
  const rows=memory.get(r.s,r.a);
  if(!rows.length){add('p','التفسير غير متاح لهذا المرجع.');return}
  const body=document.createElement('div');box.append(body);
  let shown=0;
  const more=document.createElement('button');more.type='button';more.className='reply-listen';
  function next(){
   if(shown>=rows.length)return;
   for(const row of rows.slice(shown,shown+12)){
    const section=document.createElement('section');section.style.cssText='border-top:1px solid #9486dd55;padding:10px 0;margin:8px 0';body.append(section);
    add('strong','تفسير الآية '+row.aya,section);const p=add('p',row.translation,section);p.style.whiteSpace='pre-wrap';
    if(row.footnotes){const foot=add('p',row.footnotes,section);foot.style.whiteSpace='pre-wrap'}
   }
   shown=Math.min(shown+12,rows.length);more.hidden=shown===rows.length;more.disabled=more.hidden;more.style.display=more.hidden?'none':'';more.textContent='عرض المزيد ('+shown+' / '+rows.length+')';
  }
  more.onclick=next;box.append(more);next();
  const link=add('a','المصدر: التفسير الميسر — مجمع الملك فهد، QuranEnc.com، الإصدار '+memory.edition);
  link.href=memory.source+r.s;link.target='_blank';link.rel='noopener noreferrer';
  add('p','نص التفسير كما ورد من الناشر؛ نسخة مراجعة داخلية. لا قراءة صوتية اصطناعية.');
  box.scrollIntoView({block:'start'});
 }
 return Object.freeze({...memory,display,evidence,displayEvidence});
}
