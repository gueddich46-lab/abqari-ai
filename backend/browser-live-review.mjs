import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const withTafsir=process.argv.includes('--tafsir');
const localOnly=process.argv.includes('--local-only');
const contextReview=process.argv.includes('--context-review');
const bareInterfaceReview=process.argv.includes('--interface-bare-review');
const interfaceReview=bareInterfaceReview||process.argv.includes('--interface-review');
const brainReview=interfaceReview||process.argv.includes('--brain-review');
const semanticReview=brainReview||process.argv.includes('--semantic-review');
let lastRequest=0;
const html=fs.readFileSync(withTafsir?'review-output/abqari-4-0-tafsir-review.html':'review-output/abqari-4-0-review.html','utf8');
const origin='https://gueddich46-lab.github.io';
const explainReview=process.argv.includes('--explain-review');
const url=bareInterfaceReview?origin+'/abqari-ai/abqari-6-5-clear-review.html':origin+'/abqari-ai/internal-test.html'+(interfaceReview?'?ai-brain=1&ai-memory=1&ai-answer=1&ai-ui=1':brainReview?'?ai-brain=1&ai-memory=1&ai-answer=1':semanticReview?'?ai-intent=1&ai-memory=1&ai-answer=1':explainReview?'?ai-memory=1&ai-answer=1':'');
const endpoint=semanticReview?'https://abqari-intent-preview.gueddich46.workers.dev':'https://abqari-ai-server.gueddich46.workers.dev';
const browser=await chromium.launch({headless:true});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[];const calls=[];let checked=0;const uiChecks=[];
page.on('pageerror',e=>errors.push(e.message));
await page.route(url,r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:html}));
await page.route(endpoint+'/**',async route=>{
 const req=route.request();
 if(req.method()==='OPTIONS'){await route.fulfill({status:204,headers:{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization'}});return}
 calls.push(req.postDataJSON());
 if(semanticReview){
  const auth=(await req.allHeaders()).authorization;
  if(auth==='Bearer '+'wrong'.repeat(6)){await route.fulfill({status:401,headers:{'Access-Control-Allow-Origin':origin,'Content-Type':'application/json'},body:JSON.stringify({error:'Unauthorized'})});return}
  assert.equal(auth,'Bearer '+'test'.repeat(8));
  const path=new URL(req.url()).pathname;
  const body=calls.at(-1);
  if(brainReview&&path==='/brain-explain'){assert.equal(body.question,'ماذا يعلمنا القرآن عن الصبر؟');assert.equal(body.candidates.length,1);assert.match(body.candidates[0].id,/^q:/);await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':origin,'Content-Type':'application/json'},body:JSON.stringify({points:[{text:'شرح من العقل الرئيسي مرتبط بالدليل المختار.',ids:[body.candidates[0].id]}]})});return}
  assert.equal(path,brainReview?'/brain':'/intent');
  let decision;
  if(body.question==='كم حاصل جمع 7 و5؟ أجب بالرقم فقط.'){assert.deepEqual(body.history,[]);decision={route:'general',query:'',answer:'١٢'}}
  else if(body.question==='اختبار تنسيق الإجابة')decision={route:'general',query:'',answer:'## مقارنة\n**عنوان واضح**\n| العنصر | القيمة |\n| --- | --- |\n| اختبار | 42 |\n- أولًا\n- ثانيًا\n<img src=x onerror=alert(1)>'};
  else if(body.question==='من طورك؟')decision={route:'general',query:'',answer:'طور تطبيق عبقري بشير قديش.'};
  else if(body.question==='سوف أسألك على الصبر')decision={route:'general',query:'',answer:'تفضل، اسألني.'};
  else if(body.question==='من هو مؤسس فيسبوك؟')decision={route:'general',query:'',answer:'مارك زوكربيرغ.'};
  else if(body.question==='متى ولد؟'){assert.equal(body.history.at(-1).content,'مارك زوكربيرغ.');decision={route:'general',query:'',answer:'ولد في 14 مايو 1984.'}}
  else if(body.question==='كم عمره اليوم؟'){assert.match(body.history.at(-1).content,/1984/);decision={route:'general',query:'',answer:'عمره 42 سنة.'}}
  else if(body.question==='كم عدد آيات القرآن الكريم؟')decision={route:'religious',query:'كم عدد آيات القرآن الكريم',answer:''};
  else if(body.question==='ماذا يعلمنا القرآن عن الصبر؟')decision={route:'religious',query:'آيات عن الصبر',answer:''};
  else if(body.question==='ابحث في الإنترنت عن مواقع تتحدث عن الذرة'){assert.match(body.history.at(-2).content,/الصبر/);decision={route:'web',answer:'مصدر علمي عن تركيب الذرة.',sources:[{title:'مصدر تجريبي',url:'https://example.org/atom'}]}}
  else if(body.question==='ماذا يعلمنا القرآن عن موضوع غير متاح؟')decision={route:'religious',query:body.question,answer:''};
  else if(body.question==='كيف يعمل الحاسوب؟'){assert.ok(body.local);decision={route:'general',query:'',answer:'يعمل بواسطة المعالج والذاكرة.'}}
  else{await route.fulfill({status:503,headers:{'Access-Control-Allow-Origin':origin,'Content-Type':'application/json'},body:JSON.stringify({error:'offline'})});return}
  await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':origin,'Content-Type':'application/json'},body:JSON.stringify(decision)});return;
 }
 if(contextReview){
  const body=calls.at(-1);
  const n=calls.length;
  if(n===2||n===3){assert.equal(body.history.at(-2).content,'من هو مؤسس فيسبوك؟');assert.equal(body.history.at(-1).content,'مارك زوكربيرغ.');assert.match(body.message,/سياق الحوار/);}
  const reply=n===1?'مارك زوكربيرغ.':n===2?'قال رسول الله':n===3?'ولد في 14 مايو 1984.':'بالتونسي: مارك تولد في 14 ماي 1984.';
  if(n===4){assert.equal(body.history.at(-2).content,'متى ولد؟');assert.match(body.history.at(-1).content,/1984/);}
  await route.fulfill({status:200,headers:{'Access-Control-Allow-Origin':origin,'Content-Type':'application/json'},body:JSON.stringify({reply})});return;
 }
 if(localOnly){await route.fulfill({status:429,headers:{'Access-Control-Allow-Origin':origin,'Content-Type':'application/json'},body:JSON.stringify({error:'Simulated rate limit for UI handling test'})});return}
 // Pace acceptance traffic; never retry a quota error in a loop.
 const delay=Math.max(0,6500-(Date.now()-lastRequest));
 if(delay)await new Promise(resolve=>setTimeout(resolve,delay));
 lastRequest=Date.now();
 // Real model call through the same endpoint with the exact browser request body.
 try{
 const response=await fetch(endpoint,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','User-Agent':'Abqari-internal-review/4.0'},body:req.postData(),signal:AbortSignal.timeout(35000)});
 await route.fulfill({status:response.status,headers:{'Access-Control-Allow-Origin':origin,'Content-Type':'application/json'},body:await response.text()});
 }catch(e){await route.abort();}
});
if(explainReview||semanticReview){
 await page.route('https://abqari-memory-review.gueddich46.workers.dev/**',async route=>{
  const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Content-Type':'application/json'};
  if(route.request().method()==='OPTIONS'){await route.fulfill({status:204,headers});return}
  const body=route.request().postDataJSON();calls.push(body);
  assert.equal((await route.request().allHeaders())['authorization'],'Bearer '+'test'.repeat(8));
  if(semanticReview&&body.stage==='plan'){assert.match(body.question,/ماذا يعلمنا القرآن/);if(body.question.includes('غير متاح')){await route.fulfill({status:429,headers,body:JSON.stringify({error:'Rate limit'})});return}}
  const output=body.stage==='plan'?{op:'search',surah:null,ayah:null,scope:'quran',terms:['الصبر','الثبات']}:body.stage==='select'?{ids:[body.candidates[0].id]}:{points:[{text:'تجربة شرح موجز مرتبط بمقطع من المصدر.',ids:[body.candidates[0].id]}]};
  await route.fulfill({status:200,headers,body:JSON.stringify(output)});
 });
}
try{
 await page.goto(url);await page.waitForFunction(()=>!!window.ABQARI_LOCAL_HADITH&&!!window.ABQARI_LOCAL_QURAN);
 if(explainReview){
  await page.getByText('تفعيل فهم السؤال بالذكاء الاصطناعي — تجربة خاصة',{exact:true}).click();
  await page.getByLabel('رمز تجربة الذاكرة').fill('test'.repeat(8));
  await page.locator('#prompt').fill('ماذا يعلمنا القرآن عن التعامل مع مصاعب الحياة؟');
  await page.locator('#form button[type=submit]').click();
  await page.waitForFunction(()=>!document.querySelector('#form button[type=submit]').disabled);
  const answer=page.locator('#messages .assistant').last();
  assert.match(await answer.innerText(),/شرح موجز من المصادر/);
  assert.match(await answer.innerText(),/تجربة شرح موجز مرتبط بمقطع من المصدر/);
  assert.deepEqual(calls.map(x=>x.stage),['plan','select','explain']);
  const details=answer.locator('details');
  assert.equal(await details.getAttribute('open'),null);
  await details.locator('summary').click();
  const selected=calls[2].candidates[0];
  const [kind,s,a]=selected.id.split(':');
  assert.equal(kind,'q');
  const source=JSON.parse(fs.readFileSync('tafsir-review/tafsir.json','utf8'));
  const row=source.records.find(r=>Number(r.sura)===Number(s)&&Number(r.aya)===Number(a));
  assert.ok(row);
  assert.ok((await details.locator('section p').allTextContents()).includes(row.translation));
  assert.deepEqual(errors,[]);
  console.log('PASS_EXPLANATION_UI: all three simulated requests; explanation first, original source unchanged and expandable; no browser errors.');
  process.exitCode=0;
  await browser.close();process.exit(0);
 }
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
 if(semanticReview){
  if(interfaceReview)await page.getByRole('button',{name:'إعدادات الاتصال'}).click();
  const token=page.getByLabel('رمز تجربة المحرك الجديد');
  const check=page.getByRole('button',{name:'اختبار الاتصال بالمحرك الجديد'});
  const status=page.locator('#intent-connection-status');
  await check.click();assert.match(await status.innerText(),/24/);assert.equal(calls.length,0);
  await token.fill('wrong'.repeat(6));await check.click();await page.waitForFunction(()=>!document.querySelector('#form button[type=submit]').disabled);assert.match(await status.innerText(),/401/);
  await token.fill('test'.repeat(8));assert.match(await status.innerText(),/لم يتم اختبار/);
  await check.click();await page.waitForFunction(()=>!document.querySelector('#form button[type=submit]').disabled);assert.match(await status.innerText(),/الاتصال بالخادم ناجح/);assert.match(await status.innerText(),/النموذج أجاب/);
  assert.equal(await page.locator('#messages .user').count(),0);
  if(interfaceReview)await page.getByRole('button',{name:'إغلاق',exact:true}).click();
  await ask('من هو مؤسس فيسبوك؟',/مارك زوكربيرغ/);
  await ask('متى ولد؟',/1984/);
  await ask('كم عمره اليوم؟',/42/);
  assert.doesNotMatch(await page.locator('#messages .assistant').last().innerText(),/الذاكرة المحلية|متن الحديث/);
  await ask('كم عدد آيات القرآن الكريم؟',/6236/);
  await ask('كيف يعمل الحاسوب؟',/المعالج/);
  await page.locator('#prompt').fill('سؤال عند تعطل الخادم');
  await page.locator('#form button[type=submit]').click();
  await page.waitForFunction(()=>!document.querySelector('#form button[type=submit]').disabled);
  assert.match(await page.locator('#messages .assistant').last().innerText(),/غير متاح/);
  assert.doesNotMatch(await page.locator('#messages .assistant').last().innerText(),/الذاكرة المحلية|متن الحديث/);
  assert.equal(calls.length,8);
  if(interfaceReview)await page.getByRole('button',{name:'إعدادات الاتصال'}).click();
  await page.getByText('تفعيل فهم السؤال بالذكاء الاصطناعي — تجربة خاصة',{exact:true}).click();
  await page.getByLabel('رمز تجربة الذاكرة').fill('test'.repeat(8));
  if(interfaceReview)await page.getByRole('button',{name:'إغلاق',exact:true}).click();
  if(brainReview){const before=calls.length;await ask('من طورك؟',/بشير قديش/);await ask('سوف أسألك على الصبر',/تفضل/);assert.equal(calls.length,before+2);assert.ok(calls.slice(-2).every(x=>!x.stage));}
  await ask('ماذا يعلمنا القرآن عن الصبر؟',/شرح موجز من المصادر/);
  if(brainReview){assert.deepEqual(calls.slice(-3,-1).map(x=>x.stage),['plan','select']);assert.ok(calls.at(-1).candidates);assert.match(await page.locator('#messages .assistant').last().innerText(),/العقل الرئيسي/)}else assert.deepEqual(calls.slice(-3).map(x=>x.stage),['plan','select','explain']);
  assert.equal(calls.at(-3).question,'ماذا يعلمنا القرآن عن الصبر؟');
  await ask('ابحث في الإنترنت عن مواقع تتحدث عن الذرة',/نتيجة البحث في الإنترنت/);
  assert.equal(await page.locator('#messages .assistant').last().locator('a').getAttribute('href'),'https://example.org/atom');
  if(brainReview){const reply=page.locator('#messages .assistant').last();assert.equal(await reply.locator('.brain-source').count(),1);assert.match(await reply.innerText(),/example\.org/);assert.match(await reply.innerText(),/مصادر البحث/);await ask('اختبار تنسيق الإجابة',/عنوان واضح/);const formatted=page.locator('#messages .assistant').last();assert.equal(await formatted.locator('table th').count(),2);assert.equal(await formatted.locator('table td').count(),2);assert.equal(await formatted.locator('ul li').count(),2);assert.equal(await formatted.locator('img').count(),0);assert.doesNotMatch(await formatted.innerText(),/\*\*|\| ---/);}
  await page.locator('#prompt').fill('ماذا يعلمنا القرآن عن موضوع غير متاح؟');
  await page.locator('#form button[type=submit]').click();
  await page.waitForFunction(()=>!document.querySelector('#form button[type=submit]').disabled);
  assert.match(await page.locator('#messages .assistant').last().innerText(),/429/);
  if(interfaceReview){
   assert.equal(await page.locator('html').evaluate(el=>el.classList.contains('abq-booting')),false);assert.equal(await page.locator('#abq-startup').isVisible(),false);
   await ask('السلام عليكم من أنت؟',/أنا عبقري AI \(Abqari AI\)، تطبيق محادثة طوّره بشير قديش\./,true);
   const last=page.locator('#messages .assistant').last();assert.equal(await last.locator('.abq-answer-actions>button').count(),6);
   await last.getByRole('button',{name:'أعجبني',exact:true}).click();assert.equal(await last.getByRole('button',{name:'أعجبني',exact:true}).getAttribute('aria-pressed'),'true');
   await last.getByRole('button',{name:'لم يعجبني',exact:true}).click();assert.equal(await last.getByRole('button',{name:'أعجبني',exact:true}).getAttribute('aria-pressed'),'false');
   await last.getByRole('button',{name:'المزيد',exact:true}).click();assert.ok(await last.getByRole('button',{name:'نسخ مع المصادر'}).isVisible());
   const layout=await page.evaluate(()=>{const a=document.getElementById('avatar-stage'),m=document.getElementById('messages'),before=a.getBoundingClientRect().top;m.scrollTop=0;const y=a.getBoundingClientRect().top;return {before,y,scroll:m.scrollHeight>m.clientHeight,height:m.clientHeight,overflow:getComputedStyle(m).overflowY,body:window.scrollY}});assert.equal(layout.before,layout.y);assert.equal(layout.overflow,'auto');assert.ok(layout.scroll&&layout.height>100);assert.equal(layout.body,0);
   assert.equal(await page.locator('#mic-label').isVisible(),false);assert.equal(await page.locator('#form button[type=submit]').innerText(),'');
   const compact=await page.evaluate(()=>{const f=document.getElementById('form'),p=document.getElementById('prompt'),d=f.parentElement,m=document.getElementById('messages'),a=f.querySelector('#abq-mic'),s=f.querySelector('[type=submit]');return {dock:getComputedStyle(d).position,form:f.getBoundingClientRect().height,prompt:p.getBoundingClientRect().height,pad:parseFloat(getComputedStyle(m).marginBottom),dockHeight:d.getBoundingClientRect().height,rows:[a.offsetTop,s.offsetTop,p.offsetTop]}});assert.equal(compact.dock,'absolute');assert.ok(compact.form<=60&&compact.prompt<=45);assert.ok(compact.pad>=compact.dockHeight+8);assert.ok(Math.max(...compact.rows)-Math.min(...compact.rows)<=5);
   await page.locator('#prompt').fill('سؤال طويل للتجربة '.repeat(24));await page.waitForFunction(()=>document.getElementById('prompt').getBoundingClientRect().height>45);assert.ok(await page.locator('#prompt').evaluate(p=>p.getBoundingClientRect().height<=100));
   await page.locator('#prompt').fill('');await page.waitForFunction(()=>document.getElementById('prompt').getBoundingClientRect().height<=45);
   await page.evaluate(()=>{const m=document.getElementById('messages');m.scrollTop=m.scrollHeight});const overlap=await page.evaluate(()=>{const m=document.getElementById('messages'),last=m.lastElementChild,d=document.querySelector('.composer-dock');return last.getBoundingClientRect().bottom>d.getBoundingClientRect().top+1});assert.equal(overlap,false);
   await page.locator('#prompt').focus();
   await page.setViewportSize({width:390,height:430});
   await page.waitForFunction(()=>document.documentElement.classList.contains('abq-keyboard'));
   const keyboard=await page.evaluate(()=>{const a=document.querySelector('.avatar-figure'),stage=document.getElementById('avatar-stage'),m=document.getElementById('messages'),d=document.querySelector('.composer-dock');return {avatar:a.getBoundingClientRect().height,stage:stage.getBoundingClientRect().height,messages:m.clientHeight,pad:parseFloat(getComputedStyle(m).paddingBottom),dock:d.getBoundingClientRect().bottom,viewport:window.visualViewport?.height||window.innerHeight,nav:getComputedStyle(document.getElementById('services')).display,status:document.getElementById('avatar-state').getBoundingClientRect().height}});
   assert.ok(keyboard.avatar>=72&&keyboard.avatar<=112);assert.ok(keyboard.stage<=130);assert.equal(keyboard.nav,'none');assert.ok(keyboard.messages>75);assert.ok(keyboard.dock<=keyboard.viewport);assert.ok(keyboard.status>0);
   // No message viewport may extend behind the floating input, at any scroll position.
   const clear=()=>page.evaluate(()=>{const m=document.getElementById('messages'),d=document.querySelector('.composer-dock');return m.getBoundingClientRect().bottom<=d.getBoundingClientRect().top-2});
   assert.ok(await clear());await page.evaluate(()=>{const m=document.getElementById('messages');m.scrollTop=0});assert.ok(await clear());
   await page.locator('#prompt').fill('سؤال طويل للتجربة '.repeat(24));await page.waitForFunction(()=>document.getElementById('prompt').getBoundingClientRect().height>45);assert.ok(await clear());
   await page.locator('#prompt').fill('');await page.waitForFunction(()=>document.getElementById('prompt').getBoundingClientRect().height<=45);assert.ok(await clear());
   console.log('PASS_CLEAR_ANSWER_VIEWPORT: composer never overlays visible message viewport, including keyboard and multi-line input.');
   await page.evaluate(()=>{document.getElementById('prompt').blur()});await page.setViewportSize({width:390,height:844});
   await page.waitForFunction(()=>!document.documentElement.classList.contains('abq-keyboard'));assert.ok(await page.locator('#services').isVisible());assert.ok(await page.locator('.avatar-figure').evaluate(a=>a.getBoundingClientRect().height>112));
   console.log('PASS_RESPONSIVE_KEYBOARD: visible avatar and status, hidden service tiles, floating composer and restored layout at simulated keyboard viewport.');
   console.log('PASS_FLOATING_COMPOSER: compact single row, expansion and contraction, reserved answer space.');
   console.log('PASS_FIXED_INTERFACE: independent chat scrolling, six answer actions, session rating, concise identity; mocked API.');
  }
  assert.deepEqual(errors,[]);
  console.log(brainReview?'PASS_BRAIN_UI: direct chat, identity, future question, secondary selection, primary explanation, web result; mocked provider.':'PASS_SEMANTIC_UI: age context, local source route, topic switch, no unrelated fallback; mocked model.');
  await browser.close();process.exit(0);
 }
 if(contextReview){
  await ask('من هو مؤسس فيسبوك؟',/مارك زوكربيرغ/);
  await ask('متى ولد؟',/1984/);
  await ask('اشرح لي ذلك باللهجة التونسية',/بالتونسي/);
  assert.equal(calls.length,4);
  assert.deepEqual(errors,[]);
  console.log('PASS_CONTEXT_UI: browser preserves context on retry and style follow-up; mocked responses only.');
  await browser.close();process.exit(0);
 }
 await ask('السلام عليكم',/وعليكم السلام/,true);
 await ask('من انت',/عبقري AI/,true);
 assert.doesNotMatch(await page.locator('#messages .assistant').last().innerText(),/بشير|خارجي/);
 await ask('كم يوجد من آية في القرآن الكريم',/6236/,true);
 await ask('عدد آيات سورة الفرقان',/77/,true);
 await ask('كم عدد آياتها',/77/,true);
 await ask('حديث عن الصبر',/متن الحديث/,true);

 if(withTafsir){
  const source=JSON.parse(fs.readFileSync('tafsir-review/tafsir.json','utf8'));
  const chapter=s=>source.records.filter(r=>Number(r.sura)===s);
  const last=()=>page.locator('#messages .assistant').last();
  async function compare(s,limit){
   const expected=chapter(s).slice(0,limit);
   const actual=await last().locator('section').evaluateAll(nodes=>nodes.map(n=>({label:n.querySelector('strong').textContent,text:n.querySelector('p').textContent,footnotes:n.querySelectorAll('p')[1]?.textContent||''})));
   assert.deepEqual(actual,expected.map(r=>({label:'تفسير الآية '+r.aya,text:r.translation,footnotes:r.footnotes})));
  }
  await ask('تفسير سورة الفرقان',/التفسير الميسر/,true);
  await compare(25,12);
  assert.match(await last().innerText(),/1\.0\.0/);
  const more=last().getByRole('button',{name:/عرض المزيد/});
  const before=calls.length;
  for(let step=0;step<6;step++){await more.click();await compare(25,Math.min(24+12*step,77))}
  assert.equal(await more.isVisible(),false,'Pagination must stop after the last verse');
  assert.equal(calls.length,before);
  await compare(25,77);
  await ask('حدثني عن سورة الكهف',/110/,true);
  await compare(18,12);
  await ask('تفسير هذه السورة',/سورة الكهف/,true);
  await compare(18,12);
  await ask('تفسير الآية 1 من سورة الفاتحة',/تفسير الآية 1/,true);
  await compare(1,1);
  await ask('تفسير آية 999 من سورة الفرقان',/حدد اسم السورة/,true);
  assert.equal(await last().locator('section').count(),0);
  await ask('شرح سورة الناس',/التفسير الميسر/,true);
  await compare(114,6);
  await ask('اريد اهم ما جاء في سوره الكهف',/أبرز موضوعات سورة الكهف/,true);
  for(const topic of ['أصحاب الكهف','صاحب الجنتين','موسى والعبد الصالح','ذو القرنين'])assert.ok((await last().innerText()).includes(topic),topic);
  const section=last().locator('section').filter({hasText:'أصحاب الكهف'});
  await section.locator('summary').click();
  await section.locator('details strong').first().waitFor();
  const expected=chapter(18).slice(8,26);
  const actual=await section.locator('details p').allTextContents();
  assert.deepEqual(actual,expected.flatMap(r=>r.footnotes?[r.translation,r.footnotes]:[r.translation]));
  await ask('ما هي موضوعاتها',/أبرز موضوعات سورة الكهف/,true);
  await ask('ملخص سورة البقرة',/الصيام/,true);
  await ask('أهم ما جاء في سورة الفرقان',/صفات عباد الرحمن/,true);
  await ask('ملخص سورة آل عمران',/لم يُستكمل الفهرس الموضوعي/,true);
  await ask('ما هي اهم الايات في القران الكريم',/آية الكرسي/,true);
  assert.ok((await last().innerText()).includes('255'));
  assert.ok(await last().locator('a[href*="hadith/"]').count());
  await ask('ما اعظم سورة في القرآن الكريم',/سورة الفاتحة/,true);
  await ask('ماذا يقول القرآن عن الصبر',/مواد مرتبطة بسؤالك/,true);
  assert.ok(await last().locator('a[href*="arabic_moyassar"]').count());
  await ask('ما هي الآيات التي تتحدث عن بر الوالدين',/مواد مرتبطة بسؤالك/,true);
  await ask('ما هي الآيات التي تتحدث عن الرزق',/مواد مرتبطة بسؤالك/,true);
  await ask('أفضل آيات عن الصبر',/مواد مرتبطة بسؤالك/,true);
  assert.doesNotMatch(await last().innerText(),/ورد بيان فضلها في الحديث أدناه/);
  console.log('EVIDENCE_UI_PASS: exact user question with hadith evidence, unseen topics, and no external calls.');
  console.log('TOPIC_UI_PASS: exact user request, four stories, source excerpts, context, supported and pending topics.');
  console.log('TAFSIR_UI_VERBATIM_PASS: complete pagination, contextual lookup, source attribution, invalid reference, no API call');
 }

 if(localOnly){
  // Verify actual Quran font and verbatim first verse, not only numeric facts.
  const source=await page.locator('#quran-review-data').textContent();
  const verse=JSON.parse(source).verses.find(v=>v[0]===1&&v[1]===1)[2];
  await page.locator('#prompt').fill('سورة الفاتحة الآية 1');
  const beforeQuran=calls.length;
  await page.locator('#form button[type=submit]').click();
  await page.waitForFunction(()=>!document.querySelector('#messages .assistant:last-child')?.textContent.includes('جارٍ التحقق'));
  const quranBox=page.locator('#messages .assistant').last();
  assert.equal(await quranBox.locator('p').first().textContent(),verse);
  assert.equal(calls.length,beforeQuran);
  assert.equal(await quranBox.getByRole('button',{name:'استمع إلى هذه الإجابة'}).count(),0);
  uiChecks.push('verbatim Quran and loaded font');
  // Layout at representative phone/tablet dimensions, buttons and input limits.
  for(const size of [{width:360,height:740},{width:390,height:844},{width:800,height:1280},{width:1280,height:800}]){
   await page.setViewportSize(size);
   await page.evaluate(()=>showView('chatbox'));
   assert.ok(await page.locator('#prompt').isVisible());
   assert.ok(await page.locator('#form button[type=submit]').isVisible());
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'horizontal overflow '+size.width);
   for(const kind of ['translation','study','writing']){
    await page.evaluate(id=>showView(id),kind);
    assert.equal(await page.locator('#'+kind+'-text').getAttribute('maxlength'),'1000');
    assert.ok(await page.locator('#'+kind+' .primary').isVisible());
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'tool overflow '+kind+' '+size.width);
   }
   uiChecks.push('layout '+size.width+'x'+size.height);
  }
  await page.evaluate(()=>showView('chatbox'));
  await page.locator('#prompt').fill('ما هي الذرة في العلوم');
  await page.locator('#form button[type=submit]').click();
  await page.waitForFunction(()=>!document.querySelector('#form button[type=submit]').disabled);
  assert.match(await page.locator('#messages .assistant').last().innerText(),/بلغت الخدمة حد الاستخدام مؤقتًا/);
  assert.equal(calls.length,1);
  await ask('تفسير سورة الإخلاص',/التفسير الميسر/,true);
  assert.deepEqual(errors,[]);
  console.log('LOCAL_UI_SUMMARY',JSON.stringify({checked,simulatedRateLimit:1,realRequests:0,errors:errors.length,uiChecks}));
  await browser.close();process.exit(0);
 }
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
