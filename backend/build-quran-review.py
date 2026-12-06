"""Build an internal HTML review artifact, never deploy. Preserve original source text."""
import base64,csv,io,json,pathlib,zipfile
from importlib.machinery import SourceFileLoader
root=pathlib.Path(__file__).resolve().parent.parent
base=SourceFileLoader('source_review',str(root/'backend/review-religious-sources.py')).load_module()
raw=base.fetch(base.URL); report=base.inspect(raw)
if report['csv_sha256']!='b8a49f903ade78a444c918d584f26ca184b5446720419a1d80b71a29573b3310' or report['font_sha256']!='678895d64d7633016ab299e3f59ea0df52270b160aa6bf1211dd1ac6b32b5337':raise ValueError('Source changed')
with zipfile.ZipFile(io.BytesIO(raw)) as z:
    def unique(name):
        matches=[n for n in z.infolist() if pathlib.PurePosixPath(n.filename).name.lower()==name.lower()]
        if len(matches)!=1:raise ValueError('Unexpected archive')
        return z.read(matches[0])
    verses=[[int(r['sura']),int(r['aya']),r['uthmani']] for r in csv.DictReader(io.StringIO(unique('Quran_text.csv').decode('utf-8-sig'),newline=''))]
    font=unique('Hafs_20.woff2')
html=(root/'index.html').read_text(encoding='utf-8')
avatar=(root/'avatar-assets.js').read_text(encoding='utf-8')
assert html.count('<script src="avatar-assets.js"></script>')==1
html=html.replace('<script src="avatar-assets.js"></script>','<script>'+avatar+'</script>')
payload=json.dumps({'verses':verses},ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
fontcss="<style>@font-face{font-family:HafsReview;src:url(data:font/woff2;base64,"+base64.b64encode(font).decode('ascii')+") format('woff2');font-display:block}</style>"
script=(root/'backend/quran-review-ui.js').read_text(encoding='utf-8')
assert html.count('</body>')==1
html=html.replace('</body>',fontcss+'<script type="application/json" id="quran-review-data">'+payload+'</script><script>'+script+'</script></body>')
out=root/'review-output';out.mkdir(exist_ok=True)
(out/'abqari-quran-review.html').write_text(html,encoding='utf-8')
print('Internal review HTML built with 6236 pinned source records. NOT APPROVED FOR RELEASE.')
