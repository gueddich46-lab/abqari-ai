"""Offline embedding candidate benchmark; no user data or cloud inference."""
import json, time, pathlib, hashlib, os
import numpy as np
from huggingface_hub import snapshot_download
from tokenizers import Tokenizer
import onnxruntime as ort

MODEL="intfloat/multilingual-e5-small"
REV="ccc66d3bcd826f577e26b9a4072cc5fe3a7ad6a3"
# Official INT8 x86 export: desktop screening only; ARM compatibility not established.
FILE="onnx/model_qint8_avx512_vnni.onnx"
root=pathlib.Path(snapshot_download(MODEL, revision=REV, allow_patterns=[FILE,"onnx/tokenizer.json"]))
os.environ["HF_HUB_OFFLINE"]="1"
tok=Tokenizer.from_file(str(root/"onnx/tokenizer.json"))
tok.enable_truncation(max_length=128)
tok.enable_padding(pad_id=1,pad_token="<pad>")
opts=ort.SessionOptions()
opts.intra_op_num_threads=2
sess=ort.InferenceSession(str(root/FILE),sess_options=opts,providers=["CPUExecutionProvider"])
def encode(texts):
    enc=tok.encode_batch(texts)
    inputs={"input_ids":np.array([e.ids for e in enc],dtype=np.int64),"attention_mask":np.array([e.attention_mask for e in enc],dtype=np.int64),"token_type_ids":np.array([e.type_ids for e in enc],dtype=np.int64)}
    feed={i.name:inputs[i.name] for i in sess.get_inputs()}
    out=sess.run(None,feed)[0]
    if out.ndim==3:
        mask=inputs["attention_mask"][...,None]
        out=(out*mask).sum(1)/mask.sum(1)
    assert out.ndim==2 and out.shape[1]==384
    return out/np.maximum(np.linalg.norm(out,axis=1,keepdims=True),1e-12)
notes=[
"أحب البرمجة وتطوير التطبيقات","أختي اسمها هند","أخي اسمه عادل","أعمل في تجارة الكتب","أدرس اللغة الفرنسية","أطمح إلى إنشاء شركة تقنية","لوني المفضل الأزرق","أسكن في مدينة افتراضية تسمى النور","أكره الضوضاء","أحب شرب الشاي","اسم قطتي لولو","أمي اسمها ليلى","أستيقظ عادة الساعة السابعة","مشروعي الحالي تطبيق لتنظيم المصاريف","عيد ميلادي في شهر مارس","أحب المشي في الطبيعة","والدي اسمه خالد","رقم دفتري التجريبي 42"]
cases=[
("أنا ماذا أحب من الهوايات؟",0),("شنوة الهواية اللي نحبها؟",0),("ماهو اسم اختي",1),("شنو اسم شقيقتي",1),("شكون خويا",2),("شنية خدمتي",3),("في أي مجال أشتغل؟",3),("شنوة نقرا",4),("أي لغة أدرس؟",4),("شنو طموحي",5),("ما الهدف الذي أسعى لتحقيقه",5),("اشنوة اللون اللي نفضلو",6),("وين نسكن",7),("ما الشيء الذي لا أطيقه",8),("شنو المشروب اللي نحب",9),("اسم الحيوان الأليف متاعي",10),("ما اسم والدتي",11),("وقتاش نفيق عادة",12),("على شنو نخدم في مشروعي توة",13),("في أي شهر ولدت",14),("ما النشاط الذي أفضله خارج المنزل",15),("شكون بويا",16),("ما رقم دفتري",17)]
negative=["ما عاصمة اليابان","ما اسم زوجتي","ما رقم هاتفي","كم يساوي اثنان زائد ثلاثة","ابحث عن أحدث هاتف","متى موعد الطبيب","ترجم كلمة programming"]
t=time.perf_counter()
vectors=encode(["passage: "+s for s in notes])
index_ms=(time.perf_counter()-t)*1000
rows=[]
for q,target in cases+[(q,None) for q in negative]:
    start=time.perf_counter()
    scores=(encode(["query: "+q])@vectors.T)[0]
    order=np.argsort(-scores)
    rows.append(dict(question=q,expected=target,top3=[int(i) for i in order[:3]],scores=[round(float(scores[i]),5) for i in order[:3]],margin=round(float(scores[order[0]]-scores[order[1]]),5),ms=round((time.perf_counter()-start)*1000,2)))
positive=[r for r in rows if r["expected"] is not None]
report=dict(model=MODEL,revision=REV,platform="x86 CPU only",model_bytes=(root/FILE).stat().st_size,model_sha256=hashlib.file_digest((root/FILE).open("rb"),"sha256").hexdigest(),index_ms=round(index_ms,2),top1=sum(r["expected"]==r["top3"][0] for r in positive)/len(positive),top3=sum(r["expected"] in r["top3"] for r in positive)/len(positive),cases=rows,warning="Negative rows are diagnostic, not automatic answers; ranking alone cannot establish relevance. No Android performance or Tunisian reliability certification.")
pathlib.Path("semantic-memory-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
