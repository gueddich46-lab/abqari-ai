"""Experimental conservative evidence gate; never generate personal facts."""
import re, unicodedata
def norm(s):
    s=unicodedata.normalize("NFKC",s)
    s="".join(c for c in s if not unicodedata.category(c).startswith("M") and c!="ـ")
    s=s.translate(str.maketrans("أإآٱىة","اااايه")).lower()
    s=re.sub(r"[^\w ]+"," ",s)
    s=re.sub(r"\s+"," ",s).strip()
    s=re.sub(r"^(ما)(هو|هي|اسم)(?= |$)",r"\1 \2",s)
    return s
def has(text,term): return (" "+norm(term)+" ") in (" "+text+" ")
def anyof(text,terms): return any(has(text,t) for t in terms.split("|"))
ROLES={
"sister":"أختي|شقيقتي|خويتي", "brother":"أخي|خويا|شقيقي|خوي",
"mother":"أمي|والدتي|يمتي|ماما|يمه", "father":"أبي|والدي|بويا|بابا",
"wife":"زوجتي|مرتي", "husband":"زوجي|راجلي",
"son":"ابني|ولدي", "daughter":"ابنتي|بنتي",
"friend":"صديقي|صاحبي", "cat":"قطتي|بستي|قطوسي", "dog":"كلبي",
}
FIELDS={
"name":"اسم|اسمي|اسمها|اسمه|اسمو|شكون|يسمى|تسمى|يدعى|تدعى",
"home":"أسكن|نسكن|تسكن|يسكن|ساكن|ساكنة|أقيم|تقيم|يقيم|نقيم|تعيش|يعيش|أعيش|وين|أين|فين|مقيم",
"birth":"ولدت|ميلادي|ميلاد|عيد ميلادي|مولود|مولودة",
"work":"أعمل|نعمل|نخدم|أشتغل|أبيع|نبيع|خدمتي|مهنتي|وظيفتي|عمل|عملي|مجال عملي|مهنة",
"study":"أدرس|ندرس|أتعلم|نتعلم|نقرا|دراستي|لغة|اللغة|لسان|أتعلمها",
"goal":"أطمح|طموحي|أحلم|حلمي|الحلم|هدفي|الهدف|أتمنى|نتمنى|طموح",
"project":"مشروعي|أطور|نطور|نطورو|برنامجي|تطبيقي|البرنامج|المشروع",
"color":"لون|لوني|اللون|ألوان",
"drink":"مشروبي|مشروب|المشروب|أشرب|نشرب",
"food":"طعامي|طعام|الطعام|أكلة|الأكلة|أكلتي|ناكل|آكل|مأكولات",
"dislike":"أكره|نكره|أنفر|لا أحب|ما نحبش|لا أطيق|ما نطيقش",
"sleep":"أنام|نرقد|النوم|أخلد للنوم|للنوم|أذهب للنوم",
"wake":"أستيقظ|نفيق|الاستيقاظ|نوض",
"appointment":"موعد|موعدي|اجتماع|اجتماعي|نهاراش|موعد اجتماع|موعد الطبيب|موعد طبيبي",
"number":"رقم|رقمي|عدد",
"hobby":"هواية|هواياتي|هوايتي|الهوايات|الهواية|أهوى|أمارس|التسلية|وقت الفراغ|رياضة|الرياضة",
"like":"أحب|نحب|أفضل|نفضل|نفضلو|المفضل|المفضلة|أعشق",
}
PRIORITY=["birth","dislike","color","drink","food","sleep","wake","appointment","number","home","name","goal","study","project","work","hobby","like"]
def classify(text, question=False):
    t=norm(text)
    roles=[r for r,terms in ROLES.items() if anyof(t,terms)]
    if len(roles)>1: return None
    subject=roles[0] if roles else "self"
    hits=[f for f in PRIORITY if anyof(t,FIELDS[f])]
    # A role's bare identity question may request its name, but a location takes priority.
    if roles:
        hits=[f for f in hits if f in ("home","name","birth","work","study","appointment","number","like","dislike")]
    if not hits: return None
    field=hits[0]
    if question and not roles:
        personal=anyof(t,"أنا|عندي|متاعي|خاصتي|اسمي|لوني|هوايتي|هواياتي|خدمتي|مهنتي|وظيفتي|دراستي|طموحي|هدفي|حلمي|مشروعي|برنامجي|تطبيقي|ميلادي|ولدت|رقمي|موعدي|طبيبي|دفتري|أدواتي|أحب|نحب|أكره|نكره|أعمل|نخدم|أشتغل|أبيع|نبيع|نسكن|أسكن|أقيم|نقيم|أدرس|نقرا|نتعلم|أتعلم|أحلم|أطمح|أطور|نطور|نطورو|نشرب|ناكل|نرقد|أنام|نفيق|أستيقظ|أهوى|أمارس|أفضله|أفضّل|نفضلو|نفضل|أفضله|أنفر|أطيق")
        if not personal: return None
    if question and re.match(r"^(ابحث|ترجم|اشرح|اكتب|انشئ|قارن|كيف|لماذا|علاش)( |$)",t): return None
    # Appointment and number require an explicit object match, not just the broad field.
    anchors=set(t.split()) & set("طبيب طبيبي الطبيب اجتماع الفريق صندوق ادواتي دفتري هاتف هاتفي رقم الهاتف".split())
    aliases={"طبيبي":"طبيب","الطبيب":"طبيب","هاتفي":"هاتف","الهاتف":"هاتف"}
    anchors={aliases.get(x,x) for x in anchors if x not in ("رقم",)}
    return subject,field,anchors
def eligible(notes,q):
    tag=classify(q,True)
    if tag is None: return [],"unrecognized"
    role,field,anchors=tag
    candidates=[]
    for i,n in enumerate(notes):
        item=classify(n)
        if item is None: continue
        nr,nf,na=item
        if nr!=role: continue
        if not (nf==field or field=="like" and nf in ("hobby","color","drink","food")): continue
        if field in ("appointment","number") and (not anchors or not anchors.issubset(na)): continue
        candidates.append(i)
    return candidates,"candidate" if candidates else "no_evidence"
def retrieve(notes,q,scores):
    candidates,reason=eligible(notes,q)
    if not candidates: return [],reason
    # All eligible evidence remains visible; rank with the embedding, not an arbitrary assertion.
    order=sorted(candidates,key=lambda i:float(scores[i]),reverse=True)
    if len(order)>5: return [],"too_many_candidates"
    return order,"single_evidence" if len(order)==1 else "multiple_evidence"
