import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const mem=()=>({m:new Map(),getItem(k){return this.m.get(k)||null},setItem(k,v){this.m.set(k,v)},removeItem(k){this.m.delete(k)}});
globalThis.localStorage=mem();globalThis.sessionStorage=mem();
globalThis.location={origin:'https://example.test',assign(){}};
globalThis.window={TASK_SYNC_CONFIG:{supabaseUrl:'https://fixture-test.supabase.co',supabaseAnonKey:'synthetic-key-not-a-real-credential'}};
localStorage.setItem('task-sync-auth-session-v1',JSON.stringify({access_token:'synthetic-token',expires_at:Math.floor(Date.now()/1000)+1000}));
const {createPlannerBridge}=await import('../planner/cloud-bridge.mjs');
const page=readFileSync(new URL('./app/page.tsx',import.meta.url),'utf8');
let user='fixture-owner', scheduleFail=false, linkFail=false, links=[], writes=[], race=false;
const task={id:'task-1',title:'Synthetic task',dueDate:'2026-12-26',status:'open'};
globalThis.fetch=async(u,opts={})=>{
 const url=new URL(u),method=opts.method||'GET',path=url.pathname,body=opts.body?JSON.parse(opts.body):null;
 assert.equal(url.hostname,'fixture-test.supabase.co');
 if(path==='/auth/v1/user')return Response.json({id:user});
 if(path.endsWith('google-tasks')){
  if(method!=='GET')writes.push({path,method,body});
  if(url.searchParams.get('action')==='get')return url.searchParams.get('task_id')===task.id?Response.json({success:true,task}):Response.json({code:'TASK_NOT_FOUND',message:'Task missing'},{status:404});
  return Response.json({tasks:[task]})
 }
 if(path.endsWith('task-scheduler'))return scheduleFail?Response.json({message:'schedule unavailable'},{status:503}):Response.json({schedules:[{google_task_id:task.id,scheduled_date:'2026-12-25'}]});
 if(path.endsWith('goals_plans'))return Response.json([{id:'goal-1',type:'LongTermItem',status:'Active',original_input:'personal-os-planner-goal-v1',title:'Goal'}]);
 if(path.endsWith('task_context_links')){
  if(method==='GET')return linkFail?Response.json({message:'links unavailable'},{status:503}):Response.json(links);
  writes.push({path,method,body,prefer:new Headers(opts.headers).get('Prefer')});
  if(race)links=[{google_task_id:task.id,goal_plan_id:'another-goal',project_id:'other-project'}];
  if(!links.some(l=>l.google_task_id===body.google_task_id))links.push(body);
  return Response.json(links);
 }
 throw Error('unexpected fixture route');
};
test('missing schedules and link metadata remain incomplete; successful reread restores actual date',async()=>{
 const b=createPlannerBridge();assert.equal(await b.session(),true);
 scheduleFail=true; const partial=await b.tasks();assert.equal(partial[0].scheduledDate,'');
 assert.deepEqual(partial.readCompleteness,{schedules:false,links:true});
 scheduleFail=false;linkFail=true;const partial2=await b.tasks();assert.deepEqual(partial2.readCompleteness,{schedules:true,links:false});
 linkFail=false;const full=await b.tasks();assert.equal(full[0].scheduledDate,'2026-12-25');assert.deepEqual(full.readCompleteness,{schedules:true,links:true});
});
test('reauth preserves only owner-bound unresolved completion receipt, never replays the mutation',async()=>{
 const b=createPlannerBridge();await b.session();b.rememberCompletion({id:task.id,done:true,date:'2026-12-25',title:'Do not persist title',error:'reauth'});
 assert.equal(JSON.stringify([...sessionStorage.m.values()]).includes('Do not persist title'),false);
 const next=createPlannerBridge();await next.session(); assert.deepEqual(next.pendingCompletion(),{id:task.id,done:true,date:'2026-12-25'});
 user='other-owner';const other=createPlannerBridge();await other.session();assert.equal(other.pendingCompletion(),null);
 user='fixture-owner';next.forgetCompletion();assert.equal(next.pendingCompletion(),null);assert.equal(writes.length,0);
 assert.match(page,/if\(authError\(e\)&&\(!onFailure\|\|reauthOnFailure\)\)\{setFault\(errText\(e\)\);setStatus\('login'\)\}/);
});
test('goal recovery uses same verified task, no duplicate or overwrite even with concurrent association',async()=>{
 const b=createPlannerBridge();await b.session();writes=[];links=[];
 await b.retryGoalLink(task.id,'goal-1');
 assert.equal(writes.length,1);assert.equal(writes[0].body.google_task_id,task.id);assert.match(writes[0].prefer,/ignore-duplicates/);assert.equal((await b.tasks())[0].goal,'goal-1');
 await b.retryGoalLink(task.id,'goal-1');assert.equal(writes.length,1);
 links=[];linkFail=true;await assert.rejects(b.retryGoalLink(task.id,'goal-1'));assert.equal(writes.length,1);linkFail=false;
 links=[{google_task_id:task.id,goal_plan_id:'other-goal',project_id:'existing'}];await assert.rejects(b.retryGoalLink(task.id,'goal-1'));assert.equal(writes.length,1);
 links=[];race=true;await assert.rejects(b.retryGoalLink(task.id,'goal-1'));assert.equal(links[0].goal_plan_id,'another-goal');assert.equal(links[0].project_id,'other-project');race=false;
 await assert.rejects(b.retryGoalLink('missing','goal-1'));assert.equal(writes.length,2);
});
test('goal link recovery survives same-owner reload without saving task text or affecting another owner',async()=>{
 const b=createPlannerBridge();await b.session();b.rememberLink({id:task.id,goalId:'goal-1',title:'Do not persist private title'});
 assert.equal(JSON.stringify([...sessionStorage.m.values()]).includes('Do not persist private title'),false);
 const next=createPlannerBridge();await next.session();assert.deepEqual(next.pendingLink(),{id:task.id,goalId:'goal-1'});
 user='other-owner';const other=createPlannerBridge();await other.session();assert.equal(other.pendingLink(),null);
 user='fixture-owner';next.forgetLink();assert.equal(next.pendingLink(),null);
});
test('missing task and unresolved association offer explicit receipt-only dismissal after readback',()=>{
 assert.match(page,/if\(!actual\)\{setCompletionCheck\(\{\.\.\.completionCheck,missing:true/);
 assert.match(page,/function dismissCompletion\(\)\{if\(!completionCheck\?\.missing/);
 assert.match(page,/bridge\.current\?\.forgetCompletion\?\.\(\);setCompletionCheck\(null\);setToast\('已停止核对；没有变更任务状态。'/);
 assert.match(page,/function dismissLink\(\)\{if\(!linkCheck\?\.checked/);
 assert.match(page,/bridge\.current\?\.forgetLink\?\.\(\);setLinkCheck\(null\);setToast\('已停止补关联；原任务和关联均未修改。'/);
});
