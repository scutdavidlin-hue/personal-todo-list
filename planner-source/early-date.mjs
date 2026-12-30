// Public bootstrap only. Compute the current Beijing day (UTC+8) once.
// Historical labels use civil dates, not instants in the device timezone.
export function beijingToday(now){
 return new Date(now+8*3600000).toISOString().slice(0,10);
}
export function formatPlannerDate(date,today){
 const y=date.slice(0,4);
 const wd=new Date(date+'T00:00:00Z').getUTCDay();
 return (y===today.slice(0,4)?'':y+'年')+(+date.slice(5,7))+'月'+(+date.slice(8))+'日周'+'日一二三四五六'[wd];
}
