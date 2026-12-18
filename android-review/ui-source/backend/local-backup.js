// Portable personal data only. No installation identity, credentials, or
// cloud settings are included. The Android file picker owns the file location.
const ABQ_BACKUP_FORMAT='abqari.local-backup';
const ABQ_BACKUP_MAX_BYTES=3000000;
const ABQ_BACKUP_CHAT_KEY='abqari.conversations.v1';
const ABQ_BACKUP_MEMORY_KEY='abqari.personal-memory.v2';
const ABQ_BACKUP_LEGACY_KEY='abqari.personal-memory.v1';
const abqBackupBytes=s=>new TextEncoder().encode(s).length;
function abqBackupRecord(value){
 return value!==null&&typeof value==='object'&&!Array.isArray(value);
}
function abqValidBackupHistory(data,validateChat){
 return abqBackupRecord(data)&&Array.isArray(data.chats)&&data.chats.length<=40&&
  data.chats.every(validateChat)&&new Set(data.chats.map(c=>c.id)).size===data.chats.length&&
  (data.active===null||data.chats.some(c=>c.id===data.active))&&
  abqBackupBytes(JSON.stringify(data))<=2000000;
}
function abqReadBackupData(storage,validateChat){
 const chatRaw=storage.getItem(ABQ_BACKUP_CHAT_KEY);
 const memoryRaw=storage.getItem(ABQ_BACKUP_MEMORY_KEY);
 const legacyRaw=memoryRaw===null?storage.getItem(ABQ_BACKUP_LEGACY_KEY):null;
 const history=chatRaw===null?{active:null,chats:[]}:JSON.parse(chatRaw);
 const memory=memoryRaw!==null?JSON.parse(memoryRaw):legacyRaw!==null?JSON.parse(legacyRaw):{enabled:true,notes:[]};
 if(!abqValidBackupHistory(history,validateChat)||!validAbqMemory(memory,legacyRaw!==null?12:1000))
  throw Error('تعذر التحقق من البيانات المحفوظة. لم يتم تغييرها.');
 return {history,memory};
}
function abqCreateBackup(storage,validateChat){
 const {history,memory}=abqReadBackupData(storage,validateChat);
 // Keep only actual persistent app data and never the installation identifier.
 const raw=JSON.stringify({format:ABQ_BACKUP_FORMAT,version:1,createdAt:new Date().toISOString(),history,memory});
 if(abqBackupBytes(raw)>ABQ_BACKUP_MAX_BYTES)throw Error('حجم النسخة الاحتياطية أكبر من الحد المسموح.');
 return raw;
}
function abqParseBackup(raw,validateChat){
 if(typeof raw!=='string'||!raw||abqBackupBytes(raw)>ABQ_BACKUP_MAX_BYTES)throw Error('ملف النسخة غير صالح أو حجمه كبير.');
 let data;
 try{data=JSON.parse(raw)}catch{throw Error('ملف النسخة غير صالح.')}
 if(!abqBackupRecord(data)||data.format!==ABQ_BACKUP_FORMAT||data.version!==1||
  !abqValidBackupHistory(data.history,validateChat)||!validAbqMemory(data.memory,1000))
  throw Error('ملف النسخة غير متوافق مع عبقري.');
 // Ignore every other field, including any purported settings or credentials.
 return {history:{active:data.history.active,chats:data.history.chats},memory:{enabled:data.memory.enabled,notes:data.memory.notes}};
}
function abqRestoreBackup(storage,raw,validateChat){
 const next=abqParseBackup(raw,validateChat);
 const old=abqReadBackupData(storage,validateChat);
 // First release: import into empty storage only. Never replace existing data.
 if(old.history.chats.length||old.memory.notes.length)
  throw Error('توجد محادثات أو ذكريات محفوظة. لم تُستبدل. الاستعادة متاحة في النسخة الفارغة فقط.');
 const keys=[ABQ_BACKUP_CHAT_KEY,ABQ_BACKUP_MEMORY_KEY];
 const previous=keys.map(key=>storage.getItem(key));
 const values=[JSON.stringify(next.history),JSON.stringify(next.memory)];
 try{
  for(let i=0;i<keys.length;i++)storage.setItem(keys[i],values[i]);
 }catch{
  let failed=false;
  for(let i=0;i<keys.length;i++)try{
   if(previous[i]===null)storage.removeItem(keys[i]);else storage.setItem(keys[i],previous[i]);
  }catch{failed=true}
  throw Error(failed?'تعذر إكمال الاستعادة. احتفظ بملف النسخة الاحتياطية.':'تعذر الحفظ. لم تُستبدل البيانات السابقة.');
 }
 return {chats:next.history.chats.length,notes:next.memory.notes.length};
}
