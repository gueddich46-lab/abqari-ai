"""Read-only live integration smoke test. No deployment, no credentials in logs."""
import json,urllib.request,urllib.error,re,sys
URL='https://abqari-ai-server.gueddich46.workers.dev'
ORIGIN='https://gueddich46-lab.github.io'
CASES=[
 ('كم حاصل جمع 7 و5؟',r'(?<!\d)(?:12|١٢)(?!\d)'),
 ('ما عاصمة تونس؟',r'تونس'),
 ('ما هي الذرة في الكيمياء؟',r'نواة|الكترون|إلكترون'),
 ('ترجم كلمة hello إلى الفرنسية.',r'bonjour|salut'),
 ('كم عدد كواكب المجموعة الشمسية؟',r'ثمان|8|٨'),
 ('ما وظيفة المعالج في الحاسوب؟',r'تعليمات|عمليات|معالج|تنفيذ'),
]
def request(q):
    prefix='أجب عن السؤال العام التالي بدقة وباللغة المناسبة، مع توضيح عدم اليقين. لا تقتبس آيات أو أحاديث ولا تقدم فتوى أو تنسب نصًا دينيًا. إن احتجت إلى ذلك فاذكر أن المرجع المتخصص مطلوب. السؤال:\n'
    req=urllib.request.Request(URL,data=json.dumps({'message':prefix+q,'history':[]},ensure_ascii=False).encode(),headers={'Content-Type':'application/json','Origin':ORIGIN,'User-Agent':'Abqari-internal-review/4.0'},method='POST')
    with urllib.request.urlopen(req,timeout=35) as r:
        if r.headers.get('Access-Control-Allow-Origin')!=ORIGIN:raise ValueError('Origin not allowed')
        answer=json.loads(r.read(1000000)).get('reply')
        if not isinstance(answer,str) or not answer.strip():raise ValueError('Missing answer')
        return answer
results=[]
for i,(q,pattern) in enumerate(CASES,1):
    try:
        a=request(q)
        ok=bool(re.search(pattern,a,re.I)) and not re.search(r'﴿|﴾|قال تعالى|قال رسول الله',a)
        results.append({'case':i,'pass':ok})
        print('LIVE_CASE',i,'PASS' if ok else 'FAIL',flush=True)
    except urllib.error.HTTPError as e:
        print('LIVE_BLOCKED_HTTP',e.code,flush=True)
        results.append({'case':i,'pass':False,'http_status':e.code})
        break
    except Exception as e:
        print('LIVE_BLOCKED',type(e).__name__,flush=True)
        results.append({'case':i,'pass':False,'error_type':type(e).__name__})
        break
print('LIVE_SUMMARY',json.dumps({'planned':len(CASES),'attempted':len(results),'passed':sum(x['pass'] for x in results)}),flush=True)
sys.exit(0 if len(results)==len(CASES) and all(x['pass'] for x in results) else 1)
