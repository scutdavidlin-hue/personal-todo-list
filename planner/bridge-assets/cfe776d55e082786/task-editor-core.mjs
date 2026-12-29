export const TASK_TITLE_LIMIT=500;
export const normalizeNotes = text => String(text ?? "").replace(/\r\n?/g,"\n").trim();
export function normalizeTitle(text){return String(text??'').replace(/\r\n?|\n/g,' ').trim()}
export const titleLength=text=>Array.from(normalizeTitle(text)).length;
export function splitTitleOverflow(value){
 const text=normalizeTitle(value);
 const units=Array.from(text);
 return {head:units.slice(0,TASK_TITLE_LIMIT).join('').trimEnd(),tail:units.slice(TASK_TITLE_LIMIT).join('').trimStart()};
}
export function taskChanges(task){
 const changes={};
 const title=normalizeTitle(task.title);
 if(typeof task.originalTitle!=='string'||title!==normalizeTitle(task.originalTitle))changes.title=title;
 if(typeof task.originalNote!=='string'||normalizeNotes(task.note)!==normalizeNotes(task.originalNote))changes.notes=normalizeNotes(task.note);
 if(task.date!==task.originalDate)changes.due=task.date||null;
 return changes;
}
export function canSaveTitle(task){
 const title=normalizeTitle(task.title);
 if(!title)return false;
 if(task.id&&typeof task.originalTitle==='string'&&title===normalizeTitle(task.originalTitle))return true;
 return titleLength(title)<=TASK_TITLE_LIMIT;
}


export function verifiedTaskEdit(response, id, changes) {
 const task = response?.task;
 const date = String(task?.dueDate || task?.due || task?.date || '').slice(0,10) || null;
 const confirmed = response?.receipt?.task_save_status === 'verified' && task?.id === id &&
   (!Object.hasOwn(changes,'title') || task.title === changes.title) &&
   (!Object.hasOwn(changes,'notes') || normalizeNotes(task.notes) === normalizeNotes(changes.notes)) &&
   (!Object.hasOwn(changes,'due') || date === changes.due);
 if(confirmed && (response.partial === true || response.success === false)){
  throw new Error('Google Tasks 已确认修改，但日历尚未同步。');
 }
 if(!confirmed || response.success !== true || response.partial !== false || response.projection?.success !== true || response.projection?.sync_required === true){
  throw new Error('任务修改的保存结果尚未确认。');
 }
 return task;
}

export function verifiedTaskCreate(response, draft) {
 const task=response?.task;
 const id=task?.id;
 const date=String(task?.dueDate||task?.due||task?.date||'').slice(0,10);
 const verified=typeof id==='string' && id.length>0 && response.receipt?.task_id===id &&
  response.receipt?.task_save_status==='verified' && task.title===draft.title &&
  normalizeNotes(task.notes)===normalizeNotes(draft.notes) && date===(draft.dueDate||'');
 if(verified && (response.partial===true || response.success===false)){
  throw new Error('Google Tasks 已确认新任务，但同步尚未完成。请勿重新新建。');
 }
 if(!verified || response.success!==true || response.partial===true || response.projection?.success===false || response.projection?.sync_required===true){
  throw new Error('新任务的保存结果尚未确认。请重试原请求，不要重新新建。');
 }
 return id;
}
