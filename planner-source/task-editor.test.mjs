import assert from 'node:assert/strict';
import {TASK_TITLE_LIMIT,normalizeTitle,titleLength,splitTitleOverflow,taskChanges,canSaveTitle} from '../planner/task-editor-core.mjs';
const x='规划'.repeat(92);
assert.equal(x.length,184);
assert(canSaveTitle({title:x}));
assert(canSaveTitle({title:'中'.repeat(TASK_TITLE_LIMIT)}));
assert(!canSaveTitle({title:'中'.repeat(TASK_TITLE_LIMIT+1)}));
assert.equal(titleLength('  和同事确认\r\n事项  '),8);
assert.equal(normalizeTitle('  第一段\n第二段  '),'第一段 第二段');
const original='旧'.repeat(527), draft={id:'legacy',title:original,originalTitle:original,note:'补充',originalNote:'',date:'2026-12-14',originalDate:'2026-12-14'};
assert(canSaveTitle(draft));assert.deepEqual(taskChanges(draft),{notes:'补充'});
assert.equal(TASK_TITLE_LIMIT,500);
assert.deepEqual(taskChanges({...draft,note:''}),{});
const boundary='中'.repeat(499)+'💚'+'尾';
assert(canSaveTitle({title:boundary.slice(0,-1)}));assert(!canSaveTitle({title:boundary}));
const {head,tail}=splitTitleOverflow(boundary);assert.equal(titleLength(head),500);assert.equal(tail,'尾');assert.equal(head+tail,boundary);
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

const normalizedNote={...draft,note:"\r\n 两行\r\n记录 ",originalNote:"两行\n记录"};
assert.deepEqual(taskChanges(normalizedNote),{});
assert.equal(verifiedTaskEdit({...receipt,task:{...task,notes:"两行\n记录"}},task.id,{notes:"\r\n两行\r\n记录 "}).notes,"两行\n记录");
assert.throws(()=>verifiedTaskEdit({...receipt,task:{...task,notes:"两行\n记录"}},task.id,{notes:"两行\n另一条"}),/尚未确认/);
