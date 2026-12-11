import assert from 'node:assert/strict';
import {searchEconomical,eligibleSearchProviders} from './semantic-intent-worker.js';
const env={SERPER_API_KEY:'mock',SERPAPI_API_KEY:'mock',SERPAPI_ENABLED:'true',SEARCH_COOLDOWN_ENABLED:'true',SEARCH_DIAGNOSTIC_COOLDOWNS:new Map()};
const calls=[];const reply=(body,status=200)=>({body,status});
const mock=async (url,opts)=>{const u=new URL(url);calls.push(u.hostname);if(u.hostname==='google.serper.dev')return new Response('{}',{status:429});if(u.hostname==='serpapi.com')return Response.json({organic_results:[]});throw Error('Unexpected upstream');};
const result=await searchEconomical(env,mock,'ابحث عن بايثون','Python','2026-12-11',reply);assert.deepEqual(calls,['google.serper.dev','serpapi.com']);assert.equal(result.status,502);assert.deepEqual(eligibleSearchProviders(env),['serpapi']);
calls.length=0;await searchEconomical(env,mock,'ابحث عن بايثون','Python','2026-12-11',reply);assert.deepEqual(calls,['serpapi.com']);
calls.length=0;await searchEconomical({...env,SEARCH_COOLDOWN_ENABLED:'false',SERPAPI_ENABLED:'false'},mock,'ابحث عن بايثون','Python','2026-12-11',reply);assert.deepEqual(calls,['google.serper.dev']);
console.log('PASS: Serper first, SerpApi fallback on quota, cooldown, disabled fallback. Mocked, no API credits.');
