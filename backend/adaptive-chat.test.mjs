import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const code=fs.readFileSync(new URL('./adaptive-chat.js',import.meta.url),'utf8');
class Element{
 constructor(tag='div'){this.tag=tag;this.children=[];this.attributes={};this.hidden=false;this.dataset={};this.events={};this.scrollHeight=800;this.clientHeight=300;this.scrollTop=500;this.top=0;this.bottom=300;const classes=new Set();this.classList={contains:k=>classes.has(k),add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,on)=>{if(on)classes.add(k);else classes.delete(k)}}}
 append(...xs){this.children.push(...xs)}
 setAttribute(k,v){this.attributes[k]=String(v)}
 getAttribute(k){return this.attributes[k]??null}
 querySelector(q){return this.children.find(e=>'.'+e.className===q)||null}
 addEventListener(k,f){this.events[k]=f}
 click(){this.events.click?.()}
 getBoundingClientRect(){return {top:this.top,bottom:this.bottom}}
}
const chat=new Element(),stage=new Element(),messages=new Element(),elements={'chatbox':chat,'avatar-stage':stage,'messages':messages};
stage.dataset.state='thinking';
let notify;
const sandbox={document:{getElementById:id=>elements[id],createElement:t=>new Element(t),createElementNS:(ns,t)=>new Element(t)},MutationObserver:class{constructor(cb){notify=cb}observe(){}},requestAnimationFrame:cb=>cb()};
vm.runInNewContext(code,sandbox);
const button=stage.children[0],isCompact=()=>chat.classList.contains('abq-adaptive-compact');
assert.equal(button.hidden,true);assert.equal(isCompact(),false);
chat.classList.add('has-conversation');notify();
assert.equal(isCompact(),true);assert.equal(button.hidden,false);assert.equal(button.getAttribute('aria-expanded'),'false');assert.equal(button.getAttribute('aria-label'),'تكبير شخصية عبقري');
button.click();notify();assert.equal(isCompact(),false);assert.equal(button.getAttribute('aria-expanded'),'true');
chat.classList.add('another-state');notify();assert.equal(isCompact(),false,'unrelated mutations must not reset manual expansion');
button.click();notify();assert.equal(isCompact(),true);
button.click();notify();assert.equal(isCompact(),false);
chat.classList.remove('has-conversation');notify();assert.equal(isCompact(),false);assert.equal(button.hidden,true);
chat.classList.add('has-conversation');notify();assert.equal(isCompact(),true,'new conversations reset the manual expansion preference');
assert.equal(stage.dataset.state,'thinking','existing avatar state must not change');
vm.runInNewContext(code,sandbox);assert.equal(stage.children.length,1,'no duplicate controls');
console.log('PASS adaptive chat state: initial, automatic compact, accessible toggle, new chat reset, existing pose and duplicate initialization.');
