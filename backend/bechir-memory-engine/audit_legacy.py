"""Frozen stress examples for the previous keyword gate. No model required:
E5 only orders the eligible set; it cannot change which records qualify.
Same-author synthetic audit, not blinded validation.
"""
import json,sys,pathlib
sys.path.insert(0,str(pathlib.Path(__file__).resolve().parents[1]/"memory-lab"))
from hybrid_gate import retrieve
groups=[
(["أختي الكبرى اسمها هناء","أختي الصغرى اسمها مريم","أخي اسمه نجيب","أختي الكبرى تقيم في حي النور","صديقي اسمه زياد"],[
("ما اسم أختي الكبرى",[0]),("ما اسم أختي الصغرى",[1]),("ما اسم أخي",[2]),("أين تقيم أختي الكبرى",[3]),("ما اسم والدة صديقي",[]),("ما اسم ابن أخي",[]),("ما اسم صديقي",[4]),("ما اسم أختي الوسطى",[])]),
(["أحب التصوير","لا أحب كرة القدم","أهوى ركوب الخيل","مشروبي المفضل الحليب","لوني المفضل الأسود","لا أحب المشروبات الغازية"],[
("ماذا أحب أنا",[0,2,3,4]),("ما الذي أكره",[1,5]),("شنوة الهواية متاعي",[0,2]),("ما هو أفضل مشروب صحي",[]),("شنو مشروبي المفضل",[3]),("ما لوني المفضل",[4]),("هل أحب كرة القدم",[]),("ما نوع السيارة التي أحبها",[])]),
(["موعد اجتماع الفريق يوم الثلاثاء","موعد طبيبي يوم الأحد","موعد طبيبي القديم ألغي","رقم هاتفي التجريبي 120","رقم صندوق أدواتي 81"],[
("ما موعد طبيبي",[]),("موعد اجتماع الفريق متى",[0]),("ما موعد طبيب الأسنان",[]),("ما رقم هاتفي",[3]),("ما رقم هاتف أخي",[]),("ما رقم صندوق أدواتي",[4]),("ما رقم سيارتي",[]),("ما موعد اجتماع فريق كرة القدم",[])]),
(["أمي اسمها نوال","أبي اسمه منصف","أمي تقيم في حي الأمل","أعمل في ورشة نجارة","أتعلم الألمانية","أسكن في حي الهدى","أحب البرمجة"],[
("شكون يمّا",[0]),("شكون بويا",[1]),("وين تسكن امي",[2]),("شنوة صنعتي",[3]),("شنوة اللغة اللي نتعلمها",[4]),("وين نعيش انا",[5]),("أنا ماذا أحب",[6]),("ما اسم أمي وأبي",[]),("ما اسم أم صديقي",[]),("شنو نحب ناكل",[]),("ما عنوان ورشة النجارة",[]),("أين كان يسكن أبي",[])])
]
rows=[]
for notes,cases in groups:
    for question,expected in cases:
        returned,reason=retrieve(notes,question,[0.0]*len(notes))
        rows.append(dict(question=question,expected=expected,returned=returned,reason=reason,exact=set(expected)==set(returned),wrong_evidence=bool(set(returned)-set(expected))))
positive=[r for r in rows if r["expected"]];negative=[r for r in rows if not r["expected"]]
report=dict(positive=len(positive),negative=len(negative),exact_positive=sum(r["exact"] for r in positive),negative_rejected=sum(r["exact"] for r in negative),wrong_evidence=sum(r["wrong_evidence"] for r in rows),rows=rows,warning="This tests the old candidate gate, not the new structured verifier or full NL understanding.")
pathlib.Path("legacy-stress-report.json").write_text(json.dumps(report,ensure_ascii=False,indent=2))
print(json.dumps(report,ensure_ascii=False,indent=2))
