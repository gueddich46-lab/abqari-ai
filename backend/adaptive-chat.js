/* Android-only display state. No data, model, audio or networking changes. */
(()=>{
 'use strict';
 const chat=document.getElementById('chatbox');
 const stage=document.getElementById('avatar-stage');
 const messages=document.getElementById('messages');
 if(!chat||!stage||!messages||stage.querySelector('.abq-avatar-toggle'))return;

 const toggle=document.createElement('button');
 toggle.type='button';
 toggle.className='abq-avatar-toggle';
 toggle.setAttribute('aria-controls','avatar-figure');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 24 24');
 svg.setAttribute('fill','none');
 svg.setAttribute('stroke','currentColor');
 svg.setAttribute('stroke-width','1.8');
 svg.setAttribute('stroke-linecap','round');
 svg.setAttribute('stroke-linejoin','round');
 svg.setAttribute('aria-hidden','true');
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 svg.append(path);toggle.append(svg);stage.append(toggle);

 let keepExpanded=false;
 function sync(){
  const active=chat.classList.contains('has-conversation');
  // Reset a user's expanded preference only when the conversation is cleared.
  if(!active)keepExpanded=false;
  const compact=active&&!keepExpanded;
  chat.classList.toggle('abq-adaptive-compact',compact);
  toggle.hidden=!active;
  toggle.setAttribute('aria-expanded',String(!compact));
  const label=compact?'تكبير شخصية عبقري':'تصغير شخصية عبقري';
  toggle.setAttribute('aria-label',label);toggle.title=label;
  path.setAttribute('d',compact?'M8 4H4v4m12-4h4v4M4 16v4h4m12-4v4h-4':'M4 8h4V4m12 4h-4V4M8 20v-4H4m12 4v-4h4');
 }
 // Preserve reading position for manual expansion/collapse. Automatic state
 // changes leave the existing answer-scrolling behavior untouched.
 toggle.addEventListener('click',()=>{
  if(!chat.classList.contains('has-conversation'))return;
  const rect=messages.getBoundingClientRect();
  const nearEnd=messages.scrollHeight-messages.clientHeight-messages.scrollTop<24;
  const anchor=[...messages.children].find(el=>el.getBoundingClientRect().bottom>rect.top);
  const previousOffset=anchor?anchor.getBoundingClientRect().top-rect.top:0;
  keepExpanded=!keepExpanded;sync();
  requestAnimationFrame(()=>{
   if(nearEnd){messages.scrollTop=messages.scrollHeight;return}
   if(anchor?.isConnected){
    const nextOffset=anchor.getBoundingClientRect().top-messages.getBoundingClientRect().top;
    messages.scrollTop+=nextOffset-previousOffset;
   }
  });
 });
 // Only inspect the existing chat-state class. The observer may see one
 // additional mutation from our own class toggle, so skip unchanged states.
 let lastActive=null;
 const syncActive=()=>{
  const active=chat.classList.contains('has-conversation');
  if(active===lastActive)return;
  lastActive=active;sync();
 };
 new MutationObserver(syncActive).observe(chat,{attributes:true,attributeFilter:['class']});
 syncActive();
})();
