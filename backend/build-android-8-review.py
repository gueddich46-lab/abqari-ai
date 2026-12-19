"""Build Android 8.3 from the exact archived 7.1 interface plus the current authenticated brain."""
import os,pathlib,re,shutil,subprocess,sys,tempfile
root=pathlib.Path(__file__).resolve().parent.parent
def swap(text,a,b):
    if text.count(a)!=1: raise ValueError('Unexpected 7.1 template: '+a[:150]+' count='+str(text.count(a)))
    return text.replace(a,b,1)
with tempfile.TemporaryDirectory(prefix='abqari-ui-') as tmp:
    stage=pathlib.Path(tmp)
    shutil.copytree(root/'backend',stage/'backend',ignore=shutil.ignore_patterns('__pycache__'))
    for f in (root/'android-review/ui-source/backend').iterdir():
        shutil.copy2(f,stage/'backend'/f.name)
    for name in ['index.html','avatar-assets.js']:
        shutil.copy2(root/name,stage/name)
    (stage/'node_modules').symlink_to(root/'node_modules',target_is_directory=True)
    path=stage/'backend/https-preview-router.js'
    router=path.read_text(encoding='utf-8')
    router=swap(router,"const GATEWAY_ON=FAST_CONNECT_ON||/\\/abqari-6-6-2-gateway-review\\.html$/.test(location.pathname);","const GATEWAY_ON=false; // Private Android authentication; no obsolete gateway calls.")
    router=swap(router,"const INTENT_PREVIEW_ENDPOINT=GATEWAY_ON?GATEWAY_ENDPOINT:'https://abqari-intent-preview.gueddich46.workers.dev';","const INTENT_PREVIEW_ENDPOINT='https://abqari-multi-80-test.gueddich46.workers.dev/public';")
    router=swap(router,"BRAIN_ON?'عبقري 6.0 — العقل الرئيسي':'محرك عبقري 5.0 — تجربة خاصة'","'عبقري AI 8.3 — المحرك المتعدد'")
    start=router.index("let intentTokenInput=null,intentCheck=null,intentStatus=null;")
    end=router.index("function semanticPreviewFetch(",start)
    router=router[:start]+"let sharePersonalNotes=false;\ntry{sharePersonalNotes=localStorage.getItem('abqari.share-personal-notes.v1')==='yes'}catch{}\nif(SEMANTIC_ON&&!GATEWAY_ON){\n const panel=document.createElement('section');panel.id='abq-public-privacy';\n const heading=document.createElement('strong');heading.textContent='عبقري AI 9.2.0 — الاتصال والخصوصية';\n const notice=document.createElement('p');notice.textContent='لا يلزم حساب أو رمز. يرسل التطبيق معرف تثبيت عشوائيًا لحساب حصة 20 طلبًا يوميًا، ويتجدد الحد عند منتصف الليل بتوقيت تونس. تُرسل الأسئلة وسياق المحادثة إلى مزوّدي الذكاء الاصطناعي عند الاتصال. لا تدخل كلمات المرور أو بيانات حساسة.';\n const privacy=document.createElement('label');privacy.style.cssText='display:flex;align-items:center;gap:10px;padding:12px 0;cursor:pointer';\n const toggle=document.createElement('input');toggle.type='checkbox';toggle.id='abq-share-notes';toggle.style.cssText='width:22px;height:22px;flex:none;accent-color:#9583ec';toggle.checked=sharePersonalNotes;\n toggle.onchange=()=>{try{localStorage.setItem('abqari.share-personal-notes.v1',toggle.checked?'yes':'no');sharePersonalNotes=toggle.checked}catch{toggle.checked=sharePersonalNotes}};\n privacy.append(toggle,document.createTextNode(' السماح بإرسال الملاحظات الشخصية المطابقة فقط عند الحاجة إلى الإجابة'));\n const explain=document.createElement('p');explain.textContent='الملاحظات وسجل المحادثات يُحفظان محليًا على الجهاز. الاسترجاع المحلي لا يحتاج هذا الإذن. إيقاف الخيار يمنع الاسترجاع الآلي للملاحظات إلى الخادم، لكنه لا يمنع إرسال النص الذي تكتبه في سؤال أو سياق المحادثة. حذف التطبيق يمسح بياناته المحلية.';\n panel.append(heading,notice,privacy,explain);note.after(panel);\n}\n"+router[end:]
    router=swap(router,"['/intent','/brain','/brain-explain'].some","['/brain','/brain-explain','/memory-rag','/attachment'].some")
    router=swap(router,"const RAG_PREVIEW_ENDPOINT=GATEWAY_ON?GATEWAY_ENDPOINT:'https://abqari-memory-review.gueddich46.workers.dev';","const RAG_PREVIEW_ENDPOINT=INTENT_PREVIEW_ENDPOINT;")
    # Reuse the single protected token in settings for the religious retrieval endpoint too.
    start=router.index('if(AI_MEMORY_ON&&tafsir&&!GATEWAY_ON){')
    end=router.index('\nfunction privateRagFetch(',start)
    router=router[:start]+router[end:]
    router=swap(router,"function privateRagFetch(url,opts){\n if(GATEWAY_ON)return gateway.request(url,opts);\n if(url!==RAG_PREVIEW_ENDPOINT+'/memory-rag')throw Error('Unexpected preview destination');\n const token=ragTokenInput?.value.trim()||'';if(token.length<24)throw Error('Private preview token missing');\n return fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+token}});\n}","function privateRagFetch(url,opts){if(url!==RAG_PREVIEW_ENDPOINT+'/memory-rag')throw Error('Unexpected retrieval destination');return semanticPreviewFetch(url,opts)}")
    router=swap(router,"(GATEWAY_ON||ragTokenInput?.value.trim().length>=24)","true")
    router=swap(router," const token=intentTokenInput?.value.trim()||'';\n if(token.length<24)throw Error('أدخل رمز تجربة المحرك الجديد.');\n return fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+token}});"," const h=new Headers(opts.headers||{});h.delete('Authorization');\n let id=localStorage.getItem('abqari.installation-id.v1');if(!id){id=crypto.randomUUID();localStorage.setItem('abqari.installation-id.v1',id)}h.set('X-Abqari-Device',id);\n return fetch(url,{...opts,headers:h,credentials:'omit',cache:'no-store'});")
    router=swap(router,"personalMemory?.context(value),EXPANDED_ON&&personalMemory?.canSearch()?q=>personalMemory.context(q):undefined","sharePersonalNotes?personalMemory?.context(value):undefined,sharePersonalNotes&&EXPANDED_ON&&personalMemory?.canSearch()?q=>personalMemory.context(q):undefined")
    # Existing 7.1 personal-memory implementation supplies bounded matching notes, not a second memory store.
    router=swap(router,"if(SEMANTIC_ON)note.textContent+=","window.abqariAndroidTool=async function(question){const r=await requestBrain(question,[],null,INTENT_PREVIEW_ENDPOINT,semanticPreviewFetch);return r.route==='general'||r.route==='web'?{status:'ok',reply:r.answer}:{status:'error'}};\nif(SEMANTIC_ON)note.textContent+=")
    # Exact local source lookups must remain usable offline.
    router=swap(router,"let lookupValue=value,r,ragFailure='',ragStage='';\nif(SEMANTIC_ON){","let lookupValue=value,r,ragFailure='',ragStage='';\nconst localDirect=classify(value);\nif(['quran','tafsir','fact'].includes(localDirect.type)&&!(localDirect.type==='fact'&&localDirect.fact.kind==='clarify')){e.preventDefault();e.stopImmediatePropagation();if(recognition)recognition.stop();cancelSpeech();r=localDirect;}else if(SEMANTIC_ON){")
    attachment_js=(root/'backend/attachment-ui.js').read_text(encoding='utf-8')
    assert '</script>' not in attachment_js.lower()
    router=swap(router,"form.addEventListener('submit',async e=>",attachment_js+"\nform.addEventListener('submit',async e=>")
    path.write_text(router,encoding='utf-8')
    # Preserve any notes already saved by the short-lived 8.2 private APK, without overwriting 7.1-format data.
    path=stage/'backend/personal-memory.js';memory=path.read_text(encoding='utf-8')
    memory=swap(memory,"  if(raw===null)return {enabled:true,notes:[]};","  if(raw===null&&expanded){const legacy=storage.getItem('abqari.android.notes.v1');if(legacy!==null){const list=JSON.parse(legacy);if(!Array.isArray(list)||list.length>12||list.some(x=>typeof x!=='string'||!x.trim()||x.length>180))throw Error('تعذر نقل ملاحظات 8.2 القديمة.');const data={enabled:true,notes:[...new Set(list)].map(text=>({id:crypto.randomUUID(),text,category:abqCategory(text)}))};raw=JSON.stringify(data);storage.setItem(key,raw)}}\n  if(raw===null)return {enabled:true,notes:[]};")
    path.write_text(memory,encoding='utf-8')
    subprocess.run(['node',str(stage/'backend/local-backup.test.mjs')],check=True)
    history=stage/'backend/chat-history.js'
    history.write_text((stage/'backend/local-backup.js').read_text(encoding='utf-8')+'\n'+history.read_text(encoding='utf-8'),encoding='utf-8')
    for name in ['https-preview-router.js','interface-review.js','chat-history.js','personal-memory.js']:
        subprocess.run(['node','--check',str(stage/'backend'/name)],check=True)
    subprocess.run(['node',str(stage/'backend/personal-memory.test.mjs')],check=True)
    approved_apk=os.environ.get('ABQARI_APPROVED_APK')
    if approved_apk:
        subprocess.run([sys.executable,str(stage/'backend/restore-approved-tafsir.py'),str(pathlib.Path(approved_apk).resolve()),str(stage/'tafsir-review/tafsir.json')],cwd=stage,check=True)
    else:
        subprocess.run([sys.executable,str(stage/'backend/import-tafsir-review.py')],cwd=stage,check=True)
    for script in ['build-quran-review.py','build-https-preview.py','build-tafsir-preview.py']:
        subprocess.run([sys.executable,str(stage/'backend'/script)],cwd=stage,check=True)
    html=(stage/'review-output/abqari-4-0-tafsir-review.html').read_text(encoding='utf-8')
html=swap(html,"const ONLINE_OK=location.origin==='https://gueddich46-lab.github.io';","const ONLINE_OK=location.origin==='https://appassets.androidplatform.net';")
html=swap(html,"const API_ENDPOINT='https://abqari-ai-server.gueddich46.workers.dev';","const API_ENDPOINT='';")
html=swap(html,"const data=await requestGeneralAnswer(instruction+'\\n\\n'+value,[],API_ENDPOINT);","const data=await window.abqariAndroidTool((instruction+'\\n\\n'+value).slice(0,800));")
html=swap(html,'maxlength="1000" rows="2" required','maxlength="800" rows="2" required')
html=html.replace('4.0-tafsir-internal-review','8.3-android-display-review',1)
html=re.sub(r"@import url\('https://fonts\.googleapis\.com/[^']+'\);",'',html)
html=re.sub(r'<img src="https://api\.qrserver\.com/[^"]+"[^>]*>','',html)
html=html.replace('href="downloads/abqari-ai.apk"','href="#"')
# Remove the old download entry point (already installed), retaining all chat and tool controls.
html=html.replace('</head>','<style>[data-open="download-app"],[data-view="download-app"],#download-app[hidden]{display:none!important}</style></head>',1)
# Android-only adaptive character layout, isolated from the archived web build.
adaptive_css=(root/'backend/adaptive-chat.css').read_text(encoding='utf-8')+'\n'+(root/'backend/attachment-ui.css').read_text(encoding='utf-8')
adaptive_js=(root/'backend/adaptive-chat.js').read_text(encoding='utf-8')
assert '</style>' not in adaptive_css.lower() and '</script>' not in adaptive_js.lower()
html=swap(html,'</body>','<style id="abq-adaptive-style">'+adaptive_css+'</style><script>'+adaptive_js+'</script></body>')
for marker in ['abq-adaptive-style','abq-adaptive-compact','mountAbqariHistory','mountAbqariPersonalMemory','brain-vertical-table','abq-connection-dialog','abqari.personal-memory.v2','katex.render','const GATEWAY_ON=false','https://abqari-multi-80-test.gueddich46.workers.dev']:
    assert marker in html,marker
target=root/'android-review/app/src/main/assets/index.html'
target.parent.mkdir(parents=True,exist_ok=True);target.write_text(html,encoding='utf-8')
print('ANDROID_8_3_ASSETS: exact 7.1 interface restored, local history and 1000-note memory, pinned math renderer, authenticated 8.2 brain.')

