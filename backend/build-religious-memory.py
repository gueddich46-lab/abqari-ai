"""Build local religious memory for INTERNAL review. Never deploy/approve."""
import csv, hashlib, io, json, pathlib, sqlite3, zipfile, urllib.parse, urllib.request, unicodedata
from importlib.machinery import SourceFileLoader
from html.parser import HTMLParser
base=SourceFileLoader('source_review',str(pathlib.Path(__file__).with_name('review-religious-sources.py'))).load_module()
OUT=pathlib.Path('religious-memory-review')
HOSTS={'quranenc.com','hadeethenc.com','new.hadeethenc.com','d.quranenc.com'}
def sha(b):return hashlib.sha256(b).hexdigest()
def fetch(url,limit=50_000_000):
    if urllib.parse.urlparse(url).scheme!='https' or urllib.parse.urlparse(url).hostname not in HOSTS:raise ValueError('Source not allowed')
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Abqari-source-review/1.0'}),timeout=40) as r:
        if urllib.parse.urlparse(r.geturl()).scheme!='https' or urllib.parse.urlparse(r.geturl()).hostname not in HOSTS:raise ValueError('Unexpected redirect')
        b=r.read(limit+1)
        if len(b)>limit:raise ValueError('Source too large')
        return b
def save(name,b):
    (OUT/name).write_bytes(b)
    return {'file':name,'sha256':sha(b),'bytes':len(b)}
def norm(s):
    return ''.join(c for c in unicodedata.normalize('NFKC',s) if not unicodedata.category(c).startswith('M') and c!='ـ').translate(str.maketrans('أإآٱى','ااااي'))
def table_report(path):
    db=sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)
    try:
        db.execute('PRAGMA trusted_schema=OFF')
        if db.execute('PRAGMA integrity_check').fetchone()[0]!='ok':raise ValueError('Invalid database')
        return [{'table':name,'records':db.execute('SELECT count(*) FROM "'+name.replace('"','""')+'"').fetchone()[0]} for name, in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")]
    finally:db.close()
def import_db(url,name):
    raw=fetch(url)
    if raw[:4]==b'PK\x03\x04':
        with zipfile.ZipFile(io.BytesIO(raw)) as z:
            files=[n for n in z.infolist() if not n.is_dir() and pathlib.PurePosixPath(n.filename).suffix.lower() in ('.sqlite','.sqlite3','.db')]
            if len(files)!=1 or files[0].file_size>100_000_000:raise ValueError('Unexpected DB archive')
            data=z.read(files[0])
    else:data=raw
    if not data.startswith(b'SQLite format 3\x00'):raise ValueError('Invalid SQLite header')
    result=save(name,data);result.update(url=url,tables=table_report(OUT/name),archive_sha256=sha(raw))
    return result
class Links(HTMLParser):
    def __init__(self):super().__init__();self.urls=[]
    def handle_starttag(self,tag,attrs):
        for k,v in attrs:
            if k in ('href','data-url','data-href','data-download') and v:self.urls.append(v)
def build():
    OUT.mkdir(exist_ok=True)
    report={'status':'internal_review_only','approved':False,'sources':{},'errors':{},'runtime_network_required':False}
    raw=fetch(base.URL); inspected=base.inspect(raw)
    if inspected['csv_sha256']!='b8a49f903ade78a444c918d584f26ca184b5446720419a1d80b71a29573b3310':raise ValueError('Quran source changed')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        rows=[n for n in z.infolist() if pathlib.PurePosixPath(n.filename).name=='Quran_text.csv']
        if len(rows)!=1:raise ValueError('Missing Quran CSV')
        original=z.read(rows[0])
    q=save('quran-hafs-original.csv',original);q.update(source=base.URL,riwaya='hafs',records=6236,numbering='kufi',edition='Hafs 20',font_required='Hafs_20',review_required=True)
    report['sources']['quran']=q
    db=sqlite3.connect(OUT/'quran-index.sqlite')
    try:
        db.executescript('CREATE TABLE verse(surah INTEGER NOT NULL, ayah INTEGER NOT NULL, original TEXT NOT NULL, search_key TEXT NOT NULL, PRIMARY KEY(surah,ayah));')
        for r in csv.DictReader(io.StringIO(original.decode('utf-8-sig'),newline='')):
            db.execute('INSERT INTO verse VALUES(?,?,?,?)',(int(r['sura']),int(r['aya']),r['uthmani'],norm(r['uthmani'])))
        db.commit()
        assert db.execute('SELECT count(*) FROM verse').fetchone()[0]==6236
        assert db.execute('SELECT count(*) FROM verse WHERE surah=25').fetchone()[0]==77
        for r in csv.DictReader(io.StringIO(original.decode('utf-8-sig'),newline='')):
            assert db.execute('SELECT original FROM verse WHERE surah=? AND ayah=?',(int(r['sura']),int(r['aya']))).fetchone()[0]==r['uthmani']
    finally:db.close()
    report['sources']['quran_index']={'file':'quran-index.sqlite','sha256':sha((OUT/'quran-index.sqlite').read_bytes()),'records':6236}
    try:
        metadata=json.loads(fetch('https://quranenc.com/api/v1/translations/list/ar/?localization=ar'))
        matches=[r for r in metadata['translations'] if r['key']=='arabic_moyassar']
        if len(matches)!=1 or not matches[0].get('version'):raise ValueError('Missing edition metadata')
        m=matches[0];url=m.get('database_uncompressed_url') or m.get('database_url')
        result=import_db(url,'tafsir-moyassar-original.sqlite')
        result['publisher_metadata']=m;result['review_required']=True
        report['sources']['tafsir']=result
        save('tafsir-edition.json',json.dumps(m,ensure_ascii=False,indent=2).encode())
    except Exception as e:report['errors']['tafsir']=str(e)
    try:
        # Use only an actual link advertised by the publisher, never guess a download path.
        parser=Links();parser.feed(fetch('https://hadeethenc.com/ar/home').decode('utf-8'))
        candidates=set()
        for link in parser.urls:
            u=urllib.parse.urljoin('https://hadeethenc.com/ar/home',link)
            p=urllib.parse.urlparse(u)
            low=urllib.parse.unquote(p.path).lower()
            if p.hostname in HOSTS and ('sqlite' in low or low.endswith('.db')) and any(x in low for x in ('/ar.','/ar/','_ar.','-ar.','/ar_')):candidates.add(u)
        if len(candidates)!=1:raise ValueError('Arabic SQLite download link not uniquely exposed; manual source link/edition review required')
        result=import_db(candidates.pop(),'hadith-ar-original.sqlite')
        result['review_required']=True;result['edition_review_required']=True
        report['sources']['hadith']=result
    except Exception as e:report['errors']['hadith']=str(e)
    (OUT/'manifest.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(report,ensure_ascii=False))
if __name__=='__main__':build()
