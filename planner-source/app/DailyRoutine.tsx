import {useEffect,useRef,useState} from 'react';
import {blankRoutine,readRoutine,setRoutineCheck,updateTitles,type Routine} from './daily-routine.mjs';

export default function DailyRoutine({account,date}:{account:string;date:string}){
 const [model,setModel]=useState<Routine>(blankRoutine),[values,setValues]=useState<string[]|null>(null),[notice,setNotice]=useState('');
 const dialog=useRef<HTMLDialogElement>(null);
 const key='personal-os-routine-v1:'+account;
 useEffect(()=>{try{setModel(readRoutine(localStorage.getItem(key)))}catch{setNotice('此浏览器不能保存当日待办。')}},[key]);
 useEffect(()=>{const d=dialog.current;if(values&&!d?.open)d?.showModal();else if(!values&&d?.open)d.close()},[values]);
 function save(next:Routine){
  try{localStorage.setItem(key,JSON.stringify(next));setModel(next);setNotice('');return true}
  catch{setNotice('此浏览器不能保存当日待办。');return false}
 }
 const checked=model.checks[date]||[];
 const count=model.titles.filter(Boolean).length,done=model.titles.filter((t,i)=>t&&checked[i]).length;
 return <section className="daily-routine" aria-labelledby="daily-routine-title">
  <div className="daily-routine-head"><h2 id="daily-routine-title">当日待办 <small>每天重复</small></h2>
   {count>0&&<span className="daily-count">{done}/{count} 完成</span>}
   <button type="button" className="daily-edit" onClick={()=>setValues([...model.titles])}>编辑</button></div>
  <ol className="daily-slots">{model.titles.map((title,i)=><li key={i}>
   {title?<label className="daily-slot"><input type="checkbox" checked={checked[i]===true} onChange={e=>save(setRoutineCheck(model,date,i,e.target.checked))}/><span>{title}</span></label>
    :<button type="button" className="daily-slot empty-slot" aria-label={'设置待办 '+(i+1)} onClick={()=>setValues([...model.titles])}><span className="daily-slot-dot" aria-hidden="true"/><span>待办 {i+1} · 待设置</span></button>}
  </li>)}</ol>
  {notice&&!values&&<p role="alert" className="daily-routine-note">{notice}</p>}
  <dialog ref={dialog} className="routine-dialog" aria-labelledby="routine-editor-title" onClose={()=>setValues(null)}>
   {values&&<form className="dialog-inner" onSubmit={e=>{e.preventDefault();if(save(updateTitles(model,values)))setValues(null)}}>
    <h2 id="routine-editor-title">设置每天待办</h2><p>名称每天沿用，勾选按北京时间每天重置。只保存在这台设备，不会重复创建 Google 待办。</p>
    <div className="form-fields">{values.map((item,i)=><label key={i}>待办 {i+1}<input value={item} placeholder="先留空也可以" maxLength={60} onChange={e=>setValues(values.map((v,n)=>n===i?e.target.value:v))}/></label>)}</div>
    {notice&&<p role="alert">{notice}</p>}
    <div className="routine-actions"><button type="button" className="subtle" onClick={()=>setValues(null)}>取消</button><button type="submit" className="primary">保存</button></div>
   </form>}
  </dialog>
 </section>;
}
