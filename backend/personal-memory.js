// Explicit, device-local personal memory. Not chat history, no hidden extraction.
const ABQ_MEMORY_KEY='abqari.personal-memory.v1',ABQ_MEMORY_MAX=12,ABQ_MEMORY_CHARS=180;
function abqMemoryCommand(text){
 const m=String(text).trim().match(/^(?:سج[ّ]?ل عندك|سج[ّ]?ل في ذاكرتك|احفظ في ذاكرتك|احفظ عندك|تذك[ّ]?ر أنني|تذك[ّ]?ر أني|remember that)(?:\s*[:：،]\s*|\s+|$)(.*)$/iu);
 return m?m[1].trim():null;
}
function validAbqMemory(data){
 return !!(data&&typeof data.enabled==='boolean'&&Array.isArray(data.notes)&&data.notes.length<=ABQ_MEMORY_MAX&&data.notes.every(n=>n&&typeof n.id==='string'&&typeof n.text==='string'&&n.text.trim()&&n.text.length<=ABQ_MEMORY_CHARS)&&new Set(data.notes.map(n=>n.id)).size===data.notes.length);
}
function createAbqMemory(storage){
 function load(){
  const raw=storage.getItem(ABQ_MEMORY_KEY);
  if(raw===null)return {enabled:true,notes:[]};
  const data=JSON.parse(raw);if(!validAbqMemory(data))throw Error('تعذر قراءة الذاكرة. لم يتم استبدالها.');return data;
 }
 function update(fn){const data=load();fn(data);if(!validAbqMemory(data))throw Error('معلومات غير صالحة للذاكرة.');storage.setItem(ABQ_MEMORY_KEY,JSON.stringify(data));return data}
 function clean(text){text=String(text).trim();if(!text||text.length>ABQ_MEMORY_CHARS)throw Error('اكتب معلومة واضحة من 1 إلى 180 حرفًا.');return text}
 return {
  load,context(){const data=load();return data.enabled?data.notes.map(n=>n.text):[]},
  add(text){text=clean(text);return update(d=>{if(d.notes.some(n=>n.text===text))return;if(d.notes.length>=ABQ_MEMORY_MAX)throw Error('الذاكرة ممتلئة. احذف معلومة قديمة أولًا.');d.notes.push({id:crypto.randomUUID(),text})})},
  edit(id,text){text=clean(text);return update(d=>{const n=d.notes.find(n=>n.id===id);if(n)n.text=text})},
  remove(id){return update(d=>{d.notes=d.notes.filter(n=>n.id!==id)})},
  clear(){return update(d=>{d.notes=[]})},
  enable(value){return update(d=>{d.enabled=!!value})}
 };
}
function mountAbqariPersonalMemory(){
 let storage;try{storage=localStorage}catch{storage={getItem(){throw Error('التخزين المحلي غير متاح.')},setItem(){throw Error('التخزين المحلي غير متاح.')}}}
 const memory=createAbqMemory(storage),node=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
 const panel=node('dialog');panel.className='abq-history-panel abq-personal-panel';panel.setAttribute('aria-label','الذاكرة الشخصية');
 const top=node('div');top.className='abq-history-head';const close=node('button','رجوع');close.type='button';top.append(node('strong','الذاكرة الشخصية'),close);
 const privacy=node('p','لا تُحفظ معلومات تلقائيًا. احفظ ما تريد أن يتذكره عبقري فقط. المعلومات محفوظة على هذا المتصفح، وعند تفعيل استخدامها تُرسل إلى محرك الذكاء الاصطناعي مع السؤال. لا تحفظ كلمات المرور أو البيانات الحساسة. حذف معلومة لا يحذف نصها من سجل المحادثات.');privacy.className='abq-history-note';
 const label=node('label'),toggle=node('input');toggle.type='checkbox';label.append(toggle,document.createTextNode(' استخدام الذاكرة في الإجابات'));
 const status=node('p');status.className='abq-history-status';status.setAttribute('role','status');
 const list=node('div');const add=node('button','＋ إضافة معلومة'),clear=node('button','مسح الذاكرة');add.type=clear.type='button';add.className='abq-history-new';
 panel.append(top,privacy,label,status,add,list,clear);document.body.append(panel);
 const entry=node('button','الذاكرة الشخصية 🧠');entry.type='button';entry.className='abq-history-new';
 const chats=document.querySelector('.abq-history-panel:not(.abq-personal-panel)');chats.querySelector('.abq-history-new').after(entry);
 function run(fn){try{fn();status.textContent='';render();return true}catch(e){status.textContent=e.message||'تعذر الحفظ.';return false}}
 function editor(id,text=''){
  list.querySelectorAll('.abq-history-edit').forEach(n=>n.remove());
  const box=node('div');box.className='abq-history-edit';const field=node('input');field.value=text;field.maxLength=ABQ_MEMORY_CHARS;field.placeholder='مثال: أحب البرمجة';field.setAttribute('aria-label','المعلومة الشخصية');
  const save=node('button','حفظ المعلومة'),cancel=node('button','إلغاء');save.type=cancel.type='button';save.onclick=()=>run(()=>id?memory.edit(id,field.value):memory.add(field.value));cancel.onclick=()=>box.remove();box.append(field,save,cancel);list.prepend(box);field.focus();
 }
 function confirmAction(text,fn){
  list.querySelectorAll('.abq-history-edit').forEach(n=>n.remove());
  const box=node('div');box.className='abq-history-edit';const yes=node('button','تأكيد'),no=node('button','إلغاء');yes.type=no.type='button';yes.onclick=()=>run(fn);no.onclick=()=>box.remove();box.append(node('p',text),yes,no);list.prepend(box);
 }
 function render(){
  list.replaceChildren();let data;try{data=memory.load()}catch(e){status.textContent=e.message||'تعذر قراءة الذاكرة.';toggle.disabled=add.disabled=clear.disabled=true;return}
  toggle.checked=data.enabled;
  const count=node('p',data.notes.length+' / '+ABQ_MEMORY_MAX+' معلومات');count.className='abq-history-note';list.append(count);
  for(const n of data.notes){
   const row=node('div');row.className='abq-history-row';const value=node('span',n.text);value.style.cssText='overflow-wrap:anywhere;white-space:pre-wrap';const edit=node('button','تعديل'),del=node('button','حذف');edit.type=del.type='button';edit.onclick=()=>editor(n.id,n.text);del.onclick=()=>confirmAction('حذف هذه المعلومة؟',()=>memory.remove(n.id));row.append(value,edit,del);list.append(row);
  }
  if(!data.notes.length)list.append(node('p','قل لعبقري: سجل عندك أنني أحب البرمجة.'));
  clear.disabled=!data.notes.length;
 }
 entry.onclick=()=>{chats.close();render();panel.showModal()};close.onclick=()=>{panel.close();chats.showModal()};
 add.onclick=()=>editor(null);clear.onclick=()=>confirmAction('مسح جميع المعلومات الشخصية؟',()=>memory.clear());
 toggle.onchange=()=>{const checked=toggle.checked;if(!run(()=>memory.enable(checked)))render()};
 return {
  context:()=>{try{return memory.context()}catch(e){status.textContent=e.message;return []}},
  command(text){const value=abqMemoryCommand(text);if(value===null)return null;if(!value)return 'ما المعلومة التي تريد حفظها؟ اكتب: سجل عندك ثم المعلومة.';
   try{const data=memory.add(value);return 'حفظت المعلومة في ذاكرتي على هذا الجهاز. ❤️'+(data.enabled?' سأستخدمها عند الحاجة في الإجابات القادمة.':' استخدام الذاكرة في الإجابات متوقف حاليًا. يمكنك تفعيله من القائمة.')}
   catch(e){return e.message||'تعذر حفظ المعلومة.'}
  }
 };
}
