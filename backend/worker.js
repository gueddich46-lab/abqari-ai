import {handleRag} from './ai-memory-rag-worker.js';
import {handleSemanticIntent} from './semantic-intent-worker.js';
// Abqari AI — Cloudflare Worker proxy for Groq. Keep GROQ_API_KEY as a secret.
// Redeploy the Groq proxy from GitHub to synchronize Cloudflare with the current source.
const ORIGIN='https://gueddich46-lab.github.io';
const headers={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type','Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'};
function reply(body,status=200){return new Response(JSON.stringify(body),{status,headers})}

const RELIGIOUS_HOLD='حرصًا على سلامة القرآن الكريم والسنة النبوية، تم إيقاف الإجابات الدينية مؤقتًا إلى حين اعتماد مصادر موثقة ومراجعة النصوص. يرجى الرجوع إلى المصحف المعتمد وأهل الاختصاص.';
function religiousContent(value){
 const t=String(value||'').normalize('NFKC').replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640\u200b-\u200f]/g,'').replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي');
 return /قران|مصحف|سور[هة]|ا[يى][هة]|ايات|حديث|احاديث|السنه|السنة|النبي|النبوي|رسول الله|قال الله|قال تعالي|سبحانه|صلي الله|ﷺ|﴿|﴾|الرحمن الرحيم|الله|الاسلام|اسلامي|مسلم|شرعي|الشريع|فتوي|فتاو|افتاء|حلال|حرام|فقه|عقيد|تفسير|تجويد|تلاو|قراء[هة]|رواي[هة]|حفص|ورش|قالون|نافع|عاصم|صلا[هة]|صيام|زكا[هة]|حج|عمر[هة]|عباد[هة]|وضوء|رمضان|اذان|دعاء|اذكار|استغفار|الصحاب|البخاري|الترمذي|ابن ماجه|ابو داود|النسائي|المالكي|الشافعي|الحنفي|الحنبلي|الجن[هة]|القيامة|الايمان|التوحيد|الانبياء|المسيح|اليهود|التورا[هة]|الانجيل|qur.?an|koran|hadith|hadeeth|islam|muslim|prophet|fatwa|sharia|halal|haram|tafsir|tajwid|religio|coran|proph[eè]te|dieu|bible|scripture/i.test(t);
}

export default {async fetch(request,env){
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(request.method!=='POST')return reply({error:'Method not allowed'},405);
  if(request.headers.get('Origin')!==ORIGIN)return reply({error:'Forbidden origin'},403);
  if(new URL(request.url).pathname==='/intent')return handleSemanticIntent(request,env,reply);
  if(new URL(request.url).pathname==='/memory-rag')return handleRag(request,env,reply);
  if(Number(request.headers.get('content-length')||0)>12000)return reply({error:'Message too large'},413);
  if(!env.GROQ_API_KEY)return reply({error:'مفتاح Groq غير مضبوط في Cloudflare.'},503);
  let data;try{data=await request.json()}catch{return reply({error:'Invalid JSON'},400)}
  const message=typeof data.message==='string'?data.message.trim():'';
  if(!message||message.length>2000)return reply({error:'Message must be 1–2000 characters'},400);
  const recent=Array.isArray(data.history)?data.history.slice(-10):[];
  if(religiousContent(message)||recent.some(x=>religiousContent(x?.content)))return reply({reply:RELIGIOUS_HOLD});
  const messages=[{role:'system',content:"You are Abqari AI, a helpful Arabic-first assistant. Do not provide religious quotations, religious claims, rulings, verses, recitations or hadith in any language while the verified-source religious module is disabled. This applies to translation, study and writing, and to indirect requests. If religious content is requested or would be included, respond only with the temporary religious-content hold notice. The hold notice is: حرصًا على سلامة القرآن الكريم والسنة النبوية، تم إيقاف الإجابات الدينية مؤقتًا إلى حين اعتماد مصادر موثقة ومراجعة النصوص."}];
  for(const x of recent){if(x&&['user','assistant'].includes(x.role)&&typeof x.content==='string'&&x.content.trim())messages.push({role:x.role,content:x.content.slice(0,2000)})}
  messages.push({role:'user',content:message});
  try{
    // Discover accessible chat models for this API key instead of assuming a fixed model ID.
    const modelsResponse=await fetch('https://api.groq.com/openai/v1/models',{
      headers:{'Authorization':'Bearer '+env.GROQ_API_KEY},
      signal:AbortSignal.timeout(10000)
    });
    if(!modelsResponse.ok){
      console.error('Groq model discovery failed',modelsResponse.status);
      return reply({error:'تعذّر جلب نماذج Groq المتاحة للمفتاح. (Groq '+modelsResponse.status+')'},502);
    }
    const catalog=await modelsResponse.json();
    const available=(Array.isArray(catalog.data)?catalog.data:[]).map(x=>x.id).filter(x=>typeof x==='string');
    const preferences=['llama-3.3-70b-versatile','llama-3.1-8b-instant','openai/gpt-oss-120b','openai/gpt-oss-20b'];
    const model=preferences.find(id=>available.includes(id)) || available.find(id=>/llama|gpt-oss|qwen/i.test(id) && !/guard|safety|whisper|tts|playai|vision|embedding/i.test(id));
    if(!model)return reply({error:'لا توجد نماذج محادثة متاحة لهذا المفتاح في Groq.'},502);
    const upstream=await fetch('https://api.groq.com/openai/v1/chat/completions',{
      method:'POST',headers:{'Authorization':'Bearer '+env.GROQ_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({model,messages,temperature:0.65,max_completion_tokens:1000}),
      signal:AbortSignal.timeout(25000)
    });
    if(!upstream.ok){
      let detail={};try{detail=await upstream.json()}catch{}
      const raw=String(detail.error?.message||'');
      let reason=upstream.status===401?'مفتاح Groq غير صالح.':upstream.status===429?'تم بلوغ حد استخدام Groq مؤقتًا.':upstream.status===404?'تعذّر العثور على النموذج أو المسار لدى Groq.':'تعذّر الحصول على إجابة من Groq.';
      console.error('Groq upstream status',upstream.status,raw.replace(/gsk_[A-Za-z0-9_-]+/g,'[hidden]').slice(0,160));
      const safeDetail=raw.replace(/gsk_[A-Za-z0-9_-]+/g,'[hidden]').replace(/Bearer\s+\S+/gi,'Bearer [hidden]').slice(0,350);
      return reply({error:reason+' (Groq '+upstream.status+')'+(safeDetail?' — '+safeDetail:'')},upstream.status===429?429:502);
    }
    const result=await upstream.json();
    const answer=result.choices?.[0]?.message?.content;
    return typeof answer==='string'&&answer.trim()?reply({reply:religiousContent(answer)?RELIGIOUS_HOLD:answer.trim()}):reply({error:'لم تصل إجابة من Groq.'},502);
  }catch(e){console.error('Groq request failed',String(e).slice(0,100));return reply({error:'تعذّر الاتصال بخدمة Groq. حاول مجددًا.'},502)}
}};
