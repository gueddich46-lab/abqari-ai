// Independent, fail-closed Quran reader. No AI-generated verse text.
// Do not configure a dataset hash until the exact source and its contents have been reviewed.
// Expected JSON: {riwaya:"hafs", source:"...", verses:[{surah:1,ayah:1,text:"..."}]}
// The SHA-256 must be computed from the reviewed JSON bytes and pinned in trusted configuration.
const COUNTS=Object.freeze([7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6]);
function validateDataset(data,expectedSource){
 if(!data||data.riwaya!=='hafs'||!expectedSource||data.source!==expectedSource||!Array.isArray(data.verses)||data.verses.length!==6236)throw Error('Dataset not approved or incomplete');
 const rows=new Map();let offset=0;
 for(let surah=1;surah<=114;surah++)for(let ayah=1;ayah<=COUNTS[surah-1];ayah++){
  const v=data.verses[offset++];
  if(!v||v.surah!==surah||v.ayah!==ayah||typeof v.text!=='string'||!v.text.trim()||/[<>\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v.text))throw Error('Invalid verse record');
  rows.set(surah+':'+ayah,Object.freeze({surah,ayah,text:v.text}));
 }
 if(offset!==data.verses.length)throw Error('Unexpected record count');
 return Object.freeze({riwaya:'hafs',source:expectedSource,verse(surah,ayah){if(!Number.isInteger(surah)||!Number.isInteger(ayah))throw Error('Invalid reference');const v=rows.get(surah+':'+ayah);if(!v)throw Error('Unknown verse');return v},chapter(surah){if(!Number.isInteger(surah)||surah<1||surah>114)throw Error('Unknown chapter');return Object.freeze(Array.from({length:COUNTS[surah-1]},(_,i)=>rows.get(surah+':'+(i+1))))}});
}
async function openVerifiedQuran(bytes,approved){
 if(!approved||approved.enabled!==true||!approved.source||!/^([0-9a-f]{64})$/i.test(approved.sha256||'')||!(bytes instanceof Uint8Array))throw Error('Quran source is not approved');
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(digest!==approved.sha256.toLowerCase())throw Error('Dataset integrity check failed');
 return validateDataset(JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes)),approved.source);
}
export {openVerifiedQuran};
