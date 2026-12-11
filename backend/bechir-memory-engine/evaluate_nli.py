"""BECHIR MEMORY ENGINE: semantic intent comparison with NLI.
Offline after one model download. Same frozen questions as Qwen; not independent
validation. No private values, storage, actions, or production integration.
"""
import ast, json, pathlib, time, statistics, resource, os, hashlib
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer
from huggingface_hub import snapshot_download

MODEL="MoritzLaurer/multilingual-MiniLMv2-L6-mnli-xnli"
REV="0a71e92a985b6e1ad1828cf67ce9c459639c1dca"
root=pathlib.Path(snapshot_download(MODEL,revision=REV,allow_patterns=["onnx/model.onnx","onnx/config.json","onnx/tokenizer.json"]))
os.environ["HF_HUB_OFFLINE"]="1"
config=json.loads((root/"onnx/config.json").read_text())
labels={str(v).lower():int(k) for k,v in config["id2label"].items()}
assert "entailment" in labels and "contradiction" in labels,labels
tok=Tokenizer.from_file(str(root/"onnx/tokenizer.json"))
tok.enable_truncation(max_length=128)
tok.enable_padding(pad_id=1,pad_token="<pad>")
options=ort.SessionOptions()
options.intra_op_num_threads=2
options.inter_op_num_threads=1
p=root/"onnx/model.onnx"
sess=ort.InferenceSession(str(p),sess_options=options,providers=["CPUExecutionProvider"])
source=ast.parse(pathlib.Path(__file__).with_name("evaluate_language.py").read_text())
frozen={}
for n in source.body:
    if isinstance(n,ast.Assign) and len(n.targets)==1 and isinstance(n.targets[0],ast.Name) and n.targets[0].id in ("catalog","cases"):
        frozen[n.targets[0].id]=ast.literal_eval(n.value)
catalog=frozen["catalog"]
cases=frozen["cases"]
assert len(cases)==38 and len(catalog)==22
ids=list(catalog)
# Compare hypothesis with question, not with personal value.
# Arabic labels are reused exactly from the prior catalog.
hypotheses=["المستخدم يسأل عن "+catalog[k].split(" / ",1)[1] for k in ids]
def score(question):
    enc=tok.encode_batch([(question,h) for h in hypotheses])
    inputs={"input_ids":np.array([e.ids for e in enc],dtype=np.int64),"attention_mask":np.array([e.attention_mask for e in enc],dtype=np.int64),"token_type_ids":np.array([e.type_ids for e in enc],dtype=np.int64)}
    logits=sess.run(None,{i.name:inputs[i.name] for i in sess.get_inputs()})[0]
    assert logits.ndim==2 and logits.shape[0]==len(ids)
    ex=np.exp(logits-logits.max(axis=1,keepdims=True))
    prob=ex/ex.sum(axis=1,keepdims=True)
    return prob[:,labels["entailment"]]
# Predetermined threshold; not fitted to these test results.
MIN_SCORE=.80
MIN_MARGIN=.15
rows=[]
for question,expected in cases:
    start=time.monotonic()
    s=score(question)
    order=np.argsort(-s)
    first,second=map(int,order[:2])
    selected=ids[first] if s[first]>=MIN_SCORE and s[first]-s[second]>=MIN_MARGIN else "NONE"
    rows.append(dict(question=question,expected=expected,raw_top1=ids[first],top3=[ids[int(i)] for i in order[:3]],score=round(float(s[first]),5),margin=round(float(s[first]-s[second]),5),selected=selected,seconds=round(time.monotonic()-start,3)))
pos=[r for r in rows if r["expected"]!="NONE"]
neg=[r for r in rows if r["expected"]=="NONE"]
report=dict(model=MODEL,revision=REV,model_bytes=p.stat().st_size,sha256=hashlib.file_digest(p.open("rb"),"sha256").hexdigest(),platform="x86_64 CPU, FP32",min_score=MIN_SCORE,min_margin=MIN_MARGIN,positive=len(pos),negative=len(neg),raw_top1_correct=sum(r["raw_top1"]==r["expected"] for r in pos),raw_top3_correct=sum(r["expected"] in r["top3"] for r in pos),positive_correct=sum(r["selected"]==r["expected"] for r in pos),negative_correct=sum(r["selected"]=="NONE" for r in neg),wrong_selection=sum(r["selected"] not in ("NONE",r["expected"]) for r in rows),median_seconds=statistics.median(r["seconds"] for r in rows),peak_rss_kib=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,rows=rows,warning="Fixed reused synthetic catalog; NLI scores are not calibrated proof of intent. No Android tests or approval. Independent evaluation and safe candidate confirmation required.")
pathlib.Path("nli-language-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
