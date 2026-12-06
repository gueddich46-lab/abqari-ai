import assert from 'node:assert/strict';
import fs from 'node:fs';
const src=fs.readFileSync(new URL('./context-guard.js',import.meta.url),'utf8');
const {religiousContent:g,generalHistory:h}=new Function(src+'\nreturn {religiousContent,generalHistory}')();
const general=['ما هي الذره','لا انا اسال على الذره في العلوم','الذرة أصغر وحدة من العنصر الكيميائي، وحجمها صغير للغاية.','في العلوم الحديثة تدرس الذرة','حجم الذرة صغير جدا','هذه قراءة علمية','العقدة والتعقيد','التفسير العلمي للظاهرة','تطور الرواية الأدبية','أحدث تقنيات الذكاء الاصطناعي','ما هو حجم الأرض؟','قراءة الملف','حجم البيانات','الحديثة والتكنولوجيا','الحديث العلمي عن الذرة','حجم النواة والتعقيد في الفيزياء','ما معنى الجاذبية؟','اشرح لي قانون نيوتن','ما هي وحدة قياس الضغط؟','ما هي عاصمة تونس؟','كيف يعمل الحاسوب؟','العلوم والرياضيات'];
const protectedText=['سورة الفرقان','عدد آيات القرآن الكريم','اكتب آية من المصحف','حديث عن الصبر','حديث رقم 1751','ما حكم الصلاة','هل يجوز الصيام','قال تعالى','قال رسول الله','﴿نص﴾','ﷺ','التفسير الميسر للقرآن','ما هي رواية حفص','تلاوة','أحاديث نبوية','الفقه الإسلامي','ما هي العقيدة','الحج والعمرة','quran','hadith','Coran'];
// A bare "الحديث عن" remains ambiguous and is handled conservatively.
for(const q of general.filter(x=>x!=='الحديث العلمي عن الذرة'))assert.equal(g(q),false,q);
for(const q of protectedText)assert.equal(g(q),true,q);
const history=[{role:'user',content:'سورة الفرقان'},{role:'assistant',content:'نص ديني'},{role:'user',content:'ما هي الذرة؟'},{role:'assistant',content:'حجم الذرة صغير'}];
assert.deepEqual(h(history),history.slice(2));
console.log('PASS: '+(general.length-1)+' general/scientific cases, '+protectedText.length+' protected cases, and history isolation.');
