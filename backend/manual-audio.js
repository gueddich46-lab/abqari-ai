// General-answer speech only. Display text is never modified.
function cleanSpeechText(value){
 return String(value??'')
  .replace(/!\[([^\]]*)\]\([^)\n]*\)/g,' ')
  .replace(/\[([^\]]+)\]\([^)\n]*\)/g,'$1')
  .replace(/https?:\/\/[^\s]+/gi,' ')
  .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\uFE0E\uFE0F\u200D\u20E3]/gu,' ')
  .replace(/^[ \t]*(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+)/gm,'')
  .replace(/[*#\x60_~|•▪◆◦✓✔✗✘★☆→←►]+/g,' ')
  .replace(/(?<!\p{Nd})[.,٫٬]|[.,٫٬](?!\p{Nd})/gu,' ')
  .replace(/[!?؟؛;،:…]+/g,' ')
  .replace(/[\[\]{}«»“”"()]+/g,' ')
  .replace(/\s+/g,' ').trim();
}
function attachReadButton(target,text){
 if(religiousContent(text)||!cleanSpeechText(text))return;
 const b=document.createElement('button');
 b.type='button';b.className='reply-listen';
 b.setAttribute('aria-label','استمع إلى هذه الإجابة');
 b.innerHTML='<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H3v6h3l5 4V5zM15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/></svg>';
 const label=document.createElement('span');label.textContent='استمع';b.append(label);
 b.addEventListener('click',()=>{if(!busy&&!listening)speakReply(text)});
 target.append(b);
}

// AM6's own Arabic frontend needs the original sentence punctuation and line boundaries.
// Remove presentation-only markup, but never remove Arabic punctuation or diacritics.
function cleanAm6SpeechText(value){
 return String(value??'')
  .replace(/!\[([^\]]*)\]\([^\n)]*\)/g,' ')
  .replace(/\[([^\]]+)\]\([^\n)]*\)/g,'$1')
  .replace(/https?:\/\/[^\s]+/gi,' ')
  .replace(/[\p{Extended_Pictographic}\p{Regional_Indicator}\p{Emoji_Modifier}\uFE0E\uFE0F\u200D\u20E3]/gu,' ')
  .replace(/^[ \t]*(?:#{1,6}[ \t]+|[-*+][ \t]+|\d+[.)][ \t]+)/gm,'')
  .replace(/[*#\x60_~|•▪◆◦✓✔✗✘★☆→←►]+/g,' ')
  .replace(/(^|[^\p{L}\p{M}])(طوّ?ره)(?=\s+بشير(?:\s+قديش)?(?:$|[^\p{L}\p{M}]))/gu,'$1طَوَّرَهُ')
  .trim();
}
