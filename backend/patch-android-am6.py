"""Add the AM6 bridge to the exact generated 8.3 interface; no network TTS fallback."""
from pathlib import Path
import re
p=Path('android-review/app/src/main/assets/index.html')
s=p.read_text(encoding='utf-8')
def once(old,new):
    global s
    assert s.count(old)==1,old[:100]
    s=s.replace(old,new,1)
def line(name,body):
    global s
    s,n=re.subn(r'(?m)^function '+name+r'\([^\n]*$',lambda _:body,s)
    assert n==1,(name,n)
line('speakReply',"""function speakReply(text){if(religiousContent(text))return;const clean=cleanAm6SpeechText(text);if(!clean)return;lastReply=text;replay.disabled=false;cancelSpeech();const token=++speechToken;if(!window.AbqariAM6){audioStatus.textContent='محرك AM6 متاح في تطبيق أندرويد فقط.';return}audioStatus.textContent='يجري تجهيز الصوت محليًا…';stopVoice.disabled=false;try{window.AbqariAM6.speak(clean,token)}catch(e){stopVoice.disabled=true;audioStatus.textContent='تعذر تشغيل AM6.'}}
window.abqAm6State=function(token,state,detail){if(token!==speechToken)return;if(state==='loading'){audioStatus.textContent='يجري تجهيز الصوت محليًا…';return}if(state==='playing'){speaking=true;audioStatus.textContent='';refreshAvatar();return}speaking=false;stopVoice.disabled=true;audioStatus.textContent=state==='error'?detail:'';refreshAvatar()};""")
once('function cancelSpeech(){++speechToken;','function cancelSpeech(){++speechToken;if(window.AbqariAM6)window.AbqariAM6.stop();')
line('loadVoiceChoices',"function loadVoiceChoices(){voiceChoice.replaceChildren(new Option('AM6 — العربية الفصحى (دون إنترنت)','am6'));voiceChoice.value='am6';voiceChoice.disabled=true}")
once("if(window.speechSynthesis){loadVoiceChoices();if(window.speechSynthesis.addEventListener)window.speechSynthesis.addEventListener('voiceschanged',loadVoiceChoices)}","loadVoiceChoices();")
once("const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;","let abqMicSerial=0,abqNativeMic=null;\nclass AbqAndroidRecognition{\n start(){if(abqNativeMic)throw Error('Microphone busy');this.token=++abqMicSerial;abqNativeMic=this;try{window.AbqariAM6.startMic(this.token)}catch(e){abqNativeMic=null;throw e}}\n stop(){if(abqNativeMic===this)window.AbqariAM6.stopMic(this.token)}\n}\nwindow.abqMicEvent=function(token,state,detail){const rec=abqNativeMic;if(!rec||rec.token!==token)return;if(state==='start'){rec.onstart?.();return}if(state==='result'){rec.onresult?.({results:[[{transcript:detail}]]});return}if(state==='error'){rec.onerror?.({error:detail});audioStatus.textContent=detail;return}if(state==='end'){abqNativeMic=null;rec.onend?.()}};\nconst Recognition=window.AbqariAM6&&typeof window.AbqariAM6.startMic==='function'?AbqAndroidRecognition:(window.SpeechRecognition||window.webkitSpeechRecognition);")
s=s.replace('الصوت التلقائي يفضل الأصوات الرجالية المتاحة. اختر صوتًا وجربه قبل اعتماده.','محرك AM6 المحلي — لا يحتاج إلى اتصال بالإنترنت.')
s=s.replace('8.3-android-display-review','9.0.0-android-official').replace('عبقري AI 8.3 — المحرك المتعدد','عبقري AI 9.0.0 — AM6')
assert 'AbqariAM6.speak(clean,token)' in s and 'function cleanAm6SpeechText' in s and 'function attachReadButton' in s
p.write_text(s,encoding='utf-8')
print('PASS: AM6 bridge wired to existing manual read and stop controls')

