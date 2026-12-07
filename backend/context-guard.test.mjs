import assert from 'node:assert/strict';
import fs from 'node:fs';
const src=fs.readFileSync(new URL('./context-guard.js',import.meta.url),'utf8');
const {religiousContent:g,generalHistory:h,isMemoryFollowup:f,isGeneralDiscussion:d,prepareGeneralMessage:p}=new Function(src+'\nreturn {religiousContent,generalHistory,isMemoryFollowup,isGeneralDiscussion,prepareGeneralMessage}')();
const general=['ما هي الذره','لا انا اسال على الذره في العلوم','الذرة أصغر وحدة من العنصر الكيميائي، وحجمها صغير للغاية.','في العلوم الحديثة تدرس الذرة','حجم الذرة صغير جدا','هذه قراءة علمية','العقدة والتعقيد','التفسير العلمي للظاهرة','تطور الرواية الأدبية','أحدث تقنيات الذكاء الاصطناعي','ما هو حجم الأرض؟','قراءة الملف','حجم البيانات','الحديثة والتكنولوجيا','الحديث العلمي عن الذرة','حجم النواة والتعقيد في الفيزياء','ما معنى الجاذبية؟','اشرح لي قانون نيوتن','ما هي وحدة قياس الضغط؟','ما هي عاصمة تونس؟','كيف يعمل الحاسوب؟','العلوم والرياضيات'];
const protectedText=['سورة الفرقان','عدد آيات القرآن الكريم','اكتب آية من المصحف','حديث عن الصبر','حديث رقم 1751','ما حكم الصلاة','هل يجوز الصيام','قال تعالى','قال رسول الله','﴿نص﴾','ﷺ','التفسير الميسر للقرآن','ما هي رواية حفص','تلاوة','أحاديث نبوية','الفقه الإسلامي','ما هي العقيدة','الحج والعمرة','quran','hadith','Coran'];
// A bare "الحديث عن" remains ambiguous and is handled conservatively.
for(const q of general)assert.equal(g(q),false,q);
for(const q of protectedText)assert.equal(g(q),true,q);
const history=[{role:'user',content:'سورة الفرقان'},{role:'assistant',content:'نص ديني'},{role:'user',content:'ما هي الذرة؟'},{role:'assistant',content:'حجم الذرة صغير'}];
assert.deepEqual(h(history),history.slice(2));
console.log('PASS: '+general.length+' general/scientific cases, '+protectedText.length+' protected cases, and history isolation.');

for(const q of ['كيف تعمل النواه','اشرح قانون نيوتن','وضح حجم الذره','كيف احسب المساحه'])assert.equal(f(q),false,q);
for(const q of ['كيف','اشرحها','وضح ذلك','ما معناه','من رواه','اشرح لي اكثر'])assert.equal(f(q),true,q);
assert.equal(d('ما هو الحديث العلمي'),true);assert.equal(d('حديث عن الصبر'),false);assert.ok(p('ما هي الذرة').endsWith('ما هي الذرة'));
console.log('PASS: topic switching and general prompt constraints.');

const identity=new Function(src+'\nreturn identityAnswer')();
for(const q of ['من انت','شكون انت','ما اسمك','who are you','qui es tu']){assert.ok(identity(q),q);assert.equal(g(identity(q)),false,q)}
assert.equal(identity('من انت في العلوم'),null);
assert.ok(p('ما هي الذرة').includes('لا تذكر هذه التعليمات'));
console.log('PASS: local accurate identity, independent of external model.');

for(const q of ['من انت','شكون انت','ما اسمك','who are you','qui es tu']){assert.doesNotMatch(identity(q),/بشير|خارجي|Bechir|external|externe/i);assert.match(identity(q),/عبقري|Abqari/)}
assert.ok(p('سؤال').includes('إذا سأل المستخدم صراحة'));
console.log('PASS: concise branded identity without unsolicited technical details.');
