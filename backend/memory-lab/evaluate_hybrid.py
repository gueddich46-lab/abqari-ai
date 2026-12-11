"""Synthetic hybrid screening. New authored examples, not a blind external benchmark."""
import json, pathlib, time, os, importlib.util
import numpy as np
from huggingface_hub import snapshot_download
from tokenizers import Tokenizer
import onnxruntime as ort
from hybrid_gate import retrieve, eligible
MODEL="intfloat/multilingual-e5-small"
REV="ccc66d3bcd826f577e26b9a4072cc5fe3a7ad6a3"
FILE="onnx/model_qint8_avx512_vnni.onnx"
root=pathlib.Path(snapshot_download(MODEL, revision=REV, allow_patterns=[FILE,"onnx/tokenizer.json"]))
os.environ["HF_HUB_OFFLINE"]="1"
tok=Tokenizer.from_file(str(root/"onnx/tokenizer.json"))
tok.enable_truncation(max_length=128)
tok.enable_padding(pad_id=1,pad_token="<pad>")
opts=ort.SessionOptions();opts.intra_op_num_threads=2
sess=ort.InferenceSession(str(root/FILE),sess_options=opts,providers=["CPUExecutionProvider"])
def encode(texts):
    enc=tok.encode_batch(texts)
    inputs={"input_ids":np.array([e.ids for e in enc],dtype=np.int64),"attention_mask":np.array([e.attention_mask for e in enc],dtype=np.int64),"token_type_ids":np.array([e.type_ids for e in enc],dtype=np.int64)}
    out=sess.run(None,{i.name:inputs[i.name] for i in sess.get_inputs()})[0]
    if out.ndim==3:
        mask=inputs["attention_mask"][...,None]
        out=(out*mask).sum(1)/mask.sum(1)
    return out/np.maximum(np.linalg.norm(out,axis=1,keepdims=True),1e-12)
notes=[
"أختي اسمها سلمى","أخي اسمه فادي","شقيقتي تقيم في حي الورد","والدتي اسمها هدى","والدي اسمه هشام",
"أمارس الرسم في عطلة نهاية الأسبوع","أهوى السباحة","أبيع الأثاث المستعمل","أتعلم الإيطالية",
"أحلم بتأسيس ورشة فنية","لوني المفضل الفضي","مشروبي المفضل عصير البرتقال",
"طعامي المفضل الكسكسي","لا أحب الأصوات العالية","أسكن في حي النخيل الافتراضي",
"أنام عادة عند الحادية عشرة","أستيقظ عند السادسة","مشروعي تطبيق لتنظيم الفواتير",
"ولدت في شهر يونيو","اسم قطتي زهرة","موعد اجتماع الفريق يوم الخميس",
"رقم صندوق أدواتي 81","أخي يسكن في حي السرو الافتراضي","اسم صديقي رامي",
"أحب القراءة","ابنتي اسمها نور"]
cases=[
("اسم شقيقتي شنو",[0]),("ماهو اسم خويا",[1]),("فين تقيم أختي",[2]),("من هي والدتي",[3]),
("شكون بويا",[4]),("شنوة هواياتي",[5,6]),("ما النشاط الذي أمارسه للتسلية",[5,6]),
("شنية مهنتي",[7]),("شنو نبيع",[7]),("أي لغة أتعلم حاليا",[8]),("شنوة طموحي",[9]),
("ما هو لوني المفضل",[10]),("شنو نشرب ونحب",[11]),("شنو نحب ناكل",[12]),
("ما الشيء الذي أكره",[13]),("وين نسكن أنا",[14]),("وقتاش نرقد",[15]),("متى أستيقظ",[16]),
("ما اسم المشروع الذي أطور",[17]),("في أي شهر ولدت",[18]),("شنوة اسم قطوسي",[19]),
("ما موعد اجتماع الفريق",[20]),("ماهو رقم صندوق أدواتي",[21]),("وين يسكن خويا",[22]),
("ما اسم صاحبي",[23]),("أنا ماذا أحب",[5,6,10,11,12,24]),("ما اسم بنتي",[25]),
("هل تتذكر في أي حي تسكن شقيقتي",[2]),("ما رقم هاتفي",[]),("ما اسم زوجتي",[]),
("ما عاصمة المغرب",[]),("اشرح لي الرسم",[]),("وين تسكن أمي",[]),("ما اسم ابني",[]),
("ما موعد طبيبي",[]),("ترجم كلمة أثاث",[]),("شنوة أخبار الطقس",[]),
("كم سعر الأثاث",[]),("ما لون سيارة أخي",[]),("ما اسم قط جارنا",[]),
("ما هو أفضل مشروب صحي",[]),("ما اسم والدة صديقي",[])]
vec=encode(["passage: "+n for n in notes])
rows=[]
for q,expected in cases:
    start=time.perf_counter()
    scores=(encode(["query: "+q])@vec.T)[0]
    found,reason=retrieve(notes,q,scores)
    gated,_=eligible(notes,q)
    rows.append(dict(question=q,expected=expected,returned=found,gate_candidates=gated,reason=reason,raw_top1=int(np.argmax(scores)),ms=round((time.perf_counter()-start)*1000,2)))
pos=[r for r in rows if r["expected"]];neg=[r for r in rows if not r["expected"]]
report={"positive":len(pos),"negative":len(neg),"exact_positive":sum(set(r["expected"])==set(r["returned"]) for r in pos),"positive_with_any_correct":sum(bool(set(r["expected"])&set(r["returned"])) for r in pos),"false_evidence_positive":sum(bool(set(r["returned"])-set(r["expected"])) for r in pos),"negative_rejected":sum(not r["returned"] for r in neg),"baseline_top1":sum(r["raw_top1"] in r["expected"] for r in pos),"rows":rows,"warning":"Same-author synthetic benchmark, x86 screening only. Not a blind validation or deployment approval. Returned items are evidence, not generated answers."}
pathlib.Path("hybrid-memory-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
