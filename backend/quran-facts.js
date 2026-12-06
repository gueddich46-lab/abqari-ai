// Derive facts exclusively from the loaded Quran index. No generated quotations.
function createQuranFacts(names,verses,normalize){
 const byName=new Map(),counts=new Map();
 for(let i=0;i<names.length;i++){byName.set(normalize(names[i]),i+1);counts.set(i+1,0)}
 for(const v of verses){if(!counts.has(v[0]))throw Error('Invalid surah');counts.set(v[0],counts.get(v[0])+1)}
 const norm=s=>normalize(String(s??'')).replace(/[^\p{L}\p{N}\s]/gu,' ').replace(/\s+/g,' ').trim();
 const getSurah=s=>{s=norm(s).replace(/^سوره /,'');return /^\d+$/.test(s)?(counts.has(Number(s))?Number(s):null):byName.get(s)||null};
 function resolve(value,last=null){
  const q=norm(value);
  if(/^(?:(?:كم|ما|ما هو|ماهي|ما هي) )?(?:عدد )?(?:سور|سوره) (?:القران|القران الكريم)(?: كم عددها)?$/.test(q))return {kind:'totalSurahs',number:names.length};
  if(/^(?:(?:كم|ما|ما هو|ماهي|ما هي) )?(?:عدد )?(?:ايات|ايه) (?:القران|القران الكريم)(?: كم عددها)?$/.test(q))return {kind:'totalAyahs',number:verses.length};
  if(/^(?:(?:كم|ما|ما هو|ماهي|ما هي) )?(?:عدد )?اياتها$|^(?:كم عددها|كم ايه فيها|كم فيها من ايه)$/.test(q))return last&&counts.has(last)?{kind:'count',s:last,number:counts.get(last),name:names[last-1]}:{kind:'clarify'};
  const patterns=[
   /^(?:(?:كم|ما|ما هو|ماهي|ما هي) )?(?:عدد )?(?:ايات|ايه) (?:في )?(?:سوره )?(.+)$/,
   /^(?:سوره )?(.+?) (?:كم )?(?:عدد ايات|عدد اياتها|كم ايه|كم ايه فيها|كم عددها|كم عدد اياتها)$/,
   /^كم (?:في )?(?:سوره )?(.+?) (?:من )?(?:ايه|ايات)$/,
   /^(?:ما|ما هو|كم) ترتيب سوره (.+)$/,
   /^ترتيب سوره (.+)$/,
   /^سوره (.+?) ترتيبها$/
  ];
  for(let i=0;i<patterns.length;i++){const m=q.match(patterns[i]);if(!m)continue;const s=getSurah(m[1]);if(s)return {kind:i>=3?'order':'count',s,number:i>=3?s:counts.get(s),name:names[s-1]};return {kind:'clarify'}}
  return null;
 }
 return Object.freeze({resolve});
}
