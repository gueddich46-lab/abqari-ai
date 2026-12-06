// Intent, scope, and the answer are separate. The index, not the model, supplies facts.
function createQuranFacts(names,verses,normalize){
 const norm=s=>normalize(String(s??'')).replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
 const byName=new Map(names.map((name,i)=>[norm(name),i+1]));
 const counts=new Map(names.map((_,i)=>[i+1,0]));
 for(const v of verses){if(!counts.has(v[0]))throw Error('Invalid surah');counts.set(v[0],counts.get(v[0])+1)}
 const filler=new Set(('كم ما ماهو ماهي ماعدد هو هي العدد عدد من في داخل ضمن يوجد توجد هناك يبلغ تبلغ يصل تصل يضم تضم يحتوي تحتوي يحتويها تحتويها يتالف تتالف مكون مكونه اجمالي مجموع كامل كل الكلي الكليه بالضبط فقط لو سمحت فضلك ارجوك اريد معرفه اعرف اخبرني احسب قل لي ممكن هل يمكنك ان تقول تخبرني تعرف نعرف قداش شحال شنوه شنو شنوما اش عندها فيها عندنا عندي نحب تنجم بالله يا عبقري وكم وما').split(' '));
 const ayahWords=new Set(['ايه','ايات','الايات','الايه','اياتها','اياته']);
 const chapterWords=new Set(['سوره','سور','السوره','السور','سورها']);
 const orderWords=new Set(['ترتيب','ترتيبها','رقم','رقمها']);
 const contextWords=new Set(['عددها','عددهم','اياتها','اياته','ترتيبها','رقمها','فيها','عندها','هذه','هذي','هاذي','السوره']);
 const quranNames=new Set(['القران','القران الكريم','المصحف','المصحف الشريف','كتاب الله']);
 function surah(value){if(typeof value==='number')return Number.isInteger(value)&&counts.has(value)?value:null;const q=norm(value).replace(/^سوره /,'');return /^\d+$/.test(q)&&counts.has(Number(q))?Number(q):byName.get(q)||null}
 function fact(kind,s){if(kind==='totalAyahs')return {kind,number:verses.length};if(kind==='totalSurahs')return {kind,number:names.length};s=surah(s);if(!s||!['count','order'].includes(kind))return null;return {kind,s,number:kind==='order'?s:counts.get(s),name:names[s-1]}}
 function resolve(value,last=null){
  const q=norm(value);if(!q||q.length>300)return null;
  let t=q.split(' ');
  // Correct only known keyboard slips in an explicitly Quran-scoped lookup.
  if(t.some(x=>['القران','المصحف','سوره','السوره'].includes(x)))t=t.map(x=>({ابات:'ايات',ابه:'ايه',الابات:'الايات',الابه:'الايه'})[x]||x);
  const shortScope=t.filter(x=>!ayahWords.has(x)).join(' ');
  if(t.some(x=>ayahWords.has(x))&&quranNames.has(shortScope)){
   return {...fact('totalAyahs'),ambiguous:true};
  }
  const hasCount=t.some(x=>/^(كم|عدد|العدد|اجمالي|مجموع|قداش|شحال|وكم|ماعدد|عددها|عددهم)$/.test(x));
  const hasAyah=t.some(x=>ayahWords.has(x)),hasChapter=t.some(x=>chapterWords.has(x)),hasOrder=t.some(x=>orderWords.has(x)),hasContext=t.some(x=>contextWords.has(x));
  if(!hasCount&&!hasOrder)return null;
  if(t.some(x=>/^(عن|حول|تتحدث|تتكلم|تذكر|ذكر|ورد|وردت|التي|اللتي|تفسير|معني|سبب|نزول|تشبه|قبل|بعد|اكثر|اقل|الاطول|الاقصر|مكيه|مدنيه|او|ام|مقارنه|مجموعهما)$/.test(x)))return null;
  if(hasOrder&&hasCount&&hasAyah)return null;
  if(t.includes('هل')&&!t.includes('يمكنك'))return null;
  const scope=t.filter(x=>!filler.has(x)&&!ayahWords.has(x)&&!chapterWords.has(x)&&!orderWords.has(x)&&!contextWords.has(x)).join(' ');
  if(quranNames.has(scope)){if(hasOrder||hasAyah&&hasChapter)return null;if(hasAyah)return fact('totalAyahs');if(hasChapter)return fact('totalSurahs');return null}
  const s=byName.get(scope)||(hasChapter&&/^\d+$/.test(scope)?surah(scope):null);
  if(s&&(hasAyah||hasOrder||hasChapter||hasContext))return fact(hasOrder?'order':'count',s);
  if(!scope&&hasContext)return last&&counts.has(last)?fact(hasOrder?'order':'count',last):{kind:'clarify'};
  if(hasChapter&&(hasAyah||hasOrder||hasCount))return {kind:'clarify'};
  return null;
 }
 return Object.freeze({resolve,fact,surah,name:s=>names[s-1]||null,verseCount:s=>counts.get(s)||0});
}
