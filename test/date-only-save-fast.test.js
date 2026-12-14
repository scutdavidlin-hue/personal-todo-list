import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../supabase/functions/google-tasks/index.ts',import.meta.url),'utf8');
const archived = JSON.parse(readFileSync(new URL('../release-bundles/2026-11-23/google-tasks.json',import.meta.url),'utf8')).files.find(f=>f.name==='functions/google-tasks/index.ts').content;
const getCallback=s=>{
 const marker='return await runAuditedMutation(request, user.id, "update", id, { ...input, changes }, ';
 const index=s.indexOf(marker);assert.notEqual(index,-1);
 const start=index+marker.length,end=s.indexOf('});\n    }\n    if (request.method === "DELETE")',start);
 assert.notEqual(end,-1);
 return s.slice(start,end+1).replaceAll(' as string','').replaceAll(' as Record<string, unknown>','');
};
const findHelper=name=>{
 const match=source.match(new RegExp('function '+name+'\\([^\\n]*\\n[\\s\\S]+?\\n}'));
 assert.ok(match);
 return match[0].replace('task: Record<string, unknown> | null, taskId: string, changes: Record<string, unknown>','task, taskId, changes').replace('task: Record<string, unknown>, changes: Record<string, unknown>','task, changes').replace('task: Record<string, unknown>, id: string, changes: Record<string, unknown>','task, id, changes');
};
async function run({old=false, changes, echo='good', projection={success:true,calendar_event_id:'fixture-calendar'}, finalMismatch=false, rejectPatch=false}){
 const trail=[];let reads=0;
 const id='fixture-task',user={id:'fixture-owner'},input={source:'manual'};
 const task={id,title:'Synthetic task',notes:'Keep notes',due:'2026-12-14',dueDate:'2026-12-14',status:'open',schedule:{calendar_event_id:'fixture-calendar',scheduled_start:'13:00'}};
 const stamp=()=>({...task,schedule:{...task.schedule}});
 const ctx={id,user,input,changes,ApiError:Error,context:async()=>({}),normalizeTaskNotes:s=>String(s??'').replace(/\r\n?/g,'\n').trim(),
  verifyExpectedTaskVersion(){trail.push('version')},
  applyTaskSchedulePatch(){trail.push('scheduleValidation')},
  hasScheduleChanges:field=>Object.hasOwn(field,'due'),
  googleTaskChanges:fields=>Object.fromEntries(Object.entries(fields).filter(([k])=>['due','title','notes'].includes(k))),
  getTaskView:async(uid,tid)=>{assert.equal(uid,user.id);assert.equal(tid,id);trail.push('read');reads++;
    const x=stamp(); if(finalMismatch&&reads===2)x.due=x.dueDate='2026-12-14'; return x;
  },
  patchTask:async(uid,tid,c)=>{assert.equal(uid,user.id);assert.equal(tid,id);trail.push('patch');if(rejectPatch)throw Error('Google timeout');Object.assign(task,c);
    if(Object.hasOwn(c,'due'))task.dueDate=c.due;
    if(echo==='empty')return null;
    if(echo==='wrong')return {...stamp(),dueDate:'2026-12-31'};
    return stamp();
  },
  schedulerSync:async(action,tid,payload)=>{assert.equal(tid,id);trail.push('schedule:'+action);if(action==='update_task')assert.equal(JSON.stringify(payload.changes),JSON.stringify(changes));return projection;},
 };
 vm.createContext(ctx);
 vm.runInContext(findHelper('confirmedProviderPatchEcho')+'\n'+findHelper('providerPatchMatches')+'\n'+findHelper('verifyProviderPatch'),ctx);
 const callback=getCallback(old?archived:source);
 const work=vm.runInContext('('+(old?callback.replace('verifyProviderPatch(writtenTask, providerChanges)','verifyProviderPatch(writtenTask, id, providerChanges)'):callback)+')',ctx);
 const result=await work({},async before=>{trail.push('auditBefore');assert.equal(before.due,'2026-12-14');});
 return {result,trail};
}
test('exact-date edit saves the same task and reminder using one fewer verified read',async()=>{
 for(const due of ['2026-12-15','2026-12-16']){
  const a=await run({old:true,changes:{due}}), b=await run({changes:{due}});
  assert.deepEqual(b.trail,['read','version','scheduleValidation','auditBefore','patch','schedule:update_task','read']);
  assert.equal(a.trail.filter(x=>x==='read').length,3);
  assert.equal(b.trail.filter(x=>x==='read').length,2);
  assert.deepEqual(JSON.parse(JSON.stringify(a.result)),JSON.parse(JSON.stringify(b.result)));
  assert.equal(b.result.task.schedule.calendar_event_id,'fixture-calendar');
  assert.equal(b.result.task.notes,'Keep notes');
 }
});
test('ambiguous echo or date removal falls back; a matched mixed edit skips a GET',async()=>{
 for(const cfg of [{changes:{due:'2026-12-15'},echo:'empty'},{changes:{due:'2026-12-15'},echo:'wrong'},{changes:{due:null}}]){
  const a=await run({old:true,...cfg}),b=await run(cfg);assert.deepEqual(a.trail,b.trail);
 }
 const mixed=await run({changes:{due:'2026-12-15',notes:'Updated'}});
 assert.equal(mixed.trail.filter(x=>x==='read').length,2);
 assert.equal(mixed.result.task.notes,'Updated');
});
test('latest Google readback still required; partial schedule response remains partial',async()=>{
 const changes={due:'2026-12-16'};
 await assert.rejects(run({changes,finalMismatch:true}),/写入结果还没核对成功/);
 await assert.rejects(run({changes,rejectPatch:true}),/Google timeout/);
 const projection={success:false,code:'FIXTURE_CALENDAR_PENDING'};
 const b=await run({changes,projection});
 assert.equal(b.result.task.due,'2026-12-16');
 assert.deepEqual(b.result.projection_error,projection);
});
