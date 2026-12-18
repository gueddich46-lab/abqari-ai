/* Inserted in the Android router scope, after the existing history setup.
 * This is a separate user action: attachment data is never passed to memory,
 * normal chat requests, backup exports or search tools. */
if(typeof window.AbqariAttachments?.pick==='function'&&typeof HTMLDialogElement!=='undefined'){
 const attach=document.createElement('button');
 attach.id='abq-attach';attach.type='button';attach.title='إضافة صورة أو وثيقة';attach.setAttribute('aria-label',attach.title);
 attach.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5 11 21a6 6 0 0 1-8.5-8.5l10-10a4 4 0 0 1 5.7 5.7L8.6 18a2 2 0 0 1-2.8-2.8L15 6"/></svg>';
 form.classList.add("abq-with-attachment");form.append(attach);
 const dialog=document.createElement('dialog');dialog.id='abq-attachment-dialog';dialog.dir='rtl';dialog.setAttribute('aria-labelledby','abq-attachment-title');
 dialog.innerHTML='<section><header><h2 id="abq-attachment-title">إضافة مرفق</h2><button type="button" data-close aria-label="إغلاق">×</button></header><button type="button" data-pick>اختيار صورة أو وثيقة</button><p class="abq-attachment-hint">JPG، PNG، WebP، PDF، DOCX، TXT وCSV — حتى 8 ميغابايت.</p><div data-preview hidden><strong data-name></strong><img data-image hidden alt="معاينة الصفحة الأولى أو الصورة"><pre data-text hidden></pre><p data-scope></p></div><label>ماذا تريد من عبقري؟<textarea data-question maxlength="800" rows="3" placeholder="مثلاً: لخّص هذه الوثيقة أو اشرح الصورة"></textarea></label><p class="abq-attachment-hint">اختيار الملف لا يرفعه. عند الضغط على تحليل، تُرسل الصورة أو النص إلى Cloudflare Workers AI. تجنب الملفات الحساسة. يحفظ سجل المحادثة السؤال والإجابة فقط، وليس الملف.</p><p data-status role="status" aria-live="polite"></p><button type="button" data-send disabled>تحليل المرفق</button></section>';
 document.body.append(dialog);
 const sel=s=>dialog.querySelector(s),pick=sel('[data-pick]'),submit=sel('[data-send]'),question=sel('[data-question]'),status=sel('[data-status]'),preview=sel('[data-preview]'),image=sel('[data-image]'),excerpt=sel('[data-text]');
 let token=0,active=0,parts='',file=null;
 function clearFile(){parts='';file=null;preview.hidden=true;image.hidden=true;image.removeAttribute('src');excerpt.hidden=true;excerpt.textContent='';sel('[data-name]').textContent='';sel('[data-scope]').textContent='';submit.disabled=true}
 function reset(){active=0;clearFile();status.textContent='';question.value='';pick.disabled=false}
 attach.onclick=()=>{if(busy||ragChecking||dialog.open)return;reset();dialog.showModal();pick.focus()};
 dialog.addEventListener('close',reset);
 sel('[data-close]').onclick=()=>dialog.close();
 pick.onclick=()=>{clearFile();active=++token;pick.disabled=true;status.textContent='اختر الملف من هاتفك…';window.AbqariAttachments.pick(active)};
 window.abqAttachmentEvent=(t,state,detail)=>{
  if(!dialog.open||t!==active)return;
  if(state==='loading'){status.textContent='جارٍ تجهيز الملف محليًا…';return}
  if(state==='begin'){parts='';return}
  if(state==='part'){if(typeof detail!=='string'||parts.length+detail.length>1950000){active=0;clearFile();pick.disabled=false;status.textContent='المرفق كبير جدًا.';return}parts+=detail;return}
  pick.disabled=false;
  if(state==='cancel'||state==='error'){clearFile();status.textContent=state==='error'?detail:'لم يتم اختيار ملف.';return}
  if(state!=='ready')return;
  try{
   const d=JSON.parse(parts);parts='';
   if(!d||typeof d.name!=='string'||!['image','pdf','text'].includes(d.kind))throw Error();
   if(d.kind==='text'){if(typeof d.text!=='string'||!d.text.trim()||d.text.length>12000)throw Error();excerpt.textContent=d.text.slice(0,600);excerpt.hidden=false}
   else{if(!Array.isArray(d.images)||!d.images.length||d.images.length>3||d.images.some(x=>typeof x!=='string'||!x.startsWith('/9j/')||x.length>600000))throw Error();image.src='data:image/jpeg;base64,'+d.images[0];image.hidden=false}
   file=d;sel('[data-name]').textContent=d.name;sel('[data-scope]').textContent=d.kind==='pdf'?'سيُحلَّل أول '+d.images.length+' من '+d.pages+' صفحات فقط.':d.kind==='text'?'النص المستخرج فقط (دون الصور أو التنسيق).':'صورة جاهزة للتحليل.';
   preview.hidden=false;status.textContent='المرفق جاهز — لم يُرسل بعد.';submit.disabled=false;
  }catch{clearFile();status.textContent='تعذر تجهيز الملف.'}
 };
 submit.onclick=async()=>{
  if(!file||busy||ragChecking||!dialog.open)return;
  const q=question.value.trim()||'اشرح محتوى هذا المرفق ولخّص أهم المعلومات.';
  const {name,...attachment}=file;
  const label=(q+'\n📎 '+name+(attachment.kind==='pdf'?' (أول '+attachment.images.length+' من '+attachment.pages+' صفحات)':'')).slice(0,800);
  // Do not persist attachment bytes or extracted text. Clear preview before network.
  dialog.close();reset();busy=true;send.disabled=true;mic.disabled=true;input.disabled=true;attach.disabled=true;
  if(recognition)recognition.stop();cancelSpeech();lastReply='';replay.disabled=true;
  chatPanel.classList.add('has-conversation');refreshAvatar();
  const waiting=bubble('عبقري يحلل المرفق…','assistant');
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),40000);
  try{
   const result=await semanticPreviewFetch(INTENT_PREVIEW_ENDPOINT+'/attachment',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...attachment,question:q}),signal:controller.signal});
   let d;try{d=await result.json()}catch{throw Error('خدمة تحليل المرفقات غير متاحة بعد.')}
   if(!result.ok||typeof d.answer!=='string'||!d.answer.trim()||d.answer.length>6000)throw Error(typeof d.error==='string'?d.error.slice(0,300):'لم يكتمل تحليل المرفق.');
   waiting.remove();lastLocal=false;lastSurah=null;lastQuestion='';
   bubble(label,'user');const box=bubble('','assistant');appendReadableAnswer(box,d.answer);history.push({role:'user',content:label},{role:'assistant',content:d.answer});attachReadButton(box,d.answer);box.scrollIntoView({block:'start'});
  }catch(e){waiting.remove();bubble(label,'user');bubble(e?.name==='AbortError'?'انتهت مهلة تحليل الملف. أعد اختياره للمحاولة.':String(e?.message||'تعذر تحليل الملف.').slice(0,300),'assistant').scrollIntoView({block:'start'})}
  finally{clearTimeout(timeout);busy=false;send.disabled=false;mic.disabled=!Recognition;input.disabled=false;attach.disabled=false;refreshAvatar()}
 };
}
