import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const c=vm.createContext({TextEncoder});
for(const file of ['local-backup.js','chat-history.js','personal-memory.js']){
 vm.runInContext(fs.readFileSync(new URL(file,import.meta.url),'utf8'),c);
}
const api=vm.runInContext('({abqCreateBackup,abqParseBackup,abqRestoreBackup,abqariValidConversation,abqReadBackupData})',c);
const valid=api.abqariValidConversation;
const CHAT='abqari.conversations.v1',MEM='abqari.personal-memory.v2',OLD='abqari.personal-memory.v1';
function storage(seed={}){
 const data=new Map(Object.entries(seed));
 return {getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key),data};
}
const history={active:'c1',chats:[{id:'c1',title:'مشروعي ❤️',updated:123,turns:[
 {role:'user',tree:{tag:'div',c:[{t:'السلام عليكم'}]}},
 {role:'assistant',tree:{tag:'div',c:[{t:'وعليكم السلام'}]},read:true}],
 history:[{role:'user',content:'السلام عليكم'},{role:'assistant',content:'وعليكم السلام'}],
 context:{lastLocal:false,lastQuestion:'',lastSurah:null}}]};
const memory={enabled:false,notes:[{id:'m1',text:'أحب البرمجة',category:'هوايات وتفضيلات'}]};
const original=storage({[CHAT]:JSON.stringify(history),[MEM]:JSON.stringify(memory),
 [OLD]:JSON.stringify({enabled:true,notes:[{id:'old',text:'حذفتها سابقا'}]}),
 'abqari.installation-id.v1':'installation-secret',
 'abqari.share-personal-notes.v1':'yes','api_key':'private-test'});
const raw=api.abqCreateBackup(original,valid);
assert.equal(JSON.parse(raw).format,'abqari.local-backup');
assert.deepEqual(JSON.parse(raw).history,history);
assert.deepEqual(JSON.parse(raw).memory,memory);
for(const forbidden of ['installation-secret','share-personal-notes','private-test','حذفتها سابقا'])assert.ok(!raw.includes(forbidden));
assert.equal(original.data.size,6);
const empty=storage({'abqari.installation-id.v1':'new-id','abqari.share-personal-notes.v1':'no'});
assert.equal(api.abqRestoreBackup(empty,raw,valid).chats,1);
assert.deepEqual(JSON.parse(empty.getItem(CHAT)),history);
assert.deepEqual(JSON.parse(empty.getItem(MEM)),memory);
assert.equal(empty.getItem('abqari.installation-id.v1'),'new-id');
assert.equal(empty.getItem('abqari.share-personal-notes.v1'),'no');
console.log('PASS backup Arabic/emoji round trip; v2 priority; credentials, install ID and sharing preferences excluded.');

const before=[...empty.data];assert.throws(()=>api.abqRestoreBackup(empty,raw,valid),/لم تُستبدل/);
assert.deepEqual([...empty.data],before);
const legacy=storage({[OLD]:JSON.stringify({enabled:true,notes:[{id:'legacy',text:'أحب الرسم'}]})});
assert.equal(JSON.parse(api.abqCreateBackup(legacy,valid)).memory.notes[0].text,'أحب الرسم');
assert.equal(legacy.getItem(MEM),null);
assert.throws(()=>api.abqRestoreBackup(legacy,raw,valid),/لم تُستبدل/);
const cleared=storage({[OLD]:legacy.getItem(OLD),[MEM]:JSON.stringify({enabled:true,notes:[]})});
assert.equal(JSON.parse(api.abqCreateBackup(cleared,valid)).memory.notes.length,0);
console.log('PASS non-destructive restore; legacy backup support; deleted legacy notes not resurrected.');

const badFiles=['not json','{}',JSON.stringify({...JSON.parse(raw),version:2}),
 JSON.stringify({...JSON.parse(raw),history:{active:'missing',chats:[]}}),
 JSON.stringify({...JSON.parse(raw),history:{...history,chats:[history.chats[0],history.chats[0]]}}),
 JSON.stringify({...JSON.parse(raw),memory:{enabled:true,notes:[{id:'x',text:'x'.repeat(181)}]}}),
 'a'.repeat(3000001)];
for(const payload of badFiles){
 const target=storage();
 assert.throws(()=>api.abqRestoreBackup(target,payload,valid));
 assert.equal(target.data.size,0);
}
const corrupt=storage({[CHAT]:'bad data'});assert.throws(()=>api.abqRestoreBackup(corrupt,raw,valid));assert.equal(corrupt.getItem(CHAT),'bad data');
const tampered=JSON.stringify({...JSON.parse(raw),credentials:'do not import',installationId:'bad'});
const accepted=storage();api.abqRestoreBackup(accepted,tampered,valid);
assert.equal(accepted.data.size,2);
console.log('PASS invalid schema, duplicates, oversized data, corrupt local storage and unknown fields.');

const fail=storage({[CHAT]:JSON.stringify({active:null,chats:[]})});
const initial=[...fail.data],set=fail.setItem;
fail.setItem=(key,value)=>{if(key===MEM)throw Error('quota');set(key,value)};
assert.throws(()=>api.abqRestoreBackup(fail,raw,valid),/لم تُستبدل/);
assert.deepEqual([...fail.data],initial);
console.log('PASS rollback after simulated storage failure.');
