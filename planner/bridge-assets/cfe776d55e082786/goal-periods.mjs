const yearPattern = /^(?:20\d{2}|21\d{2}|2200)$/;
const monthPattern = /^20\d{2}-(?:0[1-9]|1[0-2])$/;
const dayPattern = /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])$/;
export const OTHER_GOALS = 'other';
export function periodLabel(period) {
 if (period === OTHER_GOALS) return '其他目标';
 const [kind, value] = period.split(':');
 if (kind === 'year') return value+' 年';
 const [year,month,day] = (value||'').split('-');
 return kind === 'month' ? year+' 年 '+Number(month)+' 月'
  : kind === 'day' ? year+' 年 '+Number(month)+' 月 '+Number(day)+' 日' : '其他目标';
}
export function goalWindow(today) {
 const year=Number(today.slice(0,4)),month=Number(today.slice(5,7));
 if (!dayPattern.test(today)) throw new RangeError('需要北京时间日期');
 return {
  years:['year:'+year,'year:'+(year+1)],
  months:['month:'+today.slice(0,7),'month:'+(month===12?year+1:year)+'-'+String(month===12?1:month+1).padStart(2,'0')],
 };
}
export function storedGoalPeriod(row) {
 if (dayPattern.test(row.target_date||'')) return 'day:'+row.target_date;
 if (monthPattern.test(row.target_month||'')) return 'month:'+row.target_month;
 if (yearPattern.test(String(row.target_year||''))) return 'year:'+row.target_year;
 return OTHER_GOALS;
}
export function goalPeriodPatch(period) {
 const patch={target_date:null,target_month:null,target_year:null};
 if (period === OTHER_GOALS) return patch;
 const [kind,value,excess]=period.split(':');
 if (excess === undefined && kind === 'year' && yearPattern.test(value)) return {...patch,target_year:Number(value)};
 if (excess === undefined && kind === 'month' && monthPattern.test(value)) return {...patch,target_month:value};
 throw new RangeError('请选择有效的目标年份或月份');
}
export function groupGoals(goals,window) {
 const current=[...window.months,...window.years,OTHER_GOALS];
 const buckets=new Map(current.map(p=>[p,[]]));
 const history=new Map();
 for (const goal of goals) {
  const period=goal.period||OTHER_GOALS;
  const group=buckets.get(period);
  if (group) group.push(goal);
  else if (history.has(period)) history.get(period).push(goal);
  else history.set(period,[goal]);
 }
 return {buckets,history:[...history].sort(([a],[b])=>b.split(':')[1].localeCompare(a.split(':')[1])||a.localeCompare(b))};
}

// Monthly carry-forward is a view of the original goal, not a database write.
export function planMonthlyGoals(goals, window) {
 const [current,next]=window.months;
 const monthly=[], other=[], history=new Map(), seen=new Set();
 const inactive=new Set(['Completed','Dropped','Archived','Paused']);
 const addHistory=(period,goal)=>{
  if(!history.has(period))history.set(period,[]);
  history.get(period).push(goal);
 };
 for(const goal of goals){
  const period=goal.period||OTHER_GOALS;
  if(period.startsWith('year:'))continue;
  if(goal.id&&seen.has(goal.id))continue;
  if(goal.id)seen.add(goal.id);
  if(period===OTHER_GOALS){other.push(goal);continue;}
  if(period.startsWith('month:')&&monthPattern.test(period.slice(6))&&period<=next&&!inactive.has(goal.status)){
   monthly.push({goal,kind:period===next?'planned':period===current?'current':'carry'});
  }else addHistory(period,goal);
 }
 const priority={carry:0,current:1,planned:2};
 monthly.sort((a,b)=>priority[a.kind]-priority[b.kind]);
 return {current,next,monthly,other,history:[...history].sort(([a],[b])=>(b.split(':')[1]||b).localeCompare(a.split(':')[1]||a)||a.localeCompare(b))};
}
