import fs from 'node:fs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const {requestGeneralAnswer,identityAnswer,religiousContent}=new Function(read('./context-guard.js')+'\n'+read('./general-answer.js')+'\nreturn {requestGeneralAnswer,identityAnswer,religiousContent}')();
const cases=[
 ['ما هي الذرة',/نواة|إلكترون|الكترون/],
 ['كم حاصل جمع 7 و5',/(?<!\d)(12|١٢)(?!\d)/],
 ['ما عاصمة تونس',/تونس/],
 ['كيف يعمل الحاسوب',/معالج|تعليمات|معالجة/],
 ['ترجم hello إلى الفرنسية',/bonjour|salut/i],
 ['كم عدد كواكب المجموعة الشمسية',/ثمان|8|٨/],
 ['ما هي وظيفة القلب',/ضخ|الدم/],
 ['ما معنى التبخر',/بخار|غاز/],
 ['اكتب دالة Python لجمع عددين',/def|lambda/i],
 ['ما الفرق بين RAM و SSD',/ذاكرة|تخزين/],
 ['Explique la photosynthèse en français',/lumière|plante|chlorophylle/i],
 ['ما هي عاصمة إيطاليا',/روما|Rome/i]
];
let failed=0,attempted=0;
const endpoint='https://abqari-ai-server.gueddich46.workers.dev';
const fetcher=(url,opts)=>fetch(url,{...opts,headers:{...opts.headers,Origin:'https://gueddich46-lab.github.io','User-Agent':'Abqari-internal-review/4.0'}});
const identity=identityAnswer('من انت');if(!identity||religiousContent(identity))throw Error('Identity failed');
console.log('LOCAL_IDENTITY PASS');
for(const [q,expected] of cases){
 attempted++;
 try{
  const result=await requestGeneralAnswer(q,[],endpoint,fetcher);
  const ok=result.status==='ok'&&expected.test(result.reply);
  console.log(JSON.stringify({q,status:result.status,ok,attempts:result.attempts}));
  if(!ok)failed++;
 }catch(e){console.log(JSON.stringify({q,error:e.message}));failed++;break}
}
console.log('VISIBILITY_SUMMARY',JSON.stringify({planned:cases.length,attempted,passed:attempted-failed,failed}));
if(failed||attempted!==cases.length)process.exitCode=1;
