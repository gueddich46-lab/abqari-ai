"""Fetch pinned upstream model and frontend; no audio recordings are bundled."""
from pathlib import Path
import json, shutil, sys, re
import numpy as np
import onnxruntime as ort
from huggingface_hub import snapshot_download, hf_hub_download
root = Path(__file__).resolve().parents[1]
assets = root / 'app/src/main/assets'
assets.mkdir(parents=True, exist_ok=True)
model_repo = 'oddadmix/tiny-voca-arabic-v2.1'
model_rev = '8562a4e'
demo = snapshot_download('oddadmix/tiny-voca-arabic-v2', repo_type='space', revision='e342d3b', allow_patterns=['tiny_voca_ar/*','catt_tashkeel/*','LICENSE'])
sys.path.insert(0, demo)
from tiny_voca_ar.text import phonemize
from tiny_voca_ar.numbers import expand_numbers
for name in ['model.onnx','model.json']:
    shutil.copy2(hf_hub_download(model_repo, 'onnx/'+name, revision=model_rev), assets/name)
shutil.copy2(hf_hub_download(model_repo, 'LICENSE', revision=model_rev), assets/'UPSTREAM-LICENSE.txt')
meta = json.loads((assets/'model.json').read_text())
assert meta['voices'][1] == 'am6' and meta['sample_rate'] == 24000
options=ort.SessionOptions(); options.intra_op_num_threads=2
session=ort.InferenceSession(str(assets/'model.onnx'), options, providers=['CPUExecutionProvider'])
texts=[
 'مرحبًا بك، أنا عبقري، مساعدك الذكي. يسعدني أن أساعدك اليوم.',
 'تتكون السنة من 12 شهرًا، وتشرق الشمس من جهة الشرق.',
 'التعلم المستمر والعمل المتقن يساعدان الإنسان على تحقيق أهدافه.'
]
rows=[]
for text in texts:
    pieces=[]
    for sentence in re.split(r'(?<=[.!?؟…])\s+',expand_numbers(text)):
        phones=phonemize(sentence)
        assert 0<len(phones)<=meta['max_tokens']-12
        row={'tokens':list(phones.ids),'stress':list(phones.stress)}
        one=lambda x:np.array([x],dtype=np.float32)
        audio,_=session.run(None,{'tokens':np.array([row['tokens']],dtype=np.int64),'stress':np.array([row['stress']],dtype=np.int64),'voice':np.array([1],dtype=np.int64),'speed':one(1),'pitch_shift':one(0),'pitch_range':one(1)})
        assert audio.size>2400 and np.isfinite(audio).all() and np.abs(audio).max()>0.001
        pieces.append(row)
    rows.append({'text':text,'pieces':pieces})
(assets/'tests.json').write_text(json.dumps(rows,ensure_ascii=False),encoding='utf-8')
print('PASS: AM6 generated finite non-silent audio on CI CPU; only tokens and model bundled.')
