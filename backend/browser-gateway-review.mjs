import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const display=process.argv.includes('--display');
const expanded=display||process.argv.includes('--expanded');
const personal=expanded||process.argv.includes('--personal');
const saved=personal||process.argv.includes('--history');
const fast=saved||process.argv.includes('--fast');
const origin='https://gueddich46-lab.github.io',url=origin+'/abqari-ai/'+(display?'abqari-7-1-display-review.html':expanded?'abqari-7-0-memory-review.html':personal?'abqari-6-9-memory-review.html':saved?'abqari-6-8-history-review.html':fast?'abqari-6-7-fast-connect-review.html':'abqari-6-6-2-gateway-review.html'),gateway='https://abqari-gateway-review.gueddich46.workers.dev';
const html=fs.readFileSync('review-output/abqari-4-0-tafsir-review.html','utf8');
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 const calls=[],errors=[];let sessions=0,expired=false,disabled=false,blocked=0,sessionDown=false;
 const session=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')+'.1796750000.'+'a'.repeat(64);
 page.on('pageerror',e=>errors.push(e.message));
 await page.route(url,r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html}));
 await page.route('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',r=>r.fulfill({contentType:'application/javascript',body:"window.turnstile={render(el,opts){if(opts.action!=='abqari_session'||opts.appearance!=='"+(fast?'interaction-only':'always')+"'||opts.size!=='compact')throw Error('Wrong widget configuration');setTimeout(()=>opts.callback('mock-challenge'),10);return 'mock'},remove(){}};"}));
 await page.route(/https:\/\/abqari-(intent-preview|memory-review|ai-server)\.gueddich46\.workers\.dev\/.*/,r=>{blocked++;return r.abort()});
 await page.route(gateway+'/**',async route=>{
  const req=route.request(),path=new URL(req.url()).pathname;
  const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Content-Type':'application/json'};
  const respond=(body,status=200)=>route.fulfill({status,headers,body:JSON.stringify(body)});
  if(req.method()==='OPTIONS')return route.fulfill({status:204,headers});
  if(path==='/config')return disabled?respond({error:'Gateway disabled'},503):respond({siteKey:'mock-site-key',action:'abqari_session'});
  if(path==='/session'){assert.deepEqual(req.postDataJSON(),{token:'mock-challenge'});if(sessionDown)return respond({error:'Gateway unavailable'},503);sessions++;return respond({session:session(sessions),expiresIn:1800})}
  assert.equal((await req.allHeaders()).authorization,'Bearer '+session(sessions));
  const body=req.postDataJSON();calls.push({path,body});
  if(expired){expired=false;return respond({error:'Expired'},401)}
  if(path==='/brain'){
   assert.equal(body.style,saved?'warm':undefined);
   if(body.question==='اختبار عرض الرياضيات والجدول'){
    assert.equal(display,true);assert.equal(body.history.length,0);
    return respond({route:'general',answer:'معادلة: \\(x^2+1\\)\n\\[\n\\frac{100}{20}=5\\sqrt{1}\n\\]\n| البند | القيمة | شرح مفصل |\n| --- | --- | --- |\n| الزمن | 5 دقائق | قراءة واضحة دون تمرير جانبي |\n| الكمية | 100 قطعة | صف ثان |\n'+'نص برمجي '+String.fromCharCode(96)+'<script>'+String.fromCharCode(96)+'\\n'})
   }
   if(body.question==='كيف ننادي الحيوان اللي عندي؟'){
    if(body.memorySearch==='available'){assert.equal(body.memory,undefined);return respond({route:'personal-memory',query:'اسم قطتي حيوان أليف',answer:''})}
    assert.equal(body.memorySearch,'done');assert.deepEqual(body.memory,['اسم قطتي ميمي']);return respond({route:'general',answer:'اسم قطتك ميمي.'})
   }
   if(body.question==='شنوة الهواية اللي نحبها؟'){assert.equal(personal,true);assert.deepEqual(body.memory,['أنني أحب البرمجة']);assert.equal(body.history.length,0);return respond({route:'general',answer:'تحب البرمجة ❤️'})}
   if(body.question==='ماذا أحب الآن؟'){assert.deepEqual(body.memory,['أحب الرسم']);return respond({route:'general',answer:'تحب الرسم.'})}
   if(body.question==='هل لديك معلومات شخصية محفوظة؟'){assert.equal(body.memory,undefined);return respond({route:'general',answer:'لا توجد معلومات شخصية متاحة.'})}
   if(body.question==='صباح الخير'){assert.equal(body.history.length,0);assert.equal(body.local,null);return respond({route:'general',answer:'صباح النور! ☀️❤️'})}
   if(body.question==='أكمل الشرح'){assert.match(body.history.at(-2).content,/الصبر/);assert.ok(body.local?.question);return respond({route:'general',answer:'نكمل الفكرة السابقة.'})}
   if(body.question==='ماذا يعلمنا القرآن عن الصبر؟')return respond({route:'religious',query:'آيات عن الصبر',answer:''});
   if(body.question==='متى ولد؟'){assert.equal(body.history.at(-1).content,'مارك زوكربيرغ.');return respond({route:'general',answer:'ولد في 14 مايو 1984.'})}
   return respond({route:'general',answer:'مارك زوكربيرغ.'})
  }
  if(path==='/memory-rag')return respond(body.stage==='plan'?{op:'search',surah:null,ayah:null,scope:'quran',terms:['الصبر','الثبات']}: {ids:[body.candidates[0].id]});
  if(path==='/brain-explain')return respond({points:[{text:'شرح مرتبط بالدليل المختار.',ids:[body.candidates[0].id]}]});
  return respond({},404)
 });
 await page.goto(url);await page.waitForFunction(()=>document.querySelector('.abq-gateway-status')&&!document.documentElement.classList.contains('abq-booting'));
 assert.equal(await page.getByLabel('رمز تجربة المحرك الجديد').count(),0);assert.equal(await page.getByLabel('رمز تجربة الذاكرة').count(),0);
 async function ask(question,pattern){
  await page.locator('#prompt').fill(question);await page.locator('#form button[type=submit]').click();
  await page.waitForFunction(()=>!document.querySelector('#form button[type=submit]').disabled,{},{timeout:30000});
  assert.match(await page.locator('#messages .assistant').last().innerText(),pattern);
 }
 if(fast){await page.waitForFunction(()=>document.querySelector('.abq-gateway-status')?.textContent==='التحقق جاهز');assert.equal(sessions,0);assert.equal(calls.length,0);assert.equal(await page.locator('dialog[open]').count(),0)}else{
 disabled=true;await ask('اختبار الاتصال',/جلب الإعدادات \(HTTP 503\).*البوابة معطلة/);assert.equal(sessions,0);assert.equal(calls.length,0);
 disabled=false;sessionDown=true;await ask('اختبار الجلسة',/إنشاء الجلسة \(HTTP 503\).*خلل داخلي/);assert.equal(sessions,0);assert.equal(calls.length,0);sessionDown=false;}
 disabled=false;await ask('من هو مؤسس فيسبوك؟',/مارك زوكربيرغ/);assert.equal(sessions,1);
 expired=true;await ask('متى ولد؟',/1984/);assert.equal(sessions,2);
 const start=calls.length;await ask('ماذا يعلمنا القرآن عن الصبر؟',/شرح موجز من المصادر/);
 assert.deepEqual(calls.slice(start).map(x=>x.path),['/brain','/memory-rag','/memory-rag','/brain-explain']);
 assert.equal(sessions,2);assert.equal(blocked,0);assert.deepEqual(errors,[]);
 assert.equal(await page.evaluate(()=>[...Object.keys(localStorage),...Object.keys(sessionStorage)].some(k=>/gateway|token/i.test(k))),false);
 if(saved){
  const key='abqari.conversations.v1';
  const panel=page.locator('.abq-history-panel:not(.abq-personal-panel)'),open=page.getByRole('button',{name:'سجل المحادثات',exact:true});
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||'{}').chats?.[0]?.turns.length===6,key);
  const record=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(record.chats.length,1);assert.equal(record.chats[0].history.length,6);assert.equal(record.chats[0].context.lastLocal,true);
  assert.ok(!JSON.stringify(record).includes('mock-challenge'));assert.ok(!JSON.stringify(record).includes(session(sessions)));
  await page.reload();await page.waitForFunction(()=>!document.documentElement.classList.contains('abq-booting'));
  if(display){assert.equal(await page.locator('#messages .bubble.user').count(),0);assert.equal(await page.locator('#chatbox.has-conversation').count(),0);await open.click();await panel.getByRole('button',{name:'من هو مؤسس فيسبوك؟',exact:true}).click()}
  assert.match(await page.locator('#messages').innerText(),/مارك زوكربيرغ/);
  assert.match(await page.locator('#messages').innerText(),/شرح موجز من المصادر/);
  assert.ok(await page.locator('#messages a[href^="https:"]').count()>0);
  await open.click();await panel.getByRole('button',{name:'＋ محادثة جديدة',exact:true}).click();
  assert.equal(await page.locator('#messages .bubble.user').count(),0);
  await ask('صباح الخير',/☀️❤️/);
  await open.click();assert.equal(await panel.locator('.abq-history-item').count(),2);
  await panel.getByRole('button',{name:'إعادة تسمية من هو مؤسس فيسبوك؟',exact:true}).click();
  await panel.getByRole('textbox',{name:'اسم المحادثة'}).fill('موضوع الصبر والسياق');
  await panel.getByRole('button',{name:'حفظ الاسم',exact:true}).click();
  await panel.getByRole('searchbox',{name:'البحث في المحادثات'}).fill('السياق');
  assert.equal(await panel.locator('.abq-history-item').count(),1);
  await panel.getByRole('button',{name:'موضوع الصبر والسياق',exact:true}).click();
  await ask('أكمل الشرح',/نكمل الفكرة السابقة/);
  await open.click();await panel.getByRole('searchbox',{name:'البحث في المحادثات'}).fill('');
  await panel.getByRole('button',{name:'حذف صباح الخير',exact:true}).click();
  await panel.getByRole('button',{name:'تأكيد الحذف',exact:true}).click();
  assert.equal(await panel.locator('.abq-history-item').count(),1);
  await panel.getByRole('button',{name:'إغلاق',exact:true}).click();
  await page.reload();await page.waitForFunction(()=>!document.documentElement.classList.contains('abq-booting'));
  const after=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key);
  assert.equal(after.chats.length,1);assert.equal(after.chats[0].title,'موضوع الصبر والسياق');
  if(display){assert.equal(await page.locator('#messages .bubble.user').count(),0);await open.click();await panel.getByRole('button',{name:'موضوع الصبر والسياق',exact:true}).click()}
  assert.match(await page.locator('#messages').innerText(),/نكمل الفكرة السابقة/);assert.deepEqual(errors,[]);
  console.log('PASS_LOCAL_HISTORY: reload, sources, new conversation isolation, restored model context, rename, search, confirmed deletion and no session tokens in storage; mock provider.');
 }
 if(personal){
  const key=expanded?'abqari.personal-memory.v2':'abqari.personal-memory.v1';
  const chats=page.locator('.abq-history-panel:not(.abq-personal-panel)'),panel=page.locator('.abq-personal-panel');
  const open=page.getByRole('button',{name:'سجل المحادثات',exact:true});
  async function newChat(){await open.click();await chats.getByRole('button',{name:'＋ محادثة جديدة',exact:true}).click()}
  async function memoryUI(){await open.click();await chats.getByRole('button',{name:'الذاكرة الشخصية 🧠',exact:true}).click()}
  async function back(){await panel.getByRole('button',{name:'رجوع',exact:true}).click();await chats.getByRole('button',{name:'إغلاق',exact:true}).click()}
  await newChat();const before=calls.length;
  await ask('سجل عندك أنني أحب البرمجة',/حفظت المعلومة/);assert.equal(calls.length,before);
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).notes[0].text,key),'أنني أحب البرمجة');
  await page.reload();await page.waitForFunction(()=>!document.documentElement.classList.contains('abq-booting'));
  await newChat();await ask('شنوة الهواية اللي نحبها؟',/تحب البرمجة/);
  await memoryUI();await panel.getByRole('button',{name:'تعديل',exact:true}).click();
  await panel.getByRole('textbox',{name:'المعلومة الشخصية'}).fill('أحب الرسم');
  await panel.getByRole('button',{name:'حفظ المعلومة',exact:true}).click();await back();
  await newChat();await ask('ماذا أحب الآن؟',/تحب الرسم/);
  await memoryUI();await panel.getByRole('checkbox',{name:'استخدام الذاكرة في الإجابات'}).uncheck();await back();
  await newChat();await ask('هل لديك معلومات شخصية محفوظة؟',/لا توجد/);
  await memoryUI();await panel.getByRole('checkbox',{name:'استخدام الذاكرة في الإجابات'}).check();
  await panel.getByRole('button',{name:'مسح الذاكرة',exact:true}).click();await panel.getByRole('button',{name:'تأكيد',exact:true}).click();await back();
  await newChat();await ask('هل لديك معلومات شخصية محفوظة؟',/لا توجد/);
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)).notes.length,key),0);
  if(expanded){
   await page.evaluate(k=>{const notes=[{id:'pet',text:'اسم قطتي ميمي',category:'شخصية'}];for(let i=0;i<999;i++)notes.push({id:'n'+i,text:'معلومة رقم '+i,category:'متنوعة'});localStorage.setItem(k,JSON.stringify({enabled:true,notes}))},key);
   await memoryUI();assert.match(await panel.innerText(),/1000 \/ 1000/);
   assert.equal(await panel.locator('.abq-history-row').count(),30);
   await panel.getByRole('searchbox',{name:'البحث في الذاكرة'}).fill('ميمي');
   assert.equal(await panel.locator('.abq-history-row').count(),1);
   await panel.getByRole('combobox',{name:'تصنيف الذاكرة'}).selectOption('متنوعة');
   assert.equal(await panel.locator('.abq-history-row').count(),0);
   await panel.getByRole('combobox',{name:'تصنيف الذاكرة'}).selectOption('شخصية');
   assert.equal(await panel.locator('.abq-history-row').count(),1);await back();
   await newChat();const begin=calls.length;await ask('كيف ننادي الحيوان اللي عندي؟',/ميمي/);
   assert.equal(calls.length-begin,2);assert.deepEqual(calls.slice(begin).map(x=>x.body.memorySearch),['available','done']);
   await memoryUI();await panel.getByRole('checkbox',{name:'استخدام الذاكرة في الإجابات'}).uncheck();await back();
   await newChat();await ask('هل لديك معلومات شخصية محفوظة؟',/لا توجد/);assert.equal(calls.at(-1).body.memorySearch,undefined);
   console.log('PASS_EXPANDED_MEMORY_UI: 1000 notes, filtered list, two bounded model calls, only selected notes sent; mocked provider.');
  }
  assert.deepEqual(errors,[]);console.log('PASS_PERSONAL_MEMORY: explicit offline save, reload, cross-chat context, edit, opt-out, confirmed clear; model mocked.');
 }
 if(display){
  const chats=page.locator('.abq-history-panel:not(.abq-personal-panel)'),open=page.getByRole('button',{name:'سجل المحادثات',exact:true});
  await open.click();await chats.getByRole('button',{name:'＋ محادثة جديدة',exact:true}).click();
  await ask('اختبار عرض الرياضيات والجدول',/الكمية/);
  assert.equal(await page.locator('.brain-math[data-rendered="1"]').count(),2);
  assert.equal(await page.locator('.brain-math math mfrac').count(),1);
  assert.equal(await page.locator('.brain-math math msqrt').count(),1);
  assert.equal(await page.locator('.brain-vertical-table .brain-table-card').count(),2);
  assert.equal(await page.locator('.brain-table-field').count(),6);
  assert.equal(await page.locator('#messages .brain-answer-table').count(),0);
  assert.equal(await page.locator('#messages script').count(),0);
  await page.setViewportSize({width:320,height:700});
  assert.equal(await page.locator('.brain-vertical-table').evaluate(e=>e.scrollWidth>e.clientWidth+1),false);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('abqari.conversations.v1')).chats.some(c=>c.title==='اختبار عرض الرياضيات والجدول'&&c.turns.length===2));
  await page.reload();await page.waitForFunction(()=>!document.documentElement.classList.contains('abq-booting'));
  assert.equal(await page.locator('#messages .bubble.user').count(),0);
  assert.equal(await page.locator('#messages .brain-math').count(),0);
  await open.click();await chats.getByRole('button',{name:'اختبار عرض الرياضيات والجدول',exact:true}).click();
  assert.equal(await page.locator('.brain-math[data-rendered="1"]').count(),2);
  assert.equal(await page.locator('.brain-table-card').count(),2);
  assert.deepEqual(errors,[]);
  console.log('PASS_DISPLAY_7_1: inline and multiline TeX, fractions and roots, vertical cards at 320px, fresh startup, saved history restores mathematics; provider mocked.');
 }
 if(fast)console.log('PASS_FAST_CONNECT: early challenge without server session, automatic first question, reuse and refresh; mocked only.');
 console.log('PASS_GATEWAY_CLIENT: disabled mode, no manual tokens, automatic session, refresh after 401, conversational context and religious retrieval through gateway; mocked only.');
}finally{await browser.close()}
