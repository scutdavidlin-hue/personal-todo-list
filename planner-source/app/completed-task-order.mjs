const beijingDay=new Intl.DateTimeFormat('sv-SE',{
 timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'
});
const dateOnly=/^\d{4}-\d{2}-\d{2}$/;
const zonedTime=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i;
export function completionFields(value){
 if(typeof value!=='string')return {};
 if(dateOnly.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00+08:00')))return {completedDate:value};
 if(!zonedTime.test(value))return {};
 const n=Date.parse(value);
 if(!Number.isFinite(n))return {};
 return {completedAt:value,completedDate:beijingDay.format(n)};
}
export function orderCompletedTasks(tasks){
 return tasks.filter(t=>t.done).map(t=>{
  const completion=completionFields(t.completedAt);
  const date=completion.completedDate||completionFields(t.completedDate).completedDate||'';
  const at=completion.completedAt?Date.parse(completion.completedAt):null;
  return {t,date,at};
 }).sort((a,b)=>b.date.localeCompare(a.date)||((b.at??-Infinity)-(a.at??-Infinity)||0)).map(({t,date})=>({...t,completedDate:date}));
}
