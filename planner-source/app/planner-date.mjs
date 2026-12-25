// A calendar date is a civil date, not an instant in the current device timezone.
// Parse and render the same canonical yyyy-mm-dd via UTC; never omit a different year.
const shortDate = new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'short',timeZone:'UTC'});
const longDate = new Intl.DateTimeFormat('zh-CN',{year:'numeric',month:'long',day:'numeric',weekday:'short',timeZone:'UTC'});
export function civilDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const timestamp=new Date(value+'T12:00:00Z');
 if(!Number.isFinite(timestamp.getTime())||timestamp.toISOString().slice(0,10)!==value)return null;
 return timestamp;
}
export function formatPlannerDate(date,referenceDate){
 const timestamp=civilDate(date);
 if(!timestamp)return '日期待核对';
 const sameYear=Boolean(civilDate(referenceDate))&&date.slice(0,4)===referenceDate.slice(0,4);
 return (sameYear?shortDate:longDate).format(timestamp);
}
