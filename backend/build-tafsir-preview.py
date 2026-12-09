"""Attach pinned full commentary to internal preview only."""
import hashlib,json,pathlib,re
root=pathlib.Path(__file__).resolve().parent.parent
data=(root/'tafsir-review/tafsir.json').read_bytes()
assert hashlib.sha256(data).hexdigest()=='27630ace6a7bc698972cbff17137913a12affb1962ae53138c8cfd404389fec9','Publisher snapshot changed: review again'
obj=json.loads(data)
assert obj['edition']=='1.0.0' and obj['approved'] is False and len(obj['records'])==6236
path=root/'review-output/abqari-4-0-review.html'
html=path.read_text(encoding='utf-8')
needle='<script>// Model proposes a retrieval action;'
assert html.count(needle)==1,'Unexpected template'
rag=(root/'backend/ai-memory-rag.js').read_text(encoding='utf-8').split('\nexport {')[0]
module=rag+'\n'+(root/'backend/tafsir-memory.js').read_text(encoding='utf-8')
gateway=(root/'backend/gateway-client.js').read_text(encoding='utf-8')+'\n'+(root/'backend/chat-history.js').read_text(encoding='utf-8')+'\n'+(root/'backend/personal-memory.js').read_text(encoding='utf-8')
html=html.replace(needle,'<script>'+gateway+'</script><script type="application/json" id="tafsir-review-data">'+data.decode().replace('<','\\u003c')+'</script><script>'+module+'\n</script>'+needle,1)
html=html.replace('4.0-unified-review','4.0-tafsir-internal-review')
boot="<style>html.abq-booting body{background:#101630!important}html.abq-booting body>:not(#abq-startup){visibility:hidden!important}#abq-startup{display:none}html.abq-booting #abq-startup{display:grid;position:fixed;inset:0;place-content:center;gap:14px;text-align:center;color:#ded6ff;background:#101630;z-index:99999;font-family:system-ui,sans-serif}#abq-startup strong{font-size:30px;color:#bda8ff}#abq-startup small{font-size:14px}</style><script>if(/\\/abqari-(?:6-(?:2-interface|3-floating|4-responsive|5-clear|6(?:-2)?-gateway|7-fast-connect|8-history|9-memory)|7-0-memory)-review\\.html$/.test(location.pathname)||new URLSearchParams(location.search).get('ai-ui')==='1')document.documentElement.classList.add('abq-booting');</script>"
loader="<div id=\"abq-startup\" role=\"status\" aria-live=\"polite\"><strong>B · عبقري AI</strong><small>جارٍ تهيئة عبقري…</small></div>"
assert html.count('</head>')==1 and html.count('<body>')==1
html=html.replace('</head>',boot+'</head>',1).replace('<body>','<body>'+loader,1)
ui=(root/'backend/interface-review.js').read_text(encoding='utf-8')
assert html.count('</body>')==1
html=html.replace('</body>','<script>'+ui+'</script></body>')
assert json.loads(re.search(r'<script type="application/json" id="tafsir-review-data">(.*?)</script>',html,re.S).group(1))==obj
(root/'review-output/abqari-4-0-tafsir-review.html').write_text(html,encoding='utf-8')
print('TAFSIR_PREVIEW_BUILT: pinned 6236 commentary rows embedded, no deployment.')
