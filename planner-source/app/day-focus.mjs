export function dayHasUnverifiedWrite(day,{newSave,editSave,followUpSave,completionCheck,pendingToggle,tasks=[]}={}){
 if(completionCheck?.date===day)return true;
 if([completionCheck,pendingToggle].some(item=>item&&tasks.some(t=>t.id===item.id&&(t.scheduledDate||t.date)===day)))return true;
 return [newSave,editSave,followUpSave].some(item=>item&&[item.draft.date,item.draft.scheduledDate,item.draft.originalDate,...tasks.filter(t=>item.draft.id&&t.id===item.draft.id).map(t=>t.scheduledDate||t.date)].includes(day));
}
export function dayFocus(day,tasks,events,tasksSettled,calendarSettled){
 const rows=tasks.filter(t=>(t.scheduledDate||t.date)===day);
 return {pending:rows.filter(t=>!t.done).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99')),completed:rows.filter(t=>t.done),events:events.filter(e=>!e.projected&&e.days.includes(day)).sort((a,b)=>a.time.localeCompare(b.time)),tasksSettled:Boolean(tasksSettled),calendarSettled:Boolean(calendarSettled)};
}
