import {handleSemanticIntent} from './semantic-intent-worker.js';
const ORIGIN='https://gueddich46-lab.github.io';
const headers={'Access-Control-Allow-Origin':ORIGIN,'Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 const configured=env.INTENT_ENABLED==='true'&&!!env.GROQ_API_KEY&&typeof env.INTENT_TOKEN==='string'&&env.INTENT_TOKEN.length>=24&&!!env.INTENT_LIMITER;
 if(request.method==='GET'&&path==='/health')return reply({service:'abqari-intent-preview',configured,version:'5.0-preview'});
 if(request.headers.get('Origin')!==ORIGIN)return reply({error:'Forbidden origin'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST'||path!=='/intent')return reply({error:'Not found'},404);
 if(!configured)return reply({error:'Intent preview disabled'},503);
 if(request.headers.get('Authorization')!=='Bearer '+env.INTENT_TOKEN)return reply({error:'Unauthorized'},401);
 return handleSemanticIntent(request,env,reply);
}};
