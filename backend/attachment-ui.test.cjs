const assert=require('node:assert/strict');
const fs=require('node:fs');
const {chromium}=require('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,...(process.env.ABQ_CHROMIUM?{executablePath:process.env.ABQ_CHROMIUM,args:['--no-sandbox']}:{})});
 try{
  const page=await browser.newPage({viewport:{width:360,height:760},isMobile:true,deviceScaleFactor:2,hasTouch:true});
  await page.setContent('<html class="abq-fixed"><head><style>.compose{display:grid;grid-template-columns:40px 1fr 40px}.compose textarea{grid-column:2;grid-row:1}.compose button[type=submit]{grid-column:3;grid-row:1}.compose #mic{grid-column:1;grid-row:1}</style></head><body><section id="chatbox"><div id="messages"></div><form class="compose"><button id="mic" type="button">Mic</button><textarea></textarea><button type="submit">Send</button></form></section></body></html>');
  await page.addStyleTag({content:fs.readFileSync(__dirname+'/attachment-ui.css','utf8')});
  await page.addScriptTag({content:`
   let busy=false,ragChecking=false,recognition=null,lastReply='',lastLocal=false,lastSurah=null,lastQuestion='';
   const Recognition=true,form=document.querySelector('form'),send=form.querySelector('[type=submit]'),mic=form.querySelector('#mic'),input=form.querySelector('textarea'),chatPanel=document.querySelector('#chatbox'),replay=document.createElement('button'),history=[],INTENT_PREVIEW_ENDPOINT='https://example.invalid/public';
   function refreshAvatar(){}function cancelSpeech(){}function attachReadButton(){}
   function bubble(text,role){const d=document.createElement('div');d.dataset.role=role;d.textContent=text;document.querySelector('#messages').append(d);return d}
   function appendReadableAnswer(box,text){box.textContent=text}
   window.requests=[];window.saved=history;window.fileFixture={name:'sample.txt',kind:'text',text:'وثيقة خاصة للاختبار'};
   window.AbqariAttachments={pick(token){setTimeout(()=>{window.abqAttachmentEvent(token,'loading','');window.abqAttachmentEvent(token,'begin','');window.abqAttachmentEvent(token,'part',JSON.stringify(window.fileFixture));window.abqAttachmentEvent(token,'ready','')},20)}};
   async function semanticPreviewFetch(url,options){window.requests.push({url,body:JSON.parse(options.body)});return {ok:true,json:async()=>({answer:'تم تحليل الملف.'})}}
  `+fs.readFileSync(__dirname+'/attachment-ui.js','utf8')});
  const attach=page.locator('#abq-attach'),dialog=page.locator('#abq-attachment-dialog');
  await attach.click();await dialog.locator('[data-pick]').click();
  await dialog.locator('[data-name]').waitFor({state:'visible'});
  assert.equal(await dialog.locator('[data-name]').textContent(),'sample.txt');
  assert.equal(await page.evaluate(()=>window.requests.length),0,'no upload merely by selection');
  await dialog.locator('[data-close]').click();assert.equal(await page.evaluate(()=>window.requests.length),0,'no upload on dismiss');
  await attach.click();assert.equal(await dialog.locator('[data-send]').isDisabled(),true,'closing clears prior attachment');
  await dialog.locator('[data-pick]').click();await dialog.locator('[data-preview]').waitFor();
  await dialog.locator('[data-question]').fill('لخص الملف');
  await dialog.locator('[data-send]').click();
  await page.getByText('تم تحليل الملف.').waitFor();
  const data=await page.evaluate(()=>({requests:window.requests,saved:window.saved}));
  assert.equal(data.requests.length,1);assert.deepEqual(data.requests[0].body,{kind:'text',text:'وثيقة خاصة للاختبار',question:'لخص الملف'});
  assert.equal(data.saved.length,2);assert.ok(!JSON.stringify(data.saved).includes('وثيقة خاصة للاختبار'),'file content is not stored in chat');
  assert.equal(await dialog.count(),1);
  console.log('PASS mobile attachment dialog: selection, preview, consent, cancellation, explicit send, answer, history without document bytes.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
