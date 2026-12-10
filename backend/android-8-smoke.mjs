import assert from 'node:assert/strict';
import fs from 'node:fs';
import {chromium} from 'playwright';
const html=fs.readFileSync('android-review/app/src/main/assets/index.html','utf8');
const origin='https://appassets.androidplatform.net',home=origin+'/assets/abqari-7-1-display-review.html';
const endpoint='https://abqari-multi-80-test.gueddich46.workers.dev',key='TEST_ONLY_NOT_A_REAL_SECRET_123456';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage({viewport:{width:390,height:844}});
 const errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));
 const math='الكسر \\(\\frac{1}{2}\\)\n\n\\[\\sqrt{9}=3\\]\n\n| العنصر | الكمية | السعر |\n|---|---|---|\n| أ | 2 | 5 |\n| ب | 3 | 6 |';
 await page.route('**/*',async r=>{
  const req=r.request(),url=req.url();
  if(url===home)return r.fulfill({contentType:'text/html; charset=utf-8',body:html});
  if(url===endpoint+'/brain'){
   const headers={'access-control-allow-origin':origin,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'POST,OPTIONS'};
   if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
   const data=req.postDataJSON();requests.push(data);assert.equal(req.headers().authorization,'Bearer '+key);
   const answer=data.question==='اختبار عرض الرياضيات والجدول'?math:data.question==='ما اسم دفتري؟'&&data.memory?.includes('دفتر مرجان بنفسجي')?'مرجان بنفسجي':'12';
   return r.fulfill({headers,contentType:'application/json',body:JSON.stringify({route:'general',query:'',answer})});
  }
  return r.abort();
 });
 const openHistory=page.getByRole('button',{name:'سجل المحادثات',exact:true});
 async function ready(){await page.waitForFunction(()=>document.documentElement.classList.contains('abq-fixed')&&!document.documentElement.classList.contains('abq-booting'));assert.equal(await page.locator('.abq-connection-dialog input[type=password]').count(),1);assert.equal(await page.locator('dialog[open]').count(),0)}
 async function auth(){await page.locator('.abq-connection-open').click();await page.locator('.abq-connection-dialog input[type=password]').fill(key);await page.locator('.abq-connection-dialog').getByRole('button',{name:'إغلاق',exact:true}).click()}
 async function ask(q,pattern){await page.locator('#prompt').fill(q);await page.locator('#form button[type=submit]').click();await page.waitForFunction(()=>!document.querySelector('#form button[type=submit]').disabled);assert.match(await page.locator('#messages .assistant').last().innerText(),pattern)}
 await page.addInitScript(()=>{window.AbqariNativeVoice={start(id){window.abqariNativeSpeechEvent(id,'start','');window.abqariNativeSpeechEvent(id,'result','مرحبا من تونس')},stop(){},stopReading(){},listVoices(){},speak(id,text,choice){window.__spoken=text;window.abqariNativeReadingEvent(id,'start');window.abqariNativeReadingEvent(id,'end')}}});
 await page.goto(home);await ready();await auth();
 await page.locator('#abq-mic').click();
 assert.equal(await page.locator('#prompt').inputValue(),'مرحبا من تونس');
 assert.equal(requests.length,0);
 await page.locator('#prompt').fill('');
 await ask('كم حاصل جمع 7 و5؟',/12/);assert.equal(requests.length,1);
 await page.locator('#messages .assistant').last().getByRole('button',{name:'استمع إلى الإجابة',exact:true}).click();
 assert.equal(await page.evaluate(()=>window.__spoken),'12');assert.equal(requests.length,1);
 await ask('سجل عندك دفتر مرجان بنفسجي',/حفظت المعلومة/);assert.equal(requests.length,1);
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('abqari.personal-memory.v2')).notes[0].text),'دفتر مرجان بنفسجي');
 await page.reload();await ready();await auth();await ask('ما اسم دفتري؟',/مرجان بنفسجي/);assert.deepEqual(requests.at(-1).memory,['دفتر مرجان بنفسجي']);
 await ask('اختبار عرض الرياضيات والجدول',/الكمية/);
 assert.equal(await page.locator('.brain-math[data-rendered="1"]').count(),2);
 assert.equal(await page.locator('.brain-vertical-table .brain-table-card').count(),2);
 assert.ok(await page.locator('.abq-answer-actions').count()>0);
 await page.setViewportSize({width:320,height:700});assert.equal(await page.locator('.brain-vertical-table').evaluate(e=>e.scrollWidth>e.clientWidth+1),false);
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('abqari.conversations.v1')||'{}').chats?.some(c=>c.title==='ما اسم دفتري؟'));
 await page.reload();await ready();assert.equal(await page.locator('#messages .bubble.user').count(),0);
 await openHistory.click();await page.locator('.abq-history-panel:not(.abq-personal-panel)').getByRole('button',{name:'ما اسم دفتري؟',exact:true}).click();
 assert.equal(await page.locator('.brain-math[data-rendered="1"]').count(),2);
 assert.deepEqual(errors,[]);
 console.log('PASS_ANDROID_8_3: restored interface/settings, saved history, persistent personal memory, rendered math/table, answer controls, responsive layout, mocked protected brain.');
}finally{await browser.close()}
