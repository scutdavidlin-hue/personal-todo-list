import test from 'node:test';
import assert from 'node:assert/strict';
import {createPlannerBridge} from '../planner/cloud-bridge.mjs';
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve}};
function setup(kind,fail=false){
 const key='task-sync-auth-session-v1',session=id=>JSON.stringify({user:{id},access_token:'synthetic-'+id,expires_at:Date.now()/1000+9999});
 const cache=new Map([[key,session('fixture-owner')]]);
 globalThis.localStorage={getItem:k=>cache.get(k)||null,setItem:(k,v)=>cache.set(k,v),removeItem:k=>cache.delete(k)};
 globalThis.window={TASK_SYNC_CONFIG:{supabaseUrl:'https://fixture-test.supabase.co',supabaseAnonKey:'synthetic-key-not-a-real-credential'}};
 const hold=deferred(),calls={open:0,all:0};
 globalThis.fetch=async u=>{
  const url=new URL(u);assert.equal(url.hostname,'fixture-test.supabase.co');
  if(url.pathname.includes('/auth/v1/user'))return Response.json({id:'fixture-owner'});
  if(url.pathname.includes('task_context_links')){if(kind==='link')await hold.promise;return fail&&kind==='link'?Response.json({message:'fixture error'},{status:503}):Response.json([{google_task_id:'synthetic-a',goal_plan_id:'fixture-goal'}]);}
  if(url.pathname.includes('task-scheduler')){if(kind==='schedule')await hold.promise;return fail&&kind==='schedule'?Response.json({message:'fixture error'},{status:503}):Response.json({schedules:[{google_task_id:'synthetic-a',scheduled_date:'2027-01-02'}]});}
  if(url.searchParams.get('filter')==='open'){calls.open++;return Response.json({tasks:[{id:'synthetic-a',title:'new verified title',status:'open',done:false,dueDate:'2027-01-01'}]});}
  if(url.searchParams.get('filter')==='all')calls.all++;
  throw Error('unexpected '+u)
 };
 return {b:createPlannerBridge(),calls,hold,changeOwner:()=>cache.set(key,session('other-owner'))};
}
for(const kind of ['link','schedule']){
 test('verified open title does not wait on '+kind,async()=>{
  const f=setup(kind);await f.b.session();
  const early=deferred();let finished=false;
  const read=f.b.openTasks(early.resolve).then(x=>{finished=true;return x});
  const preview=await early.promise;assert.equal(finished,false);assert.equal(preview[0].title,'new verified title');assert.equal(preview[0].goal,undefined);assert.equal(preview[0].scheduledDate,'');assert.equal(preview.historyPartial,undefined);
  f.hold.resolve();const final=await read;assert.equal(final[0].goal,'fixture-goal');assert.equal(final[0].scheduledDate,'2027-01-02');assert.equal(final.historyDeferred,true);assert.deepEqual(final.readCompleteness,{links:true,schedules:true});assert.deepEqual(f.calls,{open:1,all:0});
 });
}
test('owner change after a preview cannot present final mixed-account data',async()=>{
 const f=setup('schedule');await f.b.session();const early=deferred();
 const read=f.b.openTasks(early.resolve);await early.promise;f.changeOwner();f.hold.resolve();
 await assert.rejects(read,e=>e.status===401&&e.code==='AUTH_REQUIRED');
});
test('failed metadata remains explicitly unknown and verified open title is retained',async()=>{
 const f=setup('link',true);await f.b.session();const early=deferred();const read=f.b.openTasks(early.resolve);await early.promise;f.hold.resolve();const final=await read;
 assert.equal(final[0].title,'new verified title');assert.equal(final.readCompleteness.links,false);assert.equal(final[0].goal,undefined);
});
