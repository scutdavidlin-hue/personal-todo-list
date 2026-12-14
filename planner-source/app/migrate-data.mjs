import {validate} from './channel-core.mjs';
import {parseFollowups} from './customer-followup.mjs';
import {parseProjects} from './customer-projects.mjs';
import {parseFocus} from './follow-board.mjs';
export const SPEC={
 contacts:'personal-os-channels-v1:',ledger:'personal-os-ledger-v1:',associations:'personal-os-channel-associations-v1:',
 customers:'personal-os-customer-followups-v1:',focus:'personal-os-channel-focus-v1:',projects:'personal-os-customer-projects-v1:'
};
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype;
function check(key,value){
 const raw=JSON.stringify(value);
 if(key==='contacts'&&validate(value))throw Error('联系人和关系链不完整。');
 if(key==='ledger'&&(!plain(value)||value.version!==1||!Array.isArray(value.channels)||!Array.isArray(value.customers)||[...value.channels,...value.customers].some(c=>!plain(c)||typeof c.id!=='string'||typeof c.name!=='string'||!Array.isArray(c.entries)||c.entries.some(e=>!plain(e)))||value.customers.some(c=>!Array.isArray(c.channelIds)||c.channelIds.some(x=>typeof x!=='string')||c.entries.some(e=>!Array.isArray(e.links)||e.links.some(l=>!plain(l)||typeof l.id!=='string'||!Array.isArray(l.kinds))))))throw Error('不是有效的渠道与客户台账。');
 if(key==='associations'&&(!plain(value)||Object.values(value).some(x=>typeof x!=='string')))throw Error('关联记录不完整。');
 if(key==='customers')parseFollowups(raw);
 if(key==='focus')parseFocus(raw);
 if(key==='projects')parseProjects(raw);
}
export function validateBackup(value){
 if(!plain(value)||value.format!=='channel-client-backup'||value.version!==1||!plain(value.records)||!Object.keys(value.records).length||Object.keys(value.records).some(k=>!Object.hasOwn(SPEC,k)))throw Error('请选择从「渠道与客户」导出的备份。');
 for(const [k,v] of Object.entries(value.records))check(k,v);
 return value;
}
export function makeBackup(storage,account){
 const records={};
 for(const [k,p] of Object.entries(SPEC)){
  const raw=storage.getItem(p+account);
  if(raw===null)continue;
  const value=JSON.parse(raw);
  if((Array.isArray(value)&&!value.length)||(plain(value)&&!Object.keys(value).length))continue;
  records[k]=value;
 }
 if(!Object.keys(records).length)throw Error('这台设备暂时没有可导出的渠道或客户。');
 return validateBackup({format:'channel-client-backup',version:1,records});
}
export function counts(value){
 const r=value.records;
 return {contacts:r.contacts?.length||0,channels:r.ledger?.channels.length||0,customers:(r.ledger?.customers.length||0)+Object.keys(r.customers||{}).filter(id=>!r.ledger?.customers.some(c=>c.id===id)).length,focus:r.focus?.length||0};
}
const vacant={contacts:'[]',associations:'{}',customers:'{}',focus:'[]',projects:'{}'};
export function restoreBackup(storage,account,input){
 const backup=validateBackup(input);
 const operations=Object.entries(backup.records).map(([k,v])=>[SPEC[k]+account,JSON.stringify(v),k]);
 const changed=[];
 for(const [key,next,k] of operations){
  const before=storage.getItem(key);
  if(before===next)continue;
  if(before!==null&&before!==vacant[k])throw Error('新工作台已有同类记录，未覆盖。请先导出备份再处理。');
  changed.push([key,next,before]);
 }
 const done=[];
 try{for(const [key,next,before] of changed){storage.setItem(key,next);done.push([key,before]);}}
 catch(e){for(const [key,before] of done.reverse()){if(before===null)storage.removeItem(key);else storage.setItem(key,before);}throw e;}
 return counts(backup);
}
