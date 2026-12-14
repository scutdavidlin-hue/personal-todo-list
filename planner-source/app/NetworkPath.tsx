'use client';
import type {Person} from './channel-core.mjs';
import {stages} from './channel-core.mjs';
type Node={title:string;meta?:string;uncertain?:boolean;onClick?:()=>void};
export function Line({nodes,dashed=false,label}:{nodes:Node[];dashed?:boolean;label:string}){
 return <ol className={'net-line'+(dashed?' net-dashed':'')} aria-label={label}>{nodes.map((n,i)=><li key={i} className={n.uncertain?'net-uncertain':undefined}>
 {i>0&&<span className="net-arrow" aria-hidden="true">›</span>}
 {n.onClick?<button type="button" className="net-node" onClick={n.onClick}><b>{n.title}</b>{n.meta&&<small>{n.meta}</small>}</button>:<span className="net-node"><b>{n.title}</b>{n.meta&&<small>{n.meta}</small>}</span>}
 </li>)}</ol>
}
export function PersonalPath({path,onPerson,customer,ledgerClient=false}:{path:Person[];onPerson:(p:Person)=>void;customer?:string;ledgerClient?:boolean}){
 const nodes:Node[]=[{title:'我',meta:'起点'},...path.map((p,i)=>({title:p.name,meta:['一层','二层','三层'][i]+' · '+stages[p.status],onClick:()=>onPerson(p)}))];
 if(customer)nodes.push({title:customer,meta:ledgerClient?'台账线索 · 待确认':'手工记录的关联企业',uncertain:ledgerClient});
 return <Line nodes={nodes} dashed={path.some(p=>p.status==='clue')} label="手工记录的个人关系链"/>
}
