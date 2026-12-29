import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';

test('opening preloads the public bridge and exactly its static dependencies, ahead of app scripts',()=>{
 const html=readFileSync(new URL('../planner/index.html',import.meta.url),'utf8');
 const filename='cloud-bridge-'+createHash('sha256').update(readFileSync(new URL('../planner/cloud-bridge.mjs',import.meta.url))).digest('hex').slice(0,16)+'.mjs';
 const start='<head><link fetchpriority="low" rel="modulepreload" href="/personal-todo-list/planner/'+filename+'"/>';
 assert.ok(html.includes(start));
 const deps=['planner/'+filename,'planner/follow-up-core.mjs','planner/goal-periods.mjs',
  'planner/task-editor-core.mjs','src/calendar-view.js','src/cloud-client.js','src/core.js','src/goals.js'];
 const links=deps.map(dep=>'<link fetchpriority="low" rel="modulepreload" href="/personal-todo-list/'+dep+'"/>');
 assert.deepEqual(html.match(/<link fetchpriority="low" rel="modulepreload"[^>]*>/g),links);
 assert.equal((html.match(/rel="modulepreload"/g)||[]).length,deps.length);
 for(const dep of deps) assert.ok(readFileSync(new URL('../'+dep,import.meta.url)).length);
});

test('returning account overlaps read-only calls with verification and consumes each only once',async()=>{
 const data=new Map();
 globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 globalThis.window={TASK_SYNC_CONFIG:{supabaseUrl:'https://fixture-test.supabase.co',supabaseAnonKey:'synthetic-key-not-a-real-credential'}};
 const key='task-sync-auth-session-v1',recent={access_token:'synthetic-test-token',expires_at:Date.now()/1000+1000,user:{id:'fixture-owner'}};
 let release,auth,requests,owner,failRead;
 globalThis.fetch=async(u,opts)=>{
  const p=new URL(u).pathname.split('/').at(-1),body=opts.body?JSON.parse(opts.body):null;
  requests.push([p,body?.action]);
  if(p==='user'){await auth;return owner?Response.json({id:owner}):Response.json({message:'Denied'},{status:403})}
  if(p==='google-tasks'){
   if(failRead){failRead=false;return Response.json({message:'Préfetch failed'},{status:503})}
   return Response.json({tasks:[{id:'fixture',title:'Synthetic task',dueDate:'2026-12-14'}]});
  }
  if(p==='task-scheduler'&&body){
   assert.equal(body.action,'search_calendar_events');
   return Response.json({date_from:body.date_from,date_to:body.date_to,events:[]});
  }
  if(p==='task-scheduler')return Response.json({schedules:[]});
  if(p==='task_context_links')return Response.json([]);
  throw Error('Unexpected route: '+p);
 };
 const {createPlannerBridge}=await import('../planner/cloud-bridge.mjs');
 const dates=['2026-12-14','2026-12-16'];
 const reset=(saved,expected='fixture-owner')=>{
  requests=[];owner=expected;failRead=false;data.clear();if(saved)data.set(key,JSON.stringify(saved));
  auth=new Promise(r=>{release=r});return createPlannerBridge();
 };
 const hits=p=>requests.filter(([key])=>key===p).length;
 let b=reset(recent);
 b.prime(...dates);const session=b.session();
 await new Promise(r=>setImmediate(r));
 assert.equal(hits('user'),1);
 assert.equal(hits('google-tasks'),1);
 assert.equal(hits('task-scheduler'),1);
 release();assert.equal(await session,true);
 assert.equal((await b.tasks())[0].title,'Synthetic task');await b.calendar(...dates);
 assert.equal(hits('google-tasks'),1);
 assert.equal(requests.filter(([,action])=>action==='search_calendar_events').length,1);
 await b.tasks();assert.equal(hits('google-tasks'),2);
 b=reset({...recent,expires_at:Date.now()/1000+70});b.prime(...dates);
 await new Promise(r=>setImmediate(r));assert.equal(requests.length,0);
 b=reset(null);b.prime(...dates);assert.equal(await b.session(),false);assert.equal(requests.length,0);
 b=reset(recent,'different-owner');b.prime(...dates);const switched=b.session();release();assert.equal(await switched,true);
 await b.tasks();await b.calendar(...dates);
 assert.equal(hits('google-tasks'),2);
 assert.equal(requests.filter(([,action])=>action==='search_calendar_events').length,2);
 b=reset(recent);failRead=true;b.prime(...dates);const fallback=b.session();release();assert.equal(await fallback,true);
 await b.tasks();assert.equal(hits('google-tasks'),2);
 b=reset(recent,null);b.prime(...dates);const denied=b.session();release();
 await assert.rejects(denied,/Denied/);
 assert.equal(b.account(),'');
});
