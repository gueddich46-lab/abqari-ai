import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const html=fs.readFileSync('review-output/abqari-4-0-review.html','utf8');
const origin='https://gueddich46-lab.github.io';
const url=origin+'/abqari-ai/internal-test.html';
const endpoint='https://abqari-ai-server.gueddich46.workers.dev';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[];const calls=[];let checked=0;
page.on('pageerror',e=>errors.push(e.message));
await page.route(url,r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html}));
await page.route(endpoint+'/**',async route=>{
 const req=route.request();
 if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}});return}
 calls.push(req.postDataJSON());
 // Real model call through the same endpoint with the exact browser request body.
 try{
 const response=await fetch(endpoint,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','User-Agent':'Abqari-internal-review/4.0'},body:req.postData(),signal:AbortSignal.timeout(35000)});
 await route.fulfill({status:response.status,headers:{'Access-Control-Allow-Origin':origin,'Content-Type':'application/json'},body:await response.text()});
 }catch(e){await route.abort();}
});
try{
 await page.goto(url);await page.waitForFunction(()=>!!window.ABQARI_LOCAL_HADITH&&!!window.ABQARI_LOCAL_QURAN);
 async function ask(q,pattern,local=false){
  const before=calls.length;
  await page.locator('#prompt').fill(q);
  await page.locator('#form button[type=submit]').click();
  await page.waitForFunction(()=>!document.querySelector('#form button[type=submit]').disabled,{},{timeout:75000});
  const answer=await page.locator('#messages .assistant').last().innerText();
  assert.match(answer,pattern,q);
  assert.doesNotMatch(answer,/تعذّر|تعذر|تم إيقاف الإجابات|لا تتوفر إجابة موثقة/,q);
  if(local)assert.equal(calls.length,before,q+' must remain local');
  else assert.ok(calls.length>before,q+' must use live model');
  checked++;console.log('UI PASS',q);
 }
 await ask('السلام عليكم',/وعليكم السلام/,true);
 await ask('من انت',/عبقري AI/,true);
 assert.doesNotMatch(await page.locator('#messages .assistant').last().innerText(),/بشير|خارجي/);
 await ask('كم يوجد من آية في القرآن الكريم',/6236/,true);
 await ask('عدد آيات سورة الفرقان',/77/,true);
 await ask('كم عدد آياتها',/77/,true);
 await ask('حديث عن الصبر',/متن الحديث/,true);
 await ask('ما هي الذرة في العلوم',/نواة|إلكترون|الكترون/);
 await ask('كيف يعمل الحاسوب',/معالج|تعليمات|معالجة/);
 await ask('كم حاصل جمع 7 و5',/(?<!\d)(12|١٢)(?!\d)/);
 await ask('اضرب الناتج في اثنين',/(?<!\d)(24|٢٤)(?!\d)/);
 await ask('ما عاصمة تونس',/تونس/);
 for(const [kind,value,pattern] of [['translation','hello',/bonjour|salut/i],['study','ما هي عملية التبخر؟',/بخار|غاز/],['writing','اكتب رسالة قصيرة لشكر المعلم',/شكر|معلم|أستاذ|استاذ/]]){
  await page.evaluate(id=>showView(id),kind);
  if(kind==='translation')await page.locator('#translate-to').selectOption({label:'الفرنسية'});
  if(kind==='writing')await page.locator('#writing-mode').selectOption({label:'كتابة رسالة'});
  await page.locator('#'+kind+'-text').fill(value);
  await page.locator('#'+kind+' .primary').click();
  await page.waitForFunction(id=>!document.querySelector('#'+id+' .primary').disabled,kind,{timeout:75000});
  const answer=await page.locator('#'+kind+'-result').innerText();
  assert.match(answer,pattern,kind);assert.doesNotMatch(answer,/تعذّر|تعذر|تم إيقاف الإجابات/,kind);
  checked++;console.log('UI PASS',kind);
  await page.locator('#'+kind+' .back-home').click();
 }
 assert.equal(await page.locator('#abq-stop').isDisabled(),true);
 assert.ok(await page.locator('.reply-listen').count()>0);
 assert.deepEqual(errors,[]);
 console.log('BROWSER_LIVE_SUMMARY',JSON.stringify({checked,liveRequests:calls.length,errors:errors.length}));
}finally{await browser.close()}
