'use client';
import {useEffect,useState} from 'react';
import {canonical} from './channel-core.mjs';
import type {Person} from './channel-core.mjs';
import type {CustomerFollowup} from './customer-followup.mjs';
import {addHistory,bucket,historyOf,mergeFocus,parseFocus,readBatch,validDate} from './follow-board.mjs';
import type {FocusRecord} from './follow-board.mjs';
type Row=FocusRecord&{id:string;kind:'customer'|'channel';progress?:string};
const filters={due:'今天与逾期',undated:'待排期',future:'接下来'};
const TODAY=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export default function FollowBoard({account,people,customers,quickRequest,onConsumeRequest,onSaveCustomer,onRecord}:{account:string;people:Person[];customers:CustomerFollowup[];quickRequest:CustomerFollowup|null;onConsumeRequest:()=>void;onSaveCustomer:(id:string,name:string,note:string,date:string)=>void;onRecord:(kind:Row['kind'],id:string,name:string)=>void}){
 const key='personal-os-channel-focus-v1:'+account;
 const [channels,setChannels]=useState<FocusRecord[]>([]),[ready,setReady]=useState(false),[raw,setRaw]=useState(''),[batch,setBatch]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [selected,setFilter]=useState<keyof typeof filters|null>(null),[edit,setEdit]=useState<Row|null>(null),[details,setDetails]=useState('');
 useEffect(()=>{try{setChannels(parseFocus(localStorage.getItem(key)));setReady(true)}catch{setReady(false);setError('本机重点渠道记录无法读取，未改动原数据。')}},[key]);
 useEffect(()=>{
  if(!quickRequest)return;
  setEdit({id:quickRequest.id,kind:'customer',name:quickRequest.name,note:'',date:'',contact:quickRequest.source});
  setFilter(bucket(quickRequest.date,TODAY()));setBatch(false);setError('');setDetails('');
  requestAnimationFrame(()=>document.getElementById('follow-board')?.scrollIntoView({block:'start'}));
  onConsumeRequest();
 },[quickRequest,onConsumeRequest]);
 const rows:Row[]=[...channels.map(c=>({...c,id:'ch:'+canonical(c.name),kind:'channel' as const})),
 ...customers.filter(c=>c.status!=='paused'&&(c.date||c.next||c.priority==='urgent'||historyOf(c.history).length)).map(c=>({id:c.id,kind:'customer' as const,name:c.name,note:c.next,date:c.date,contact:c.source,progress:c.progress,history:historyOf(c.history)}))];
 if(edit?.kind==='customer'&&!rows.some(x=>x.kind==='customer'&&x.id===edit.id))rows.push({...edit,note:'',date:''});
 const now=TODAY(),counts={due:0,undated:0,future:0};rows.forEach(x=>counts[bucket(x.date,now)]++);
 const filter=selected??(counts.due?'due':counts.undated?'undated':counts.future?'future':'due');
 const shown=rows.filter(x=>bucket(x.date,now)===filter||(edit?.id===x.id&&edit?.kind===x.kind)).sort((a,b)=>a.date.localeCompare(b.date)||a.name.localeCompare(b.name,'zh-CN'));
 function importRows(){
  if(!ready)return;
  try{const {records,added,skipped}=mergeFocus(parseFocus(localStorage.getItem(key)),readBatch(raw));localStorage.setItem(key,JSON.stringify(records));setChannels(records);setBatch(false);setRaw('');setFilter('undated');setNotice('已加入 '+added+' 条'+(skipped?'，已有 '+skipped+' 条未覆盖':'')+'。');setError('')}
  catch(e){setError(e instanceof Error?e.message:'未保存，原名单不变。')}
 }
 function save(e:React.FormEvent){
  e.preventDefault();if(!edit||!edit.note.trim()||!validDate(edit.date))return;
  const note=edit.note.trim();
  try{
   if(edit.kind==='customer')onSaveCustomer(edit.id,edit.name,note,edit.date);
   else{
    const list=parseFocus(localStorage.getItem(key)),old=list.find(x=>'ch:'+canonical(x.name)===edit.id);
    if(!old)throw Error('找不到原跟进记录，请刷新再试。');
    const history=addHistory(old.history,note,edit.date,new Date().toISOString());
    if(old.note&&!old.history?.length)history.push({note:old.note,date:old.date,at:''});
    const next=list.map(x=>x===old?{name:old.name,note,date:edit.date,contact:edit.contact,history}:x);
    localStorage.setItem(key,JSON.stringify(next));setChannels(next);
   }
   setFilter(bucket(edit.date,now));setDetails('');setEdit(null);setError('');setNotice('已记下这次跟进。');
  }catch{setError('未保存，已保留刚才输入的备注。')}
 }
 return <section id="follow-board" className="focus-board" aria-label="跟进工作台">
  <div className="focus-head"><div><h3>跟进工作台</h3><p>先看该跟进谁，聊完记一句、约下次。</p></div><button className="subtle" type="button" disabled={!ready} onClick={()=>{setBatch(!batch);setEdit(null);setError('');setNotice('')}}>{batch?'收起名单':'加入重点渠道'}</button></div>
  {batch&&<div className="focus-editor"><label>重点渠道名单<textarea maxLength={45000} value={raw} onChange={e=>setRaw(e.target.value)} placeholder="每行一位：名字｜下一步备注" rows={4}/></label><p>只加到跟进清单，不新建联系人。同名不覆盖，不自动连关系。</p><button type="button" className="primary" disabled={!raw.trim()} onClick={importRows}>加入跟进清单</button></div>}
  <div className="ch-companies" aria-label="筛选跟进日期">{Object.entries(filters).map(([k,title])=><button type="button" key={k} aria-pressed={filter===k} onClick={()=>{setFilter(k as keyof typeof filters);setEdit(null);setDetails('')}}>{title} {counts[k as keyof typeof filters]}</button>)}</div>
  {error&&<p className="ch-warning" role="alert">{error}</p>}{notice&&<p className="ch-toast" role="status">{notice}</p>}
  {!shown.length&&<p className="focus-empty">{filter==='due'?'没有今天到期或逾期的跟进。没定时间的在「待排期」。':filter==='undated'?'暂时没有待排期的跟进。':'暂时没有已排到未来的跟进。'}</p>}
  <ul className="focus-list">{shown.map(row=>{
   const rkey=row.kind+':'+row.id,person=people.find(p=>p.id===row.contact),active=edit?.id===row.id&&edit?.kind===row.kind;
   return <li key={rkey} className="focus-row"><div className="focus-summary"><div><strong>{row.name}</strong><span>{row.kind==='customer'?'客户':'重点渠道'}{row.date?' · '+(row.date<now?'已逾期 ':'')+row.date:' · 未定日期'}</span></div><button className="subtle" type="button" onClick={()=>{setError('');setNotice('');setBatch(false);setEdit(active?null:{...row,note:'',date:''});setDetails('')}}>{active?'收起':'记跟进'}</button></div>
   {row.note&&<p className="focus-note">{row.note}</p>}{row.progress&&<p className="focus-progress">{row.progress}</p>}
   <div className="focus-links">{(row.kind==='customer'||person)&&<button className="textbtn" type="button" onClick={()=>onRecord(row.kind,row.kind==='channel'?person!.id:row.id,row.name)}>{row.kind==='customer'?'查看客户资料':'打开关联联系人'}</button>}{historyOf(row.history).length>0&&<button className="textbtn" type="button" aria-expanded={details===rkey} onClick={()=>setDetails(details===rkey?'':rkey)}>跟进记录</button>}</div>
   {details===rkey&&<ol className="focus-history">{historyOf(row.history).map((h,i)=><li key={i}><small>{h.at&&Number.isFinite(Date.parse(h.at))?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}).format(new Date(h.at)):'上一次计划'}{h.date?' · 下次 '+h.date:''}</small><p>{h.note}</p></li>)}</ol>}
   {active&&edit&&<form className="focus-editor" onSubmit={save}><label>这次结果、卡点或下一步<textarea autoFocus required maxLength={600} rows={3} value={edit.note} onChange={e=>setEdit({...edit,note:e.target.value})} placeholder="一句话就够，例如：已发方案，周四问反馈。"/></label><label>下次跟进<input type="date" value={edit.date} onChange={e=>setEdit({...edit,date:e.target.value})}/></label>{row.kind==='channel'&&<label>关联已有联系人（可选）<select value={edit.contact} onChange={e=>setEdit({...edit,contact:e.target.value})}><option value="">暂不关联</option>{edit.contact&&!people.some(p=>p.id===edit.contact)&&<option value={edit.contact}>原联系人暂不可用</option>}{people.map(p=><option key={p.id} value={p.id}>{p.name}{p.company?' · '+p.company:''}</option>)}</select></label>}<div className="net-actions"><button type="submit" className="primary" disabled={!edit.note.trim()}>保存跟进</button><button type="button" className="subtle" onClick={()=>setEdit(null)}>取消</button></div></form>}
   </li>;
  })}</ul>
 </section>
}
