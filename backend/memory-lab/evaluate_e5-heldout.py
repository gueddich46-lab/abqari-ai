"""Offline embedding candidate benchmark; no user data or cloud inference."""
import json, time, pathlib, hashlib, os
import numpy as np
from huggingface_hub import snapshot_download
from tokenizers import Tokenizer
import onnxruntime as ort

MODEL=os.environ.get("E5_MODEL","intfloat/multilingual-e5-small")
REV=os.environ.get("E5_REV","ccc66d3bcd826f577e26b9a4072cc5fe3a7ad6a3")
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
    assert out.ndim==2 and out.shape[1] in (384,768)
    return out/np.maximum(np.linalg.norm(out,axis=1,keepdims=True),1e-12)
# New synthetic corpus, distinct from the initial screening.
notes=[
"أمارس التصوير الفوتوغرافي في وقت الفراغ","أختي اسمها ريم","أخي اسمه سامي","أبيع قطع غيار السيارات","أتعلم اللغة الإسبانية","أحلم بفتح مكتبة صغيرة","أفضل اللون البرتقالي","أقيم في حي افتراضي اسمه الياسمين","لا أحب الأماكن المزدحمة","مشروبي المفضل القهوة","كلبي اسمه برق","والدتي اسمها نادية","أذهب للنوم عادة في العاشرة مساء","أطور برنامجا لإدارة المخزون","ولدت في شهر سبتمبر","أهوى ركوب الدراجة","والدي اسمه يوسف","رقم صندوق أدواتي 73","موعد اجتماع الفريق التجريبي يوم الثلاثاء","اسم صديقي كريم","أختي تسكن في مدينة افتراضية اسمها المرج","أخي يسكن في مدينة افتراضية اسمها الندى"]
cases=[
("شنية هوايتي في وقت الفراغ",[0]),("ما النشاط الذي أمارسه للتسلية",[0,15]),("انا ماذا احب من الهوايات",[0,15]),("شكون خويتي",[1]),("ما اسم شقيقتي",[1]),("ماهو اسم خويا",[2]),("شنية السلعة اللي نبيع فيها",[3]),("شنوة خدمتي",[3]),("أي لسان أتعلم",[4]),("شنوة اللغة اللي نقرا فيها",[4]),("شنو الحلم متاعي",[5]),("ما المشروع الذي أتمنى افتتاحه",[5]),("شنوة لوني المفضل",[6]),("وين نسكن انا",[7]),("ما الذي أنفر منه",[8]),("شنو نشرب ونحب",[9]),("اسم الكلب متاعي",[10]),("شكون يمتي",[11]),("متى أخلد للنوم",[12]),("وقتاش نرقد",[12]),("شنوة البرنامج اللي نطورو",[13]),("في أي شهر عيد ميلادي",[14]),("شنوة الرياضة اللي نحبها",[15]),("شكون بويا",[16]),("ما رقم صندوق أدواتي",[17]),("نهاراش اجتماع الفريق",[18]),("اسم صاحبي",[19]),("وين تعيش اختي",[20]),("وين يسكن خويا",[21])]
negative=["ما اسم زوجتي","ما رقم هاتفي","ما عاصمة كندا","اشرح لي البرمجة","شنو نحب ناكل","كم سعر السيارة","ما اسم ابني","وين تسكن امي","ترجم كلمة كتاب","ما موعد طبيبي","ما هو عنوان المكتبة العامة","هل ستنزل الأمطار"]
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
report=dict(model=MODEL,revision=REV,platform="x86 CPU only",model_bytes=(root/FILE).stat().st_size,model_sha256=hashlib.file_digest((root/FILE).open("rb"),"sha256").hexdigest(),index_ms=round(index_ms,2),top1=sum(r["top3"][0] in r["expected"] for r in positive)/len(positive),top3=sum(bool(set(r["expected"]) & set(r["top3"])) for r in positive)/len(positive),cases=rows,warning="Negative rows are diagnostic, not automatic answers; ranking alone cannot establish relevance. No Android performance or Tunisian reliability certification.")
pathlib.Path("semantic-memory-report-"+MODEL.rsplit("/",1)[1]+".json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
