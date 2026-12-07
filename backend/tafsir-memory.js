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
 const memory=createTafsirMemory(JSON.parse(node.textContent),facts,normalize);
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
 return Object.freeze({...memory,display});
}
