import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {createPlannerBridge}=await import('../planner/cloud-bridge.mjs');
const key='task-sync-auth-session-v1';
const fixture={access_token:'synthetic-test-token',expires_at:Date.now()/1000+1000,user:{id:'fixture-owner'}};
const rows=Array.from({length:132},(_,i)=>({id:'fixture-'+i,title:'Synthetic task '+i,status:i<32?'open':'completed',done:i>=32,dueDate:'2027-01-01'}));
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};
const turn=()=>new Promise(r=>setImmediate(r));
function setup(){
 const data=new Map([[key,JSON.stringify(fixture)]]);
 globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
 globalThis.window={TASK_SYNC_CONFIG:{supabaseUrl:'https://fixture-test.supabase.co',supabaseAnonKey:'synthetic-key-not-a-real-credential'}};
 const full=deferred(),open=deferred(),calls=[];
 globalThis.fetch=async (u,opts={})=>{
  const url=new URL(u);assert.equal(url.hostname,'fixture-test.supabase.co');
  assert.equal(opts.method||'GET','GET');
  if(url.pathname==='/auth/v1/user')return Response.json({id:'fixture-owner'});
  const route=url.pathname.split('/').at(-1);
  if(route==='google-tasks'){
   const mode=url.searchParams.get('filter');calls.push(mode);
   if(mode==='open'){await open.promise;return Response.json({tasks:rows.slice(0,32)})}
   const result=await full.promise;return result===false?Response.json({message:'fixture timeout'},{status:503}):Response.json({tasks:rows});
  }
  if(route==='task-scheduler')return Response.json({schedules:[{google_task_id:'fixture-0',scheduled_date:'2027-01-02'}]});
  if(route==='task_context_links')return Response.json([]);
  throw Error('Unexpected synthetic route '+route);
 };
 return {b:createPlannerBridge(),data,full,open,calls};
}
test('verified preview reaches UI before held 132-row history, then complete data arrives',async()=>{
 const f=setup();assert.equal(await f.b.session(),true);
 const preview=deferred(),core=deferred();let finished=false;
 const pending=f.b.tasks(core.resolve,preview.resolve).then(x=>{finished=true;return x});
 f.open.resolve();const first=await preview.promise;
 assert.equal(first.length,32);assert.equal(first.some(t=>t.done),false);assert.equal(finished,false);
 f.full.resolve();assert.equal((await core.promise).length,132);
 const final=await pending;assert.equal(final.length,132);assert.equal(final.filter(t=>t.done).length,100);
 assert.equal(final[0].scheduledDate,'2027-01-02');assert.deepEqual(final.readCompleteness,{links:true,schedules:true});
 assert.deepEqual(f.calls.sort(),['all','open']);
});
test('full history first suppresses late preview; background/readback does not add a second query',async()=>{
 let f=setup();await f.b.session();let count=0;
 const pending=f.b.tasks(undefined,()=>count++);f.full.resolve();await pending;f.open.resolve();await turn();
 assert.equal(count,0);
 f=setup();await f.b.session();const plain=f.b.tasks();f.full.resolve();await plain;
 assert.deepEqual(f.calls,['all']);
});
test('failed full read or account change suppresses late partial data',async()=>{
 let f=setup();await f.b.session();let count=0;
 const failed=f.b.tasks(undefined,()=>count++);f.full.resolve(false);await assert.rejects(failed);f.open.resolve();await turn();
 assert.equal(count,0);
 f=setup();await f.b.session();const pending=f.b.tasks(undefined,()=>count++);await turn();
 f.data.delete(key);f.open.resolve();await turn();assert.equal(count,0);f.full.resolve();await assert.rejects(pending,e=>e.code==='AUTH_REQUIRED');
});
test('UI labels partial history, suppresses false empty state and avoids restarting an active read',()=>{
 const text=readFileSync(new URL('./app/page.tsx',import.meta.url),'utf8');
 assert.match(text,/!operation\.current&&!reading\.current/);
 assert.match(text,/待办已载入，正在读取历史与排程/);
 assert.match(text,/openPreviewOnly&&[^?]+\?\(showingCompleted&&historyWindow\?'本页未读到完成记录，仍可继续分页':'对应记录尚未读全'/);
 assert.match(text,/setOpenPreviewOnly\(Boolean\(rows.historyPartial\)\);hasTasks.current=true;setHistoryDeferred\(Boolean\(rows.historyDeferred\)\);setTaskState\(taskReadState\(rows\)\)/);
});
