"""Small, versioned general-knowledge seed. Internal review only, not religious evidence."""
import json, pathlib, urllib.request, urllib.parse, hashlib, datetime, unicodedata, sqlite3
IDS=['Q395','Q413','Q2329','Q420','Q21198','Q11660','Q11412','Q9135','Q9143','Q2','Q525','Q405','Q111','Q948','Q142','Q38','Q29','Q30','Q90','Q64']
OUT=pathlib.Path('general-memory-review')
def norm(s):
    return ''.join(c for c in unicodedata.normalize('NFKC',s) if not unicodedata.category(c).startswith('M') and c!='ـ').translate(str.maketrans('أإآٱى','ااااي')).casefold()
def main():
    OUT.mkdir(exist_ok=True)
    url='https://www.wikidata.org/w/api.php?'+urllib.parse.urlencode(dict(action='wbgetentities',ids='|'.join(IDS),props='labels|descriptions|aliases|info',languages='ar|fr|en',format='json'))
    req=urllib.request.Request(url,headers={'User-Agent':'AbqariAI-InternalKnowledgeReview/1.0 (https://github.com/gueddich46-lab/abqari-ai)'})
    with urllib.request.urlopen(req,timeout=40) as r:
        if urllib.parse.urlparse(r.geturl()).hostname!='www.wikidata.org':raise ValueError('Unexpected source')
        raw=r.read(5_000_001)
    if len(raw)>5_000_000:raise ValueError('Response too large')
    entities=json.loads(raw)['entities']
    if set(entities)!=set(IDS):raise ValueError('Unexpected entity IDs')
    records=[]
    for qid in IDS:
        e=entities[qid]
        if e.get('id')!=qid or not isinstance(e.get('lastrevid'),int):raise ValueError('Missing revision')
        langs={}
        for lang in ('ar','fr','en'):
            title=e.get('labels',{}).get(lang,{}).get('value')
            desc=e.get('descriptions',{}).get(lang,{}).get('value')
            if title and desc:langs[lang]={'title':title,'description':desc,'aliases':[a['value'] for a in e.get('aliases',{}).get(lang,[])]}
        if not langs:raise ValueError('Missing text')
        records.append(dict(id=qid,revision=e['lastrevid'],source='https://www.wikidata.org/wiki/'+qid,license='CC0',languages=langs,review_status='unreviewed'))
    (OUT/'wikidata-original.json').write_bytes(raw)
    (OUT/'knowledge.json').write_text(json.dumps(records,ensure_ascii=False),encoding='utf-8')
    db=sqlite3.connect(OUT/'knowledge.sqlite')
    try:
        db.execute('CREATE TABLE knowledge(id TEXT, lang TEXT, title TEXT, description TEXT, source TEXT, revision INTEGER, search_key TEXT, PRIMARY KEY(id,lang))')
        for e in records:
            for lang,v in e['languages'].items():
                db.execute('INSERT INTO knowledge VALUES(?,?,?,?,?,?,?)',(e['id'],lang,v['title'],v['description'],e['source'],e['revision'],norm(' '.join([v['title'],*v['aliases']]))))
        db.commit()
        count=db.execute('SELECT count(*) FROM knowledge').fetchone()[0]
        assert db.execute('SELECT count(DISTINCT id) FROM knowledge').fetchone()[0]==len(IDS)
    finally:db.close()
    manifest=dict(status='internal_review_only',approved=False,entity_count=len(records),localized_records=count,retrieved_at=datetime.datetime.now(datetime.timezone.utc).isoformat(),source=url,license='CC0',files={p.name:hashlib.sha256(p.read_bytes()).hexdigest() for p in OUT.iterdir() if p.is_file()},note='Community-edited descriptions, not guaranteed correct. Not for medical, legal or religious rulings. No generated answers saved as facts.')
    (OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
    print(json.dumps(manifest,ensure_ascii=False))
if __name__=='__main__':main()
