import assert from 'node:assert/strict';
const mem=()=>({m:new Map(),getItem(k){return this.m.get(k)||null},setItem(k,v){this.m.set(k,v)},removeItem(k){this.m.delete(k)}});
globalThis.localStorage=mem();
globalThis.sessionStorage=mem();
let authURL='';
globalThis.location={origin:'https://example.test',assign(v){authURL=v}};
globalThis.window={TASK_SYNC_CONFIG:{supabaseUrl:'https://fixture-test.supabase.co',supabaseAnonKey:'synthetic-key-not-a-real-credential'}};
const sent=[];
let holdSchedule;
let linkedFixture=[];
const task={id:'task-1',title:'Fixture task',notes:'Synthetic note',dueDate:'2026-12-14',status:'open'};
const fixtureGoal={id:'goal-1',title:'Fixture goal',type:'LongTermItem',status:'Thinking',horizon:'long',notes:'Synthetic memo',description:'Synthetic next step',original_input:'personal-os-planner-goal-v1'};
const event={id:'event-1',summary:'Fixture event',start:{dateTime:'2026-12-14T09:30:00+08:00'},end:{dateTime:'2026-12-14T10:00:00+08:00'}};
globalThis.fetch=async(u,opts={})=>{
 const url=new URL(u);assert.equal(url.hostname,'fixture-test.supabase.co');
 const path=url.pathname, verb=opts.method||'GET', body=opts.body?JSON.parse(opts.body):null;
 if(path==='/auth/v1/user')return Response.json({id:'fixture-owner'});
 assert.equal(new Headers(opts.headers).get('Authorization'),'Bearer synthetic-test-token');
 sent.push({path,verb,body,headers:new Headers(opts.headers)});
 if(path.endsWith('google-tasks')){
  if(body?.action==='create'){
   const made={...task,title:body.task.title,notes:body.task.notes,dueDate:body.task.dueDate};
   return Response.json({success:true,partial:false,task:made,projection:{success:true},receipt:{task_id:made.id,task_save_status:'verified'}});
  }
  if(url.searchParams.get('action')==='get')return Response.json({success:true,task});
  return Response.json(verb==='GET'?{tasks:[task]}:{task});
 }
 if(path.endsWith('task-scheduler')&&verb==='GET'&&holdSchedule){await holdSchedule;return Response.json({schedules:[{google_task_id:'task-1',scheduled_date:'2026-12-15'}]})}
 if(path.endsWith('task-scheduler'))return Response.json(verb==='GET'?{schedules:[]}:{date_from:body.date_from,date_to:body.date_to,events:[event]});
 if(path.endsWith('task_context_links')){if(verb==='POST')linkedFixture=[{google_task_id:'task-1',goal_plan_id:'goal-1'}];return Response.json(linkedFixture);}
 if(path.endsWith('goals_plans')){if(verb==='PATCH')Object.assign(fixtureGoal,body);if(verb==='POST')return Response.json([{id:'created',...body}]);return Response.json(verb==='GET'?[fixtureGoal,{...fixtureGoal,id:'legacy',original_input:'old data'}]:[fixtureGoal]);}
 throw Error('Unexpected fixture route');
};
const {createPlannerBridge}=await import('../planner/cloud-bridge.mjs');
const b=createPlannerBridge();
assert.equal(await b.session(),false);assert.equal(sent.length,0);
localStorage.setItem('task-sync-auth-session-v1',JSON.stringify({access_token:'synthetic-test-token',expires_at:Math.floor(Date.now()/1000)+1000}));
assert.equal(await b.session(),true);
assert.equal((await b.tasks())[0].date,'2026-12-14');
Object.assign(task,{done:true,status:'completed',completedAt:'2026-12-21T16:15:21.100Z'});
const completed=(await b.tasks())[0];
assert.equal(completed.completedAt,'2026-12-21T16:15:21.100Z');
assert.equal(completed.completedDate,'2026-12-22');
assert.equal(completed.date,'2026-12-14');
delete task.completedAt;
Object.assign(task,{done:false,status:'open'});

let releaseSchedule, signalCore;
holdSchedule=new Promise(r=>{releaseSchedule=r});
const core=new Promise(r=>{signalCore=r});
const enriched=b.tasks(signalCore);
assert.equal((await core)[0].date,'2026-12-14');
assert.equal((await core)[0].scheduledDate,'');
releaseSchedule();
assert.equal((await enriched)[0].scheduledDate,'2026-12-15');
holdSchedule=null;

const day=await b.calendar('2026-12-14','2026-12-16');
assert.deepEqual(day.items[0].days,['2026-12-14']);assert.equal(day.items[0].time,'09:30');
assert.deepEqual(await b.goals(),[{id:'goal-1',title:'Fixture goal',scope:'long',note:'Synthetic memo',next:'Synthetic next step',period:'other',status:'Thinking'}]);
b.star('task-1',true);assert.equal((await b.tasks())[0].star,true);
const linkedSaved=await b.saveTask({id:'',title:'New synthetic task',date:'2026-12-16',note:'memo',goal:'goal-1',mutationKey:'synthetic-unique-key'});
assert.deepEqual(linkedSaved,{linked:true,confirmedCreate:'task-1'});
assert.equal(sent.find(x=>x.path.endsWith('task_context_links')&&x.verb==='POST').body.goal_plan_id,'goal-1');
assert.equal(sent.find(x=>x.body?.action==='create').headers.get('Idempotency-Key'),'synthetic-unique-key');
assert.equal(sent.find(x=>x.body?.action==='create').body.task.dueDate,'2026-12-16');
await b.saveTask({id:'task-1',title:'Edit task',date:'2026-12-14',originalDate:'2026-12-14',note:'memo'});assert(!('due' in sent.at(-1).body.changes));
await b.saveTask({id:'task-1',title:'Move task',date:'2026-12-17',originalDate:'2026-12-14',note:'memo'});assert.equal(sent.at(-1).body.changes.due,'2026-12-17');
await b.complete('task-1',true);assert.equal(sent.at(-1).body.action,'complete');
await b.saveGoal({id:'',title:'New goal',note:'A note',scope:'long',next:'Next'});
assert.equal(sent.at(-1).body.original_input,'personal-os-planner-goal-v1');
assert.equal('notes' in sent.at(-1).body,false);
await b.saveGoal({id:'goal-1',title:'Changed title',note:'Do not send this',scope:'long',next:'Next'});
assert.equal(sent.at(-1).verb,'PATCH');
assert.deepEqual(sent.at(-1).body,{title:'Changed title',description:'Next',horizon:'long'});
const newBody='第一行：测试目标\n第二行：测试内容';
await b.saveGoal({id:'goal-1',title:'Changed title',scope:'long',next:'Next'},newBody);
assert.deepEqual(sent.at(-1).body,{title:'Changed title',description:'Next',horizon:'long',notes:newBody});
assert.equal((await b.goals())[0].note,newBody);
await b.saveGoal({id:'goal-1',title:'Changed title',scope:'long',next:'Next'},'');
assert.equal(sent.at(-1).body.notes,'');
assert.equal((await b.goals())[0].note,'');
const madeGoal=await b.saveGoal({id:'',title:'Monthly',period:'month:2027-01',scope:'long',next:''},'Initial memo');
assert.equal(madeGoal.period,'month:2027-01');assert.equal(madeGoal.note,'Initial memo');
assert.equal(sent.at(-1).body.target_month,'2027-01');assert.equal(sent.at(-1).body.target_year,null);
Object.assign(fixtureGoal,{target_date:'2026-11-26',target_month:null,target_year:null});
const oldDated=(await b.goals())[0];
assert.equal(oldDated.period,'day:2026-11-26');
await b.saveGoal({...oldDated,originalPeriod:oldDated.period,title:'Preserve old exact date'});
assert.equal('target_date' in sent.at(-1).body,false);
assert.equal((await b.goals())[0].period,'day:2026-11-26');
const moved=await b.saveGoal({...oldDated,originalPeriod:oldDated.period,period:'year:2027'});
assert.equal(moved.period,'year:2027');assert.equal(sent.at(-1).body.target_year,2027);assert.equal(sent.at(-1).body.target_date,null);
assert.equal((await b.saveGoal({...moved,originalPeriod:moved.period,period:'other'})).period,'other');
assert.deepEqual(Object.fromEntries(Object.entries(sent.at(-1).body).filter(([k])=>k.startsWith('target_'))),{target_date:null,target_month:null,target_year:null});
b.login();assert.equal(new URL(authURL).searchParams.get('redirect_to'),'https://example.test/personal-todo-list/index.html');
assert.equal(sessionStorage.getItem('personal-os-planner-return-v1'),'1');
console.log('PASS: unchanged Google client, signed-out gate, live route contracts, synthetic Tasks & Calendar, goal store, due preservation, OAuth return');
const marked=await b.saveGoal({id:'goal-1',title:'Monthly progress',period:'month:2027-01',originalPeriod:'month:2027-01',scope:'long',next:'',done:true,status:'Active'});
assert.equal(marked.status,'Completed');
assert.equal(sent.at(-1).body.status,'Completed');
assert(!('target_month' in sent.at(-1).body));
