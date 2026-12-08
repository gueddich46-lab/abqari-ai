import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const fast=process.argv.includes('--fast');
const origin='https://gueddich46-lab.github.io',url=origin+'/abqari-ai/'+(fast?'abqari-6-7-fast-connect-review.html':'abqari-6-6-2-gateway-review.html'),gateway='https://abqari-gateway-review.gueddich46.workers.dev';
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
 if(fast)console.log('PASS_FAST_CONNECT: early challenge without server session, automatic first question, reuse and refresh; mocked only.');
 console.log('PASS_GATEWAY_CLIENT: disabled mode, no manual tokens, automatic session, refresh after 401, conversational context and religious retrieval through gateway; mocked only.');
}finally{await browser.close()}
