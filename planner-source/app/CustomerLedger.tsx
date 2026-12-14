'use client';
import {useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {parseWorkbook} from './workbook.mjs';
import type {Ledger} from './workbook.mjs';
import {canonical,levels,pathsTo,searchCompany,stages} from './channel-core.mjs';
import type {Person} from './channel-core.mjs';
import {Line,PersonalPath} from './NetworkPath';
import {countOrder,parseFollowups,priorities,statuses} from './customer-followup.mjs';
import type {CustomerFollowup} from './customer-followup.mjs';
import FollowBoard from './FollowBoard';
import CustomerProjects from './CustomerProjects';
import {isCooperative} from './customer-projects.mjs';
import {addHistory,validDate} from './follow-board.mjs';
const emptyFollowup=(id='',name=''):CustomerFollowup=>({id,name,source:'',status:'new',priority:'normal',progress:'',next:'',date:''});
const bindId=(c:Ledger['channels'][number],e:Ledger['channels'][number]['entries'][number])=>JSON.stringify([c.id,e.row,e.background,e.region,e.type]);
const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase();
function stacked(s:string[]){return s.filter(Boolean).join(' · ')}
export default function CustomerLedger({account,addCustomerRequest,view,onView,people,onEditPerson,onAddChild,canEdit}:{account:string;addCustomerRequest:number;view:'customers'|'channels';onView:(v:'customers'|'channels')=>void;people:Person[];onEditPerson:(p:Person)=>void;onAddChild:(p:Person)=>void;canEdit:boolean}){
 const bindKey='personal-os-channel-associations-v1:'+account;
 const [bindings,setBindings]=useState<Record<string,string>>({}),[bindReady,setBindReady]=useState(false),[pick,setPick]=useState<Record<string,string>>({}),[personShow,setPersonShow]=useState(''),[layer,setLayer]=useState(0);
 useEffect(()=>{
   try{const val=JSON.parse(localStorage.getItem(bindKey)||'{}');if(!val||Array.isArray(val)||typeof val!=='object')throw Error('invalid');setBindings(val);setBindReady(true)}
   catch{setBindings({});setBindReady(false)}
 },[bindKey]);
 function bind(id:string,person:string){
  if(!bindReady||!canEdit||!people.some(p=>p.id===person))return;
  try{const next={...bindings,[id]:person};localStorage.setItem(bindKey,JSON.stringify(next));setBindings(next);setInfo('已关联到你选定的联系人，不改原台账。');setError('')}
  catch{setError('本机关联未保存，请检查设备存储。')}
 }
 const key='personal-os-ledger-v1:'+account;
 function unbind(id:string){
  if(!bindReady)return;
  try{const next={...bindings};delete next[id];localStorage.setItem(bindKey,JSON.stringify(next));setBindings(next);setInfo('已取消关联；原联系人和台账保留。');setError('')}
  catch{setError('本机关联未修改，请检查设备存储。')}
 }
 const [data,setData]=useState<Ledger|null>(null),[preview,setPreview]=useState<Ledger|null>(null),[phase,setPhase]=useState<'loading'|'ready'|'blocked'>('loading'),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[info,setInfo]=useState(''),[q,setQ]=useState(''),[limit,setLimit]=useState(25),[show,setShow]=useState(''),[filter,setFilter]=useState('');
 const upload=useRef<HTMLInputElement>(null);
 const followKey='personal-os-customer-followups-v1:'+account;
 const [followups,setFollowups]=useState<Record<string,CustomerFollowup>>({}),[followReady,setFollowReady]=useState(false);
 const [draft,setDraft]=useState<CustomerFollowup|null>(null),[followError,setFollowError]=useState('');
 const [quickRequest,setQuickRequest]=useState<CustomerFollowup|null>(null);
 const consumeQuick=useCallback(()=>setQuickRequest(null),[]);
 const editCard=useRef<HTMLElement>(null);
 const openedRequest=useRef(0);
 useEffect(()=>{
  if(view!=='customers'||addCustomerRequest===openedRequest.current||phase==='loading')return;
  openedRequest.current=addCustomerRequest;
  if(!followReady){setFollowError('本机跟进记录无法读取，已暂停编辑以免覆盖。');return}
  if(draft){editCard.current?.scrollIntoView({block:'nearest'});return}
  setFollowError('');setDraft(emptyFollowup('',''));
 },[view,addCustomerRequest,phase,followReady,draft]);

 useEffect(()=>{
  try{setFollowups(parseFollowups(localStorage.getItem(followKey)));setFollowReady(true)}
  catch{setFollowReady(false);setFollowError('本机跟进记录无法读取，已暂停编辑以免覆盖。')}
 },[followKey]);
 useEffect(()=>{if(draft)editCard.current?.scrollIntoView({block:'nearest'});},[draft?.id]);
 const allCustomers:Ledger['customers']=[...(data?.customers||[])];
 for(const card of Object.values(followups))if(!allCustomers.some(c=>c.id===card.id))allCustomers.push({id:card.id,name:card.name,entries:[],channelIds:[]});
 function editCustomer(id='',name=''){
  setFollowError('');setDraft(followups[id]?{...followups[id]}:emptyFollowup(id,name));
 }
 function saveCustomer(e:React.FormEvent){
  e.preventDefault();if(!draft||!followReady||!draft.name.trim())return;
  const name=draft.name.trim(),id=draft.id||'manual:'+crypto.randomUUID();
  if(allCustomers.some(c=>c.id!==id&&canonical(c.name)===canonical(name))){setFollowError('已有同名客户，请打开原记录补充。');return}
  const saved={...draft,id,name,progress:draft.progress.trim(),next:draft.next.trim()};
  try{const current=parseFollowups(localStorage.getItem(followKey)),next={...current,[id]:saved};
   localStorage.setItem(followKey,JSON.stringify(next));setFollowups(next);setDraft(null);setShow(id);setQ('');setFilter('');setInfo('客户跟进已保存到当前设备。');setFollowError('');
  }catch{setFollowError('未能保存，已保留表单内容。')}
 }

 function saveQuickCustomer(id:string,name:string,note:string,date:string){
  if(!followReady||!validDate(date))throw Error('not ready');
  const current=parseFollowups(localStorage.getItem(followKey)),old=current[id]||emptyFollowup(id,name);
  const history=addHistory(old.history,note,date,new Date().toISOString());
  if(old.next&&!old.history?.length)history.push({note:old.next,date:old.date,at:''});
  const next={...current,[id]:{...old,next:note,date,history}};
  localStorage.setItem(followKey,JSON.stringify(next));setFollowups(next);
 }

 useEffect(()=>{
  try{
   const val=localStorage.getItem(key);
   if(val){const l=JSON.parse(val);if(l?.version!==1||!Array.isArray(l.channels)||!Array.isArray(l.customers))throw Error('invalid');setData(l)}
   setPhase('ready');
  }catch{setPhase('blocked');setError('读不到本机的台账。为保护原记录，暂停导入。')}
 },[key]);
 useEffect(()=>{setLimit(25);setShow('');setPersonShow('');setPersonShow('');setQ('');setFilter('')},[view]);
 const channelMap=useMemo(()=>new Map((data?.channels||[]).map(c=>[c.id,c])),[data]);
 const customersByChannel=useMemo(()=>{
  const map=new Map<string,Ledger['customers']>();
  for(const c of data?.customers||[])for(const id of c.channelIds){if(!map.has(id))map.set(id,[]);map.get(id)!.push(c)}
  return map;
 },[data]);
 const [target,setTarget]=useState<{view:typeof view;id:string;name:string}|null>(null);
 useEffect(()=>{if(target?.view===view){setShow(target.id);setQ(target.name);setFilter('');setTarget(null);requestAnimationFrame(()=>document.getElementById('ledger-'+target.id)?.scrollIntoView({block:'start'}))}},[target,view]);
 function go(next:typeof view,id:string,name:string){setTarget({view:next,id,name});onView(next)}
 async function choose(file:File|undefined){
  if(!file||phase!=='ready')return;
  setBusy(true);setError('');setInfo('');setPreview(null);
  try{if(!file.name.toLowerCase().endsWith('.xlsx')||file.size>10*1024*1024)throw Error('请选不超过 10 MB 的 .xlsx 台账。');setPreview(await parseWorkbook(await file.arrayBuffer()))}
  catch(e){setError(e instanceof Error?e.message:'台账读取失败，原记录未变。')}
  finally{setBusy(false);if(upload.current)upload.current.value=''}
 }
 function confirm(){
  if(!preview||phase!=='ready')return;
  try{const value=JSON.stringify(preview);localStorage.setItem(key,value);setData(preview);setPreview(null);setInfo('已保存到当前 Web App。手工记录的关系未改。');setQ('');setFilter('');setShow('')}
  catch{setError('设备存储空间不足或受限，原台账未改。')}
 }
 const term=norm(q);
 const hit=(values:string[])=>!term||values.some(x=>norm(x).includes(term));
 const matchingPeople=(data?.channels||[]).flatMap(c=>c.entries.map(e=>bindings[bindId(c,e)])).filter(id=>people.some(p=>p.id===id));
 const channels=(data?.channels||[]).filter(c=>hit([c.name,...c.entries.flatMap(e=>{const p=people.find(p=>p.id===bindings[bindId(c,e)]);return [e.background,e.region,e.stage,p?.name||'',p?.company||'',p?.role||'']})]));

 const hasSource=(c:Ledger['customers'][number])=>c.channelIds.length>0||people.some(p=>p.id===followups[c.id]?.source);
 const customers=allCustomers.filter(c=>(!filter||(filter==='unlinked'?!hasSource(c):hasSource(c)))&&hit([c.name,...c.entries.flatMap(e=>[e.source,e.original,e.stage,e.projects,e.region]),followups[c.id]?.next||'',followups[c.id]?.progress||''])).sort((a,b)=>countOrder(a,b,followups));
 const uniqueNames=new Set(preview?.channels.filter(c=>c.entries.length===1).map(c=>c.id)||[]);
 const linked=preview?.customers.filter(c=>c.channelIds.some(id=>uniqueNames.has(id))).length||0;
 const ambiguous=preview?.customers.filter(c=>c.channelIds.length&&!c.channelIds.some(id=>uniqueNames.has(id))).length||0;
 const depth=useMemo(()=>levels(people),[people]);
 const manual=people.filter(p=>!matchingPeople.includes(p.id)&&(!layer||depth.get(p.id)===layer)&&hit([p.name,p.company,p.role]));
 const standaloneRoutes=term?searchCompany(people,q).filter(r=>!customers.some(c=>canonical(c.name)===canonical(r.at(-1)?.company))):[];
 const count=view==='customers'?customers.length:channels.length;
 function personDetails(p:Person){
  const down=people.filter(x=>x.via.includes(p.id));
  return <div className="net-section">
   <b>从我出发</b>{pathsTo(people,p.id,6).map(path=><PersonalPath key={path.map(x=>x.id).join('/')} path={path} onPerson={onEditPerson}/>)}
   {p.note&&<p><b>引荐线索：</b>{p.note}</p>}
   {p.status==='clue'&&<p><b>先核实：</b>确认介绍人和对方是否知情，再判断能否引荐。</p>}
   <p><b>下一步：</b>{(depth.get(p.id)||3)<3?'落实一个下游线索，再补下一层。':'已到第三层，可补充岗位、企业或引荐线索。'}</p>
   <div className="net-actions"><button type="button" className="subtle" onClick={()=>onEditPerson(p)}>编辑联系人</button>{canEdit&&(depth.get(p.id)||3)<3&&<button type="button" className="primary" onClick={()=>onAddChild(p)}>补下一层</button>}</div>
   {allCustomers.some(c=>followups[c.id]?.source===p.id)&&<div className="ledger-linked"><h4>该联系人关联的客户</h4>{allCustomers.filter(c=>followups[c.id]?.source===p.id).map(c=><button key={c.id} className="subtle" type="button" onClick={()=>go('customers',c.id,c.name)}>{c.name}</button>)}</div>}
   {p.company&&<p><b>手工关联企业：</b>{p.company}</p>}
   {down.length>0&&<><h4 className="net-subhead">已记录的下游</h4>{down.map(child=><Line key={child.id} nodes={[{title:p.name},{title:child.name,meta:stages[child.status],onClick:()=>onEditPerson(child)}]} dashed={child.status==='clue'} label="已记录的下游关系"/>)}</>}
  </div>
 }
 return <><FollowBoard account={account} people={people} customers={Object.values(followups)} quickRequest={quickRequest} onConsumeRequest={consumeQuick} onSaveCustomer={saveQuickCustomer} onRecord={(kind,id,name)=>{if(kind==='customer')go('customers',id,name);else{const p=people.find(x=>x.id===id);if(p)onEditPerson(p)}}}/><div className="ledger">
   <div className="ledger-top"><div><b>{view==='customers'?'按客户找引荐':'按渠道看客户'}</b><p>{data?data.channels.length+' 个渠道 · '+data.customers.length+' 家客户':'导入你已有的渠道与客户 Excel，保留台账上的来源和项目记录。'}</p></div>
   <input hidden ref={upload} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e=>void choose(e.target.files?.[0])}/>
   <button className="subtle" type="button" disabled={phase!=='ready'||busy} onClick={()=>upload.current?.click()}>{busy?'正在本机读取…':data?'更新 Excel':'导入 Excel'}</button></div>
   {view==='customers'&&<div className="customer-heading"><div><b>客户跟进</b><p>先看优先级，再看下次日期。原 Excel 台账保留。</p></div></div>}
   {view==='customers'&&followError&&<p className="ch-warning" role="alert">{followError}</p>}
   {view==='customers'&&draft&&<section ref={editCard} className="customer-edit" aria-label="客户跟进编辑"><h3>{draft.id?'编辑客户跟进':'记一个客户'}</h3><form onSubmit={saveCustomer} className="ch-form"><div className="form-fields">
    <label>客户名称<input required maxLength={120} readOnly={draft.id&&!draft.id.startsWith('manual:')?true:false} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
    <label>来源渠道联系人<select value={draft.source} onChange={e=>setDraft({...draft,source:e.target.value})}><option value="">无或尚未确认</option>{draft.source&&!people.some(p=>p.id===draft.source)&&<option value={draft.source}>原联系人已不可用（保留关联）</option>}{people.map(p=><option key={p.id} value={p.id}>{stacked([p.name,p.company])}</option>)}</select></label>
    <label>客户状态<select value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}>{Object.entries(statuses).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>跟进优先级<select value={draft.priority} onChange={e=>setDraft({...draft,priority:e.target.value})}>{Object.entries(priorities).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></label>
    <label>当前进展<textarea maxLength={1200} value={draft.progress} onChange={e=>setDraft({...draft,progress:e.target.value})}/></label>
    <label>下一步行动<textarea maxLength={600} value={draft.next} onChange={e=>setDraft({...draft,next:e.target.value})}/></label>
    <label>下次跟进日期<input type="date" value={draft.date} onChange={e=>setDraft({...draft,date:e.target.value})}/></label>
   </div><div className="net-actions"><button type="submit" className="primary">保存客户</button><button type="button" className="subtle" onClick={()=>{setDraft(null);setFollowError('')}}>取消编辑</button></div></form></section>}
   {error&&<p className="ch-warning" role="alert">{error}</p>}
   {info&&<p className="ch-toast" role="status">{info}</p>}
   {preview&&<div className="ledger-preview" aria-label="导入预览">
    <strong>导入预览</strong><p>{preview.channels.length} 个渠道、{preview.customers.length} 家客户。其中 {linked} 家能按台账名称连到渠道，{ambiguous} 家只匹配到同名渠道（待核），{preview.customers.length-linked-ambiguous} 家暂未匹配。</p>
    <p>{data?'将替换当前设备之前导入的台账快照，不动手工关系。':'只保存在这个设备上的当前 Web App，不会上传。'}</p>
    <button className="primary" type="button" onClick={confirm}>确认导入</button> <button className="subtle" type="button" onClick={()=>setPreview(null)}>取消</button>
   </div>}
   {!data&&!preview&&!people.length&&!allCustomers.length&&<div className="ch-empty"><strong>先导入你的台账</strong><span>点「导入 Excel」，选择原来的《渠道与客户管理台账》文件。</span></div>}
   {(data||people.length>0||view==='customers'&&allCustomers.length>0)&&<>
    <label className="ch-search"><input type="search" aria-label={view==='customers'?'搜索客户':'搜索渠道'} placeholder={view==='customers'?'搜企业，也能找手工记录的引荐路径':'搜台账渠道或手工联系人'} value={q} onChange={e=>{setQ(e.target.value);setLimit(25);setShow('')}}/></label>
    {view==='customers'&&<div className="ch-companies" aria-label="按渠道匹配筛选">{[['','全部'],['linked','已匹配渠道'],['unlinked','渠道待核']].map(([k,v])=><button key={k} aria-pressed={filter===k} onClick={()=>{setFilter(k);setLimit(25)}}>{v}</button>)}</div>}
    <p className="ledger-count">共 {count} 条{view==='customers'?'客户':'渠道'}{count>limit?'，先显示 '+limit+' 条':''}。</p>
    {!count&&!standaloneRoutes.length&&(view==='customers'||!manual.length)&&<p className="ch-empty">没找到匹配的记录，试试别的关键词。</p>}
    {view==='channels'&&people.some(p=>!matchingPeople.includes(p.id))&&<>
     <h3 className="net-subhead">我的联系人 · 手工记录</h3>
     <div className="ch-companies" aria-label="按手工关系层级筛选">{['全部','一层','二层','三层'].map((l,i)=><button key={l} type="button" aria-pressed={layer===i} onClick={()=>setLayer(i)}>{l}</button>)}</div>
     <ul className="ledger-list">{manual.slice(0,limit).map(p=><li key={p.id}><button type="button" className="ledger-row" aria-expanded={personShow===p.id} onClick={()=>setPersonShow(personShow===p.id?'':p.id)}><span><b>{p.name}</b><small>{stacked([p.company,p.role])||'未填企业或岗位'}</small></span><span className="ch-pill">{stages[p.status]}</span></button>
     {personShow===p.id&&<div className="ledger-detail">{personDetails(p)}</div>}</li>)}</ul>
     {channels.length>0&&<h3 className="net-subhead">业务渠道 · Excel 台账</h3>}
    </>}
    {view==='customers'&&standaloneRoutes.length>0&&<div className="net-section"><b>仅有手工引荐记录的企业</b>{standaloneRoutes.map(path=><PersonalPath key={path.map(p=>p.id).join('/')} path={path} onPerson={onEditPerson} customer={path.at(-1)?.company}/>)}</div>}
    <ul className="ledger-list">{view==='customers'?customers.slice(0,limit).map(c=>{
      const f=followups[c.id],source=people.find(p=>p.id===f?.source);
      return       <li key={c.id} id={'ledger-'+c.id}><button className="ledger-row" aria-expanded={show===c.id} onClick={()=>setShow(show===c.id?'':c.id)}><span><b>{c.name}</b><small>{f?stacked([statuses[f.status],source?.name||'来源待核',f.date]):stacked([...new Set(c.entries.map(e=>e.stage)),c.entries.length>1?c.entries.length+' 条项目记录':''])}</small>{f?.next&&<small className="customer-next">下一步：{f.next}</small>}</span><span className="ch-pill">{f?priorities[f.priority]:c.channelIds.some(id=>channelMap.get(id)?.entries.length===1)?c.channelIds.length+' 个渠道候选':c.channelIds.length?'同名待核':'渠道待核'}</span></button>
      {show===c.id&&<div className="ledger-detail">
       {f?.progress&&<p><b>当前进展：</b>{f.progress}</p>}
       {isCooperative(f?.status,c.entries.flatMap(e=>[e.stage,e.projectStage]))&&<CustomerProjects account={account} customerId={c.id} name={c.name}/>}

       {source&&pathsTo(people,source.id,3).map(path=><PersonalPath key={path.map(p=>p.id).join('/')} path={path} customer={c.name} onPerson={onEditPerson}/>)}
       {f?.source&&!source&&<p>原渠道联系人已不可用，原关联仍保留。</p>}
       <div className="net-actions"><button className="subtle" type="button" disabled={!followReady} onClick={()=>setQuickRequest(f||emptyFollowup(c.id,c.name))}>记跟进</button><button className="subtle" type="button" disabled={!followReady} onClick={()=>editCustomer(c.id,c.name)}>编辑客户跟进</button></div>
       {c.entries.map(e=><article key={e.row} className="ledger-entry">
       <div className="ledger-route" aria-label="台账关系链">
        {e.links.map(l=>{const ch=channelMap.get(l.id);if(!ch)return null;
         const person=ch.entries.length===1?people.find(p=>p.id===bindings[bindId(ch,ch.entries[0])]):undefined;
         const humanRoutes=person?pathsTo(people,person.id,3):[];
         return <div key={l.id}>
          {humanRoutes.length?<>
           <button type="button" className="subtle" onClick={()=>go('channels',ch.id,ch.name)}>查看渠道：{ch.name}</button>
           {humanRoutes.map(path=><PersonalPath key={path.map(p=>p.id).join('/')} path={path} onPerson={onEditPerson} customer={c.name} ledgerClient/>)}
           <small>个人路径来自你确认的关联；通往客户仍是台账线索。</small>
          </>:<Line dashed={ch.entries.length!==1} label="Excel 台账中的客户来源" nodes={[{title:ch.name,meta:l.kinds.join(' / ')+(ch.entries.length>1?' · 同名待核':' · 台账线索'),onClick:()=>go('channels',ch.id,ch.name)},{title:c.name,meta:'客户'}]}/>}
         </div>
        })}
        {([['来源渠道',e.source],['原渠道',e.original]] as const).filter(([kind])=>!e.links.some(l=>l.kinds.includes(kind))).map(([kind,val])=><Line key={kind} dashed label={kind+'待核'} nodes={[{title:val||'未知'+kind,meta:kind+' · 待核'},{title:c.name,meta:'客户'}]}/>)}
       </div>
       <dl>{[['来源渠道',e.source],['原渠道',e.original],['阶段',e.stage],['机会',e.projects],['机会状态',e.projectStage],['机会备注',e.projectNote],['规模/符合人数',e.size],['关键人/协同',e.contact],['地区',e.region],['当前情况',e.progress],['下一步',e.next],['备注',e.note]].filter(([,val])=>val).map(([label,val])=><div key={label}><dt>{label}</dt><dd>{val}</dd></div>)}</dl>
       <small>企业项目总表 · 第 {e.row} 行</small>
      </article>)}
      {(()=>{const routes=searchCompany(people,c.name,c.name);return routes.length>0&&<div className="net-section"><b>我记录的引荐路径</b>{routes.map(path=><PersonalPath key={path.map(p=>p.id).join('/')} path={path} onPerson={onEditPerson} customer={c.name}/>)}</div>})()}
      </div>}</li>}):channels.slice(0,limit).map(c=>{
       const related=customersByChannel.get(c.id)||[];
       return <li key={c.id} id={'ledger-'+c.id}><button className="ledger-row" aria-expanded={show===c.id} onClick={()=>setShow(show===c.id?'':c.id)}><span><b>{c.name}</b><small>{stacked(c.entries.flatMap(e=>[e.background,e.stage]).slice(0,3))}</small></span><span className="ch-pill">{related.length} 家客户{c.entries.length>1?' · 同名待核':''}</span></button>
       {show===c.id&&<div className="ledger-detail">{c.entries.map(e=>{const id=bindId(c,e),person=people.find(p=>p.id===bindings[id]);return <article className="ledger-entry" key={e.row}>
       <h4 className="net-subhead">上游 · 本人关系</h4>
       {person?<>{personDetails(person)}<button type="button" className="subtle" onClick={()=>unbind(id)}>取消与联系人的关联</button></>:<Line dashed label="与我的关系待确认" nodes={[{title:'与我的关系待确认'},{title:c.name,meta:'Excel 台账渠道'}]}/>}
       {!person&&people.length>0&&<p><b>下一步：</b>先确认是否是已有联系人。若不是，核实介绍人后再新建。</p>}
       {bindReady&&canEdit&&people.length>0&&<div className="net-bind"><label htmlFor={'bind-'+e.row}>{person?'更换关联（确认是同一位后）':'补下一层：先确认这条渠道对应哪位手工联系人'}</label><select id={'bind-'+e.row} value={pick[id]||''} onChange={event=>setPick({...pick,[id]:event.target.value})}>
        <option value="">选择你记录的联系人</option>{people.map(p=><option key={p.id} value={p.id}>{p.name}{p.company?' · '+p.company:''} · {stages[p.status]}</option>)}
       </select><button className="subtle" type="button" disabled={!pick[id]} onClick={()=>bind(id,pick[id])}>确认是同一位</button></div>}
       {!person&&people.length===0&&<p><b>下一步：</b>先确认本人是否认识这位渠道。若有明确的认识方式，用「记一条关系」补记；不会自动认定你认识对方。</p>}
<dl>{[['背景',e.background],['状态',e.stage],['地区',e.region],['级别',e.level],['类型',e.type],['最新进展',e.progress],['下一步',e.next],['备注',e.note]].filter(([,val])=>val).map(([label,val])=><div key={label}><dt>{label}</dt><dd>{val}</dd></div>)}</dl><small>渠道总表 · 第 {e.row} 行</small></article>})}
       <div className="ledger-linked"><b>关联客户</b>{c.entries.length>1&&<p>这里只按台账名称汇总，未确认同名记录是同一位渠道。</p>}{!related.length?<p>台账暂无匹配到这个渠道的客户。</p>:related.map(x=><Line key={x.id} dashed={c.entries.length>1} label="渠道可触达客户（台账线索）" nodes={[{title:c.name,meta:'来源渠道'},{title:x.name,meta:'关联客户',onClick:()=>go('customers',x.id,x.name)}]}/>)}</div></div>}</li>})}</ul>
    {(count>limit||view==='channels'&&manual.length>limit)&&<button className="subtle ledger-more" onClick={()=>setLimit(limit+25)}>显示更多</button>}
   </>}
 </div></>
}
