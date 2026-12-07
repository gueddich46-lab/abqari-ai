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
 return Object.freeze({resolve,get,edition:data.edition,source:data.source});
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
