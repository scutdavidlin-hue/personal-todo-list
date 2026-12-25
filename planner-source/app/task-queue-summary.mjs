import {civilDate} from './planner-date.mjs';
// Summary covers verified task rows only, using the same effective date as the day view.
// Never conflate the original Google task date with a separate schedule.
export function taskQueueSummary(tasks,today){
 if(!civilDate(today))return {earlier:0,today:0,future:0,undated:0,invalid:0,nextDate:'',nextCount:0};
 let earlier=0,current=0,future=0,undated=0,invalid=0,nextDate='',nextCount=0;
 for(const task of tasks){
  if(task.done)continue;
  const date=task.scheduledDate||task.date;
  if(!date){undated++;continue;}
  if(!civilDate(date)){invalid++;continue;}
  if(date<today)earlier++;
  else if(date===today)current++;
  else {future++;if(!nextDate||date<nextDate){nextDate=date;nextCount=1}else if(date===nextDate)nextCount++;}
 }
 return {earlier,today:current,future,undated,invalid,nextDate,nextCount};
}
export function showTaskQueueSummary({view,filter,tasksDate,tasksGoalId,hasRead,openCount,visibleCount}){
 // No extra card in dense lists, date/goal scope, or alternate filters. It never replaces a task row.
 return view==='tasks'&&filter==='all'&&!tasksDate&&!tasksGoalId&&hasRead&&openCount<=6&&openCount<=visibleCount;
}
