// Optional private voice preview. Not enabled in the deployed chat worker.
// Configure a separate voice token, GROQ_API_KEY and a rate limiting binding before use.
const ORIGIN='https://gueddich46-lab.github.io';
const VOICES=new Set(['fahad','sultan','abdullah']);
const HEADERS={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Cache-Control':'no-store','Vary':'Origin'};
function json(error,status){return new Response(JSON.stringify({error}),{status,headers:{...HEADERS,'Content-Type':'application/json; charset=utf-8'}})}
export async function handleVoice(request,env,isProtected,upstream=fetch){
 if(request.headers.get('Origin')!==ORIGIN)return json('Forbidden origin',403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers:HEADERS});
 if(request.method!=='POST')return json('Method not allowed',405);
 if(env.VOICE_ENABLED!=='true'||!env.GROQ_API_KEY||!env.VOICE_TEST_TOKEN||!env.VOICE_LIMITER||typeof isProtected!=='function')return json('خدمة الصوت غير مفعلة.',503);
 if(request.headers.get('Authorization')!=='Bearer '+env.VOICE_TEST_TOKEN)return json('Unauthorized',401);
 const len=Number(request.headers.get('content-length')||0);if(len>4096)return json('Request too large',413);
 let data;try{const raw=await request.text();if(raw.length>4096)return json('Request too large',413);data=JSON.parse(raw)}catch{return json('Invalid JSON',400)}
 const input=typeof data?.text==='string'?data.text.trim():'',voice=data?.voice||'fahad';
 if(!input||Array.from(input).length>200||!VOICES.has(voice))return json('Invalid voice or text length',400);
 if(isProtected(input))return json('النص الديني غير متاح للقراءة الاصطناعية.',422);
 try{
  const limit=await env.VOICE_LIMITER.limit({key:'private-voice-preview'});
  if(!limit.success)return json('بلغت الحد المؤقت لخدمة الصوت.',429);
  const res=await upstream('https://api.groq.com/openai/v1/audio/speech',{method:'POST',headers:{Authorization:'Bearer '+env.GROQ_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({model:'canopylabs/orpheus-arabic-saudi',voice,input,response_format:'wav'}),signal:AbortSignal.timeout(30000)});
  if(!res.ok)return json('تعذر توليد الصوت.',res.status===429?429:502);
  const audio=await res.arrayBuffer();if(audio.byteLength<44||audio.byteLength>10000000)return json('Invalid audio',502);
  const bytes=new Uint8Array(audio);if(String.fromCharCode(...bytes.slice(0,4))!=='RIFF'||String.fromCharCode(...bytes.slice(8,12))!=='WAVE')return json('Invalid audio',502);
  return new Response(audio,{headers:{...HEADERS,'Content-Type':'audio/wav','X-Content-Type-Options':'nosniff'}});
 }catch{return json('تعذر الاتصال بخدمة الصوت.',502)}
}
