import {civilDate} from './planner-date.mjs';
// Only actual open task rows, with the same effective date as the existing date scope.
// This is not another data source and never projects independent calendar events as tasks.
export function dateWaypoints(tasks,selectedDate,settled){
 const selected=civilDate(selectedDate),blank={settled:false,points:[],undated:0,invalid:0,otherCount:0};
 if(!selected||!settled)return blank;
 const days=new Map();let undated=0,invalid=0;
 for(const task of tasks){
  if(task.done)continue;
  const date=task.scheduledDate||task.date;
  if(!date){undated++;continue}
  if(!civilDate(date)){invalid++;continue}
  if(date!==selectedDate)days.set(date,(days.get(date)||0)+1);
 }
 const dates=[...days.keys()].sort();
 const prior=dates.filter(date=>date<selectedDate).slice(-1);
 const later=dates.filter(date=>date>selectedDate).slice(0,2);
 const point=(date,kind)=>({date,kind,count:days.get(date),daysAway:Math.round((civilDate(date)-selected)/86400000)});
 // Future work is the primary action. On a short phone the next date must be the first tap, not clipped below the previous-date link.
 return {settled:true,points:[...later.map((date,i)=>point(date,i===0?'next':'later')),...prior.map(date=>point(date,'prior'))],undated,invalid,otherCount:dates.reduce((total,date)=>total+days.get(date),0)};
}
export function showDateWaypoints({view,tasksDate,tasksGoalId,hasRead,recordCount,visibleCount,eventCount}){
 return view==='tasks'&&Boolean(tasksDate)&&!tasksGoalId&&hasRead&&recordCount<=visibleCount&&recordCount+eventCount<=4;
}
