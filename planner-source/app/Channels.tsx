'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {ME,MAX_PEOPLE,canonical,levels,pathsTo,searchCompany,stages,validate} from './channel-core.mjs';
import type {Person,Stage} from './channel-core.mjs';
import CustomerLedger from './CustomerLedger';
import './channels.css';
const chips=['','一层','二层','三层'];
const fresh=(via=ME):Person=>({id:'',name:'',company:'',role:'',note:'',status:via===ME?'known':'clue',via:[via]});
function Mark({k}:{k:'people'|'search'|'link'|'plus'|'close'}){
 const shape={people:<><circle cx="8" cy="8" r="3"/><path d="M3 19v-2a5 5 0 0 1 10 0v2m2-13a3 3 0 0 1 0 6m1 2a4 4 0 0 1 4 4v1"/></>,search:<><circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5"/></>,link:<><circle cx="5" cy="12" r="2.4"/><circle cx="19" cy="5" r="2.4"/><circle cx="19" cy="19" r="2.4"/><path d="m7 11 9.5-5m-9.5 7 9.5 5"/></>,plus:<path d="M12 5v14m-7-7h14"/>,close:<path d="m6 6 12 12M18 6 6 18"/>}[k];
 return <svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{shape}</svg>
}
export default function Channels({account}:{account:string}){
 const key='personal-os-channels-v1:'+account;
 const [nodes,setNodes]=useState<Person[]>([]),[ready,setReady]=useState(false),[block,setBlock]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const [mode,setMode]=useState<'contacts'|'search'|'customers'|'channels'>('customers'),[query,setQuery]=useState(''),[selected,setSelected]=useState(''),[layer,setLayer]=useState(0),[find,setFind]=useState('');
 const [edit,setEdit]=useState<Person|null>(null),[remove,setRemove]=useState(false);
 const dlg=useRef<HTMLDialogElement>(null),dialogTitle=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  setReady(false);setBlock('');
  try{const raw=localStorage.getItem(key);const list=raw?JSON.parse(raw):[];const issue=validate(list);if(issue)throw Error(issue);setNodes(list);setReady(true)}
  catch{setNodes([]);setBlock('无法读取本机渠道记录。为避免覆盖原记录，暂不开放编辑。')}
 },[key]);
 useEffect(()=>{const d=dlg.current;if(!d)return;if(edit&&!d.open){d.showModal();dialogTitle.current?.focus()}if(!edit&&d.open)d.close()},[edit]);
 useEffect(()=>{if(!notice)return;const t=setTimeout(()=>setNotice(''),2200);return()=>clearTimeout(t)},[notice]);
 const depth=useMemo(()=>levels(nodes),[nodes]);
 const known=nodes.filter(p=>(!layer||depth.get(p.id)===layer)&&[p.name,p.company,p.role].some(v=>canonical(v).includes(canonical(find)))).sort((a,b)=>(depth.get(a.id)||0)-(depth.get(b.id)||0)||a.name.localeCompare(b.name,'zh-CN'));
 const companies=Array.from(new Map(nodes.filter(p=>canonical(p.company).includes(canonical(query))&&p.company).map(p=>[canonical(p.company),p.company])).values()).slice(0,16);
 const routes=useMemo(()=>searchCompany(nodes,query,selected),[nodes,query,selected]);
 const current=edit?.id?nodes.find(p=>p.id===edit.id):undefined;
 const allowedParents=nodes.filter(p=>p.id!==edit?.id&&(depth.get(p.id)||0)<3);
 const counts=[nodes.length,...[1,2,3].map(i=>nodes.filter(p=>depth.get(p.id)===i).length)];
 function open(p:Person){setError('');setRemove(false);setEdit({...p,via:p.via.slice()})}
 function close(){setEdit(null);setError('');setRemove(false)}
 function persist(list:Person[],message:string){
  const issue=validate(list);if(issue){setError(issue);return}
  try{localStorage.setItem(key,JSON.stringify(list));setNodes(list);close();setNotice(message)}
  catch{setError('设备存储空间不足或被禁用，未保存。')}
 }
 function save(e:React.FormEvent){
  e.preventDefault();if(!edit||!edit.name.trim()||!ready)return;
  const person={...edit,id:edit.id||crypto.randomUUID(),name:edit.name.trim(),company:edit.company.trim(),role:edit.role.trim(),note:edit.note.trim()};
  const duplicate=nodes.find(p=>p.id!==person.id&&canonical(p.name)===canonical(person.name)&&canonical(p.company)===canonical(person.company));
  if(duplicate){setError('已有相同姓名和企业的联系人。请打开原记录编辑，给同一个人补一个关系来源。');return}
  persist(current?nodes.map(p=>p.id===person.id?person:p):[...nodes,person],'关系已保存到本机');
 }
 function drop(){
  if(!current)return;
  if(nodes.some(p=>p.via.includes(current.id))){setError('还有联系人通过这位联系人连接。先调整下游联系人的介绍人，再移除。');setRemove(false);return}
  persist(nodes.filter(p=>p.id!==current.id),'已移除这条本机记录');
 }
 function firstVia(v:string){if(!edit)return;setEdit({...edit,via:[v,...edit.via.slice(1).filter(x=>x!==v)],status:!edit.id?(v===ME?'known':'clue'):edit.status})}
 function setMore(i:number,v:string){if(!edit)return;setEdit({...edit,via:edit.via.map((x,j)=>j===i?v:x)})}
 function viaChoices(exclude:string[]){return <><option value={ME} disabled={exclude.includes(ME)}>我直接认识</option>{allowedParents.map(p=><option key={p.id} value={p.id} disabled={exclude.includes(p.id)}>{p.name} · {chips[depth.get(p.id)||0]}{p.company?' · '+p.company:''}</option>)}</>}
 const firstCurrentRoute=current?pathsTo(nodes,current.id,1)[0]:undefined;
 return <section className="channel-card" aria-label="渠道与客户">
  <div className="ch-head"><div><span className="cal-kicker">MY NETWORK</span><h2>渠道与客户</h2><p>从客户倒查渠道，从渠道回看客户。确认过的人脉可单独记录。</p></div><button className="primary" disabled={!ready||nodes.length>=MAX_PEOPLE} onClick={()=>open(fresh())}><Mark k="plus"/>记一条关系</button></div>
  {block&&<p className="ch-warning" role="alert">{block}</p>}
  <div className="ch-tabs" aria-label="渠道视图"><button aria-pressed={mode==='customers'} onClick={()=>setMode('customers')}>客户</button><button aria-pressed={mode==='channels'} onClick={()=>setMode('channels')}>渠道</button><button aria-pressed={mode==='contacts'} onClick={()=>setMode('contacts')}><Mark k="people"/>我的关系</button><button aria-pressed={mode==='search'} onClick={()=>setMode('search')}><Mark k="search"/>查手工路径</button></div>
  {(mode==='customers'||mode==='channels')?<CustomerLedger account={account} view={mode} onView={setMode}/>:mode==='contacts'?<>
   <div className="ch-levels" aria-label="按关系层级查看">{counts.map((n,i)=><button key={i} aria-pressed={layer===i} onClick={()=>setLayer(i)}><span>{i===0?'全部联系人':chips[i]+'关系'}</span><strong>{n}</strong><small>{['从我出发','我直接认识','朋友的朋友','再经一位介绍人'][i]}</small></button>)}</div>
   {nodes.length>0&&<label className="ch-search"><Mark k="search"/><input type="search" placeholder="搜索人名、企业或岗位" value={find} onChange={e=>setFind(e.target.value)} aria-label="搜索已记录关系"/></label>}
   {!known.length?<div className="ch-empty"><span className="mini lavender"><Mark k="link"/></span><strong>{nodes.length?'没找到符合条件的关系':'先记下一位你直接认识的人'}</strong><span>{nodes.length?'试试切回全部，或换个关键词。':'之后从他的记录点「补下一层」，关系自然串起来。'}</span></div>:
    <ul className="ch-people">{known.map(p=><li key={p.id}><button className="ch-person" onClick={()=>open(p)}><span className="ch-avatar" aria-hidden="true">{Array.from(p.name)[0]}</span><span><strong>{p.name}</strong><small>{[p.company,p.role].filter(Boolean).join(' · ')||'还未记关联企业或岗位'}</small></span><span className="ch-pill">{chips[depth.get(p.id)||0]}</span></button>{(depth.get(p.id)||0)<3&&<button className="subtle ch-branch" onClick={()=>open(fresh(p.id))} aria-label={'补下一层：'+p.name}>补下一层</button>}</li>)}</ul>}
  </>:<>
   <label className="ch-search"><Mark k="search"/><input type="search" placeholder="输入想触达的企业名称" aria-label="企业名称" value={query} onChange={e=>{setQuery(e.target.value);setSelected('')}}/></label>
   {!!query.trim()&&companies.length>0&&<div className="ch-companies" aria-label="匹配的企业">{companies.map(c=><button key={c} aria-pressed={selected===c} onClick={()=>setSelected(selected===c?'':c)}>{c}</button>)}</div>}
   {!routes.length?<div className="ch-empty"><span className="mini lavender"><Mark k="link"/></span><strong>{query.trim()?'已记录关系里没有到这家企业的路径':'先输入你想找的企业'}</strong><span>{query.trim()?'可以补一位关联这家企业的联系人，再来查。':'只显示你亲手记录的路径，不推测陌生人的关系。'}</span></div>:
   <div className="ch-results"><p>先显示层数少的路径。找到线索不代表对方同意引荐。</p>{routes.map(path=>{const last=path.at(-1)!;return <article key={path.map(p=>p.id).join('/') } className="ch-route">
    <div><b>{last.company}</b><span className={'ch-pill '+(last.status==='ready'?'ch-ready':'')}>{chips[path.length]} · {stages[last.status]}</span></div>
    <ol aria-label="引荐路径"><li className="ch-self">我</li>{path.map((p,i)=><li key={p.id}><button onClick={()=>open(p)} title={p.name}>{p.name}{i===path.length-1&&p.role&&<small>{p.role}</small>}</button></li>)}</ol>
    <div className="ch-next">第一步：{path.length===1?'直接联系':'先找'}<strong>{path[0].name}</strong>{path.length>1?'，确认能否帮忙引荐。':'。'}</div>
   </article>})}</div>}
  </>}
  <div className="ch-privacy">导入台账与手工关系仅保存在当前设备的 Web App，不上传或跨设备同步。</div>
  {notice&&<p className="ch-toast" role="status">{notice}</p>}
  <dialog className="ch-dialog" ref={dlg} onCancel={close} onClick={e=>{if(e.target===dlg.current)close()}} aria-labelledby="ch-dialog-title">
   {edit&&<div className="dialog-inner"><button className="icon-button dismiss" aria-label="关闭渠道记录" onClick={close}><Mark k="close"/></button>
    <span className="eyebrow">关系记录</span><h2 id="ch-dialog-title">{edit.id?'编辑联系人':'记一位联系人'}</h2>
    {!!firstCurrentRoute?.length&&<p className="ch-preview-path">{['我',...firstCurrentRoute.map(p=>p.name)].join(' → ')}</p>}
    <form onSubmit={save} className="ch-form"><div className="form-fields">
     <label>怎么认识的<select aria-label="怎么认识的" value={edit.via[0]} onChange={e=>firstVia(e.target.value)}>{viaChoices(edit.via.slice(1))}</select></label>
     {edit.via.slice(1).map((v,j)=><div className="ch-via-row" key={j}><label>另一个关系来源<select aria-label={'另一个关系来源 '+(j+1)} value={v} onChange={e=>setMore(j+1,e.target.value)}>{viaChoices(edit.via.filter((_,i)=>i!==j+1))}</select></label><button type="button" className="subtle" onClick={()=>setEdit({...edit,via:edit.via.filter((_,i)=>i!==j+1)})}>移除来源</button></div>)}
     {edit.id&&edit.via.length<4&&[ME,...allowedParents.map(p=>p.id)].some(x=>!edit.via.includes(x))&&<button type="button" className="textbtn ch-more" onClick={()=>{const extra=[ME,...allowedParents.map(p=>p.id)].find(x=>!edit.via.includes(x));if(extra)setEdit({...edit,via:[...edit.via,extra]})}}>＋ 添加另一个关系来源</button>}
     <label>联系人姓名<input ref={dialogTitle} required maxLength={80} value={edit.name} onChange={e=>setEdit({...edit,name:e.target.value})}/></label>
     <label>关联企业（可留空）<input maxLength={120} value={edit.company} onChange={e=>setEdit({...edit,company:e.target.value})} placeholder="所在企业，或有线索的目标企业"/></label>
     <label>岗位或角色（可留空）<input maxLength={80} value={edit.role} onChange={e=>setEdit({...edit,role:e.target.value})}/></label>
     <label>关系状态<select value={edit.status} onChange={e=>setEdit({...edit,status:e.target.value as Stage})}>{Object.entries(stages).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
     <label>引荐线索（可留空）<textarea maxLength={1200} value={edit.note} onChange={e=>setEdit({...edit,note:e.target.value})} placeholder="记下沟通背景或下一次该问什么"/></label>
    </div>{error&&<p className="ch-warning" role="alert">{error}</p>}
    <button className="primary wide" type="submit" disabled={!ready}>保存关系</button>
    {current&&(!remove?<button className="textbtn ch-remove" type="button" onClick={()=>setRemove(true)}>移除本机记录</button>:<div className="ch-remove-check"><span>确认移除 {current.name} 的本机记录？</span><button className="subtle" type="button" onClick={drop}>确认移除</button><button className="textbtn" type="button" onClick={()=>setRemove(false)}>取消</button></div>)}</form>
   </div>}
  </dialog>
 </section>
}
