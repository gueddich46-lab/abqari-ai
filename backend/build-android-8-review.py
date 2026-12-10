"""Package the reviewed UI for a private Android build, without modifying the public website."""
import pathlib,re
root=pathlib.Path(__file__).resolve().parent.parent
html=(root/'review-output/abqari-4-0-tafsir-review.html').read_text(encoding='utf-8')
def swap(a,b):
    global html
    if html.count(a)!=1: raise ValueError('Unexpected template: '+a[:150]+' count='+str(html.count(a)))
    html=html.replace(a,b,1)
swap("const ONLINE_OK=location.origin==='https://gueddich46-lab.github.io';","const ONLINE_OK=location.origin==='https://appassets.androidplatform.net';")
swap("const BRAIN_ON=new URLSearchParams(location.search).get('ai-brain')==='1';","const BRAIN_ON=true;")
swap("const INTENT_PREVIEW_ENDPOINT='https://abqari-intent-preview.gueddich46.workers.dev';","const INTENT_PREVIEW_ENDPOINT='https://abqari-multi-80-test.gueddich46.workers.dev';")
swap("const AI_MEMORY_ON=new URLSearchParams(location.search).get('ai-memory')==='1';","const AI_MEMORY_ON=false;")
swap("const AI_ANSWER_ON=new URLSearchParams(location.search).get('ai-answer')==='1';","const AI_ANSWER_ON=false;")
swap("BRAIN_ON?'عبقري 6.0 — العقل الرئيسي':'محرك عبقري 5.0 — تجربة خاصة'","'عبقري AI 8.2 — تجربة أندرويد خاصة'")
swap("label.textContent='رمز تجربة المحرك الجديد';","label.textContent='رمز INTENT_TOKEN الخاص بخادم 8.2 (لا تدخل مفتاح API)';")
swap("panel.append(heading,label,intentCheck,intentStatus);note.after(panel);", """panel.append(heading,label,intentCheck,intentStatus);
 const privacy=document.createElement('p');privacy.textContent='الرمز لا يُحفظ داخل التطبيق. الملاحظات محفوظة في ذاكرة هذا الجهاز فقط؛ قد تُرسل الملاحظات عند طلب استرجاعها إلى مزودي الذكاء الاصطناعي. لا تحفظ كلمات مرور أو أسرارًا. هذه نسخة خاصة للاختبار وليست إصدارًا عامًا.';
 privacy.style.cssText='font-size:12px;line-height:1.6';panel.append(privacy);
 const mem=document.createElement('details');const summary=document.createElement('summary');summary.textContent='ذاكرتي المحلية';mem.append(summary);
 const field=document.createElement('textarea');field.id='android-memory-note';field.maxLength=180;field.placeholder='أضف معلومة تريد تذكرها';field.style.cssText='width:100%;min-height:64px;box-sizing:border-box;margin:8px 0;font-size:16px';
 const save=document.createElement('button');save.type='button';save.id='android-memory-save';save.className='reply-listen';save.textContent='حفظ المعلومة';
 const list=document.createElement('div');list.id='android-memory-list';
 function redraw(){list.replaceChildren();for(const item of androidNotes()){const row=document.createElement('p');row.textContent=item+' ';const del=document.createElement('button');del.type='button';del.textContent='حذف';del.onclick=()=>{writeAndroidNotes(androidNotes().filter(x=>x!==item));redraw()};row.append(del);list.append(row)}}
 save.onclick=()=>{const v=field.value.trim();if(!v)return;try{addAndroidNote(v);field.value='';redraw()}catch(e){alert(e.message)}};
 mem.append(field,save,list);panel.append(mem);redraw();note.after(panel);
 window.addEventListener('pagehide',()=>{intentTokenInput.value=''});
""")
swap("function semanticPreviewFetch(url,opts){", """function androidNotes(){try{const v=JSON.parse(localStorage.getItem('abqari.android.notes.v1')||'[]');return Array.isArray(v)?v.filter(x=>typeof x==='string'&&x.trim()&&x.length<=180).slice(0,12):[]}catch{return []}}
function writeAndroidNotes(notes){localStorage.setItem('abqari.android.notes.v1',JSON.stringify(notes))}
function addAndroidNote(v){if(v.length>180)throw Error('المعلومة لا تتجاوز 180 حرفًا.');const notes=androidNotes();if(notes.includes(v))return;if(notes.length>=12)throw Error('الذاكرة التجريبية تتسع لـ12 معلومة؛ احذف معلومة قديمة.');writeAndroidNotes([...notes,v])}
async function semanticPreviewFetch(url,opts){""")
swap(" if(token.length<24)throw Error('أدخل رمز تجربة المحرك الجديد.');\n return fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+token}});", """ if(token.length<24)throw Error('أدخل رمز تجربة المحرك الجديد.');
 const sendRequest=body=>fetch(url,{...opts,body,headers:{...opts.headers,Authorization:'Bearer '+token}});
 if(url!==INTENT_PREVIEW_ENDPOINT+'/brain')return sendRequest(opts.body);
 const notes=androidNotes();if(!notes.length)return sendRequest(opts.body);
 const body=JSON.parse(opts.body);
 const first=await sendRequest(JSON.stringify({...body,memorySearch:'available'}));
 if(!first.ok)return first;
 const result=await first.clone().json();
 if(result?.route!=='personal-memory')return first;
 const payload={...body,memory:notes,memorySearch:'done'};
 while(payload.history.length&&new TextEncoder().encode(JSON.stringify(payload)).length>11000)payload.history.splice(0,2);
 if(new TextEncoder().encode(JSON.stringify(payload)).length>11500)throw Error('تجاوزت الذاكرة حجم الطلب.');
 return sendRequest(JSON.stringify(payload));""")
swap("if(SEMANTIC_ON)note.textContent+=", """window.abqariAndroidTool=async function(question){
 const result=await requestBrain(question,[],null,INTENT_PREVIEW_ENDPOINT,semanticPreviewFetch);
 return result.route==='general'||result.route==='web'?{status:'ok',reply:result.answer}:{status:'error'};
};
if(SEMANTIC_ON)note.textContent+=""")
swap("const data=await requestGeneralAnswer(instruction+'\\n\\n'+value,[],API_ENDPOINT);","const data=await window.abqariAndroidTool((instruction+'\\n\\n'+value).slice(0,800));")
swap("maxlength=\"1000\" rows=\"2\" required","maxlength=\"800\" rows=\"2\" required")
# Avoid the old generic server entirely. Explicit reference lookup can operate offline.
swap("const API_ENDPOINT='https://abqari-ai-server.gueddich46.workers.dev';","const API_ENDPOINT='';")
swap("let lookupValue=value,r,ragFailure='',ragStage='';\nif(SEMANTIC_ON){", """let lookupValue=value,r,ragFailure='',ragStage='';
const saveNote=value.match(/^(?:سجّل|سجل|احفظ)\\s+(?:عندك\\s+|في الذاكرة\\s+)?(.+)$/u);
if(saveNote){e.preventDefault();e.stopImmediatePropagation();input.value='';bubble(value,'user');try{addAndroidNote(saveNote[1].trim());bubble('تم حفظ المعلومة محليًا على هذا الجهاز.','assistant')}catch(err){bubble(err.message,'assistant')}return}
const localDirect=classify(value);
if(['quran','tafsir','fact'].includes(localDirect.type)&&!(localDirect.type==='fact'&&localDirect.fact.kind==='clarify')){
 e.preventDefault();e.stopImmediatePropagation();r=localDirect;
}else if(SEMANTIC_ON){""")
swap("if(SEMANTIC_ON&&r.type==='hold'){lastSurah=null;lastLocal=false;lastQuestion='';hold(value,ragFailure||'لم يتم تشغيل استرجاع المصادر الدينية. تحقق من رمز الذاكرة في الخانة الأولى.');return}", """if(SEMANTIC_ON&&r.type==='hold'){
 const found=tafsir?.evidence.search(lookupValue,null);
 if(found?.results?.length){tafsir.displayEvidence(found,value);return}
 lastSurah=null;lastLocal=false;lastQuestion='';hold(value,'لم نجد أدلة مناسبة في المصادر المحلية المتاحة.');return
}""")
# Keep source labels and review notices; no public download links inside the app.
html=html.replace('<meta name="abqari-preview-version" content="4.0-tafsir-internal-review">','<meta name="abqari-preview-version" content="8.2-android-private-review">')
# Do not load remote fonts or legacy download QR from this private APK.
html=re.sub(r"@import url\('https://fonts\.googleapis\.com/[^']+'\);",'',html)
html=re.sub(r'<img src="https://api\.qrserver\.com/[^"]+"[^>]*>','',html)
html=html.replace("href=\"downloads/abqari-ai.apk\"","href=\"#\"")
target=root/'android-review/app/src/main/assets/index.html'
target.parent.mkdir(parents=True,exist_ok=True);target.write_text(html,encoding='utf-8')
assert 'https://abqari-multi-80-test.gueddich46.workers.dev' in html and 'const BRAIN_ON=true;' in html
assert "const API_ENDPOINT='';" in html
print('ANDROID_REVIEW_ASSETS: bundled pinned review UI, current multi-engine brain, local notes, no embedded secret.')
