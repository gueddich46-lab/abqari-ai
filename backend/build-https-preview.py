"""Build separate 3.9 HTTPS preview from pinned source snapshots. Do not change index.html."""
import pathlib,sqlite3,hashlib,json,zipfile,io,re,tempfile
from importlib.machinery import SourceFileLoader
root=pathlib.Path(__file__).resolve().parent.parent
base=SourceFileLoader('source_review',str(root/'backend/review-religious-sources.py')).load_module()
PIN='0eaec8283524c4d2bf9fb8cf1d0c0a77c753d472ac962cb51413a2c3cd8da70a'
URL='https://hadeethenc.com/mos/browse/download/ar/sqlite'
raw=base.fetch(URL)
if raw.startswith(b'PK\x03\x04'):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        members=[m for m in z.infolist() if not m.is_dir() and pathlib.PurePosixPath(m.filename).suffix.lower() in ('.db','.sqlite','.sqlite3')]
        if len(members)!=1 or members[0].file_size>100_000_000:raise ValueError('Unexpected hadith package')
        raw=z.read(members[0])
if hashlib.sha256(raw).hexdigest()!=PIN:raise ValueError('Hadith database changed; review again')
with tempfile.TemporaryDirectory() as tmp:
    p=pathlib.Path(tmp)/'hadith.sqlite';p.write_bytes(raw)
    db=sqlite3.connect(p.resolve().as_uri()+'?mode=ro',uri=True)
    db.row_factory=sqlite3.Row
    db.execute('PRAGMA trusted_schema=OFF')
    assert db.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
    records=[];excluded=[]
    for row in db.execute('SELECT id,title,hadeeth,grade,attribution,reference,explanation,version FROM hadeeths ORDER BY rowid'):
        r=dict(row)
        if not all(isinstance(r[k],str) and r[k].strip() for k in ('title','hadeeth','grade','attribution','reference','explanation')):
            excluded.append(r['id']);continue
        r['categories']=[x[0] for x in db.execute('SELECT c.title FROM categories c JOIN category_hadeeth ch ON c.id=ch.category_id WHERE ch.hadeeth_id=? ORDER BY c.id',(r['id'],))]
        records.append(r)
    db.close()
assert excluded==[65929] and len(records)==3581 and len({r['id'] for r in records})==3581
html=(root/'review-output/abqari-quran-review.html').read_text(encoding='utf-8')
# Remove only the standalone Quran controls and route from the existing Quran review.
start=html.index('const notice=document.querySelector(\'.religious-notice\');',html.index('id="quran-review-data"'))
end=html.index('function resolve(q)',start)
html=html[:start]+html[end:]
html=html.replace("function resolve(q){q=normalize(q);","function resolve(q){q=normalize(q).replace(/[؟?!.,،]+$/g,'').replace(/^(?:من فضلك |لو سمحت )/,'');",1).replace('(?:اعرض|اكتب|اقرا|اريد) )?سوره','(?:اعرض|اكتب|اقرا|اريد|اعطني|هات|ارني) )?سوره',1)
start=html.index('btn.onclick=()=>display(Number(select.value)')
end=html.index('})();',start)
html=html[:start]+(root/'backend/quran-facts.js').read_text(encoding='utf-8')+'\nconst facts=createQuranFacts(names,data.verses,normalize);\nwindow.ABQARI_LOCAL_QURAN=Object.freeze({resolve,display,facts});\n'+html[end:]
# Keep the original origin restriction and explicit warnings when the local file is opened.
needle="const API_ENDPOINT='https://abqari-ai-server.gueddich46.workers.dev';"
assert html.count(needle)==1
html=html.replace(needle,needle+"\nconst ONLINE_OK=location.origin==='https://gueddich46-lab.github.io';\nconst ONLINE_REQUIRED='المحادثة العامة تحتاج إلى فتح عبقري من موقعه الآمن HTTPS.';\n")
html=html.replace("if(!API_ENDPOINT){","if(!ONLINE_OK){cancelSpeech();input.value='';bubble(value,'user');bubble(ONLINE_REQUIRED,'assistant');return}if(!API_ENDPOINT){",1)
html=html.replace("const section=document.getElementById(kind),btn=", "if(!ONLINE_OK){out.textContent=ONLINE_REQUIRED;return}const section=document.getElementById(kind),btn=",1)
html=html.replace("mic.onclick=()=>{if(busy||!Recognition)return;","mic.onclick=()=>{if(!ONLINE_OK){audioStatus.textContent='افتح عبقري عبر HTTPS واسمح بالميكروفون.';return}if(busy||!Recognition)return;",1)

# Manual audio only: keep dictation separate from reading.
def replace_once(old,new):
    global html
    if html.count(old)!=1:raise ValueError('Unexpected preview template: '+old[:90])
    html=html.replace(old,new,1)
replace_once('<label><input id="abq-voice" type="checkbox" checked> قراءة الإجابة بالعربية</label>','<span style="font-size:12px;opacity:.85">الإجابة مكتوبة • الاستماع اختياري</span>')
replace_once('<button id="abq-replay" type="button" disabled>إعادة الصوت</button>','<button id="abq-replay" type="button" disabled hidden style="display:none">قراءة آخر إجابة</button>')
replace_once("voiceToggle=document.getElementById('abq-voice'),","")
replace_once("if(!voiceToggle.checked)return;","")
replace_once("replay.onclick=()=>{if(!busy){voiceToggle.checked=true;speakReply(lastReply)}};stopVoice.onclick=cancelSpeech;voiceToggle.onchange=()=>{if(!voiceToggle.checked)cancelSpeech()};","stopVoice.onclick=cancelSpeech;")
replace_once("if(currentView==='chatbox')speakReply(data.reply);else{lastReply=data.reply;replay.disabled=false;}","attachReadButton(waiting,data.reply);")
replace_once("const u=new SpeechSynthesisUtterance(text.replace(/[*#\x60]/g,''));","const clean=cleanSpeechText(text);if(!clean)return;const u=new SpeechSynthesisUtterance(clean);")
replace_once("function speakReply(text){",(root/'backend/manual-audio.js').read_text(encoding='utf-8')+"\nfunction speakReply(text){")
replace_once('<span id="mic-label">تحدث</span>','<span id="mic-label">إملاء صوتي</span>')
replace_once("document.getElementById('mic-label').textContent='تحدث'","document.getElementById('mic-label').textContent='إملاء صوتي'")
replace_once('اختر الصوت الذي يناسبك ثم اضغط إعادة الصوت.','اختر الصوت ثم اضغط استمع أسفل أي إجابة عامة. الميكروفون يكتب سؤالك فقط.')
html=html.replace('اضغط إعادة الصوت.','اضغط استمع مرة أخرى.').replace('ثم جرّب إعادة الصوت.','ثم جرّب الاستماع.')
replace_once('</head>','<style>.reply-listen{display:flex;align-items:center;gap:6px;margin:12px 0 0 auto;padding:7px 12px;border:1px solid #9486dd66;border-radius:10px;background:transparent;color:#d9d3ff;font-size:13px;cursor:pointer}.reply-listen:active{opacity:.65}.reply-listen svg{flex:none}</style></head>')

# Voice preference and preview: only use actual browser-provided voices.
replace_once("function likelyMale(v){","function likelyMale(v){if(/(?:hamed|hedi|hamdan|salim|shakir|majed|maged|achird)(?:neural|hd)/i.test(v.name+' '+v.voiceURI))return true;")
replace_once("const v=voices.find(v=>v.voiceURI===preferredVoice)||voices.find(v=>likelyMale(v)&&v.localService)||voices.find(likelyMale)||voices.find(v=>v.localService)||voices[0];","const v=voices.find(v=>v.voiceURI===preferredVoice)||voices.find(v=>/hamed(?:neural)?\\b/i.test(v.name)&&likelyMale(v))||voices.find(v=>/hedi(?:neural)?\\b/i.test(v.name)&&likelyMale(v))||voices.find(v=>likelyMale(v)&&v.localService)||voices.find(likelyMale);if(!v){audioStatus.textContent='لم يحدد المتصفح صوتًا رجاليًا عربيًا. اختر صوتًا من القائمة وجربه.';return}")
replace_once('<p>اختر الصوت ثم اضغط استمع أسفل أي إجابة عامة. الميكروفون يكتب سؤالك فقط.</p>' if '<p>اختر الصوت ثم اضغط استمع أسفل أي إجابة عامة. الميكروفون يكتب سؤالك فقط.</p>' in html else '<p>الأصوات حسب محرك الهاتف. اختر الصوت ثم اضغط استمع أسفل أي إجابة عامة. الميكروفون يكتب سؤالك فقط.</p>','<p>الصوت التلقائي يفضل الأصوات الرجالية المتاحة. اختر صوتًا وجربه قبل اعتماده.</p><button type="button" id="abq-voice-demo" class="reply-listen">تجربة الصوت المختار</button>')
replace_once("stopVoice.onclick=cancelSpeech;","stopVoice.onclick=cancelSpeech;document.getElementById('abq-voice-demo').onclick=()=>{if(!busy&&!listening)speakReply('مرحبًا بك، أنا عبقري. يسعدني أن أساعدك في التعلم والمعرفة. أتمنى لك يومًا جميلًا.')};")


# Replace substring-based protection with token-aware screening; preserve local retrieval.
start=html.index('function religiousContent(value){')
end=html.index('const history=[];',start)
html=html[:start]+(root/'backend/context-guard.js').read_text(encoding='utf-8')+'\n'+html[end:]
replace_once('religiousContent(value)||history.some(x=>religiousContent(x.content))','religiousContent(value)')
replace_once('history:history.slice(-10)','history:generalHistory(history)')
replace_once('message:value,history:generalHistory(history)','message:prepareGeneralMessage(value),history:generalHistory(history)')


# All online tools use the same response validation and one bounded regeneration.
html=html.replace('const history=[];', (root/'backend/semantic-intent.js').read_text(encoding='utf-8').split('\nexport {')[0]+'\n'+(root/'backend/general-answer.js').read_text(encoding='utf-8')+'\nconst history=[];',1)
replace_once("const response=await fetch(API_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:prepareGeneralMessage(value),history:generalHistory(history)}),signal:AbortSignal.timeout(30000)});const data=await response.json();if(!response.ok)throw Error(data.error||'تعذّر الاتصال');if(typeof data.reply!=='string')throw Error('استجابة غير صالحة');if(religiousContent(data.reply)){waiting.textContent=RELIGIOUS_HOLD;return}","const data=await requestGeneralAnswer(value,history,API_ENDPOINT);if(data.status!=='ok'){waiting.textContent=GENERAL_UNVERIFIED;return}")
replace_once("const response=await fetch(API_ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:instruction+'\\\\n\\\\n'+value,history:[]}),signal:AbortSignal.timeout(30000)});const data=await response.json();if(!response.ok)throw Error(data.error||'تعذّر الاتصال');if(typeof data.reply!=='string')throw Error('استجابة غير صالحة');out.textContent=religiousContent(data.reply)?RELIGIOUS_HOLD:data.reply","const data=await requestGeneralAnswer(instruction+'\\n\\n'+value,[],API_ENDPOINT);out.textContent=data.status==='ok'?data.reply:GENERAL_UNVERIFIED")

# Keep the online service's input budget visible; no private data should be sent unknowingly.
replace_once('تعمل المحادثة عبر خادم آمن. قد تخضع الخدمة لحدود الاستخدام المجانية.','تُرسل الأسئلة العامة وسياق المحادثة إلى خدمة ذكاء اصطناعي خارجية. لا تُدخل كلمات مرور أو بيانات شخصية حساسة. قد تتوقف الخدمة مؤقتًا عند بلوغ حد الاستخدام.')
assert html.count('maxlength="5000"')==3
html=html.replace('maxlength="5000"','maxlength="1000"')
html=html.replace('placeholder="اكتب النص الذي تريد ترجمته..."','placeholder="اكتب النص الذي تريد ترجمته (حتى 1000 حرف)... "')
html=html.replace('placeholder="اكتب سؤالك أو الدرس أو التمرين هنا..."','placeholder="اكتب الدرس أو التمرين (حتى 1000 حرف)... "')
html=html.replace('placeholder="اكتب نصك أو صف ما تريد كتابته..."','placeholder="اكتب نصك (حتى 1000 حرف)... "')
assert 'voiceToggle' not in html and 'speakReply(data.reply)' not in html

html=html.replace('<head>','<head><meta name="robots" content="noindex,nofollow"><meta name="abqari-preview-version" content="4.0-unified-review">',1)
payload=json.dumps({'records':records,'source':URL,'sha256':PIN,'excluded':excluded,'approved':False},ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
script=(root/'backend/memory-planner.js').read_text(encoding='utf-8')+'\n'+(root/'backend/https-preview-router.js').read_text(encoding='utf-8')
assert html.count('</body>')==1
html=html.replace('</body>','<script type="application/json" id="hadith-review-data">'+payload+'</script><script>'+script+'</script></body>')
out=root/'review-output/abqari-4-0-review.html';out.write_text(html,encoding='utf-8')
assert len(json.loads(re.search(r'<script type="application/json" id="quran-review-data">(.*?)</script>',html,re.S).group(1))['verses'])==6236
assert 'window.ABQARI_LOCAL_QURAN' in html and 'window.ABQARI_LOCAL_HADITH' in html
print('HTTPS preview built: 6236 verses, 3581 hadith records. Internal review, not final approval.')
