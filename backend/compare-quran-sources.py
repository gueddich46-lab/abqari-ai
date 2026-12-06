"""Compare all Hafs verse references with Tanzil. Analysis only: never alter source text."""
import csv, hashlib, io, json, pathlib, re, unicodedata, urllib.request, urllib.parse, zipfile
from importlib.machinery import SourceFileLoader
base=SourceFileLoader('source_review',str(pathlib.Path(__file__).with_name('review-religious-sources.py'))).load_module()
PINNED_CSV='b8a49f903ade78a444c918d584f26ca184b5446720419a1d80b71a29573b3310'
PINNED_FONT='678895d64d7633016ab299e3f59ea0df52270b160aa6bf1211dd1ac6b32b5337'
TANZIL='https://tanzil.net/pub/download/index.php'
def sha(b):return hashlib.sha256(b).hexdigest()
def letters(s):
    # Analysis key only. Remove marks and tatweel; never use this key as displayed Quran.
    s=unicodedata.normalize('NFC',s)
    return ''.join(c for c in s if not unicodedata.category(c).startswith('M') and c not in '\u0640\u06dd\u06de\u06e9\u200c\u200d\u200e\u200f' and not c.isspace())
def download_tanzil():
    form=urllib.parse.urlencode(dict(quranType='uthmani',outType='txt-2',marks='true',sajdah='true',tatweel='true',agree='true')).encode()
    req=urllib.request.Request(TANZIL,data=form,headers={'User-Agent':'Abqari-AI-source-review/1.0'})
    with urllib.request.urlopen(req,timeout=35) as r:
        if urllib.parse.urlparse(r.geturl()).hostname not in ('tanzil.net','www.tanzil.net'): raise ValueError('Unexpected Tanzil redirect')
        raw=r.read(4000001)
    if len(raw)>4000000: raise ValueError('Tanzil response too large')
    return raw
def unique(z,name):
    files=[n for n in z.infolist() if not n.is_dir() and pathlib.PurePosixPath(n.filename).name.lower()==name.lower()]
    if len(files)!=1:raise ValueError('Missing or ambiguous '+name)
    return z.read(files[0])
def compare():
    raw=base.fetch(base.URL)
    first=base.inspect(raw)
    if first['csv_sha256']!=PINNED_CSV or first['font_sha256']!=PINNED_FONT: raise ValueError('Previously inspected source changed')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        rows=list(csv.DictReader(io.StringIO(unique(z,'Quran_text.csv').decode('utf-8-sig'),newline='')))
    t=download_tanzil()
    refs={}
    for line in t.decode('utf-8-sig').splitlines():
        if not line.strip() or line.lstrip().startswith('#'):continue
        a=line.split('|',2)
        if len(a)!=3 or not a[0].isdigit() or not a[1].isdigit() or not a[2].strip():raise ValueError('Invalid Tanzil row')
        ref=(int(a[0]),int(a[1]))
        if ref in refs:raise ValueError('Duplicate reference')
        refs[ref]=a[2]
    expected={(s,a) for s,n in enumerate(base.COUNTS,1) for a in range(1,n+1)}
    if set(refs)!=expected:raise ValueError('Tanzil reference mismatch')
    exact=0;marks_only=0;differences=[]
    for row in rows:
        ref=(int(row['sura']),int(row['aya']))
        a,b=row['uthmani'],refs[ref]
        if a==b:exact+=1
        elif letters(a)==letters(b):marks_only+=1
        else:differences.append(f'{ref[0]}:{ref[1]}')
    return dict(source=base.URL,comparison_source=TANZIL,riwaya='hafs',verses=len(refs),exact_codepoint_matches=exact,mark_or_spacing_only_matches=marks_only,other_difference_count=len(differences),other_difference_references=differences,source_csv_sha256=PINNED_CSV,source_font_sha256=PINNED_FONT,tanzil_sha256=sha(t),approved=False,review_required=True,notice='Matching analysis keys do not prove exact Quran text. All differences and the original display require specialist review.')
if __name__=='__main__':
    report=compare()
    pathlib.Path('quran-comparison-review.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k!='other_difference_references'},indent=2))
