"""Package the exact upstream pronunciation rules and the downloaded CATT ED model."""
from pathlib import Path
import sys, shutil, json
import numpy as np
import onnxruntime as ort
from huggingface_hub import snapshot_download
root=Path(__file__).resolve().parents[1]
demo=Path(snapshot_download('oddadmix/tiny-voca-arabic-v2',repo_type='space',revision='e342d3b',allow_patterns=['tiny_voca_ar/*','catt_tashkeel/*','LICENSE']))
assets=root/'app/src/main/assets'
mobile=root/'app/src/main/python'
sys.path.insert(0,str(demo))
from catt_tashkeel import CATTEncoderDecoder
from tiny_voca_ar.text import phonemize
from tiny_voca_ar.numbers import expand_numbers
catt=CATTEncoderDecoder()
options=ort.SessionOptions();options.intra_op_num_threads=2
encoder=catt.encoder_session;decoder=catt.decoder_session
models=demo/'catt_tashkeel/onnx_models/ed_model'
for name in ('encoder','decoder'):
    shutil.copy2(models/(name+'.onnx'),assets/('catt-'+name+'.onnx'))
shutil.copy2(demo/'catt_tashkeel/LICENSE',assets/'CATT-LICENSE.txt')
shutil.copy2(demo/'LICENSE',assets/'FRONTEND-LICENSE.txt')
for package, names in [('tiny_voca_ar',['arabic_frontend.py','text.py','numbers.py']),('catt_tashkeel',['tokenizer.py','bw2ar.py','utils.py'])]:
    dest=mobile/package;dest.mkdir(parents=True,exist_ok=True)
    (dest/'__init__.py').write_text('# Local frontend package\n')
    for name in names:
        content=(demo/package/name).read_text(encoding='utf-8')
        if name=='tokenizer.py':
            content=content.replace('import numpy as np\n','').replace('return np.array(input_ids, dtype=np.int64), np.array(target_ids, dtype=np.int64)','return input_ids, target_ids')
        (dest/name).write_text(content,encoding='utf-8')
# Match the mobile decoder algorithm to the pinned upstream implementation on novel text.
class Bridge:
    def predict(self, data):
        src=np.array([json.loads(data)],dtype=np.int64);n=src.shape[1]
        mask=(src!=0)[:,None,:,None] & (src!=0)[:,None,None,:]
        enc=encoder.run(None,{'src':src,'src_mask':mask})[0]
        target=np.array([[1]],dtype=np.int64)
        for i in range(1,n):
            tmask=(target!=0)[:,None,:,None] & (target!=0)[:,None,None,:] & np.tril(np.ones((i,i),dtype=bool))
            cross=(target!=0)[:,None,:,None] & (src!=0)[:,None,None,:]
            pred=decoder.run(None,{'trg':target,'enc_src':enc,'trg_mask':tmask,'src_trg_mask':cross})[0]
            token=np.argmax(pred[:,-1,:],axis=1)
            token=np.where(src[:,i]==3,3,token)
            target=np.concatenate([target,token[:,None]],axis=1)
        assert np.array_equal(target,catt._process_batch(src))
        return json.dumps(target[0].tolist())
sys.path.insert(0,str(mobile))
from mobile_frontend import prepare
text='القراءة مفتاح المعرفة'
expected=phonemize(text)
maximum=json.loads((assets/'model.json').read_text())['max_tokens']-12
actual=json.loads(prepare(text,Bridge(),maximum))
assert actual==[{'tokens':list(expected.ids),'stress':list(expected.stress)}]
voice=ort.InferenceSession(str(assets/'model.onnx'),options,providers=['CPUExecutionProvider'])
for text in ['العلم نور والجهل ظلام','تبلغ درجة الحرارة 23 درجة','الذكاء الاصطناعي يساعدنا في التعلم.']:
    for piece in json.loads(prepare(text,Bridge(),maximum)):
        f=lambda x:np.array([x],dtype=np.float32)
        audio,_=voice.run(None,{'tokens':np.array([piece['tokens']],dtype=np.int64),'stress':np.array([piece['stress']],dtype=np.int64),'voice':np.array([1],dtype=np.int64),'speed':f(1),'pitch_shift':f(0),'pitch_range':f(1)})
        assert audio.size>2400 and np.isfinite(audio).all() and np.abs(audio).max()>0.001
print('PASS: CATT decoder parity and offline novel-text synthesis on CI CPU')

# Check explicit shadda survives the predictor and is not inserted elsewhere.
from mobile_frontend import preserve_shadda
assert preserve_shadda('علّم', 'عَلَمَ') == 'عَلَّمَ'
assert preserve_shadda('شدّ', 'شَدْ') == 'شَدّ'
assert preserve_shadda('علَم', 'عَلَمَ') == 'عَلَمَ'
assert preserve_shadda('علّم', 'عَمَلَ') == 'عَمَلَ'
# Fully vowelled minimal pairs must differ at phoneme level.
for a,b in [('عَلَّمَ','عَلَمَ'),('كَسَّرَ','كَسَرَ')]:
    pa=phonemize(a);pb=phonemize(b)
    assert list(pa.ids)!=list(pb.ids),(a,b,list(pa.ids))
    for text in (a,b):
        rows=json.loads(prepare(text,Bridge(),maximum))
        assert rows and all(len(row['tokens'])==len(row['stress']) for row in rows)
print('PASS: explicit shadda restoration and contrasting phoneme sequences')

from mobile_frontend import preserve_written_marks
for source, prediction, expected in [
    ('كَتَبَ','كُتِبَ','كَتَبَ'),
    ('كُتِبَ','كَتَبَ','كُتِبَ'),
    ('عَلَّمَ','عُلِّمَ','عَلَّمَ'),
    ('مُعَلِّم','مَعْلَمٌ','مُعَلِّمٌ'),
    ('مَدْرَسَةٌ','مَدُرِسَةً','مَدْرَسَةٌ'),
    ('كتاب','كِتَابٌ','كِتَابٌ'),
]:
    assert preserve_written_marks(source,prediction)==expected,(source,prediction,preserve_written_marks(source,prediction))
# Verify the production preparation path preserves distinct written vowels.
for a,b in [('كَتَبَ','كُتِبَ'),('عَلَّمَ','عُلِّمَ')]:
    first=json.loads(prepare(a,Bridge(),maximum))
    second=json.loads(prepare(b,Bridge(),maximum))
    assert first!=second,(a,b,first,second)
print('PASS: explicit fatha, damma, kasra, sukun, tanwin and shadda are preserved')
