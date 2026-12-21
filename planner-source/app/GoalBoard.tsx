import {OTHER_GOALS,periodLabel,planMonthlyGoals,type GoalWindow} from '../public/goal-periods.mjs';

export type Goal = {id:string;title:string;scope:string;next:string;period:string;status?:string;done?:boolean;note?:string;originalPeriod?:string;originalTitle?:string;originalNote?:string;originalNext?:string};
type Props = {goals:Goal[];windows:GoalWindow;state:string;refresh:()=>void;onAdd:(period:string)=>void;onEdit:(goal:Goal)=>void;onStep:(goal:Goal)=>void;linked:(goal:Goal)=>boolean};
function Plus(){return <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><path d="M5 12h14m-7-7v14"/></svg>}
function Chevron(){return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m10 7 5 5-5 5"/></svg>}
export default function GoalBoard({goals,windows,state,refresh,onAdd,onEdit,onStep,linked}:Props) {
 const {next,monthly,other,history}=planMonthlyGoals(goals,windows);
 const loading=state.startsWith('正在');
 function entry(g:Goal,tag?:string) {
  const preview=g.note?.split(/\r?\n/).map(line=>line.trim()).find(Boolean);
  return <li className="goal-page" key={g.id}>
   <button className="goal-open" type="button" onClick={()=>onEdit(g)} aria-label={'编辑目标：'+g.title}>
    <span className="goal-entry-copy"><strong>{g.title}</strong>{preview&&<span className="goal-preview">{preview}</span>}</span>
    <span className="goal-entry-meta">{(tag||g.status==='Completed')&&<small className="goal-origin">{tag||'已完成'}</small>}<Chevron/></span>
   </button>
   {g.next&&g.status!=='Completed'&&<button className="goal-next" type="button" onClick={()=>onStep(g)} aria-label={(linked(g)?'打开关联任务：':'把这一步加入任务：')+g.next}><span>{g.next}</span><Chevron/></button>}
  </li>;
 }
 function empty(){return <p className="goal-slot-empty">{loading?'正在读取…':'暂无目标'}</p>}
 return <div className="goal-book">
  {state.startsWith('暂未')&&<p className="goal-status" role="status">{state}<button type="button" className="textbtn" onClick={refresh}>重试</button></p>}
  <section className="goal-family monthly" aria-labelledby="goal-monthly">
   <header className="goal-section-heading"><h2 id="goal-monthly">{periodLabel(next)}计划</h2><button className="goal-add" type="button" aria-label="写下月目标" onClick={()=>onAdd(next)}><Plus/> 写目标</button></header>
   {monthly.length?<ul className="goal-pages">{monthly.map(({goal,kind})=>entry(goal,kind==='carry'?'延续自 '+periodLabel(goal.period):kind==='current'?'本月':undefined))}</ul>:empty()}
  </section>
  <section className="goal-family timeless" aria-labelledby="goal-timeless">
   <header className="goal-section-heading"><h2 id="goal-timeless">其他目标</h2><button className="goal-add" type="button" aria-label="写其他目标" onClick={()=>onAdd(OTHER_GOALS)}><Plus/> 写目标</button></header>
   {other.length?<ul className="goal-pages">{other.map(g=>entry(g))}</ul>:empty()}
  </section>
  {!!history.length&&<details className="goal-history"><summary><span>历史目标</span><small>{history.reduce((n,[,rows])=>n+rows.length,0)}</small><Chevron/></summary>
   {history.map(([period,rows])=><section className="goal-history-group" key={period}><h3>{periodLabel(period)}</h3><ul className="goal-pages">{rows.map(g=>entry(g))}</ul></section>)}
  </details>}
 </div>;
}
