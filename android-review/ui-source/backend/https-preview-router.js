(()=>{'use strict';
const raw=document.getElementById('hadith-review-data');
const data=JSON.parse(raw.textContent),records=data.records;
if(!Array.isArray(records)||records.length!==3581||new Set(records.map(r=>r.id)).size!==records.length)throw Error('Invalid hadith review dataset');
const norm=s=>String(s??'').normalize('NFKC').replace(/[\p{M}\u0640]/gu,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const indexed=records.map(r=>({r,t:norm(r.title),b:norm(r.hadeeth),c:norm(r.categories.join(' '))}));
function search(q){const k=norm(q);if(/^\d+$/.test(k))return records.filter(r=>String(r.id)===k);if(k.length<2)return [];const terms=k.split(' ').filter(Boolean);if(terms.length>12)return [];return indexed.map(x=>({r:x.r,score:terms.reduce((n,t)=>n+(x.t.includes(t)?5:x.b.includes(t)?3:x.c.includes(t)?1:0),0),matches:terms.every(t=>x.t.includes(t)||x.b.includes(t)||x.c.includes(t))})).filter(x=>x.matches).sort((a,b)=>b.score-a.score||a.r.id-b.r.id).slice(0,8).map(x=>x.r)}
function el(tag,value){const d=document.createElement(tag);d.textContent=value;d.style.whiteSpace='pre-wrap';return d}
function field(parent,title,value){if(!value)return;parent.append(el('strong',title),el('p',value))}
function display(q,userText){if(busy)return;cancelSpeech();lastReply='';replay.disabled=true;input.value='';input.blur();chatPanel.classList.add('has-conversation');bubble(userText||q,'user');const box=bubble('','assistant');const results=search(q);box.append(el('strong','أحاديث وشروح من الذاكرة المحلية — للمراجعة فقط'));if(!results.length){box.append(el('p','لا توجد نتيجة مطابقة. جرّب كلمة أخرى أو رقم الحديث. لا تُنشأ أحاديث بديلة بالذكاء الاصطناعي.'));return}for(const r of results){const section=document.createElement('section');section.style.cssText='border-top:1px solid #9486dd55;margin:12px 0;padding-top:10px';field(section,'متن الحديث',r.hadeeth);field(section,'درجة الحديث بحسب المصدر',r.grade);field(section,'التخريج',r.attribution);field(section,'المراجع',r.reference);field(section,'شرح الموسوعة',r.explanation);field(section,'المعرّف والإصدار',String(r.id)+' — '+String(r.version));const a=el('a','المصدر: موسوعة الأحاديث النبوية');a.href='https://hadeethenc.com/ar/browse/hadith/'+r.id;a.target='_blank';a.rel='noopener noreferrer';section.append(a);box.append(section)}box.append(el('p','نتائج مطابقة كلمات، وليست فتوى أو حكمًا على ملاءمة الحديث للسؤال. لم تستكمل المراجعة العلمية.'));box.scrollIntoView({block:'start'});}
window.ABQARI_LOCAL_HADITH=Object.freeze({search,display,normalize:norm});
})();
(()=>{'use strict';
const quran=window.ABQARI_LOCAL_QURAN,hadith=window.ABQARI_LOCAL_HADITH;
const tafsir=typeof mountTafsir==='function'?mountTafsir(quran.facts,hadith.normalize):null;
const note=document.querySelector('.religious-notice');
note.textContent='نسخة اختبار عبر HTTPS • القرآن والأحاديث من الذاكرة المحلية. المحتوى الديني للمراجعة ولم يعتمد للنشر النهائي.';
if(tafsir)note.textContent='نسخة مراجعة • القرآن والأحاديث والتفسير الميسر من الذاكرة المحلية، لم تعتمد علميًا للنشر النهائي.';
note.style.cssText='font-size:11px;line-height:1.6;color:var(--muted);padding:4px 2px;margin:4px 0';
const topic='الصبر|الصدقه|الرحمه|الصدق|الامانه|التواضع|الشكر|الاخلاص|الاحسان|العفو|التسامح|بر الوالدين|حسن الخلق|صلة الرحم|التوكل|الرفق|الغضب';
const topicPattern=new RegExp('^(?:(?:ما هو|ما هي|ما معني|حدثني عن|تكلم عن|اخبرني عن|اريد ان اعرف عن|اشرح لي|كلمنا عن) )?('+topic+')$','u');
let lastLocal=false,lastSurah=null,lastQuestion='';
// The dedicated release URL must never fall back to the old UI or old engine when a browser drops its query string.
const FIXED_INTERFACE_RELEASE=/\/abqari-(?:6-(?:2-interface|3-floating|4-responsive|5-clear|6(?:-2)?-gateway|7-fast-connect|8-history|9-memory)|7-(?:0-memory|1-display))-review\.html$/.test(location.pathname);
const BRAIN_ON=FIXED_INTERFACE_RELEASE||new URLSearchParams(location.search).get('ai-brain')==='1';
const SEMANTIC_ON=BRAIN_ON||new URLSearchParams(location.search).get('ai-intent')==='1';
const DISPLAY_ON=/\/abqari-7-1-display-review\.html$/.test(location.pathname);
const EXPANDED_ON=DISPLAY_ON||/\/abqari-7-0-memory-review\.html$/.test(location.pathname);
const PERSONAL_ON=EXPANDED_ON||/\/abqari-6-9-memory-review\.html$/.test(location.pathname);
const HISTORY_ON=PERSONAL_ON||/\/abqari-6-8-history-review\.html$/.test(location.pathname);
const FAST_CONNECT_ON=HISTORY_ON||/\/abqari-6-7-fast-connect-review\.html$/.test(location.pathname);
const GATEWAY_ON=FAST_CONNECT_ON||/\/abqari-6-6-2-gateway-review\.html$/.test(location.pathname);
const GATEWAY_ENDPOINT='https://abqari-gateway-review.gueddich46.workers.dev';
const gateway=GATEWAY_ON?createAbqariGatewayClient(GATEWAY_ENDPOINT,document.querySelector('.conversation-heading'),FAST_CONNECT_ON):null;
const INTENT_PREVIEW_ENDPOINT=GATEWAY_ON?GATEWAY_ENDPOINT:'https://abqari-intent-preview.gueddich46.workers.dev';
let intentTokenInput=null,intentCheck=null,intentStatus=null;
if(SEMANTIC_ON&&!GATEWAY_ON){
 const panel=document.createElement('section');panel.style.cssText='margin:12px 0;padding:14px;border:1px solid #9486dd66;border-radius:16px;box-sizing:border-box;max-width:100%';
 const heading=document.createElement('strong');heading.textContent=BRAIN_ON?'عبقري 6.0 — العقل الرئيسي':'محرك عبقري 5.0 — تجربة خاصة';
 const label=document.createElement('label');label.style.cssText='display:block;margin:12px 0 6px;color:var(--muted);font-size:14px';label.textContent='رمز تجربة المحرك الجديد';
 intentTokenInput=document.createElement('input');intentTokenInput.type='password';intentTokenInput.autocomplete='off';intentTokenInput.maxLength=256;intentTokenInput.placeholder='أدخل رمز INTENT_TOKEN فقط';intentTokenInput.setAttribute('aria-label','رمز تجربة المحرك الجديد');intentTokenInput.style.cssText='display:block;width:100%;box-sizing:border-box;padding:12px;margin:6px 0;border-radius:8px;min-width:0;font-size:16px';
 label.append(intentTokenInput);
 intentCheck=document.createElement('button');intentCheck.type='button';intentCheck.className='reply-listen';intentCheck.textContent='اختبار الاتصال بالمحرك الجديد';intentCheck.style.cssText='width:100%;justify-content:center;padding:12px;box-sizing:border-box;margin:10px 0';
 intentStatus=document.createElement('p');intentStatus.id='intent-connection-status';intentStatus.setAttribute('role','status');intentStatus.style.cssText='font-size:14px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere;margin:8px 0 0';
 function report(message,ok=false){intentStatus.textContent=message;intentStatus.style.color=ok?'#86efac':'inherit'}
 report('لم يتم اختبار الاتصال بعد.');
 intentTokenInput.addEventListener('input',()=>report('لم يتم اختبار الرمز الحالي.'));
 intentCheck.onclick=async()=>{
  if(busy||ragChecking)return;
  if(intentTokenInput.value.trim().length<24){report('أدخل رمز INTENT_TOKEN (24 حرفًا على الأقل).');return}
  if(!ONLINE_OK){report('افتح صفحة التجربة عبر HTTPS.');return}
  ragChecking=true;intentCheck.disabled=true;intentTokenInput.disabled=true;send.disabled=true;
  report('جارٍ التحقق من الرمز واستجابة الذكاء الاصطناعي…');
  try{
   const result=await (BRAIN_ON?requestBrain:requestSemanticIntent)('كم حاصل جمع 7 و5؟ أجب بالرقم فقط.',[],null,INTENT_PREVIEW_ENDPOINT,semanticPreviewFetch);
   const normalized=result.answer.replace(/[٠-٩]/g,c=>String(c.charCodeAt(0)-1632)).replace(/[۰-۹]/g,c=>String(c.charCodeAt(0)-1776)).replace(/[\s*.‎‏]/g,'');
   if(result.route==='general'&&normalized==='12')report('✓ الاتصال بالخادم ناجح\n✓ رمز الحماية مقبول\n✓ النموذج أجاب عن اختبار 7 + 5 بصورة صحيحة.\nيمكنك بدء المحادثة.',true);
   else report('وصلت استجابة من الخادم، لكن النموذج لم يجتز سؤال الاختبار. لم يتم تأكيد نجاح الاتصال الكامل.');
  }catch(e){report(e?.message||'تعذر الاتصال بالمحرك.')}
  finally{ragChecking=false;intentCheck.disabled=false;intentTokenInput.disabled=false;send.disabled=false}
 };
 panel.append(heading,label,intentCheck,intentStatus);note.after(panel);
}
function semanticPreviewFetch(url,opts){
 if(GATEWAY_ON)return gateway.request(url,opts);
 if(!['/intent','/brain','/brain-explain'].some(path=>url===INTENT_PREVIEW_ENDPOINT+path))throw Error('Unexpected intent destination');
 const token=intentTokenInput?.value.trim()||'';
 if(token.length<24)throw Error('أدخل رمز تجربة المحرك الجديد.');
 return fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+token}});
}
if(SEMANTIC_ON)note.textContent+=' • محرك فهم القصد التجريبي مفعّل؛ الأسئلة وسياقها تُرسل إلى خدمة الذكاء الاصطناعي.';
// Explicit test opt-in only until the new server route has been deployed and verified.
const AI_MEMORY_ON=FIXED_INTERFACE_RELEASE||new URLSearchParams(location.search).get('ai-memory')==='1';
const AI_ANSWER_ON=FIXED_INTERFACE_RELEASE||new URLSearchParams(location.search).get('ai-answer')==='1';
const RAG_PREVIEW_ENDPOINT=GATEWAY_ON?GATEWAY_ENDPOINT:'https://abqari-memory-review.gueddich46.workers.dev';
let ragTokenInput=null,ragStatus=null,ragCheck=null,ragChecking=false;
function setRagStatus(message){if(ragStatus)ragStatus.textContent=message}
function ragErrorMessage(e){
 const stage=e.ragStage==='select'?'اختيار الأدلة':'فهم السؤال';
 const code=e.ragStatus,detail=e.ragCode;
 if(code===401)return GATEWAY_ON?'انتهت جلسة الاتصال الآمن. أعد المحاولة.':'رفض الخادم رمز الحماية (401). تحقق من الرمز دون مشاركته.';
 if(code===403)return 'رفض الاتصال بالخادم (403).';
 if(code===429)return 'بلغت الخدمة حد الطلبات مؤقتًا (429).';
 if(code===503)return 'إعدادات الخادم أو رمز الحماية غير مكتملة (503).';
 if(detail==='Invalid model output')return 'وصل رد من النموذج لكن صيغته غير صالحة — '+stage+' (502).';
 if(detail==='RAG model unavailable')return 'تعذر الوصول إلى نموذج الذكاء الاصطناعي — '+stage+' (502).';
 if(code)return 'تعذر '+stage+' — HTTP '+code+'.';
 return 'تعذر الاتصال أو انتهت مهلة الطلب. تحقق من الإنترنت.';
}
function ragReport(stage){
 const messages={'plan-ok':'نجح فهم السؤال بالنموذج. جارٍ البحث…','candidates-ok':'وُجدت أدلة. جارٍ اختيار المناسب…','selection-ok':'نجح فهم السؤال واختيار الأدلة بالذكاء الاصطناعي.','explain-start':'جارٍ صياغة شرح موجز من الأدلة…','explain-ok':'نجح الشرح المرتبط بالمصادر.','explain-fallback':'تعذر الشرح؛ تم الحفاظ على الأدلة الأصلية.','invalid-plan':'خطة النموذج غير صالحة.','clarify':'لم يحدد النموذج المقصود بدقة.','no-candidates':'فهم النموذج السؤال لكن لم يسترجع البحث أدلة مناسبة.','invalid-selection':'اختيار النموذج للمراجع غير صالح.','no-selection':'لم يجد النموذج أدلة كافية بين نتائج البحث.'};
 if(messages[stage])setRagStatus(messages[stage]);
}
if(AI_MEMORY_ON&&tafsir&&!GATEWAY_ON){
 const settings=document.createElement('details');
 settings.style.cssText='padding:8px 0;max-width:100%';
 const title=document.createElement('summary');title.textContent='تفعيل فهم السؤال بالذكاء الاصطناعي — تجربة خاصة';
 const description=document.createElement('p');description.textContent='أدخل رمز التجربة الخاص بخادم الذاكرة (ليس مفتاح Groq). لا يُحفظ الرمز بعد إغلاق الصفحة. ترسل أسئلة الذاكرة والمقاطع المختارة إلى الخادم عند تفعيل التجربة.';
 ragTokenInput=document.createElement('input');ragTokenInput.type='password';ragTokenInput.autocomplete='off';ragTokenInput.maxLength=256;ragTokenInput.placeholder='رمز التجربة الخاص';ragTokenInput.setAttribute('aria-label','رمز تجربة الذاكرة');ragTokenInput.style.cssText='width:100%;box-sizing:border-box;padding:10px';
 ragCheck=document.createElement('button');ragCheck.type='button';ragCheck.className='reply-listen';ragCheck.textContent='اختبار الاتصال بالذكاء الاصطناعي';
 ragStatus=document.createElement('p');ragStatus.setAttribute('role','status');ragStatus.style.cssText='font-size:14px;line-height:1.7;white-space:pre-wrap;overflow-wrap:anywhere';ragStatus.textContent='لم يتم اختبار الاتصال بعد.';
 ragCheck.onclick=async()=>{
  if(busy||ragChecking)return;
  if(ragTokenInput.value.trim().length<24){setRagStatus('أدخل رمز الحماية الصحيح (24 حرفًا على الأقل).');return}
  ragChecking=true;ragCheck.disabled=true;send.disabled=true;setRagStatus('جارٍ اختبار فهم السؤال واختيار الأدلة…');
  try{const result=await requestRagEvidence('ماذا يعلمنا القرآن عن التعامل مع مصاعب الحياة؟',null,quran.facts,tafsir.evidence,RAG_PREVIEW_ENDPOINT,privateRagFetch,'',ragReport,AI_ANSWER_ON);
   if(result?.type==='rag-evidence')setRagStatus('نجح الاختبار الحقيقي: فهم السؤال واختيار '+result.found.results.length+' من الأدلة.'+(AI_ANSWER_ON?(result.found.explanation?' ونجحت صياغة الشرح المرتبط بالمصادر.':' تعذر الشرح الإضافي؛ الأدلة متاحة.') : ''));
   else if(result)setRagStatus('اتصل النموذج لكن اختار نوع استرجاع مختلفًا. لم ينجح اختبار الأدلة.');
  }catch(e){setRagStatus(ragErrorMessage(e))}
  finally{ragChecking=false;ragCheck.disabled=false;send.disabled=false}
 };
 settings.append(title,description,ragTokenInput,ragCheck,ragStatus);note.after(settings);
}
function privateRagFetch(url,opts){
 if(GATEWAY_ON)return gateway.request(url,opts);
 if(url!==RAG_PREVIEW_ENDPOINT+'/memory-rag')throw Error('Unexpected preview destination');
 const token=ragTokenInput?.value.trim()||'';if(token.length<24)throw Error('Private preview token missing');
 return fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+token}});
}

// Preserve original math source for history, and never interpret model HTML.
function abqMathNode(tex,display=false){
 const node=document.createElement('span');node.className='brain-math'+(display?' brain-math-display':'');node.dir='ltr';
 node.dataset.tex=String(tex).slice(0,4000);node.dataset.display=display?'1':'0';node.textContent=node.dataset.tex;
 if(tex.length<=4000&&window.katex){try{window.katex.render(tex,node,{displayMode:display,throwOnError:true,trust:false,strict:'ignore',maxExpand:100,maxSize:20,output:'htmlAndMathml'});node.dataset.rendered='1'}catch{node.textContent=tex}}
 return node;
}
function appendReadableAnswer(target,raw){
 const text=String(raw??'').replace(/\r\n?/g,'\n');
 const el=(tag,cls,parent)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(parent)parent.append(node);return node};
 // Render only a small Markdown subset via DOM text nodes, never model HTML.
 function inline(parent,line){
  if(DISPLAY_ON){
   const re=/(\x60[^\x60\n]+\x60|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$|\$[^$\n]+\$)/g;
   let last=0,match;
   while((match=re.exec(line))){
    plain(parent,line.slice(last,match.index));const token=match[0];
    if(token.charCodeAt(0)===96){const code=el('code','',parent);code.textContent=token.slice(1,-1)}
    else {const display=token.startsWith('\\[')||token.startsWith('$$'),n=token.startsWith('$')&&!display?1:2;parent.append(abqMathNode(token.slice(n,-n),display))}
    last=re.lastIndex;
   }
   plain(parent,line.slice(last));return;
  }
  plain(parent,line);
 }
 function plain(parent,line){
  const parts=line.split(/(\*\*[^*\n]+\*\*|__[^_\n]+__|\x60[^\x60\n]+\x60|\*[^*\n]+\*|_[^_\n]+_)/g);
  for(const part of parts){
   const bold=part.startsWith('**')&&part.endsWith('**')||part.startsWith('__')&&part.endsWith('__');
   const emphasis=!bold&&(part.startsWith('*')&&part.endsWith('*')||part.startsWith('_')&&part.endsWith('_'));
   const code=part.startsWith('\x60')&&part.endsWith('\x60');
   if(bold||emphasis||code){const item=el(bold?'strong':emphasis?'em':'code','',parent);item.textContent=part.slice(bold?2:1,bold?-2:-1);}
   else parent.append(document.createTextNode(part));
  }
 }
 const lines=text.split('\n');
 const cells=line=>line.trim().replace(/^\||\|$/g,'').split('|').map(x=>x.trim());
 const separator=line=>line&&cells(line).length>=2&&cells(line).every(x=>/^:?-{3,}:?$/.test(x));
 const content=el('div','brain-readable',target);content.dir='auto';
 for(let i=0;i<lines.length;i++){
  const line=lines[i],trim=line.trim();if(!trim)continue;
  if(/^(\x60{3}|~{3})/.test(trim)){
   const buf=[];while(i+1<lines.length&&!/^(\x60{3}|~{3})/.test(lines[i+1].trim()))buf.push(lines[++i]);if(i+1<lines.length)i++;
   const pre=el('pre','',content);const code=el('code','',pre);code.textContent=buf.join('\n');continue;
  }
  if(DISPLAY_ON&&(trim.startsWith('\\[')||trim.startsWith('$$'))){
   const left=trim.slice(0,2),right=left==='$$'?'$$':'\\]';let buf=trim.slice(2),j=i;
   while(!buf.includes(right)&&j+1<lines.length)buf+='\n'+lines[++j];
   const at=buf.indexOf(right);if(at>=0){content.append(abqMathNode(buf.slice(0,at).trim(),true));const tail=buf.slice(at+2).trim();if(tail)inline(el('p','',content),tail);i=j;continue}
  }
  if(trim.includes('|')&&separator(lines[i+1])&&cells(trim).length===cells(lines[i+1]).length){
   if(DISPLAY_ON){
    const headers=cells(trim),wrap=el('div','brain-vertical-table',content);wrap.setAttribute('aria-label','جدول مرتب عموديًا');i++;
    while(i+1<lines.length&&lines[i+1].includes('|')&&cells(lines[i+1]).length===headers.length){
     const values=cells(lines[++i]),row=el('section','brain-table-card',wrap);
     headers.forEach((header,j)=>{const field=el('div','brain-table-field',row);inline(el('strong','brain-table-label',field),header);inline(el('div','brain-table-value',field),values[j])});
    }
    continue;
   }
   const headers=cells(trim),wrap=el('div','brain-table-scroll',content);wrap.tabIndex=0;wrap.setAttribute('aria-label','جدول قابل للتمرير أفقيًا');
   const table=el('table','brain-answer-table',wrap),thead=el('thead','',table),head=el('tr','',thead);
   headers.forEach(h=>{const th=el('th','',head);th.scope='col';inline(th,h)});const tbody=el('tbody','',table);i++;
   while(i+1<lines.length&&lines[i+1].includes('|')&&cells(lines[i+1]).length===headers.length){const tr=el('tr','',tbody);cells(lines[++i]).forEach(v=>inline(el('td','',tr),v))}
   continue;
  }
  const title=trim.match(/^#{1,6}\s+(.+)$/);if(title){inline(el('h3','',content),title[1]);continue}
  const list=trim.match(/^([-*+]|\d+[.)])\s+(.+)$/);
  if(list){const ordered=/^\d/.test(list[1]);const ul=el(ordered?'ol':'ul','',content);if(ordered)ul.start=parseInt(list[1],10);inline(el('li','',ul),list[2]);
   while(i+1<lines.length){const m=lines[i+1].trim().match(/^([-*+]|\d+[.)])\s+(.+)$/);if(!m||/^\d/.test(m[1])!==ordered)break;inline(el('li','',ul),m[2]);i++}continue;
  }
  if(/^[-*_]{3,}$/.test(trim)){el('hr','',content);continue}
  inline(el('p','',content),line);
 }
}
function showBrainSources(box,sources){
 const panel=document.createElement('details');panel.className='brain-sources';panel.open=true;
 const summary=document.createElement('summary');summary.textContent='مصادر البحث ('+sources.length+')';panel.append(summary);
 for(const [i,source] of sources.entries()){
  const item=document.createElement('a');item.className='brain-source';item.href=source.url;item.target='_blank';item.rel='noopener noreferrer';
  const title=document.createElement('strong');title.textContent=(i+1)+'. '+source.title;
  const host=document.createElement('small');host.dir='ltr';host.textContent=new URL(source.url).hostname;
  item.append(title,host);panel.append(item);
 }
 box.append(panel);
}
if(BRAIN_ON){
 const style=document.createElement('style');style.textContent='.brain-readable{min-width:0;overflow-wrap:anywhere;line-height:1.8;white-space:normal}.brain-readable p{margin:.55em 0;white-space:pre-wrap}.brain-readable h3{font-size:1.06em;margin:.9em 0 .4em}.brain-readable ul,.brain-readable ol{padding-inline-start:1.5em;margin:.6em 0}.brain-readable li{margin:.2em 0}.brain-readable pre{max-width:100%;overflow:auto;white-space:pre;direction:ltr;text-align:left;background:#7782a41c;padding:12px;border-radius:10px}.brain-readable code{font-size:.86em;overflow-wrap:anywhere}.brain-table-scroll{overflow-x:auto;max-width:100%;margin:12px 0;border:1px solid #9486dd55;border-radius:10px}.brain-answer-table{border-collapse:collapse;width:100%;min-width:260px;font-size:.88em;text-align:start}.brain-answer-table th,.brain-answer-table td{padding:9px 10px;text-align:start;vertical-align:top;border-bottom:1px solid #9486dd33}.brain-answer-table th{background:#9486dd20}.brain-sources{margin:12px 0 4px;padding:10px;border:1px solid #9486dd55;border-radius:12px}.brain-sources summary{cursor:pointer;font-weight:bold;font-size:.9em}.brain-source{display:block!important;margin:8px 0;padding:10px;border-radius:8px;background:#9486dd16;text-decoration:none!important;overflow-wrap:anywhere}.brain-source strong,.brain-source small{display:block}.brain-source small{opacity:.8;font-size:.75em;margin-top:4px;text-align:start}.brain-source:focus-visible,.brain-table-scroll:focus-visible{outline:2px solid #a78bfa}';
 if(DISPLAY_ON)style.textContent+='.brain-vertical-table{display:grid;gap:10px;margin:12px 0;min-width:0;max-width:100%}.brain-table-card{border:1px solid #9486dd55;border-radius:12px;background:#9486dd0b;padding:10px;min-width:0}.brain-table-field{padding:7px 0;border-bottom:1px solid #9486dd22;min-width:0}.brain-table-field:last-child{border:0}.brain-table-label{display:block;font-size:.8em;color:#c9b9fa;margin-bottom:3px}.brain-table-value{min-width:0;overflow-wrap:anywhere;white-space:normal}.brain-math{direction:ltr;unicode-bidi:isolate;max-width:100%;vertical-align:middle;overflow-wrap:anywhere}.brain-math-display{display:block;overflow-x:auto;overflow-y:hidden;max-width:100%;padding:7px 0;text-align:center}.brain-math-display .katex-display{margin:.3em 0}.brain-math .katex{font-size:1em}.brain-math:not(.brain-math-display){display:inline-block;max-width:100%;overflow-x:auto}';
 document.head.append(style);
}

function classify(value){
 if(!quran||!hadith)return {type:'hold'};
 const interpretation=tafsir?.resolve(value,lastSurah);if(interpretation)return interpretation;
 const fact=quran.facts.resolve(value,lastSurah);if(fact)return {type:'fact',fact};
 const exact=quran.resolve(value);if(exact)return {type:'quran',...exact};
 const n=hadith.normalize(value);
 if(isGeneralDiscussion(n))return {type:'general'};
 let m=n.match(/^(?:(?:ابحث عن|اريد|اعرض|اكتب|اعطني|هات|اذكر لي|ارني|هل يوجد|هل هناك|ما هي|ماهي) )?(?:حديث|احاديث|الحديث|الاحاديث)(?: (?:عن|رقم|حول|في))? (.+)$/u);
 if(m)return {type:'hadith',query:m[1]};
 m=n.match(/^(?:ماذا قال|ما قال|ماذا يقول) (?:الرسول|النبي|رسول الله)(?: صلي الله عليه وسلم)? (?:عن|في) (.+)$/u);
 if(m)return {type:'hadith',query:m[1]};
 m=topicPattern.exec(n);if(m)return {type:'hadith',query:m[1]};
 if(religiousContent(value)||/^(?:ما حكم|هل يجوز)/u.test(n))return {type:'hold'};
 if(lastLocal&&isMemoryFollowup(n))return {type:'hold'};
 return {type:'general'};
}
function showFact(f,value){cancelSpeech();lastReply='';replay.disabled=true;input.value='';input.blur();chatPanel.classList.add('has-conversation');bubble(value,'user');let answer=f.kind==='count'?'عدد آيات سورة '+f.name+' هو '+f.number+' آية.':f.kind==='order'?'سورة '+f.name+' ترتيبها '+f.number+' في المصحف.':f.kind==='totalSurahs'?'عدد سور القرآن الكريم '+f.number+' سورة.':f.kind==='totalAyahs'?'عدد آيات القرآن الكريم '+f.number+' آية وفق العد الكوفي (حفص عن عاصم).':'ما اسم السورة التي تقصدها؟';if(f.ambiguous)answer+=' هل تريد عدد الآيات، أم عرض آيات من سورة معينة؟';const box=bubble(answer,'assistant');if(f.kind!=='clarify'){const p=document.createElement('p');p.style.fontSize='12px';p.textContent='المصدر: فهرس ذاكرة القرآن المحلية — رواية حفص عن عاصم، العد الكوفي (نسخة مراجعة).';box.append(p)}box.scrollIntoView({block:'start'});}
function hold(value,reason=''){cancelSpeech();lastReply='';replay.disabled=true;input.value='';input.blur();chatPanel.classList.add('has-conversation');bubble(value,'user');bubble(reason||'لا تتوفر إجابة موثقة لهذا السؤال في الذاكرة المحلية حاليًا. يمكنك طلب سورة أو آية محددة، أو حديث عن موضوع أو برقم. لن نولّد نصًا دينيًا أو فتوى غير موثقة.','assistant').scrollIntoView({block:'start'});}
const savedChats=HISTORY_ON?mountAbqariHistory({area,form,input,chatPanel,history,getContext:()=>({lastLocal,lastSurah,lastQuestion}),setContext:c=>{lastLocal=c.lastLocal;lastSurah=c.lastSurah;lastQuestion=c.lastQuestion},isBusy:()=>busy||ragChecking,stopAudio:()=>{if(recognition)recognition.stop();cancelSpeech();lastReply='';replay.disabled=true},readButton:attachReadButton,freshOnOpen:DISPLAY_ON,mathRenderer:DISPLAY_ON?abqMathNode:null}):null;
const personalMemory=PERSONAL_ON?mountAbqariPersonalMemory(EXPANDED_ON):null;
form.addEventListener('submit',async e=>{const value=input.value.trim();if(!value||busy||ragChecking){if(ragChecking){e.preventDefault();e.stopImmediatePropagation()}return}
const remembered=personalMemory?.command(value);
if(remembered!=null){e.preventDefault();e.stopImmediatePropagation();if(recognition)recognition.stop();cancelSpeech();input.value='';input.blur();chatPanel.classList.add('has-conversation');bubble(value,'user');const box=bubble('','assistant');appendReadableAnswer(box,remembered);attachReadButton(box,remembered);box.scrollIntoView({block:'start'});return}
const localPersonal=personalMemory?.recall(value,typeof sharePersonalNotes!=='undefined'&&sharePersonalNotes);
if(localPersonal!=null){e.preventDefault();e.stopImmediatePropagation();if(recognition)recognition.stop();cancelSpeech();input.value='';input.blur();chatPanel.classList.add('has-conversation');lastLocal=false;lastSurah=null;lastQuestion='';bubble(value,'user');const box=bubble(localPersonal,'assistant');attachReadButton(box,localPersonal);box.scrollIntoView({block:'start'});return}
const identity=identityAnswer(hadith.normalize(value));
if(BRAIN_ON&&(FIXED_INTERFACE_RELEASE||new URLSearchParams(location.search).get('ai-ui')==='1')&&/^(?:(?:السلام عليكم|سلام عليكم|مرحبا|اهلا) )?(?:من انت|من تكون|عرفني بنفسك|عرف بنفسك)$/u.test(hadith.normalize(value))){e.preventDefault();e.stopImmediatePropagation();if(recognition)recognition.stop();cancelSpeech();lastLocal=false;lastSurah=null;lastQuestion='';input.value='';input.blur();chatPanel.classList.add('has-conversation');const answer='أنا عبقري AI (Abqari AI)، تطبيق محادثة طوّره بشير قديش.';bubble(value,'user');const box=bubble('','assistant');appendReadableAnswer(box,answer);history.push({role:'user',content:value},{role:'assistant',content:answer});attachReadButton(box,answer);box.scrollIntoView({block:'start'});return}
if(identity&&!BRAIN_ON){e.preventDefault();e.stopImmediatePropagation();if(recognition)recognition.stop();cancelSpeech();lastLocal=false;lastSurah=null;lastReply='';replay.disabled=true;input.value='';input.blur();chatPanel.classList.add('has-conversation');bubble(value,'user');const box=bubble(identity,'assistant');attachReadButton(box,identity);box.scrollIntoView({block:'start'});return}
const greeting=hadith.normalize(value).replace(/^(?:ال)?سلام عليكم(?: ورحمه الله(?: وبركاته)?)?$/u,'__hello__');
if(!BRAIN_ON&&(greeting==='__hello__'||/^(?:مرحبا|اهلا|اهلا وسهلا|صباح الخير|مساء الخير|bonjour|salut|hello|hi)$/iu.test(greeting))){
 e.preventDefault();e.stopImmediatePropagation();if(recognition)recognition.stop();cancelSpeech();lastReply='';replay.disabled=true;input.value='';input.blur();chatPanel.classList.add('has-conversation');bubble(value,'user');const answer=greeting==='__hello__'?'وعليكم السلام ورحمة الله وبركاته! مرحبًا بك، كيف أساعدك اليوم؟':greeting==='صباح الخير'?'صباح النور! كيف أساعدك اليوم؟':greeting==='مساء الخير'?'مساء النور! كيف أساعدك اليوم؟':'مرحبًا بك! كيف أساعدك اليوم؟';bubble(answer,'assistant').scrollIntoView({block:'start'});return;
}
let lookupValue=value,r,ragFailure='',ragStage='';
if(SEMANTIC_ON){
 e.preventDefault();e.stopImmediatePropagation();if(recognition)recognition.stop();cancelSpeech();
 if(!ONLINE_OK){input.value='';bubble(value,'user');bubble('فهم السؤال التجريبي يحتاج اتصال HTTPS.','assistant');return}
 busy=true;send.disabled=true;mic.disabled=true;input.disabled=true;refreshAvatar();
 const waiting=bubble('عبقري يفهم قصد السؤال…','assistant');let decision,error;
 try{decision=await (BRAIN_ON?requestBrain:requestSemanticIntent)(value,history,lastLocal?{question:lastQuestion,surah:lastSurah}:null,INTENT_PREVIEW_ENDPOINT,semanticPreviewFetch,HISTORY_ON?'warm':undefined,personalMemory?.context(value),EXPANDED_ON&&personalMemory?.canSearch()?q=>personalMemory.context(q):undefined)}
 catch(e){error=e}
 finally{waiting.remove();busy=false;send.disabled=false;mic.disabled=!Recognition;input.disabled=false;refreshAvatar()}
 if(error||decision?.route==='clarify'||!decision){
  input.value='';input.blur();chatPanel.classList.add('has-conversation');bubble(value,'user');bubble(error?error.message:'هل يمكنك توضيح المقصود بالسؤال؟','assistant').scrollIntoView({block:'start'});return
 }
 if(decision.route==='general'||decision.route==='web'){
  lastLocal=false;lastSurah=null;lastQuestion='';input.value='';input.blur();chatPanel.classList.add('has-conversation');bubble(value,'user');
  const box=bubble('','assistant');if(BRAIN_ON){if(decision.route==='web'){const heading=document.createElement('strong');heading.textContent='نتيجة البحث في الإنترنت';box.append(heading)}appendReadableAnswer(box,decision.answer);if(decision.route==='web')showBrainSources(box,decision.sources)}else if(decision.route==='web'){const heading=document.createElement('strong');heading.textContent='نتيجة البحث في الإنترنت';box.append(heading);const answer=document.createElement('p');answer.style.whiteSpace='pre-wrap';answer.textContent=decision.answer;box.append(answer);const title=document.createElement('strong');title.textContent='المصادر التي أعادتها أداة البحث';box.append(title);for(const source of decision.sources){const line=document.createElement('p'),link=document.createElement('a');link.href=source.url;link.textContent=source.title;link.target='_blank';link.rel='noopener noreferrer';line.append(link);box.append(line)}}else renderReply(box,decision.answer);history.push({role:'user',content:value},{role:'assistant',content:decision.answer});attachReadButton(box,decision.answer);box.scrollIntoView({block:'start'});return
 }
 lookupValue=decision.query;r=classify(lookupValue);if(r.type==='general')r={type:'hold'};
 // In semantic mode only exact local references bypass source planning. Other religious questions use the original request plus selected context.
 if(!['fact','quran','tafsir'].includes(r.type)||r.type==='fact'&&r.fact.kind==='clarify')r={type:'hold'};
}else{
 r=classify(value);if(r.type==='general'){lastLocal=false;lastSurah=null;lastQuestion='';return}
 e.preventDefault();e.stopImmediatePropagation();if(recognition)recognition.stop();
}
const previousQuestion=lastLocal?lastQuestion:'';lastLocal=true;lastQuestion=lookupValue;
if(tafsir&&AI_MEMORY_ON&&ONLINE_OK&&(GATEWAY_ON||ragTokenInput?.value.trim().length>=24)&&['hold','surah-info','surah-topics','hadith','tafsir-clarify'].includes(r.type)){
 cancelSpeech();busy=true;send.disabled=true;mic.disabled=true;input.disabled=true;refreshAvatar();
 const waiting=bubble('عبقري يحلل السؤال ويسترجع الأدلة…','assistant');
 try{
 const report=stage=>{ragStage=stage;ragReport(stage)};
 const question=SEMANTIC_ON?value:lookupValue;
 // The rewritten query may lose the user's goal. For follow-ups, carry it only as bounded context, not as the question.
 const context=SEMANTIC_ON?[previousQuestion,lookupValue!==value?lookupValue:''].filter(Boolean).join(' — ').slice(0,800):previousQuestion;
 let planned=await requestRagEvidence(question,SEMANTIC_ON?null:lastSurah,quran.facts,tafsir.evidence,RAG_PREVIEW_ENDPOINT,privateRagFetch,context,report,AI_ANSWER_ON&&!BRAIN_ON);
 if(!planned&&SEMANTIC_ON&&lookupValue!==value&&['clarify','no-candidates','no-selection'].includes(ragStage)){
  planned=await requestRagEvidence(lookupValue,null,quran.facts,tafsir.evidence,RAG_PREVIEW_ENDPOINT,privateRagFetch,'',report,AI_ANSWER_ON&&!BRAIN_ON);
 }
 if(planned&&BRAIN_ON&&planned.type==='rag-evidence'&&AI_ANSWER_ON){try{setRagStatus('المحرك الرئيسي يصوغ الإجابة من الأدلة…');planned.found.explanation=await requestBrainExplanation(value,planned.found,INTENT_PREVIEW_ENDPOINT,semanticPreviewFetch);setRagStatus('نجح شرح الأدلة بالمحرك الرئيسي.')}catch(e){setRagStatus(e.message+' — تعرض الأدلة الأصلية دون شرح إضافي.')}}
 if(planned)r=planned;else ragFailure=({clarify:'لم يحدد محرك الذاكرة المقصود من السؤال. هل يمكنك توضيحه؟','no-candidates':'لم يعثر البحث على مقاطع مناسبة من المصادر المحلية.','no-selection':'وجد البحث مقاطع، لكن لم يستطع المحرك تأكيد ملاءمتها للسؤال.','invalid-plan':'أعاد محرك الذاكرة خطة استرجاع غير صالحة.','invalid-selection':'أعاد محرك الذاكرة اختيارًا غير صالح.'})[ragStage]||'تعذر استرجاع أدلة موثقة لهذا السؤال.';
 if(!planned)setRagStatus(ragFailure);
 }catch(e){ragFailure=ragErrorMessage(e);setRagStatus(ragFailure);}
 finally{waiting.remove();busy=false;send.disabled=false;mic.disabled=!Recognition;input.disabled=false;refreshAvatar()}
}
if(tafsir&&r.type==='rag-evidence'){lastSurah=r.found.scope||null;tafsir.displayEvidence(r.found,value);if(SEMANTIC_ON){const answer=r.found.explanation?.map(p=>p.text).join(' ')||'تم عرض '+r.found.results.length+' من الأدلة الأصلية من الذاكرة الدينية.';history.push({role:'user',content:value},{role:'assistant',content:answer.slice(0,1200)});}return}
if(SEMANTIC_ON&&r.type==='hold'){lastSurah=null;lastLocal=false;lastQuestion='';hold(value,ragFailure||(GATEWAY_ON?'تعذر استرجاع المصادر الدينية. أعد المحاولة.':'لم يتم تشغيل استرجاع المصادر الدينية. تحقق من رمز الذاكرة في الخانة الأولى.'));return}
if(!SEMANTIC_ON&&tafsir&&r.type==='hold'){
 const found=tafsir.evidence.search(value,lastSurah);
 if(found.results.length){tafsir.displayEvidence(found,value);return}
}
if(!SEMANTIC_ON&&(r.type==='hold'||r.type==='fact'&&r.fact.kind==='clarify')&&ONLINE_OK){
 cancelSpeech();busy=true;send.disabled=true;mic.disabled=true;input.disabled=true;refreshAvatar();
 const waiting=bubble('عبقري يبحث عن المقصود في ذاكرته…','assistant');
 try{const proposed=await requestMemoryPlan(value,quran.facts,lastSurah,API_ENDPOINT);if(proposed)r=proposed}
 catch(err){console.warn('Memory planner unavailable');}
 finally{waiting.remove();busy=false;send.disabled=false;mic.disabled=!Recognition;input.disabled=false;refreshAvatar()}
}
if(tafsir&&['tafsir','surah-info','surah-topics','tafsir-clarify'].includes(r.type)){if(r.s)lastSurah=r.s;tafsir.display(r,value);return}
if(r.type==='fact'){if(r.fact.s)lastSurah=r.fact.s;showFact(r.fact,value);return}if(r.type==='quran'){lastSurah=r.s;quran.display(r.s,r.a,value);return}if(r.type==='hadith'){lastSurah=null;if(SEMANTIC_ON&&!/^\d+$/.test(r.query)){hold(value);return}if(!SEMANTIC_ON&&tafsir&&!hadith.search(r.query).length){const found=tafsir.evidence.search(value);if(found.results.length){tafsir.displayEvidence(found,value);return}}hadith.display(r.query,value);return}hold(value)},true);
})();