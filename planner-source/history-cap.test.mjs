import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createPlannerBridge} from '../planner/cloud-bridge.mjs';
const key='task-sync-auth-session-v1';
function setup(){
 let owner='demo', count={all:0,open:0}, partial=true, failOpen=false;
 let rows=[{id:'demo-1',title:'demo',status:'open',done:false,dueDate:'2027-01-01'}];
 const store=new Map(),setOwner=id=>{owner=id;store.set(key,JSON.stringify({user:{id},access_token:'synthetic-'+id,expires_at:Date.now()/1000+9999}))};
 setOwner(owner);
 globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
 globalThis.window={TASK_SYNC_CONFIG:{supabaseUrl:'https://fixture-test.supabase.co',supabaseAnonKey:'synthetic-key-not-a-real-credential'}};
 globalThis.fetch=async u=>{
  const url=new URL(u),mode=url.searchParams.get('filter');
  if(url.pathname==='/auth/v1/user')return Response.json({id:owner});
  if(url.pathname.includes('calendar'))return Response.json({events:[]});
  if(url.pathname.includes('task-scheduler'))return Response.json({schedules:[]});
  if(url.pathname.includes('task_context_links'))return Response.json([]);
  if(mode==='all'){count.all++;return partial?Response.json({code:'TASK_LIST_TRUNCATED',message:'cap'},{status:503}):Response.json({tasks:rows});}
  if(mode==='open'){count.open++;return failOpen?Response.json({code:'TASK_LIST_TRUNCATED',message:'open cap'},{status:503}):Response.json({tasks:rows});}
  throw Error('unexpected '+u)
 };
 return {b:createPlannerBridge(),count,setOwner,add:()=>rows.push({id:'demo-2',title:'other device',status:'open',done:false}),healthy:()=>partial=false,failOpen:()=>failOpen=true};
}
test('explicit full cap preserves verified pending history status and refreshes new records without rescanning cap',async()=>{
 const f=setup();f.b.prime('2027-01-01','2027-01-02');await f.b.session();
 const first=await f.b.tasks(undefined,undefined,true);assert.equal(first.historyPartial,true);assert.equal(first.length,1);assert.equal(f.count.all,1);
 f.add();const refresh=await f.b.tasks(undefined,undefined,true);assert.equal(refresh.length,2);assert.equal(refresh.historyPartial,true);assert.deepEqual(f.count,{all:1,open:2});
 const real=Date.now;try{Date.now=()=>real()+300001;f.healthy();const full=await f.b.tasks(undefined,undefined,true);assert.equal(full.historyPartial,undefined);assert.equal(f.count.all,2)}finally{Date.now=real}
});
test('open cap cannot become partial success and history cap is scoped to verified owner',async()=>{
 const f=setup();await f.b.session();await f.b.tasks(undefined,undefined,true);
 f.setOwner('second');await f.b.session();f.failOpen();await assert.rejects(f.b.tasks(undefined,undefined,true),e=>e.code==='TASK_LIST_TRUNCATED');assert.equal(f.count.all,2)
});
test('ordinary retry leaves owner-key/hash audit to canonical endpoint and never scans history',()=>{
 const txt=readFileSync(new URL('./app/page.tsx',import.meta.url),'utf8');
 const retry=txt.slice(txt.indexOf('function sendOrdinary'),txt.indexOf('function saveNewTask'));
 assert.match(retry,/c\.saveTask\(row\.draft\)/);assert.doesNotMatch(retry,/c\.tasks\(/);
 const endpoint=readFileSync(new URL('../supabase/functions/google-tasks/index.ts',import.meta.url),'utf8');
 assert.match(endpoint,/owner_id: `eq\.\${ownerId}`/);assert.match(endpoint,/existing\.request_hash !== requestHash/);assert.match(endpoint,/existing\.status === "succeeded" && existing\.response/);
});
