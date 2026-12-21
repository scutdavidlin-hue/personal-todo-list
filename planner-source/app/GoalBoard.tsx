import {groupGoals,OTHER_GOALS,periodLabel,type GoalWindow} from '../public/goal-periods.mjs';

export type Goal = {id:string;title:string;scope:string;next:string;period:string;note?:string;originalPeriod?:string;originalTitle?:string;originalNote?:string;originalNext?:string};
type Props = {goals:Goal[];windows:GoalWindow;state:string;refresh:()=>void;onAdd:(period:string)=>void;onEdit:(goal:Goal)=>void;onStep:(goal:Goal)=>void;linked:(goal:Goal)=>boolean};
export default function GoalBoard({goals,windows,state,refresh,onAdd,onEdit,onStep,linked}:Props) {
 const {buckets,history}=groupGoals(goals,windows);
 function entry(g:Goal) {
  return <li className="goal-page" key={g.id}>
   <button className="goal-open" type="button" onClick={()=>onEdit(g)} aria-label={'编辑目标：'+g.title}><strong>{g.title}</strong><span aria-hidden="true">›</span></button>
   {!!g.note?.trim()&&<p className="goal-note">{g.note}</p>}
   {g.next&&<button className="goal-next" type="button" onClick={()=>onStep(g)}><span>{linked(g)?'打开关联任务':'把这一步加入任务'}</span><span>{g.next}</span></button>}
  </li>;
 }
 function slot(period:string,index?:number) {
  const entries=buckets.get(period)??[];
  const label=periodLabel(period);
  const relative=index===undefined?'不限时间':period.startsWith('month:')?(index?'下个月':'本月'):(index?'明年':'今年');
  return <section className="goal-slot" key={period} aria-label={label}>
   <header className="goal-slot-top"><div><span className="goal-relative">{relative}</span><h3>{label}</h3></div><button className="goal-add" type="button" aria-label={label+'添加目标'} onClick={()=>onAdd(period)}><span aria-hidden="true">＋</span> 写目标</button></header>
   {entries.length?<ul className="goal-pages">{entries.map(entry)}</ul>:<p className="goal-slot-empty">{relative==='不限时间'?'想做的事，不必给自己设截止时间。':state.startsWith('正在')?'正在读取…':'还没写目标。'}</p>}
  </section>;
 }
 return <div className="goal-book">
  {state&&<p className="goal-status" role="status">{state}{state.startsWith('暂未')&&<button type="button" className="textbtn" onClick={refresh}>重试</button>}</p>}
  <section className="goal-family monthly" aria-labelledby="goal-monthly"><h2 id="goal-monthly">月度目标</h2><p>当下要推进的两个月。</p><div className="goal-slots">{windows.months.map(slot)}</div></section>
  <section className="goal-family yearly" aria-labelledby="goal-yearly"><h2 id="goal-yearly">年度目标</h2><p>先看今年，再想明年。</p><div className="goal-slots">{windows.years.map(slot)}</div></section>
  <section className="goal-family timeless" aria-label="其他目标">{slot(OTHER_GOALS)}</section>
  {!!history.length&&<details className="goal-history"><summary>历史与其他时间的目标（{history.reduce((n,[,rows])=>n+rows.length,0)}）</summary>
   {history.map(([period,rows])=><section className="goal-history-group" key={period}><h3>{periodLabel(period)}</h3><ul className="goal-pages">{rows.map(entry)}</ul></section>)}
  </details>}
 </div>;
}
