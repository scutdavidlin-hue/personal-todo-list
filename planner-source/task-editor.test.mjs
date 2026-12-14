import assert from 'node:assert/strict';
import {TASK_TITLE_LIMIT,normalizeTitle,titleLength,splitTitleOverflow,taskChanges,canSaveTitle} from '../planner/task-editor-core.mjs';
import {readFileSync} from 'node:fs';
const x='规划'.repeat(92);
assert.equal(x.length,184);
assert(canSaveTitle({title:x}));
assert(canSaveTitle({title:'中'.repeat(TASK_TITLE_LIMIT)}));
assert(!canSaveTitle({title:'中'.repeat(TASK_TITLE_LIMIT+1)}));
assert.equal(titleLength('  和同事确认\r\n事项  '),8);
assert.equal(normalizeTitle('  第一段\n第二段  '),'第一段 第二段');
const original='旧'.repeat(227), draft={id:'legacy',title:original,originalTitle:original,note:'补充',originalNote:'',date:'2026-12-14',originalDate:'2026-12-14'};
assert(canSaveTitle(draft));assert.deepEqual(taskChanges(draft),{notes:'补充'});
assert.match(readFileSync(new URL('../supabase/functions/_shared/task-lifecycle-core.js',import.meta.url),'utf8'),/cleanOptionalString\(changes.title, "title", 200\)/);
assert.deepEqual(taskChanges({...draft,note:''}),{});
const boundary='中'.repeat(199)+'💚'+'尾';
const {head,tail}=splitTitleOverflow(boundary);assert.equal(head.length,199);assert.equal(tail,'💚尾');assert.equal(head+tail,boundary);
const updated={...draft,title:x};assert.deepEqual(taskChanges(updated),{title:x,notes:'补充'});
assert.deepEqual(taskChanges({...updated,date:''}),{title:x,notes:'补充',due:null});
console.log('PASS: multiline title below/at/above backend limit, code-point-safe overflow, original long title/due preservation, and provider validation');


const {verifiedTaskEdit}=await import('../planner/task-editor-core.mjs');
const task={id:'existing',title:'新标题',notes:'新说明',dueDate:'2026-12-17'};
const receipt={success:true,partial:false,receipt:{task_save_status:'verified'},task,projection:{success:true}};
const mixed={title:task.title,notes:task.notes,due:task.dueDate};
assert.equal(verifiedTaskEdit(receipt,'existing',mixed),task);
assert.throws(()=>verifiedTaskEdit({...receipt,partial:true,success:false},'existing',mixed),/日历尚未同步/);
assert.throws(()=>verifiedTaskEdit({...receipt,projection:{success:true,sync_required:true}},'existing',mixed),/尚未确认/);
assert.throws(()=>verifiedTaskEdit(receipt,'different',mixed),/尚未确认/);
for(const key of Object.keys(mixed))assert.throws(()=>verifiedTaskEdit(receipt,'existing',{...mixed,[key]:'不一致'}),/尚未确认/);
assert.equal(verifiedTaskEdit({...receipt,task:{id:'existing',dueDate:null}},'existing',{due:null}).dueDate,null);

const {verifiedTaskCreate}=await import('../planner/task-editor-core.mjs');
const create={...receipt,projection:null,receipt:{task_save_status:'verified',task_id:task.id}};
assert.equal(verifiedTaskCreate(create,task),task.id);
assert.throws(()=>verifiedTaskCreate({...create,partial:true,success:false},task),/请勿重新新建/);
assert.throws(()=>verifiedTaskCreate({...create,receipt:{...create.receipt,task_id:'different'}},task),/不要重新新建/);
assert.throws(()=>verifiedTaskCreate(create,{...task,dueDate:'2026-12-18'}),/不要重新新建/);
