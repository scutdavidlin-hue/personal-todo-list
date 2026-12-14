export const TASK_TITLE_LIMIT=200;
export function normalizeTitle(text){return String(text??'').replace(/\r\n?|\n/g,' ').trim()}
export const titleLength=text=>normalizeTitle(text).length;
export function splitTitleOverflow(value){
 const text=normalizeTitle(value);
 let head='',tail='';
 for(const cp of text){if(!tail&&head.length+cp.length<=TASK_TITLE_LIMIT)head+=cp;else tail+=cp}
 return {head:head.trimEnd(),tail:tail.trimStart()};
}
export function taskChanges(task){
 const changes={};
 const title=normalizeTitle(task.title);
 if(typeof task.originalTitle!=='string'||title!==normalizeTitle(task.originalTitle))changes.title=title;
 if(typeof task.originalNote!=='string'||task.note!==task.originalNote)changes.notes=task.note;
 if(task.date!==task.originalDate)changes.due=task.date||null;
 return changes;
}
export function canSaveTitle(task){
 const title=normalizeTitle(task.title);
 if(!title)return false;
 if(task.id&&typeof task.originalTitle==='string'&&title===normalizeTitle(task.originalTitle))return true;
 return title.length<=TASK_TITLE_LIMIT;
}

export function verifiedRename(response, id, title) {
 const confirmed = response?.receipt?.task_save_status === 'verified' && response.task?.id === id && response.task.title === title;
 if(confirmed && (response.partial === true || response.success === false)){
  throw new Error('Google Tasks 已确认新名称，但日历尚未同步。');
 }
 if(!confirmed || response.success !== true || response.partial !== false || response.projection?.success !== true || response.projection?.sync_required === true){
  throw new Error('新名称的保存结果尚未确认。');
 }
 return title;
}
