import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {createPlannerBridge}=await import('../planner/cloud-bridge.mjs');
const store=new Map([['task-sync-auth-session-v1',JSON.stringify({access_token:'synthetic-only',expires_at:Date.now()/1000+500,user:{id:'test-owner'}})]]);
globalThis.localStorage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
globalThis.window={TASK_SYNC_CONFIG:{supabaseUrl:'https://fixture-test.supabase.co',supabaseAnonKey:'synthetic-key-not-a-real-credential'}};
let rows=[{id:'g1',type:'LongTermItem',original_input:'personal-os-planner-goal-v1',status:'Completed',title:'模拟已完成目标',notes:'保留的正文',description:'下一步',horizon:'long'},{id:'g2',type:'FinancialItem',original_input:'other',status:'Active',title:'不属于目标手账'}],calls=[],failure=false;
globalThis.fetch=async(url,options={})=>{
 const u=new URL(url),verb=options.method||'GET';
 assert.equal(u.hostname,'fixture-test.supabase.co');assert.notEqual(verb,'DELETE');
 if(u.pathname==='/auth/v1/user')return Response.json({id:'test-owner'});
 if(u.pathname.endsWith('goals_plans')){
  if(verb==='GET')return Response.json(rows);
  const id=u.searchParams.get('id').slice(3),data=JSON.parse(options.body);calls.push({id,data});
  assert.equal(verb,'PATCH');
  if(failure)return Response.json({message:'fixture rejected'},{status:503});
  const row=rows.find(r=>r.id===id);Object.assign(row,data);return Response.json([row]);
 }
 throw Error('unexpected route '+u.pathname+' '+verb);
};
test('archive keeps original goal and notes, does not touch tasks, repeated archive idempotent, restore reactivates',async()=>{
 const bridge=createPlannerBridge();assert.equal(await bridge.session(),true);
 const archived=await bridge.changeGoalArchive('g1',true);assert.equal(archived.status,'Archived');assert.equal(archived.note,'保留的正文');
 assert.equal((await bridge.goals()).find(g=>g.id==='g1').status,'Archived');
 assert.equal(calls.length,1);assert.deepEqual(Object.keys(calls[0].data).sort(),['archived_at','status']);
 assert.equal(await bridge.changeGoalArchive('g1',true).then(g=>g.status),'Archived');assert.equal(calls.length,1);
 const restored=await bridge.changeGoalArchive('g1',false);assert.equal(restored.status,'Active');assert.equal(restored.note,'保留的正文');assert.equal(calls[1].data.archived_at,null);
 await assert.rejects(bridge.changeGoalArchive('g2',true),/不存在或不允许/);assert.equal(calls.length,2);
 failure=true;await assert.rejects(bridge.changeGoalArchive('g1',true));assert.equal((await bridge.goals())[0].status,'Active');
});
test('archived goals hidden from active cards, visible in recovery list, confirm and preserve related tasks',()=>{
 const page=readFileSync(new URL('./app/page.tsx',import.meta.url),'utf8');
 assert.match(page,/goals\.filter\(g=>g\.status!=='Archived'\)/);
 assert.match(page,/goals\.filter\(g=>g\.status==='Archived'\)/);
 assert.match(page,/确认删除目标/);assert.match(page,/关联的任务、日程和历史记录都保留/);
 assert.match(page,/恢复为进行中/);assert.match(page,/!\['Completed','Archived'\]\.includes\(scopedGoal.status/);
});
