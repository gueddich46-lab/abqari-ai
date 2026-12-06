"""Download source for inspection only. Never approve or publish automatically."""
import csv, hashlib, io, json, pathlib, urllib.request, zipfile
URL='https://quranenc.com/downloads/assets/Hafs_20.zip'
COUNTS=[7,286,200,176,120,165,206,75,129,109,123,111,43,52,99,128,111,110,98,135,112,78,118,64,77,227,93,88,69,60,34,30,73,54,45,83,182,88,75,85,54,53,89,59,37,35,38,29,18,45,60,49,62,55,78,96,29,22,24,13,14,11,11,18,12,12,30,52,52,44,28,28,20,56,40,31,50,40,46,42,29,19,36,25,22,17,19,26,30,20,15,21,11,8,8,19,5,8,8,11,11,8,3,9,5,4,7,3,6,3,5,4,5,6]
def fetch(url):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Abqari-AI-source-review/1.0'}),timeout=25) as r:
        if not r.geturl().startswith(('https://quranenc.com/','https://hadeethenc.com/')): raise ValueError('Unexpected redirect')
        b=r.read(10000001)
        if len(b)>10000000: raise ValueError('Source too large')
        return b
def sha(b): return hashlib.sha256(b).hexdigest()
def inspect(raw):
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        files=[n for n in z.infolist() if not n.is_dir()]
        if sum(n.file_size for n in files)>20000000: raise ValueError('Expanded archive too large')
        def unique(name):
            m=[n for n in files if pathlib.PurePosixPath(n.filename).name.lower()==name.lower()]
            if len(m)!=1: raise ValueError('Missing or ambiguous '+name)
            return z.read(m[0])
        b=unique('Quran_text.csv'); font=unique('Hafs_20.woff2')
        if font[:4]!=b'wOF2': raise ValueError('Invalid font')
        reader=csv.DictReader(io.StringIO(b.decode('utf-8-sig'),newline=''))
        if not {'sura','aya','uthmani'}.issubset(reader.fieldnames or []): raise ValueError('Unexpected CSV columns')
        rows=list(reader); refs=[(s,a) for s,n in enumerate(COUNTS,1) for a in range(1,n+1)]
        if len(rows)!=len(refs): raise ValueError('Count mismatch')
        for row,(s,a) in zip(rows,refs):
            if (int(row['sura']),int(row['aya']))!=(s,a) or not row['uthmani'].strip(): raise ValueError('Invalid row')
        return {'source_url':URL,'riwaya':'hafs','verses':len(rows),'zip_sha256':sha(raw),'csv_sha256':sha(b),'font_sha256':sha(font),'approved':False,'review_required':True}
if __name__=='__main__':
    report=inspect(fetch(URL))
    q=json.loads(fetch('https://quranenc.com/api/v1/translation/aya/arabic_moyassar/25/1'))['result']
    if (str(q['sura']),str(q['aya']))!=('25','1') or not q['translation'].strip(): raise ValueError('Tafsir mismatch')
    h=json.loads(fetch('https://hadeethenc.com/api/v1/hadeeths/one/?language=ar&id=2962'))
    if str(h['id'])!='2962' or any(not isinstance(h.get(k),str) or not h[k].strip() for k in ('hadeeth','attribution','grade')): raise ValueError('Hadith mismatch')
    report.update(tafsir_sample='25:1',hadith_sample_id=2962)
    pathlib.Path('religious-source-review.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report,indent=2))
