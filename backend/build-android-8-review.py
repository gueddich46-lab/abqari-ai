"""Build Android 8.3 from the exact archived 7.1 interface plus the current authenticated brain."""
import pathlib,re,shutil,subprocess,sys,tempfile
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
    router=swap(router,"const INTENT_PREVIEW_ENDPOINT=GATEWAY_ON?GATEWAY_ENDPOINT:'https://abqari-intent-preview.gueddich46.workers.dev';","const INTENT_PREVIEW_ENDPOINT='https://abqari-multi-80-test.gueddich46.workers.dev';")
    router=swap(router,"BRAIN_ON?'عبقري 6.0 — العقل الرئيسي':'محرك عبقري 5.0 — تجربة خاصة'","'عبقري AI 8.3 — المحرك المتعدد'")
    router=swap(router,"panel.append(heading,label,intentCheck,intentStatus);note.after(panel);","panel.append(heading,label,intentCheck,intentStatus);note.after(panel);\n window.addEventListener('pagehide',()=>{intentTokenInput.value=''});")
    router=swap(router,"['/intent','/brain','/brain-explain'].some","['/brain','/brain-explain','/memory-rag'].some")
    router=swap(router,"const RAG_PREVIEW_ENDPOINT=GATEWAY_ON?GATEWAY_ENDPOINT:'https://abqari-memory-review.gueddich46.workers.dev';","const RAG_PREVIEW_ENDPOINT=INTENT_PREVIEW_ENDPOINT;")
    # Reuse the single protected token in settings for the religious retrieval endpoint too.
    start=router.index('if(AI_MEMORY_ON&&tafsir&&!GATEWAY_ON){')
    end=router.index('\nfunction privateRagFetch(',start)
    router=router[:start]+router[end:]
    router=swap(router,"function privateRagFetch(url,opts){\n if(GATEWAY_ON)return gateway.request(url,opts);\n if(url!==RAG_PREVIEW_ENDPOINT+'/memory-rag')throw Error('Unexpected preview destination');\n const token=ragTokenInput?.value.trim()||'';if(token.length<24)throw Error('Private preview token missing');\n return fetch(url,{...opts,headers:{...opts.headers,Authorization:'Bearer '+token}});\n}","function privateRagFetch(url,opts){if(url!==RAG_PREVIEW_ENDPOINT+'/memory-rag')throw Error('Unexpected retrieval destination');return semanticPreviewFetch(url,opts)}")
    router=swap(router,"(GATEWAY_ON||ragTokenInput?.value.trim().length>=24)","(intentTokenInput?.value.trim().length>=24)")
    # Existing 7.1 personal-memory implementation supplies bounded matching notes, not a second memory store.
    router=swap(router,"if(SEMANTIC_ON)note.textContent+=","window.abqariAndroidTool=async function(question){const r=await requestBrain(question,[],null,INTENT_PREVIEW_ENDPOINT,semanticPreviewFetch);return r.route==='general'||r.route==='web'?{status:'ok',reply:r.answer}:{status:'error'}};\nif(SEMANTIC_ON)note.textContent+=")
    # Exact local source lookups must remain usable offline.
    router=swap(router,"let lookupValue=value,r,ragFailure='',ragStage='';\nif(SEMANTIC_ON){","let lookupValue=value,r,ragFailure='',ragStage='';\nconst localDirect=classify(value);\nif(['quran','tafsir','fact'].includes(localDirect.type)&&!(localDirect.type==='fact'&&localDirect.fact.kind==='clarify')){e.preventDefault();e.stopImmediatePropagation();if(recognition)recognition.stop();cancelSpeech();r=localDirect;}else if(SEMANTIC_ON){")
    path.write_text(router,encoding='utf-8')
    # Preserve any notes already saved by the short-lived 8.2 private APK, without overwriting 7.1-format data.
    path=stage/'backend/personal-memory.js';memory=path.read_text(encoding='utf-8')
    memory=swap(memory,"  if(raw===null)return {enabled:true,notes:[]};","  if(raw===null&&expanded){const legacy=storage.getItem('abqari.android.notes.v1');if(legacy!==null){const list=JSON.parse(legacy);if(!Array.isArray(list)||list.length>12||list.some(x=>typeof x!=='string'||!x.trim()||x.length>180))throw Error('تعذر نقل ملاحظات 8.2 القديمة.');const data={enabled:true,notes:[...new Set(list)].map(text=>({id:crypto.randomUUID(),text,category:abqCategory(text)}))};raw=JSON.stringify(data);storage.setItem(key,raw)}}\n  if(raw===null)return {enabled:true,notes:[]};")
    path.write_text(memory,encoding='utf-8')
    for name in ['https-preview-router.js','interface-review.js','chat-history.js','personal-memory.js']:
        subprocess.run(['node','--check',str(stage/'backend'/name)],check=True)
    subprocess.run(['node',str(stage/'backend/personal-memory.test.mjs')],check=True)
    for script in ['import-tafsir-review.py','build-quran-review.py','build-https-preview.py','build-tafsir-preview.py']:
        subprocess.run([sys.executable,str(stage/'backend'/script)],cwd=stage,check=True)
    html=(stage/'review-output/abqari-4-0-tafsir-review.html').read_text(encoding='utf-8')
html=swap(html,"const ONLINE_OK=location.origin==='https://gueddich46-lab.github.io';","const ONLINE_OK=location.origin==='https://appassets.androidplatform.net';")
html=swap(html,"const API_ENDPOINT='https://abqari-ai-server.gueddich46.workers.dev';","const API_ENDPOINT='';")
html=swap(html,"const data=await requestGeneralAnswer(instruction+'\\n\\n'+value,[],API_ENDPOINT);","const data=await window.abqariAndroidTool((instruction+'\\n\\n'+value).slice(0,800));")
html=swap(html,'maxlength="1000" rows="2" required','maxlength="800" rows="2" required')
html=swap(html,"const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;","const nativeVoice=window.AbqariNativeVoice;\nlet nativeSpeechSequence=0,nativeSpeechCurrent=null;\nclass AndroidSpeechRecognition {\n start(){this.id=++nativeSpeechSequence;nativeSpeechCurrent=this;nativeVoice.start(this.id)}\n stop(){if(nativeSpeechCurrent===this){nativeSpeechCurrent=null;nativeVoice.stop(this.id);this.onend?.()}}\n}\nwindow.abqariNativeSpeechEvent=(id,event,data)=>{\n const r=nativeSpeechCurrent;if(!r||r.id!==id)return;\n if(event==='start'){r.onstart?.();return}\n nativeSpeechCurrent=null;\n if(event==='result')r.onresult?.({results:[[{transcript:String(data)}]]});\n if(event==='error')r.onerror?.({error:data});\n r.onend?.();\n};\nconst Recognition=nativeVoice?AndroidSpeechRecognition:(window.SpeechRecognition||window.webkitSpeechRecognition);")
html=swap(html,"rec.onerror=()=>{audioStatus.textContent='تعذّر استخدام الميكروفون. تحقق من الإذن أو اكتب سؤالك.'}","rec.onerror=e=>{const msg=e?.error==='permission'?'اسمح لعبقري باستعمال الميكروفون من إعدادات الهاتف.':e?.error==='unavailable'?'خدمة التعرف على الكلام غير متاحة على هذا الهاتف.':e?.error==='no_speech'?'لم يُلتقط كلام واضح. حاول مجددًا.':'تعذّر استخدام الميكروفون. تحقق من الإذن أو اكتب سؤالك.';audioStatus.textContent=msg;if(nativeVoice)alert(msg)}")
html=swap(html,"e.results[0][0].transcript).trim().slice(0,1000)","e.results[0][0].transcript).trim().slice(0,input.maxLength||800)")
html=swap(html,"const Recognition=nativeVoice?AndroidSpeechRecognition:(window.SpeechRecognition||window.webkitSpeechRecognition);","const Recognition=nativeVoice?AndroidSpeechRecognition:(window.SpeechRecognition||window.webkitSpeechRecognition);\n"+"// Android native TTS bridge; no automatic playback or extra AI request.\nlet nativeArabicVoices=[];\nwindow.abqariNativeVoiceList=voices=>{nativeArabicVoices=Array.isArray(voices)?voices:[];loadVoiceChoices()};\nwindow.abqariNativeVoicesChanged=()=>{nativeVoice?.listVoices()};\nwindow.abqariNativeReadingEvent=(id,event)=>{\n if(id!==speechToken)return;\n if(event==='start'){clearTimeout(speechTimer);speaking=true;refreshAvatar();return}\n clearTimeout(speechTimer);speaking=false;stopVoice.disabled=true;refreshAvatar();\n if(event==='error'){const msg='الصوت العربي غير متاح. تحقق من إعدادات تحويل النص إلى كلام في الهاتف.';audioStatus.textContent=msg;alert(msg)}\n};\nif(nativeVoice)nativeVoice.listVoices();")
html=swap(html,"function arabicVoices(){return window.speechSynthesis?","function arabicVoices(){if(window.AbqariNativeVoice)return typeof nativeArabicVoices==='undefined'?[]:nativeArabicVoices;return window.speechSynthesis?")
html=swap(html,"function cancelSpeech(){++speechToken;","function cancelSpeech(){if(window.AbqariNativeVoice)window.AbqariNativeVoice.stopReading();++speechToken;")
html=swap(html,"if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){","if(window.AbqariNativeVoice){cancelSpeech();const token=++speechToken;const clean=cleanSpeechText(text);if(!clean)return;stopVoice.disabled=false;speechTimer=setTimeout(()=>{if(token===speechToken&&!speaking){cancelSpeech();alert('لم يبدأ الصوت. تحقق من محرك القراءة العربي في إعدادات الهاتف.')}},12000);window.AbqariNativeVoice.speak(token,clean.slice(0,20000),preferredVoice);return}if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){")
html=swap(html,"e.results[0][0].transcript).trim().slice(0,input.maxLength||800)}","e.results[0][0].transcript).trim().slice(0,input.maxLength||800);input.dispatchEvent(new Event('input',{bubbles:true}))}")
html=html.replace('4.0-tafsir-internal-review','8.3-android-display-review',1)
html=re.sub(r"@import url\('https://fonts\.googleapis\.com/[^']+'\);",'',html)
html=re.sub(r'<img src="https://api\.qrserver\.com/[^"]+"[^>]*>','',html)
html=html.replace('href="downloads/abqari-ai.apk"','href="#"')
# Remove the old download entry point (already installed), retaining all chat and tool controls.
html=html.replace('</head>','<style>[data-open="download-app"],[data-view="download-app"],#download-app[hidden]{display:none!important}</style></head>',1)
for marker in ['mountAbqariHistory','mountAbqariPersonalMemory','brain-vertical-table','abq-connection-dialog','abqari.personal-memory.v2','katex.render','const GATEWAY_ON=false','https://abqari-multi-80-test.gueddich46.workers.dev']:
    assert marker in html,marker
target=root/'android-review/app/src/main/assets/index.html'
target.parent.mkdir(parents=True,exist_ok=True);target.write_text(html,encoding='utf-8')
print('ANDROID_8_3_ASSETS: exact 7.1 interface restored, local history and 1000-note memory, pinned math renderer, authenticated 8.2 brain.')
