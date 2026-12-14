'use client';
import {useEffect,useState} from 'react';
import {getMark,parseProjects,projectGroups,setMark} from './customer-projects.mjs';
import type {ProjectMarks} from './customer-projects.mjs';
export default function CustomerProjects({account,customerId,name}:{account:string;customerId:string;name:string}){
 const key='personal-os-customer-projects-v1:'+account;
 const [rows,setRows]=useState<ProjectMarks>({}),[ready,setReady]=useState(false),[error,setError]=useState('');
 useEffect(()=>{try{setRows(parseProjects(localStorage.getItem(key)));setReady(true);setError('')}catch{setRows({});setReady(false);setError('无法读取本机项目清单，未覆盖原记录。')}},[key]);
 const all=projectGroups.flatMap(g=>g.items),marked=all.filter(([id])=>getMark(rows,customerId,id).checked).length;
 function change(id:string,checked:boolean){
  if(!ready)return;
  try{const value=setMark(parseProjects(localStorage.getItem(key)),customerId,id,checked);localStorage.setItem(key,JSON.stringify(value));setRows(value);setError('')}
  catch{setError('未保存这次修改，请检查设备存储。')}
 }
 return <details className="customer-projects"><summary>合作项目清单 {ready&&<span>{marked}/{all.length} 已勾</span>}</summary>
  <div className="customer-project-body" role="group" aria-label={name+'合作项目清单'}>
   <p>脱贫人口按你的口径默认勾选，不代表已逐家核实；其他项目勾选前先确认。</p>
   {error&&<p className="ch-warning" role="alert">{error}</p>}
   {ready&&projectGroups.map(g=><fieldset key={g.title}><legend>{g.title}</legend>{g.items.map(([id,label])=>{const m=getMark(rows,customerId,id);return <div className="project-mark" key={id}><label><input type="checkbox" checked={m.checked} onChange={e=>change(id,e.target.checked)}/>{label}</label>{id==='poverty'&&m.initial&&<button className="subtle" type="button" onClick={()=>change(id,true)}>确认默认</button>}</div>})}</fieldset>)}
  </div>
 </details>
}
