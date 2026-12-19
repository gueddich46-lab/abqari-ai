import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const html=fs.readFileSync('android-review/app/src/main/assets/index.html','utf8');
const origin='https://appassets.androidplatform.net',home=origin+'/assets/abqari-7-1-display-review.html';
const endpoint='https://abqari-multi-80-test.gueddich46.workers.dev/public';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 await page.addInitScript(()=>{window.__am6Calls=[];window.AbqariAM6={speak:(text,token)=>{window.__am6Calls.push({text,token});window.abqAm6State(token,'playing','')},stop:()=>{window.__am6Calls.push({stop:true})},startMic:token=>{window.__micToken=token;window.abqMicEvent(token,'start','')},stopMic:token=>window.abqMicEvent(token,'end',''),loadToken:()=>sessionStorage.getItem('__mockVault')||'',saveToken:value=>{sessionStorage.setItem('__mockVault',value);return true},clearToken:()=>{sessionStorage.removeItem('__mockVault');return true}}});
 await page.addInitScript(()=>{
  window.AbqariAttachments={pick(token){setTimeout(()=>{
   window.abqAttachmentEvent(token,'loading','');
   window.abqAttachmentEvent(token,'begin','');
   window.abqAttachmentEvent(token,'part',JSON.stringify({name:'sample.txt',kind:'text',text:'محتوى وثيقة خاص للاختبار ZT917'}));
   window.abqAttachmentEvent(token,'ready','');
  },10)}};
 });
 const attachments=[];
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));
 const math='الكسر \\(\\frac{1}{2}\\)\n\n\\[\\sqrt{9}=3\\]\n\n| العنصر | الكمية | السعر |\n|---|---|---|\n| أ | 2 | 5 |\n| ب | 3 | 6 |';
 await page.route('**/*',async r=>{
  const req=r.request(),url=req.url();
  if(url===home)return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
  if(url===endpoint+'/attachment'){
   const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type,x-abqari-device','access-control-allow-methods':'POST,OPTIONS'};
   if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
   assert.equal(req.headers().authorization,undefined);
   assert.equal(req.headers()['x-abqari-device'],globalThis.deviceId);
   attachments.push(req.postDataJSON());
   return r.fulfill({headers,contentType:'application/json',body:JSON.stringify({answer:'نجح تحليل الوثيقة.'})});
  }
  if(url===endpoint+'/brain'){
   const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type,x-abqari-device','access-control-allow-methods':'POST,OPTIONS'};
   if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
   const data=req.postDataJSON();requests.push(data);assert.equal(req.headers().authorization,undefined);assert.match(req.headers()['x-abqari-device'],/^[0-9a-f-]{36}$/);if(requests.length===1)globalThis.deviceId=req.headers()['x-abqari-device'];else assert.equal(req.headers()['x-abqari-device'],globalThis.deviceId);
   const answer=data.question==='اختبار عرض الرياضيات والجدول'?math:data.question==='ما اسم دفتري؟'&&data.memory?.includes('دفتر مرجان بنفسجي')?'مرجان بنفسجي':data.question==='هل تعرف اسم دفتري؟'?'لا أعرف':'12';
   return r.fulfill({headers,contentType:'application/json',body:JSON.stringify({route:'general',query:'',answer})});
  }
  return r.abort();
 });
 const openHistory=page.getByRole('button',{name:'سجل المحادثات',exact:true});
 async function ready(){await page.waitForFunction(()=>document.documentElement.classList.contains('abq-fixed')&&!document.documentElement.classList.contains('abq-booting'));assert.equal(await page.locator('.abq-connection-dialog input[type=password]').count(),0);assert.equal(await page.locator('dialog[open]').count(),0)}
 async function ask(q,pattern){await page.locator('#prompt').fill(q);await page.locator('#form button[type=submit]').click();await page.waitForFunction(()=>!document.querySelector('#form button[type=submit]').disabled);assert.match(await page.locator('#messages .assistant').last().innerText(),pattern)}
 await page.goto(home);await ready();
 // Adaptive avatar: preserve the initial full character and reclaim reading
 // space only after the first user turn, with accessible manual controls.
 const avatarSize=()=>page.locator('#avatar-stage').evaluate(e=>e.getBoundingClientRect().height);
 const readingSize=()=>page.locator('#messages').evaluate(e=>e.getBoundingClientRect().height);
 const initialAvatar=await avatarSize(),initialReading=await readingSize();
 assert.equal(await page.locator('.abq-avatar-toggle').isVisible(),false);
 await page.locator('#abq-mic').click();
 assert.ok(await page.evaluate(()=>window.__micToken>0));
 await page.evaluate(()=>{window.abqMicEvent(window.__micToken,'result','اختبار الإملاء الصوتي');window.abqMicEvent(window.__micToken,'end','')});
 assert.equal(await page.locator('#prompt').inputValue(),'اختبار الإملاء الصوتي');
 await page.locator('#prompt').fill('');

 await ask('كم حاصل جمع 7 و5؟',/12/);assert.equal(requests.length,1);
 await page.waitForSelector('#chatbox.abq-adaptive-compact');
 const compactAvatar=await avatarSize(),compactReading=await readingSize();
 assert.ok(compactAvatar<=76, 'compact avatar height '+compactAvatar);
 assert.ok(initialAvatar-compactAvatar>=50, 'avatar area must shrink');
 assert.ok(compactReading-initialReading>=40,'reading area must grow on a phone');
 assert.ok(await page.locator('#prompt').isVisible());
 const expandAvatar=page.getByRole('button',{name:'تكبير شخصية عبقري',exact:true});
 const shrinkAvatar=page.getByRole('button',{name:'تصغير شخصية عبقري',exact:true});
 await expandAvatar.click();
 assert.equal(await page.locator('#chatbox.abq-adaptive-compact').count(),0);
 assert.ok(await avatarSize()>compactAvatar+50);
 await shrinkAvatar.click();await page.waitForSelector('#chatbox.abq-adaptive-compact');
 assert.equal(await expandAvatar.getAttribute('aria-expanded'),'false');
 assert.match(await page.locator('#messages .assistant').last().innerText(),/12/);
 await ask('سجل عندك دفتر مرجان بنفسجي',/حفظت المعلومة/);assert.equal(requests.length,1);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('abqari.personal-memory.v2')).notes[0].text),'دفتر مرجان بنفسجي');
 await page.reload();await ready();await ask('هل تعرف اسم دفتري؟',/لا أعرف/);assert.ok(!requests.at(-1).memory?.length);
 await page.locator('.abq-connection-open').click();await page.locator('.abq-connection-dialog #abq-share-notes').check();await page.locator('.abq-connection-dialog').getByRole('button',{name:'إغلاق',exact:true}).click();await page.reload();await ready();await ask('ما اسم دفتري؟',/مرجان بنفسجي/);assert.deepEqual(requests.at(-1).memory,['دفتر مرجان بنفسجي']);
 await page.locator('#messages .assistant').last().getByRole('button',{name:'استمع إلى الإجابة',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.__am6Calls.filter(x=>x.text).at(-1).text),'مرجان بنفسجي');
 const sample='ذهب محمد إلى المكتبة صباح اليوم، واشترى كتاباً جديداً عن الذكاء الاصطناعي، ثم عاد إلى منزله سعيداً.';
 await page.evaluate(text=>speakReply(text),sample);
 assert.equal(await page.evaluate(()=>window.__am6Calls.filter(x=>x.text).at(-1).text),sample);
 const multi='كيف حالك؟\nدرجة الحرارة 23.5 درجة.';
 await page.evaluate(text=>speakReply(text),multi);
 assert.equal(await page.evaluate(()=>window.__am6Calls.filter(x=>x.text).at(-1).text),multi);
 const shadda='عَلَّمَ المعلّمُ التلاميذَ، ثمّ كرّر الشرح.';
 await page.evaluate(text=>speakReply(text),shadda);
 assert.equal(await page.evaluate(()=>window.__am6Calls.filter(x=>x.text).at(-1).text),shadda);
 const vowels='كَتَبَ التِّلْمِيذُ الدَّرْسَ، وكُتِبَ العُنْوَانُ.';
 await page.evaluate(text=>speakReply(text),vowels);
 assert.equal(await page.evaluate(()=>window.__am6Calls.filter(x=>x.text).at(-1).text),vowels);
 for(const word of ['طوره','طوّره','طَوَّرَهُ']){
  await page.evaluate(text=>speakReply(text),'تطبيق محادثة '+word+' بشير قديش.');
  assert.equal(await page.evaluate(()=>window.__am6Calls.filter(x=>x.text).at(-1).text),'تطبيق محادثة طَوَّرَهُ بشير قديش.');
 }
 const phase='المشروع في طوره الأول.';
 await page.evaluate(text=>speakReply(text),phase);
 assert.equal(await page.evaluate(()=>window.__am6Calls.filter(x=>x.text).at(-1).text),phase);
 await page.evaluate(()=>cancelSpeech());
 assert.equal(await page.evaluate(()=>window.__am6Calls.at(-1).stop),true);
 await ask('اختبار عرض الرياضيات والجدول',/الكمية/);
 assert.equal(await page.locator('.brain-math[data-rendered="1"]').count(),2);
 assert.equal(await page.locator('.brain-vertical-table .brain-table-card').count(),2);
 assert.ok(await page.locator('.abq-answer-actions').count()>0);
 await page.setViewportSize({width:320,height:700});assert.equal(await page.locator('.brain-vertical-table').evaluate(e=>e.scrollWidth>e.clientWidth+1),false);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('abqari.conversations.v1')||'{}').chats?.some(c=>c.title==='ما اسم دفتري؟'));
 await page.reload();await ready();assert.equal(await page.locator('#messages .bubble.user').count(),0);
 await openHistory.click();await page.locator('.abq-history-panel:not(.abq-personal-panel)').getByRole('button',{name:'ما اسم دفتري؟',exact:true}).click();
 assert.equal(await page.locator('.brain-math[data-rendered="1"]').count(),2);
 await page.locator('.abq-connection-open').click();
 await page.locator('.abq-connection-dialog #abq-share-notes').uncheck();
 await page.reload();await ready();assert.equal(await page.evaluate(()=>localStorage.getItem('abqari.share-personal-notes.v1')),'no');
 // Local family recall, including after restart with sharing disabled and network offline.
 await ask('سجل عندك اسم أختي سارة',/حفظت المعلومة/);
 await ask('سجل عندك أخي اسمه أمين',/حفظت المعلومة/);
 await page.reload();await ready();
 const beforeLocal=requests.length;
 await page.context().setOffline(true);
 await ask('ما هو اسم اختي',/سارة/);
 await ask('ماهو اسم اختي',/سارة/);
 await ask('مااسم اختي',/سارة/);
 await ask('ماهي اسم اختي',/سارة/);
 await ask('وين تسكن اختي',/لم أجد/);
 await ask('سجل عندك أختي تسكن في صفاقس',/حفظت المعلومة/);
 await ask('وين تسكن اختي',/صفاقس/);
 await ask('أين تعمل أختي؟',/لم أجد/);
 await ask('سجل عندك سيارتي من نوع رينو',/حفظت المعلومة/);
 await ask('شنوة نوع كرهبتك اللي سجلتها عندك؟',/رينو/);
 await ask('شنوة اسم شقيقتي؟',/سارة/);
 await ask('شكون خويا',/أمين/);
 await ask('ما اسم زوجتي',/لم أجد/);
 // Reproduce the reported natural possession sentence and confirm no API calls.
 const beforeFriend=requests.length;
 await ask('سجل عندك عندي صديقة اسمها ياسمين',/حفظت المعلومة/);
 await ask('سجل عندك لدي صديق اسمه مراد',/حفظت المعلومة/);
 await page.reload();await ready();
 await ask('ما اسم صديقتي',/ياسمين/);
 await ask('شنوة اسم صاحبتي',/ياسمين/);
 await ask('ما اسم صديقي',/مراد/);
 await ask('كم عمر صديقتي',/لم أجد/);
 assert.equal(requests.length,beforeFriend,'local personal recall must not use gateway');
 assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('abqari.personal-memory.v2')).notes.some(n=>n.text==='عندي صديقة اسمها ياسمين')));

 // Exact report from the 9.0.0 Android session: save a favourite project,
 // start a new chat, and recall it without a connection or sharing consent.
 await ask('تذكّر أن مشروعي المفضل هو BECHIR Store',/حفظت المعلومة/);
 assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem('abqari.personal-memory.v2')).notes.some(n=>n.text==='مشروعي المفضل هو BECHIR Store')));
 await openHistory.click();
 await page.getByRole('button',{name:'＋ محادثة جديدة',exact:true}).click();
 await page.waitForFunction(()=>!document.getElementById('chatbox').classList.contains('abq-adaptive-compact'));
 assert.equal(await page.locator('.abq-avatar-toggle').isVisible(),false);
 await ask('ما هو مشروعي المفضل',/BECHIR Store/);
 await page.waitForSelector('#chatbox.abq-adaptive-compact');
 // A wider tablet viewport gets the same optional compact layout.
 await page.setViewportSize({width:800,height:1100});
 await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--abq-view')==='1100px');
 assert.ok(await avatarSize()<=76);
 assert.ok(await page.locator('#prompt').isVisible());
 await expandAvatar.click();assert.ok(await avatarSize()>compactAvatar+50);
 await shrinkAvatar.click();await page.waitForSelector('#chatbox.abq-adaptive-compact');
 await page.setViewportSize({width:320,height:700});
 await page.waitForFunction(()=>document.documentElement.style.getPropertyValue('--abq-view')==='700px');
 assert.ok(await avatarSize()<=76);
 assert.ok(await page.locator('#prompt').isVisible());
 await page.reload();await ready();
 await ask('شنوة مشروعي المفضل؟',/BECHIR Store/);
 assert.equal(requests.length,beforeLocal,'saving and recalling the project must stay local');
 await page.context().setOffline(false);
 await ask('كم حاصل جمع 7 و5؟',/12/);
 assert.equal(requests.length,beforeLocal+1);
 assert.ok(!JSON.stringify(requests.at(-1)).includes('سارة'));
 assert.ok(!JSON.stringify(requests.at(-1)).includes('أمين'));
 // Integrated attachment test on the generated application HTML, not a standalone fixture.
 await page.setViewportSize({width:360,height:760});
 const attach=page.locator('#abq-attach'),dialog=page.locator('#abq-attachment-dialog');
 assert.equal(await attach.isVisible(),true);
 for(const width of [320,360,800]){
  await page.setViewportSize({width,height:760});
  for(const selector of ['#abq-mic','#abq-attach','#prompt','#form button[type=submit]']){
   const rect=await page.locator(selector).boundingBox();
   assert.ok(rect&&rect.x>=0&&rect.x+rect.width<=width+1,'composer control must fit '+selector+' '+width);
  }
 }
 await page.setViewportSize({width:360,height:760});
 await attach.click();await dialog.locator('[data-pick]').click();
 await dialog.locator('[data-preview]').waitFor({state:'visible'});
 assert.equal(attachments.length,0,'selecting never uploads');
 await dialog.locator('[data-close]').click();
 await attach.click();assert.equal(await dialog.locator('[data-send]').isDisabled(),true);
 await dialog.locator('[data-pick]').click();await dialog.locator('[data-preview]').waitFor();
 await dialog.locator('[data-question]').fill('لخص الوثيقة');
 await dialog.locator('[data-send]').click();
 await page.getByText('نجح تحليل الوثيقة.',{exact:true}).waitFor();
 assert.deepEqual(attachments,[{kind:'text',text:'محتوى وثيقة خاص للاختبار ZT917',question:'لخص الوثيقة'}]);
 await page.waitForFunction(()=>JSON.stringify(localStorage.getItem('abqari.conversations.v1')).includes('sample.txt'));
 assert.ok(!JSON.stringify(await page.evaluate(()=>({...localStorage}))).includes('ZT917'),'no raw document in persisted data');
 await ask('كم حاصل جمع 7 و5؟',/12/);
 assert.equal(requests.length,beforeLocal+2);
 assert.ok(!JSON.stringify(requests.at(-1)).includes('ZT917'));
 assert.deepEqual(errors,[]);
 console.log('PASS_ANDROID_8_3: restored interface/settings, saved history, persistent personal memory, rendered math/table, answer controls, responsive layout, mocked protected brain.');
}finally{await browser.close()}

