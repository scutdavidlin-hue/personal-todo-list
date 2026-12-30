import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';


test('early read handoff runs once and ignores expired sessions',async()=>{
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

 const early=await import('../planner/cloud-bridge.mjs?early');
 reset({...recent,expires_at:0});
 early.preparePlannerReads(...dates);
 await new Promise(r=>setImmediate(r));
 assert.deepEqual(requests,[]);
 const ready=await import('../planner/cloud-bridge.mjs?ready');
 reset(recent);
 ready.preparePlannerReads(...dates);
 ready.preparePlannerReads(...dates);
 await new Promise(r=>setImmediate(r));
 assert.equal(hits('user'),1);
 assert.deepEqual(JSON.parse(data.get(key)),recent);
 assert.equal(hits('google-tasks'),1);
 const b=ready.createPlannerBridge();
 ready.preparePlannerReads(...dates);
 b.prime(...dates);
 release();
 assert.equal(await b.session(),true);
 assert.equal((await b.tasks())[0].title,'Synthetic task');
 await b.calendar(...dates);
 assert.equal(hits('google-tasks'),1);
 assert.equal(requests.filter(([,action])=>action==='search_calendar_events').length,1);
 assert.equal(hits('user'),1);
 const fast=await import('../planner/cloud-bridge.mjs?preview');
 reset(recent);
 fast.preparePlannerReads(...dates,true);
 await new Promise(r=>setImmediate(r));
 assert.equal(hits('google-tasks'),2);
 const f=fast.createPlannerBridge();
 assert.equal(f.account(),'');
 release();
 assert.equal(await f.session(),true);
 const full=await f.tasks(()=>{},()=>{},true);
 assert.equal(full[0].title,'Synthetic task');
 assert.equal(hits('google-tasks'),2);
 const swapped=await import('../planner/cloud-bridge.mjs?swapped');
 reset(recent);
 swapped.preparePlannerReads(...dates,true);
 const other=swapped.createPlannerBridge();
 const pending=other.session();
 await new Promise(r=>setImmediate(r));
 assert.equal(other.account(),'');
 const replacement={...recent,access_token:'changed',user:{id:'other'}};
 data.set(key,JSON.stringify(replacement));
 release();
 assert.equal(await pending,false);
 assert.equal(other.account(),'');
 assert.deepEqual(JSON.parse(data.get(key)),replacement);
 const denied=await import('../planner/cloud-bridge.mjs?rejected');
 reset(recent,null);
 denied.preparePlannerReads(...dates);
 const rejected=denied.createPlannerBridge();
 release();
 await assert.rejects(rejected.session(),e=>e.status===403);
 assert.equal(rejected.account(),'');
});
