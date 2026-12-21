import {OTHER_GOALS,periodLabel,planMonthlyGoals,type GoalWindow} from '../public/goal-periods.mjs';

export type Goal = {id:string;title:string;scope:string;next:string;period:string;status?:string;done?:boolean;note?:string;originalPeriod?:string;originalTitle?:string;originalNote?:string;originalNext?:string};
type Props = {goals:Goal[];windows:GoalWindow;state:string;refresh:()=>void;onAdd:(period:string)=>void;onEdit:(goal:Goal)=>void;onStep:(goal:Goal)=>void;linked:(goal:Goal)=>boolean};
export default function GoalBoard({goals,windows,state,refresh,onAdd,onEdit,onStep,linked}:Props) {
 const {next,monthly,other,history}=planMonthlyGoals(goals,windows);
 function entry(g:Goal,tag?:string) {
  return <li className="goal-page" key={g.id}>
   <button className="goal-open" type="button" onClick={()=>onEdit(g)} aria-label={'编辑目标：'+g.title}><strong>{g.title}</strong><span aria-hidden="true">›</span></button>
   {(tag||g.status==='Completed')&&<small className="goal-origin">{tag||'已完成'}</small>}
   {!!g.note?.trim()&&<p className="goal-note">{g.note}</p>}
   {g.next&&g.status!=='Completed'&&<button className="goal-next" type="button" onClick={()=>onStep(g)}><span>{linked(g)?'打开关联任务':'把这一步加入任务'}</span><span>{g.next}</span></button>}
  </li>;
 }
 return <div className="goal-book">
  {state&&<p className="goal-status" role="status">{state}{state.startsWith('暂未')&&<button type="button" className="textbtn" onClick={refresh}>重试</button>}</p>}
  <section className="goal-family monthly" aria-labelledby="goal-monthly">
   <div className="goal-slot-top"><div><h2 id="goal-monthly">{periodLabel(next)}计划</h2><p>本月未完成的目标继续显示，跨月自动延续。</p></div>
   <button className="goal-add" type="button" aria-label="写下月目标" onClick={()=>onAdd(next)}>＋ 写下月目标</button></div>
   {monthly.length?<ul className="goal-pages">{monthly.map(({goal,kind})=>entry(goal,kind==='carry'?'延续自 '+periodLabel(goal.period):kind==='current'?'本月未完成':'下月计划'))}</ul>:<p className="goal-slot-empty">{state.startsWith('正在')?'正在读取…':'还没写目标。'}</p>}
  </section>
  <section className="goal-family timeless" aria-labelledby="goal-timeless"><div className="goal-slot-top"><div><h2 id="goal-timeless">其他目标</h2><p>不必设截止时间。</p></div><button className="goal-add" type="button" aria-label="写其他目标" onClick={()=>onAdd(OTHER_GOALS)}>＋ 写目标</button></div>
   {other.length?<ul className="goal-pages">{other.map(g=>entry(g))}</ul>:<p className="goal-slot-empty">还没写目标。</p>}
  </section>
  {!!history.length&&<details className="goal-history"><summary>已完成与其他时间的目标（{history.reduce((n,[,rows])=>n+rows.length,0)}）</summary>
   {history.map(([period,rows])=><section className="goal-history-group" key={period}><h3>{periodLabel(period)}</h3><ul className="goal-pages">{rows.map(g=>entry(g))}</ul></section>)}
  </details>}
 </div>;
}
