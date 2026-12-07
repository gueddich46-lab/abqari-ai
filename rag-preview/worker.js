import {handleRag} from '../backend/ai-memory-rag-worker.js';

// Isolated, authenticated preview. Existing chat server is not changed.
const origin='https://gueddich46-lab.github.io';
const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin'};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(request.method==='GET'&&path==='/health')return reply({service:'abqari-memory-review',version:'1.3',configured:!!(env.RAG_ENABLED==='true'&&env.GROQ_API_KEY&&env.RAG_PREVIEW_TOKEN&&env.RAG_LIMITER)});
 if(request.headers.get('Origin')!==origin)return reply({error:'Forbidden origin'},403);
 if(path!=='/memory-rag')return reply({error:'Not found'},404);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return reply({error:'Method not allowed'},405);
 if(!env.RAG_PREVIEW_TOKEN||env.RAG_PREVIEW_TOKEN.length<24)return reply({error:'Private preview disabled'},503);
 if(request.headers.get('Authorization')!=='Bearer '+env.RAG_PREVIEW_TOKEN)return reply({error:'Unauthorized'},401);
 return handleRag(request,env,reply);
}};
