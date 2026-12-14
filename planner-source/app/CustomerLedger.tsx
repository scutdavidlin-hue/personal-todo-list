'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {parseWorkbook} from './workbook.mjs';
import type {Ledger} from './workbook.mjs';
const norm=(s:string)=>s.normalize('NFKC').trim().toLowerCase();
function stacked(s:string[]){return s.filter(Boolean).join(' · ')}
export default function CustomerLedger({account,view,onView}:{account:string;view:'customers'|'channels';onView:(v:'customers'|'channels')=>void}){
 const key='personal-os-ledger-v1:'+account;
 const [data,setData]=useState<Ledger|null>(null),[preview,setPreview]=useState<Ledger|null>(null),[phase,setPhase]=useState<'loading'|'ready'|'blocked'>('loading'),[busy,setBusy]=useState(false);
 const [error,setError]=useState(''),[info,setInfo]=useState(''),[q,setQ]=useState(''),[limit,setLimit]=useState(25),[show,setShow]=useState(''),[filter,setFilter]=useState('');
 const upload=useRef<HTMLInputElement>(null);
 useEffect(()=>{
  try{
   const val=localStorage.getItem(key);
   if(val){const l=JSON.parse(val);if(l?.version!==1||!Array.isArray(l.channels)||!Array.isArray(l.customers))throw Error('invalid');setData(l)}
   setPhase('ready');
  }catch{setPhase('blocked');setError('读不到本机的台账。为保护原记录，暂停导入。')}
 },[key]);
 useEffect(()=>{setLimit(25);setShow('');setQ('');setFilter('')},[view]);
 const channelMap=useMemo(()=>new Map((data?.channels||[]).map(c=>[c.id,c])),[data]);
 const customersByChannel=useMemo(()=>{
  const map=new Map<string,Ledger['customers']>();
  for(const c of data?.customers||[])for(const id of c.channelIds){if(!map.has(id))map.set(id,[]);map.get(id)!.push(c)}
  return map;
 },[data]);
 const [target,setTarget]=useState<{view:typeof view;id:string;name:string}|null>(null);
 useEffect(()=>{if(target?.view===view){setShow(target.id);setQ(target.name);setFilter('');setTarget(null)}},[target,view]);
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
 const channels=(data?.channels||[]).filter(c=>hit([c.name,...c.entries.flatMap(e=>[e.background,e.region,e.stage])]));
 const customers=(data?.customers||[]).filter(c=>(!filter||(filter==='unlinked'?!c.channelIds.length:c.channelIds.length>0))&&hit([c.name,...c.entries.flatMap(e=>[e.source,e.original,e.stage,e.projects,e.region])]));
 const uniqueNames=new Set(preview?.channels.filter(c=>c.entries.length===1).map(c=>c.id)||[]);
 const linked=preview?.customers.filter(c=>c.channelIds.some(id=>uniqueNames.has(id))).length||0;
 const ambiguous=preview?.customers.filter(c=>c.channelIds.length&&!c.channelIds.some(id=>uniqueNames.has(id))).length||0;
 const count=view==='customers'?customers.length:channels.length;
 return <div className="ledger">
   <div className="ledger-top"><div><b>{view==='customers'?'按客户找引荐':'按渠道看客户'}</b><p>{data?data.channels.length+' 个渠道 · '+data.customers.length+' 家客户':'导入你已有的渠道与客户 Excel，保留台账上的来源和项目记录。'}</p></div>
   <input hidden ref={upload} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={e=>void choose(e.target.files?.[0])}/>
   <button className="subtle" type="button" disabled={phase!=='ready'||busy} onClick={()=>upload.current?.click()}>{busy?'正在本机读取…':data?'更新 Excel':'导入 Excel'}</button></div>
   {error&&<p className="ch-warning" role="alert">{error}</p>}
   {info&&<p className="ch-toast" role="status">{info}</p>}
   {preview&&<div className="ledger-preview" aria-label="导入预览">
    <strong>导入预览</strong><p>{preview.channels.length} 个渠道、{preview.customers.length} 家客户。其中 {linked} 家能按台账名称连到渠道，{ambiguous} 家只匹配到同名渠道（待核），{preview.customers.length-linked-ambiguous} 家暂未匹配。</p>
    <p>{data?'将替换当前设备之前导入的台账快照，不动手工关系。':'只保存在这个设备上的当前 Web App，不会上传。'}</p>
    <button className="primary" type="button" onClick={confirm}>确认导入</button> <button className="subtle" type="button" onClick={()=>setPreview(null)}>取消</button>
   </div>}
   {!data&&!preview&&<div className="ch-empty"><strong>先导入你的台账</strong><span>点「导入 Excel」，选择原来的《渠道与客户管理台账》文件。</span></div>}
   {data&&<>
    <label className="ch-search"><input type="search" aria-label={view==='customers'?'搜索客户':'搜索渠道'} placeholder={view==='customers'?'搜索客户、来源、阶段或项目':'搜索渠道、背景、地区或状态'} value={q} onChange={e=>{setQ(e.target.value);setLimit(25);setShow('')}}/></label>
    {view==='customers'&&<div className="ch-companies" aria-label="按渠道匹配筛选">{[['','全部'],['linked','已匹配渠道'],['unlinked','渠道待核']].map(([k,v])=><button key={k} aria-pressed={filter===k} onClick={()=>{setFilter(k);setLimit(25)}}>{v}</button>)}</div>}
    <p className="ledger-count">共 {count} 条{view==='customers'?'客户':'渠道'}{count>limit?'，先显示 '+limit+' 条':''}。</p>
    {!count&&<p className="ch-empty">没找到匹配的记录，试试别的关键词。</p>}
    <ul className="ledger-list">{view==='customers'?customers.slice(0,limit).map(c=>
      <li key={c.id}><button className="ledger-row" aria-expanded={show===c.id} onClick={()=>setShow(show===c.id?'':c.id)}><span><b>{c.name}</b><small>{stacked([...new Set(c.entries.map(e=>e.stage)),c.entries.length>1?c.entries.length+' 条项目记录':''])}</small></span><span className="ch-pill">{c.channelIds.some(id=>channelMap.get(id)?.entries.length===1)?c.channelIds.length+' 个渠道候选':c.channelIds.length?'同名待核':'渠道待核'}</span></button>
      {show===c.id&&<div className="ledger-detail">{c.entries.map(e=><article key={e.row} className="ledger-entry">
       <div className="ledger-route" aria-label="台账关系链">
        {e.links.length?e.links.map(l=>{const ch=channelMap.get(l.id);return ch?<div key={l.id}><button className="subtle" onClick={()=>go('channels',ch.id,ch.name)}>{ch.name}</button><span> → {c.name}</span><small>{l.kinds.join('、')}一致 · {ch.entries.length>1?'有 '+ch.entries.length+' 条同名记录，需确认是哪一位':'未确认可引荐'}</small></div>:null}):
         <p>台账渠道未能匹配，不推断关系。</p>}
       </div>
       <dl>{[['来源渠道',e.source],['原渠道',e.original],['阶段',e.stage],['机会',e.projects],['机会状态',e.projectStage],['机会备注',e.projectNote],['规模/符合人数',e.size],['关键人/协同',e.contact],['地区',e.region],['当前情况',e.progress],['下一步',e.next],['备注',e.note]].filter(([,val])=>val).map(([label,val])=><div key={label}><dt>{label}</dt><dd>{val}</dd></div>)}</dl>
       <small>企业项目总表 · 第 {e.row} 行</small>
      </article>)}</div>}</li>):channels.slice(0,limit).map(c=>{
       const related=customersByChannel.get(c.id)||[];
       return <li key={c.id}><button className="ledger-row" aria-expanded={show===c.id} onClick={()=>setShow(show===c.id?'':c.id)}><span><b>{c.name}</b><small>{stacked(c.entries.flatMap(e=>[e.background,e.stage]).slice(0,3))}</small></span><span className="ch-pill">{related.length} 家客户{c.entries.length>1?' · 同名待核':''}</span></button>
       {show===c.id&&<div className="ledger-detail">{c.entries.map(e=><article className="ledger-entry" key={e.row}><dl>{[['背景',e.background],['状态',e.stage],['地区',e.region],['级别',e.level],['类型',e.type],['最新进展',e.progress],['下一步',e.next],['备注',e.note]].filter(([,val])=>val).map(([label,val])=><div key={label}><dt>{label}</dt><dd>{val}</dd></div>)}</dl><small>渠道总表 · 第 {e.row} 行</small></article>)}
       <div className="ledger-linked"><b>关联客户</b>{c.entries.length>1&&<p>这里只按台账名称汇总，未确认同名记录是同一位渠道。</p>}{!related.length?<p>台账暂无匹配到这个渠道的客户。</p>:related.map(x=><button key={x.id} className="subtle" onClick={()=>go('customers',x.id,x.name)}>{x.name}</button>)}</div></div>}</li>})}</ul>
    {count>limit&&<button className="subtle ledger-more" onClick={()=>setLimit(limit+25)}>显示更多</button>}
   </>}
 </div>
}
