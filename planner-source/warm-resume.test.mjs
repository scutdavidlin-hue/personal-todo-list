import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlannerBridge} from '../planner/cloud-bridge.mjs';
function setup(){
 const key='task-sync-auth-session-v1';
 let account='fixture-owner';
 const session=id=>JSON.stringify({user:{id},access_token:'synthetic-'+id,expires_at:Date.now()/1000+9999});
 const cache=new Map([[key,session(account)]]);
 globalThis.localStorage={getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};
 globalThis.window={TASK_SYNC_CONFIG:{supabaseUrl:'https://fixture-test.supabase.co',supabaseAnonKey:'synthetic-key-not-a-real-credential'}};
 const calls={open:0,all:0,links:0,schedules:0};
 let rows=[{id:'synthetic-a',title:'open task',status:'open',done:false}],failure=false,hold=null,missingMetadata=false;
 globalThis.fetch=async u=>{
  const url=new URL(u),mode=url.searchParams.get('filter');assert.equal(url.hostname,'fixture-test.supabase.co');
  if(url.pathname.includes('/auth/v1/user'))return Response.json({id:account});
  if(url.pathname.includes('task_context_links')){calls.links++;return missingMetadata?Response.json({message:'fixture error'},{status:503}):Response.json([{google_task_id:'synthetic-a',goal_plan_id:'fixture-goal'}]);}
  if(url.pathname.includes('task-scheduler')){calls.schedules++;return Response.json({schedules:[{google_task_id:'synthetic-a',scheduled_date:'2027-01-02'}]});}
  if(mode==='open'){calls.open++;if(hold)await hold;return failure?Response.json({code:'TASK_LIST_TRUNCATED',message:'cap'},{status:503}):Response.json({tasks:rows});}
  if(mode==='all'){calls.all++;return Response.json({tasks:[...rows,{id:'done',title:'old',status:'completed',done:true}]});}
  throw Error('unexpected '+u)
 };
 return {b:createPlannerBridge(),calls,add:()=>rows.push({id:'synthetic-b',title:'new other device task',status:'open',done:false}),fail:()=>failure=true,drop:()=>missingMetadata=true,hold:p=>hold=p,switchOwner:()=>{account='other-owner';cache.set(key,session(account))}};
}
test('warm open refresh is independent of all history and is fresh after repeated returns',async()=>{
 const f=setup();await f.b.session();
 const initial=await f.b.tasks();assert.equal(initial.length,2);assert.equal(f.calls.all,1);
 for(let i=0;i<8;i++){if(i===3)f.add();const r=await f.b.openTasks();assert.equal(r.length,i<3?1:2);assert.equal(r.historyDeferred,true);assert.equal(r.historyPartial,true);assert.equal(r[0].scheduledDate,'2027-01-02');assert.equal(r[0].goal,'fixture-goal');assert.deepEqual(r.readCompleteness,{schedules:true,links:true});}
 assert.deepEqual(f.calls,{all:1,open:8,links:9,schedules:9});
 const full=await f.b.tasks();assert.equal(full.some(t=>t.done),true);assert.equal(f.calls.all,2);
});
test('an open cap or switched account is never an empty success and metadata failure is explicit',async()=>{
 const f=setup();await f.b.session();f.drop();const r=await f.b.openTasks();assert.equal(r.readCompleteness.links,false);assert.equal(r.readCompleteness.schedules,true);
 const p=new Promise(resolve=>setTimeout(resolve,20));f.hold(p);const pending=f.b.openTasks();f.switchOwner();await assert.rejects(pending,/账号已变化/);
 await f.b.session();f.fail();await assert.rejects(f.b.openTasks(),e=>e.code==='TASK_LIST_TRUNCATED');
 assert.equal(f.calls.all,0);
});
