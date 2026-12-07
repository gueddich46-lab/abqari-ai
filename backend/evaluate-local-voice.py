"""Private CPU voice evaluation. Generates only fixed non-religious test sentences."""
import pathlib, urllib.request, hashlib, json, wave, time, struct, math
from piper import PiperVoice
out=pathlib.Path('voice-sample-review');out.mkdir(exist_ok=True)
base='https://huggingface.co/rhasspy/piper-voices/resolve/v1.0.0/ar/ar_JO/kareem/medium/'
model='ar_JO-kareem-medium.onnx'
files={}
for name,limit in [(model,90_000_000),(model+'.json',1_000_000),('MODEL_CARD',100_000)]:
    req=urllib.request.Request(base+name,headers={'User-Agent':'Abqari-private-voice-review/1.0'})
    with urllib.request.urlopen(req,timeout=60) as r:b=r.read(limit+1)
    if len(b)>limit:raise ValueError('Model asset exceeds limit')
    (out/name).write_bytes(b)
    files[name]={'bytes':len(b),'sha256':hashlib.sha256(b).hexdigest()}
voice=PiperVoice.load(str(out/model))
samples=[
 ('intro','مرحبًا بك، أنا عبقري. مساعدك الذكي في المعرفة والتعلم. كيف يمكنني مساعدتك اليوم؟'),
 ('science','تتكون الذرة من نواة تحتوي على البروتونات والنيوترونات، وتحيط بها الإلكترونات.'),
 ('numbers','نتيجة جمع سبعة وخمسة هي اثنا عشر. عاصمة تونس هي مدينة تونس.')
]
results=[]
for name,text in samples:
    path=out/(name+'.wav');start=time.monotonic()
    with wave.open(str(path),'wb') as w:voice.synthesize_wav(text,w)
    elapsed=time.monotonic()-start
    with wave.open(str(path),'rb') as w:
        rate,n,channels,width=w.getframerate(),w.getnframes(),w.getnchannels(),w.getsampwidth()
        raw=w.readframes(n)
    assert rate==22050 and channels==1 and width==2 and n>rate
    pcm=struct.unpack('<'+'h'*(len(raw)//2),raw)
    rms=math.sqrt(sum(x*x for x in pcm)/len(pcm))
    assert rms>50 and max(abs(x) for x in pcm)>500
    results.append(dict(name=name,text=text,duration=round(n/rate,2),generation_seconds=round(elapsed,2),rms=round(rms,2)))
report=dict(status='private_evaluation_only',voice='ar_JO-kareem-medium',model_source=base,assets=files,results=results,quality_approved=False,note='Technical waveform checks only. Dataset license and pronunciation must be reviewed before redistribution. Not connected to app.')
(out/'report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
print('VOICE_REAL_SUMMARY',json.dumps(report,ensure_ascii=False))
