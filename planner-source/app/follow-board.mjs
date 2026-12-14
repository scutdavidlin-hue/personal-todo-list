import {canonical} from './channel-core.mjs';
export function validDate(value){
 if(value==='')return true;
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===value;
}
export function historyOf(value){
 return Array.isArray(value)?value.filter(x=>x&&typeof x.note==='string'&&typeof x.at==='string'&&typeof x.date==='string').slice(0,30):[];
}
export function addHistory(old,note,date,at){
 return [{note,date,at},...historyOf(old)].slice(0,30);
}
export function parseFocus(raw){
 const v=JSON.parse(raw||'[]');
 if(!Array.isArray(v)||v.length>500||new Set(v.map(x=>canonical(x?.name))).size!==v.length||v.some(x=>!x||typeof x.name!=='string'||!x.name.trim()||x.name.length>80||typeof x.note!=='string'||x.note.length>600||typeof x.contact!=='string'||!validDate(x.date)))throw Error('invalid');
 return v;
}
export function readBatch(raw){
 if(typeof raw!=='string'||raw.length>45000)throw Error('每次最多粘贴 100 条。');
 const result=[],seen=new Set();
 for(const line of raw.split(/\r?\n/)){
  if(!line.trim())continue;
  const [name,note='',...extra]=line.split(/\t|｜/).map(x=>x.trim());
  if(!name||name.length>80||note.length>600||extra.length)throw Error('每行请输入「名字｜一句备注」，不要添加第三列。');
  const key=canonical(name);
  if(seen.has(key))throw Error('名单有重复名字，请保留一条再导入。');
  seen.add(key);result.push({name,note,date:'',contact:'',history:[]});
 }
 if(!result.length||result.length>100)throw Error('请粘贴 1–100 条，每行一位。');
 return result;
}
export function mergeFocus(existing, incoming){
 const by=new Set(existing.map(x=>canonical(x.name)));
 const added=incoming.filter(x=>!by.has(canonical(x.name)));
 const records=[...existing,...added];
 if(records.length>500)throw Error('本机最多保存 500 条渠道跟进。');
 return {records,added:added.length,skipped:incoming.length-added.length};
}
export function bucket(date,today){
 return !date?'undated':date<=today?'due':'future';
}
