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
html=html.replace(needle,'<script type="application/json" id="tafsir-review-data">'+data.decode().replace('<','\\u003c')+'</script><script>'+module+'\n</script>'+needle,1)
html=html.replace('4.0-unified-review','4.0-tafsir-internal-review')
ui=(root/'backend/interface-review.js').read_text(encoding='utf-8')
assert html.count('</body>')==1
html=html.replace('</body>','<script>'+ui+'</script></body>')
assert json.loads(re.search(r'<script type="application/json" id="tafsir-review-data">(.*?)</script>',html,re.S).group(1))==obj
(root/'review-output/abqari-4-0-tafsir-review.html').write_text(html,encoding='utf-8')
print('TAFSIR_PREVIEW_BUILT: pinned 6236 commentary rows embedded, no deployment.')
