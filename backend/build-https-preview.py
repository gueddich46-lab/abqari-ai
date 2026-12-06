"""Build separate 3.6 HTTPS preview from pinned source snapshots. Do not change index.html."""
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
html=html[:start]+'window.ABQARI_LOCAL_QURAN=Object.freeze({resolve,display});\n'+html[end:]
# Keep the original origin restriction and explicit warnings when the local file is opened.
needle="const API_ENDPOINT='https://abqari-ai-server.gueddich46.workers.dev';"
assert html.count(needle)==1
html=html.replace(needle,needle+"\nconst ONLINE_OK=location.origin==='https://gueddich46-lab.github.io';\nconst ONLINE_REQUIRED='المحادثة العامة تحتاج إلى فتح عبقري من موقعه الآمن HTTPS.';\n")
html=html.replace("if(!API_ENDPOINT){","if(!ONLINE_OK){cancelSpeech();input.value='';bubble(value,'user');bubble(ONLINE_REQUIRED,'assistant');return}if(!API_ENDPOINT){",1)
html=html.replace("const section=document.getElementById(kind),btn=", "if(!ONLINE_OK){out.textContent=ONLINE_REQUIRED;return}const section=document.getElementById(kind),btn=",1)
html=html.replace("mic.onclick=()=>{if(busy||!Recognition)return;","mic.onclick=()=>{if(!ONLINE_OK){audioStatus.textContent='افتح عبقري عبر HTTPS واسمح بالميكروفون.';return}if(busy||!Recognition)return;",1)
html=html.replace('<head>','<head><meta name="robots" content="noindex,nofollow"><meta name="abqari-preview-version" content="3.6-https">',1)
payload=json.dumps({'records':records,'source':URL,'sha256':PIN,'excluded':excluded,'approved':False},ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
script=(root/'backend/https-preview-router.js').read_text(encoding='utf-8')
assert html.count('</body>')==1
html=html.replace('</body>','<script type="application/json" id="hadith-review-data">'+payload+'</script><script>'+script+'</script></body>')
out=root/'review-output/abqari-3-6-test.html';out.write_text(html,encoding='utf-8')
assert len(json.loads(re.search(r'<script type="application/json" id="quran-review-data">(.*?)</script>',html,re.S).group(1))['verses'])==6236
assert 'window.ABQARI_LOCAL_QURAN' in html and 'window.ABQARI_LOCAL_HADITH' in html
print('HTTPS preview built: 6236 verses, 3581 hadith records. Internal review, not final approval.')
