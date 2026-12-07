"""Import complete publisher tafsir for offline INTERNAL review; no automatic approval."""
import concurrent.futures as cf, hashlib, json, pathlib, re, time, urllib.request, urllib.parse
from importlib.machinery import SourceFileLoader
base=SourceFileLoader('source_review',str(pathlib.Path(__file__).with_name('review-religious-sources.py'))).load_module()
OUT=pathlib.Path('tafsir-review')
HOST='https://quranenc.com'
KEY='arabic_moyassar'
SOURCE=HOST+'/ar/browse/'+KEY+'/'
def fetch(path):
    url=HOST+path
    for attempt in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Abqari-tafsir-internal-review/1.0','Accept':'application/json,text/html'}),timeout=25) as r:
                p=urllib.parse.urlparse(r.geturl())
                if p.scheme!='https' or p.hostname!='quranenc.com':raise ValueError('Unexpected redirect')
                data=r.read(10_000_001)
                if len(data)>10_000_000:raise ValueError('Response too large')
                return data
        except Exception:
            if attempt==2:raise
            time.sleep(2**attempt)
def sha(raw):return hashlib.sha256(raw).hexdigest()
def version():
    # The publisher's public catalogue currently identifies this edition as V1.0.0.
    # Do not invent an edition if metadata is unavailable.
    for path in ('/api/v1/translations/list/ar?localization=ar','/api/v1/translations/list/ar/?localization=ar','/api/v1/translations/list?localization=ar'):
        try:
            raw=fetch(path)
            items=[r for r in json.loads(raw)['translations'] if r.get('key')==KEY]
            if len(items)==1 and re.fullmatch(r'\d+\.\d+\.\d+',str(items[0].get('version',''))):
                (OUT/'publisher-catalogue.json').write_bytes(raw)
                return str(items[0]['version']),path
        except Exception:continue
    # Alternative official public catalogue: identify the exact card, not a neighbouring edition.
    raw=fetch('/ar')
    (OUT/'publisher-catalogue.html').write_bytes(raw)
    from html.parser import HTMLParser
    class Parser(HTMLParser):
        def __init__(self):super().__init__();self.parts=[]
        def handle_data(self,data):
            if data.strip():self.parts.append(data.strip())
    p=Parser();p.feed(raw.decode('utf-8'))
    text=' '.join(p.parts)
    m=re.search(r'اللغة العربية\s*-\s*التفسير الميسر.{0,350}?V(\d+\.\d+\.\d+)',text)
    if not m:
        # Some layouts place the version before the title.
        m=re.search(r'V(\d+\.\d+\.\d+).{0,120}?اللغة العربية\s*-\s*التفسير الميسر',text)
    if not m:raise ValueError('Edition metadata not confirmed')
    return m.group(1),'/ar'
def check(row,s,a):
    if (int(row['sura']),int(row['aya']))!=(s,a):raise ValueError(f'Wrong reference {s}:{a}')
    for k in ('translation','footnotes'):
        if not isinstance(row.get(k),str):raise ValueError(f'Missing {k} {s}:{a}')
    if not row['translation'].strip():raise ValueError(f'Empty commentary {s}:{a}')
    return row
def chapter(s):
    raw=fetch('/api/v1/translation/sura/'+KEY+'/'+str(s))
    rows=json.loads(raw)['result']
    if len(rows)!=base.COUNTS[s-1]:raise ValueError(f'Count mismatch {s}')
    for a,row in enumerate(rows,1):check(row,s,a)
    (OUT/'raw'/f'{s:03}.json').write_bytes(raw)
    return s,rows
def main():
    OUT.mkdir(exist_ok=True);(OUT/'raw').mkdir(exist_ok=True)
    edition,metadata_path=version()
    print('PUBLISHER_EDITION',edition,metadata_path,flush=True)
    chapters={}
    with cf.ThreadPoolExecutor(max_workers=4) as pool:
        for s,rows in pool.map(chapter,range(1,115)):
            chapters[s]=rows
            if s%20==0:print('IMPORTED_CHAPTERS',s,flush=True)
    refs=[(int(r['sura']),int(r['aya'])) for s in range(1,115) for r in chapters[s]]
    assert refs==[(s,a) for s,n in enumerate(base.COUNTS,1) for a in range(1,n+1)]
    for s,a in [(1,1),(2,255),(18,1),(18,110),(25,1),(25,77),(114,6)]:
        raw=fetch(f'/api/v1/translation/aya/{KEY}/{s}/{a}')
        row=check(json.loads(raw)['result'],s,a)
        assert all(row[k]==chapters[s][a-1][k] for k in ('translation','footnotes')),f'Publisher endpoints disagree {s}:{a}'
        (OUT/f'check-{s}-{a}.json').write_bytes(raw)
    after,_=version()
    if after!=edition:raise ValueError('Edition changed during import')
    result={'source':SOURCE,'publisher':'QuranEnc.com','work':'التفسير الميسر','author':'مجمع الملك فهد لطباعة المصحف الشريف','edition':edition,'approved':False,'review_status':'internal_review_only','records':[r for s in range(1,115) for r in chapters[s]]}
    data=json.dumps(result,ensure_ascii=False,separators=(',',':')).encode()
    (OUT/'tafsir.json').write_bytes(data)
    manifest={'status':'internal_review_only','approved':False,'source':SOURCE,'edition':edition,'chapters':114,'records':len(refs),'cross_endpoint_samples':7,'sha256':sha(data),'terms':HOST+'/ar/home/api','raw_sha256':{p.name:sha(p.read_bytes()) for p in sorted((OUT/'raw').glob('*.json'))}}
    (OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    print('TAFSIR_SUMMARY',json.dumps({k:v for k,v in manifest.items() if k!='raw_sha256'},ensure_ascii=False),flush=True)
if __name__=='__main__':main()
