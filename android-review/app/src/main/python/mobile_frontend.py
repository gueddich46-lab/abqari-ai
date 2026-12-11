"""AM6 original Arabic frontend with local native ONNX CATT inference."""
import json, re
from tiny_voca_ar import arabic_frontend as af
from tiny_voca_ar.text import phonemize
from tiny_voca_ar.numbers import expand_numbers
from catt_tashkeel.tokenizer import TashkeelTokenizer
from catt_tashkeel.utils import remove_non_arabic
tok=TashkeelTokenizer()
def prepare(text, bridge, maximum):
    maximum=int(maximum)
    text=expand_numbers(str(text))
    def diacritize(phrases, batch_size=32):
        result=[]
        for p in phrases:
            if not p.strip():
                result.append('')
                continue
            pairs=tok.split_tashkeel_from_text(remove_non_arabic(p),test_match=False)
            ids=[tok.letters_map[c] for c,_ in pairs]
            predicted=json.loads(str(bridge.predict(json.dumps(ids))))
            if len(ids)!=len(predicted):
                raise ValueError('CATT length mismatch')
            result.append(tok.decode([ids],[predicted])[0])
        return result
    af.diacritize=diacritize
    chunks=[]
    for phrase in re.split(r'(?<=[.!?؟،؛…])\s*|\n+',text):
        words=phrase.split()
        current=''
        for word in words:
            if len(word)>80: raise ValueError('كلمة طويلة جدًا')
            if current and len(current)+len(word)+1>80:
                chunks.append(current)
                current=word
            else: current=(current+' '+word).strip()
        if current:chunks.append(current)
    rows=[]
    def add(chunk):
        if not re.search(r'[\u0621-\u063a\u0641-\u064a]',chunk):
            return
        phones=phonemize(chunk)
        if len(phones)>maximum:
            words=chunk.split()
            if len(words)<2: raise ValueError('النص طويل على المحرك')
            mid=len(words)//2
            add(' '.join(words[:mid]));add(' '.join(words[mid:]))
        else:rows.append({'tokens':list(phones.ids),'stress':list(phones.stress)})
    for c in chunks:add(c)
    if not rows:raise ValueError('اكتب نصًا عربيًا واضحًا')
    return json.dumps(rows)
