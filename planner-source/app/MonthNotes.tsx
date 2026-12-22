import {memo,useMemo} from 'react';
import SeasonPostcard from './SeasonPostcard';
import {monthNotes,type MonthEntry} from './month-notes.mjs';
const dayLabel=(iso:string)=>Number(iso.slice(5,7))+'月'+Number(iso.slice(-2))+'日';
function MonthNotes({month,today,family}:{month:string;today:string;family:MonthEntry[]}){
 const data=useMemo(()=>monthNotes(month,today,family),[month,today,family]);
 function familyRow(item:{date:string;title:string}){
  return <li key={item.date+item.title}><time dateTime={item.date}>{dayLabel(item.date)}</time><strong>{item.title}</strong>{item.date===today&&<small>今天</small>}</li>;
 }
 return <section className="month-notes" aria-labelledby="month-notes-title">
  <header><h2 id="month-notes-title">本月节气与家庭日子</h2><span>生活提醒</span></header>
  {!!data.family.length&&<ul className="family-notes" aria-label="家庭日子">{data.family.slice(0,2).map(familyRow)}</ul>}
  {data.family.length>2&&<details><summary>其余 {data.family.length-2} 个家庭日子</summary><ul className="family-notes">{data.family.slice(2).map(familyRow)}</ul></details>}
  {data.terms.length?<ul className="term-notes">{data.terms.map(t=><li key={t.date} className="term-card"><div className="term-date"><time dateTime={t.date}>{dayLabel(t.date)}</time><strong>{t.title}</strong>{t.date===today&&<small>今天</small>}</div><p>{t.note}</p><SeasonPostcard term={t.title}/></li>)}</ul>:<p className="term-fallback">二十四节气用来记季节变化，不是本地天气预报。安排家里出游前，记得再看广州天气。</p>}
 </section>;
}

export default memo(MonthNotes);
