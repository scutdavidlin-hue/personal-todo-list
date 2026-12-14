'use client';
import {useRef,useState} from 'react';
import {counts,makeBackup,restoreBackup,validateBackup} from './migrate-data.mjs';
import type {Backup,Counts} from './migrate-data.mjs';
const summary=(x:Counts)=>[x.contacts+' 位联系人',x.channels+' 条台账渠道',x.customers+' 家客户',x.focus+' 条重点渠道跟进'].join(' · ');
export default function Transfer({account,onDone,exportOnly=false}:{account:string;onDone?:()=>void;exportOnly?:boolean}){
 const [preview,setPreview]=useState<Backup|null>(null),[result,setResult]=useState(''),[err,setErr]=useState('');
 const file=useRef<HTMLInputElement>(null);
 function download(){
  setErr('');setResult('');
  try{
   const backup=makeBackup(localStorage,account),u=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
   const link=document.createElement('a');link.href=u;link.download='渠道与客户备份.json';link.click();setTimeout(()=>URL.revokeObjectURL(u),1500);
   setResult('已生成备份：'+summary(counts(backup))+'。原数据未改。');
  }catch(e){setErr(e instanceof Error?e.message:'未能导出。')}
 }
 async function choose(f:File|undefined){
  if(!f)return;
  setPreview(null);setErr('');setResult('');
  try{if(f.size>25*1024*1024)throw Error('备份超过本机导入的大小上限。');setPreview(validateBackup(JSON.parse(await f.text())))}
  catch(e){setErr(e instanceof Error?e.message:'无法读取备份。')}
  finally{if(file.current)file.current.value=''}
 }
 function apply(){
  if(!preview)return;
  try{const found=restoreBackup(localStorage,account,preview);setPreview(null);setErr('');setResult('已导入：'+summary(found)+'。');onDone?.()}
  catch(e){setErr(e instanceof Error?e.message:'未导入，原记录未改。')}
 }
 return <details className="client-transfer"><summary>{exportOnly?'迁移到独立工作台':'迁移或备份数据'}</summary>
  <p>{exportOnly?'在原本录入的设备下载备份，再到独立工作台导入。此处只导出渠道、客户和对应的跟进记录，不包含个人任务、日历、目标或登录信息。':'已有 Personal OS 资料？先在原设备导出渠道与客户备份，再在这里选文件。只在本机导入，不覆盖已有同类记录，不上传。'}</p>
  <div className="net-actions"><button className="subtle" type="button" onClick={download}>导出渠道与客户备份</button>{!exportOnly&&<><input hidden ref={file} type="file" accept=".json,application/json" onChange={e=>void choose(e.target.files?.[0])}/><button className="subtle" type="button" onClick={()=>file.current?.click()}>选择备份文件</button></>}</div>
  {preview&&<div><p>导入预览：{summary(counts(preview))}</p><button className="primary" type="button" onClick={apply}>确认导入备份</button> <button className="subtle" type="button" onClick={()=>setPreview(null)}>取消</button></div>}
  {err&&<p className="ch-warning" role="alert">{err}</p>}{result&&<p role="status">{result}</p>}
 </details>
}
