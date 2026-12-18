// Version 6.8: local conversations, never credentials or raw HTML.
function abqariValidConversation(c){return c&&typeof c.id==='string'&&typeof c.title==='string'&&Number.isFinite(c.updated)&&Array.isArray(c.turns)&&Array.isArray(c.history)&&c.history.length<=200&&c.history.length%2===0&&c.history.every((m,i)=>m&&m.role===(i%2?'assistant':'user')&&typeof m.content==='string')&&c.turns.every(x=>x&&['user','assistant'].includes(x.role)&&x.tree&&typeof x.tree==='object')&&c.context&&typeof c.context.lastLocal==='boolean'&&typeof c.context.lastQuestion==='string'&&(c.context.lastSurah===null||Number.isInteger(c.context.lastSurah)&&c.context.lastSurah>=1&&c.context.lastSurah<=114)}
function mountAbqariHistory({area,form,input,chatPanel,history,getContext,setContext,isBusy,stopAudio,readButton,freshOnOpen=false,mathRenderer=null}){
 const KEY='abqari.conversations.v1',MAX_CHATS=40,MAX_BYTES=2000000;
 const allowed=new Set('DIV P STRONG B EM I CODE PRE H1 H2 H3 H4 UL OL LI HR TABLE THEAD TBODY TR TH TD DETAILS SUMMARY SECTION SMALL SPAN A BR BLOCKQUOTE'.split(' '));
 const classes=new Set(['brain-readable','brain-table-scroll','brain-answer-table','brain-sources','brain-source','reply-heading','brain-vertical-table','brain-table-card','brain-table-field','brain-table-label','brain-table-value']);
 const initial=[...area.children].map(n=>n.cloneNode(true));
 let state={active:null,chats:[]},storageOK=true,lastSaved=null,restoring=false,timer=null;
 const node=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e};
 function safeLink(value){try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null}catch{return null}}
 function snapshot(n,depth=0){
  if(depth>24)return null;
  if(n.nodeType===3)return {t:n.nodeValue};
  if(n.nodeType!==1||n.matches('.abq-answer-actions,button,script,style,iframe,svg,input,textarea,[aria-hidden=true]'))return null;
  if(mathRenderer&&n.classList.contains('brain-math')&&typeof n.dataset.tex==='string'&&n.dataset.tex.length<=4000)return {tag:'span',tex:n.dataset.tex,display:n.dataset.display==='1',c:[{t:n.dataset.tex}]};
  const tag=allowed.has(n.tagName)?n.tagName.toLowerCase():'div';
  const out={tag,c:[...n.childNodes].map(x=>snapshot(x,depth+1)).filter(Boolean)};
  const cls=[...n.classList].filter(x=>classes.has(x)).join(' ');if(cls)out.cls=cls;
  if(tag==='a'){const href=safeLink(n.href);if(href)out.href=href}
  if(tag==='ol'&&Number.isInteger(n.start))out.start=n.start;
  if(tag==='details')out.open=n.open;
  if(['auto','ltr','rtl'].includes(n.dir))out.dir=n.dir;
  if(n.style.fontFamily.includes('HafsReview'))out.hafs=true;
  return out;
 }
 function restore(v,depth=0){
  if(!v||typeof v!=='object'||depth>24)return document.createTextNode('');
  if(typeof v.t==='string')return document.createTextNode(v.t);
  if(mathRenderer&&typeof v.tex==='string'&&v.tex.length<=4000)return mathRenderer(v.tex,v.display===true);
  const tag=typeof v.tag==='string'&&allowed.has(v.tag.toUpperCase())?v.tag.toLowerCase():'div';
  const e=document.createElement(tag);
  if(typeof v.cls==='string')e.className=v.cls.split(/\s+/).filter(x=>classes.has(x)).join(' ');
  if(tag==='a'){const href=safeLink(v.href);if(href){e.href=href;e.target='_blank';e.rel='noopener noreferrer'}}
  if(tag==='ol'&&Number.isInteger(v.start))e.start=v.start;
  if(tag==='details')e.open=v.open===true;
  if(['auto','ltr','rtl'].includes(v.dir))e.dir=v.dir;
  if(v.hafs===true){e.style.cssText='font-family:HafsReview;font-size:28px;line-height:2.2;white-space:pre-wrap';e.hidden=true;document.fonts.load('28px HafsReview').then(f=>{if(f.length&&f.every(x=>x.status==='loaded'))e.hidden=false}).catch(()=>{})}
  if(Array.isArray(v.c))for(const c of v.c)e.append(restore(c,depth+1));
  return e;
 }
 const style=node('style');style.textContent='.abq-history-trigger{display:flex;gap:5px;align-items:center;white-space:nowrap}.abq-history-panel{position:fixed;inset:0 0 0 auto;margin:0;width:min(340px,92vw);height:100%;max-height:100%;max-width:92vw;padding:16px;box-sizing:border-box;background:#141a33;color:#eee9ff;border:0;border-left:1px solid #70649b;border-radius:0;overflow:auto;direction:rtl;z-index:99999;font:inherit}.abq-history-panel::backdrop{background:#030614bb}.abq-history-panel button{font:inherit;color:inherit;border:1px solid #8173b955;background:#252b4a;border-radius:10px;padding:8px;cursor:pointer}.abq-history-head{display:flex;align-items:center;justify-content:space-between;gap:10px}.abq-history-new{width:100%;margin:14px 0 8px;background:#624b9b!important}.abq-history-search{width:100%;box-sizing:border-box;border:1px solid #8173b9;background:#10162c;border-radius:10px;color:inherit;font:inherit;padding:10px;margin:5px 0 12px}.abq-history-group{font-size:12px;color:#bcb3e4;margin:12px 0 5px}.abq-history-row{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:5px;align-items:center;margin:5px 0}.abq-history-row button{min-width:0;font-size:12px}.abq-history-row .abq-history-item{text-align:start;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.abq-history-item[aria-current=true]{border-color:#b9a3ff;background:#4d3d79}.abq-history-note{font-size:11px;color:#bbb3d9;line-height:1.6}.abq-history-status{font-size:11px;color:#f5c477;min-height:18px}.abq-history-alert{font-size:11px;color:#f5c477;line-height:1.5}.abq-history-edit{display:grid;gap:8px;margin:8px 0}.abq-history-edit input{font:inherit;background:#10162c;color:inherit;border:1px solid #8173b9;border-radius:8px;padding:8px;min-width:0}.abq-history-edit button{padding:7px}';
 document.head.append(style);
 const panel=node('dialog',null,'abq-history-panel');panel.setAttribute('aria-label','سجل المحادثات');
 const head=node('div',null,'abq-history-head'),heading=node('strong','B · عبقري AI'),close=node('button','إغلاق');close.type='button';close.onclick=()=>panel.close();head.append(heading,close);
 const fresh=node('button','＋ محادثة جديدة','abq-history-new');fresh.type='button';
 const search=node('input',null,'abq-history-search');search.type='search';search.placeholder='البحث في المحادثات…';search.setAttribute('aria-label','البحث في المحادثات');
 const note=node('p','محفوظة على هذا المتصفح فقط. لا تتم مزامنتها بين الأجهزة. حذف بيانات الموقع يحذف السجل. تُرسل الأسئلة والسياق الأخير إلى خدمة الذكاء الاصطناعي.','abq-history-note');
 const status=node('div',null,'abq-history-status');status.setAttribute('role','status');
 const list=node('div');list.id='abq-history-list';panel.append(head,fresh,search,note,status,list);document.body.append(panel);
 const trigger=node('button','☰','abq-history-trigger');trigger.type='button';trigger.title='سجل المحادثات';trigger.setAttribute('aria-label','سجل المحادثات');chatPanel.querySelector('.conversation-heading').prepend(trigger);
 const alert=node('div',null,'abq-history-alert');alert.setAttribute('role','status');alert.hidden=true;chatPanel.querySelector('.conversation-heading').after(alert);
 function warn(s){status.textContent=s;alert.textContent=s;alert.hidden=!s}
 try{
  lastSaved=localStorage.getItem(KEY);
  if(lastSaved){const parsed=JSON.parse(lastSaved);if(!parsed||!Array.isArray(parsed.chats)||parsed.chats.length>MAX_CHATS||!parsed.chats.every(abqariValidConversation)||new Set(parsed.chats.map(x=>x.id)).size!==parsed.chats.length)throw Error('Invalid saved chats');state={active:parsed.chats.some(c=>c.id===parsed.active)?parsed.active:null,chats:parsed.chats}}
 }catch{storageOK=false;warn('تعذر قراءة السجل المحلي. لن نستبدل البيانات المحفوظة.')}
 function persist(){
  if(!storageOK)return false;
  try{
   if(localStorage.getItem(KEY)!==lastSaved)throw Error('السجل تغيّر في تبويب آخر. أغلقه وأعد تحميل الصفحة.');
   const raw=JSON.stringify(state);
   if(new TextEncoder().encode(raw).length>MAX_BYTES)throw Error('امتلأت مساحة السجل. احذف محادثة قديمة إذا رغبت في مواصلة الحفظ.');
   localStorage.setItem(KEY,raw);lastSaved=raw;warn('');return true;
  }catch(e){warn(e.message?.startsWith('السجل')||e.message?.startsWith('امتلأت')?e.message:'تعذر حفظ المحادثة على الجهاز.');return false}
 }
 function titleFor(t){return t.replace(/\s+/g,' ').trim().slice(0,65)||'محادثة جديدة'}
 function capture(){
  if(restoring||isBusy())return;
  const turns=[...area.querySelectorAll(':scope > .bubble')].filter(n=>!initial.some(x=>x.isEqualNode(n))&&!/^(عبقري يفهم قصد السؤال|عبقري يحلل السؤال|عبقري يبحث عن المقصود|عبقري يفكر)/.test(n.textContent)).map(n=>({role:n.classList.contains('user')?'user':'assistant',tree:snapshot(n),read:!!n.querySelector('.reply-listen[aria-label="استمع إلى هذه الإجابة"]')}));
  const first=turns.findIndex(x=>x.role==='user');if(first<0)return;
  let chat=state.chats.find(c=>c.id===state.active);
  if(!chat){
   if(state.chats.length>=MAX_CHATS){warn('بلغ السجل 40 محادثة. احذف واحدة لحفظ محادثة جديدة.');return}
   chat={id:crypto.randomUUID(),title:titleFor(area.querySelector('.bubble.user')?.textContent||''),updated:Date.now(),turns:[],history:[],context:{lastLocal:false,lastQuestion:'',lastSurah:null}};
   state.chats.unshift(chat);state.active=chat.id;
  }
  const nextTurns=turns.slice(first),nextHistory=history.slice(-200).map(x=>({role:x.role,content:x.content})),context=getContext();
  if(JSON.stringify([chat.turns,chat.history,chat.context])===JSON.stringify([nextTurns,nextHistory,context]))return;
  chat.turns=nextTurns;chat.history=nextHistory;chat.context=context;chat.updated=Date.now();persist();if(panel.open)renderList();
 }
 function restoreChat(id){
  if(isBusy()){warn('أكمل الإجابة الحالية قبل تغيير المحادثة.');return false}
  clearTimeout(timer);capture();const c=state.chats.find(x=>x.id===id);
  restoring=true;
  try{
   stopAudio();input.value='';history.splice(0,history.length);setContext({lastLocal:false,lastQuestion:'',lastSurah:null});
   area.replaceChildren();state.active=c?.id||null;
   if(c){
    for(const turn of c.turns){const box=restore(turn.tree);box.className='bubble '+turn.role;area.append(box);if(turn.role==='assistant'&&turn.read)readButton(box,box.textContent)}
    history.push(...c.history.map(x=>({...x})));setContext(c.context);chatPanel.classList.add('has-conversation');
   }else{area.append(...initial.map(x=>x.cloneNode(true)));chatPanel.classList.remove('has-conversation')}
   persist();area.scrollTop=area.scrollHeight;panel.close();return true;
  }finally{restoring=false}
 }
 function labelDate(ts){const d=new Date(ts),today=new Date(),yesterday=new Date();yesterday.setDate(today.getDate()-1);return d.toDateString()===today.toDateString()?'اليوم':d.toDateString()===yesterday.toDateString()?'أمس':'أقدم'}
 function renderList(){
  list.replaceChildren();let group='';const q=search.value.trim().toLocaleLowerCase();
  const chats=[...state.chats].sort((a,b)=>b.updated-a.updated).filter(c=>!q||c.title.toLocaleLowerCase().includes(q)||JSON.stringify(c.turns).toLocaleLowerCase().includes(q));
  for(const c of chats){
   const d=labelDate(c.updated);if(group!==d){group=d;list.append(node('div',d,'abq-history-group'))}
   const row=node('div',null,'abq-history-row'),open=node('button',c.title,'abq-history-item'),rename=node('button','تسمية'),del=node('button','حذف');
   for(const b of [open,rename,del])b.type='button';
   open.setAttribute('aria-current',String(c.id===state.active));open.onclick=()=>restoreChat(c.id);
   rename.setAttribute('aria-label','إعادة تسمية '+c.title);del.setAttribute('aria-label','حذف '+c.title);
   function edit(kind){
    if(isBusy()){warn('أكمل الإجابة الحالية أولًا.');return}
    list.querySelectorAll('.abq-history-edit').forEach(x=>x.remove());
    const block=node('div',null,'abq-history-edit'),yes=node('button',kind==='rename'?'حفظ الاسم':'تأكيد الحذف'),no=node('button','إلغاء');yes.type=no.type='button';
    let field;if(kind==='rename'){field=node('input');field.value=c.title;field.maxLength=80;field.setAttribute('aria-label','اسم المحادثة');block.append(field)}else block.append(node('div','حذف هذه المحادثة من هذا الجهاز؟'));
    block.append(yes,no);row.after(block);no.onclick=()=>block.remove();
    yes.onclick=()=>{
     if(isBusy())return;
     if(kind==='rename'){const title=field.value.trim();if(!title)return;c.title=title;persist();renderList()}
     else{if(c.id===state.active){stopAudio();area.replaceChildren(...initial.map(x=>x.cloneNode(true)));history.splice(0);setContext({lastLocal:false,lastQuestion:'',lastSurah:null});input.value='';chatPanel.classList.remove('has-conversation');state.active=null}state.chats=state.chats.filter(x=>x.id!==c.id);persist();renderList()}
    };
    if(field)field.focus();
   }
   rename.onclick=()=>edit('rename');del.onclick=()=>edit('delete');row.append(open,rename,del);list.append(row);
  }
  if(!chats.length)list.append(node('p',q?'لا توجد نتائج مطابقة.':'لا توجد محادثات محفوظة بعد.','abq-history-note'));
 }
 // Android-only, user-controlled backup via the system file picker.
 if(window.AbqariBackup&&typeof abqCreateBackup==='function'){
  const controls=node('div',null,'abq-history-edit');
  const exportButton=node('button','تصدير نسخة احتياطية'),importButton=node('button','استعادة نسخة احتياطية');
  exportButton.type=importButton.type='button';
  const help=node('p','احفظ المحادثات والذاكرة في ملف خاص بك خارج التطبيق. الملف غير مشفّر؛ احتفظ به في مكان آمن. الاستعادة متاحة عند عدم وجود محادثات أو ذكريات محفوظة.','abq-history-note');
  controls.append(exportButton,importButton,help);note.after(controls);
  let locked=false,parts=[],received=0;
  function lock(value){locked=value;exportButton.disabled=importButton.disabled=value}
  function ready(){
   if(locked||isBusy()){warn('انتظر اكتمال العملية الحالية.');return false}
   capture();
   if(!storageOK||(state.chats.length&&JSON.stringify(state)!==lastSaved)){
    warn('تعذر تأكيد حفظ المحادثات. لم تُنفّذ العملية.');return false;
   }
   return true;
  }
  exportButton.onclick=()=>{
   if(!ready())return;
   try{
    const raw=abqCreateBackup(localStorage,abqariValidConversation);
    lock(true);warn('');
    if(!window.AbqariBackup.beginExport())throw Error('تعذر بدء التصدير.');
    for(let offset=0;offset<raw.length;){
     let end=Math.min(offset+16000,raw.length);
     if(end<raw.length&&/[\uD800-\uDBFF]/.test(raw[end-1]))end--;
     if(!window.AbqariBackup.appendExport(raw.slice(offset,end)))throw Error('تعذر تجهيز النسخة.');
     offset=end;
    }
    window.AbqariBackup.finishExport();
   }catch(e){try{window.AbqariBackup.cancelExport()}catch{}lock(false);warn(e.message||'تعذر التصدير.')}
  };
  importButton.onclick=()=>{
   if(!ready())return;
   try{
    const old=abqReadBackupData(localStorage,abqariValidConversation);
    if(old.history.chats.length||old.memory.notes.length)throw Error('توجد بيانات محفوظة. لا يمكن استبدالها بهذه النسخة.');
    lock(true);warn('');window.AbqariBackup.pickImport();
   }catch(e){lock(false);warn(e.message||'تعذر فتح النسخة.')}
  };
  window.abqariBackupEvent=(event,detail)=>{
   if(!locked)return;
   if(event==='import-start'){parts=[];received=0;return}
   if(event==='import-part'){
    if(typeof detail!=='string'||(received+=detail.length)>ABQ_BACKUP_MAX_BYTES){parts=[];lock(false);warn('ملف النسخة كبير جدًا.');return}
    parts.push(detail);return;
   }
   if(event==='import-end'){
    const raw=parts.join('');parts=[];
    try{
     if(isBusy())throw Error('أكمل الإجابة الحالية قبل الاستعادة.');
     const data=abqParseBackup(raw,abqariValidConversation);
     if(!window.confirm('استعادة '+data.history.chats.length+' محادثة و'+data.memory.notes.length+' معلومة؟')){lock(false);warn('تم إلغاء الاستعادة.');return}
     capture();
     if(!storageOK||(state.chats.length&&JSON.stringify(state)!==lastSaved))throw Error('تعذر تأكيد حفظ المحادثات.');
     restoring=true;clearTimeout(timer);
     abqRestoreBackup(localStorage,raw,abqariValidConversation);
     // Prevent the old in-memory view from writing during the reload.
     location.reload();
    }catch(e){restoring=false;lock(false);warn(e.message||'تعذر الاستعادة.')}
    return;
   }
   parts=[];lock(false);
   warn(event==='saved'?'تم حفظ النسخة الاحتياطية.':event==='cancelled'?'تم إلغاء العملية.':detail||'تعذر إتمام العملية.');
  };
 }
 trigger.onclick=()=>{capture();renderList();panel.showModal()};fresh.onclick=()=>restoreChat(null);search.oninput=renderList;
 // Store completed turns, including extra source sections opened later, not loading placeholders.
 const observer=new MutationObserver(()=>{if(restoring)return;clearTimeout(timer);timer=setTimeout(capture,120)});
 observer.observe(area,{childList:true,subtree:true,characterData:true});
 window.addEventListener('pagehide',()=>{clearTimeout(timer);capture()});
 window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue!==lastSaved){storageOK=false;warn('تغيّر السجل في تبويب آخر. أعد تحميل الصفحة قبل الحفظ.')}});
 if(freshOnOpen){if(state.active){state.active=null;persist()}}else if(state.active)restoreChat(state.active);
 return {capture};
}

