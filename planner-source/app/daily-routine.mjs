const size=3;
export const ROUTINE_IMPORT_KEY='personal-os-routine-import-v1';
export const blankRoutine=()=>({titles:['','',''],checks:{}});
export function readShortReminderImport(raw){
 try {
  const x=JSON.parse(raw||'null');
  if(!Array.isArray(x)||x.length!==size||x.some(t=>typeof t!=='string'||!t.trim()||Array.from(t.trim()).length>10||/[\r\n\u0000]/.test(t)))return null;
  return x.map(t=>t.trim());
 }catch{return null}
}
const fmt=/^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
export const titlesFrom=(list)=>Array.from({length:size},(_,i)=>typeof list?.[i]==='string'?list[i].trim().slice(0,60):'');
export function readRoutine(raw){
 try {
  const x=JSON.parse(raw||'null');
  if(!x||!Array.isArray(x.titles))return blankRoutine();
  const titles=titlesFrom(x.titles);
  const checks={};
  for(const date of Object.keys(x.checks||{}).filter(s=>fmt.test(s)).sort().slice(-60)){
   const row=x.checks[date];
   if(Array.isArray(row))checks[date]=titles.map((t,i)=>!!t&&row[i]===true);
  }
  return {titles,checks,...(x.setup===true?{setup:true}:{})};
 }catch{return blankRoutine()}
}
export function updateTitles(state,list){
 const titles=titlesFrom(list);
 const checks=Object.fromEntries(Object.entries(state.checks).map(([day,row])=>[day,titles.map((t,i)=>!!t&&t===state.titles[i]&&row[i]===true)]));
 return {titles,checks,setup:true};
}
export function setRoutineCheck(state,day,slot,value){
 if(!fmt.test(day)||!Number.isInteger(slot)||slot<0||slot>=size||!state.titles[slot])return state;
 const row=state.titles.map((t,i)=>!!t&&(i===slot?value:state.checks[day]?.[i]===true));
 const checks=Object.fromEntries(Object.entries({...state.checks,[day]:row}).sort(([a],[b])=>a.localeCompare(b)).slice(-60));
 return {...state,checks};
}
