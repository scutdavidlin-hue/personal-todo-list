// Read just the selected workbook in this browser. No upload, formulas, macros or external relationships.
const decoder=new TextDecoder('utf-8',{fatal:true});
const LIMIT=16*1024*1024;
export async function unzipWorkbook(input){
 const b=new Uint8Array(input), v=new DataView(b.buffer,b.byteOffset,b.byteLength);
 if(b.length>10*1024*1024||b.length<22) throw Error('请选择不超过 10 MB 的原版 .xlsx 台账。');
 const u16=i=>v.getUint16(i,true),u32=i=>v.getUint32(i,true);
 let end=-1;
 for(let i=b.length-22;i>=Math.max(0,b.length-65557);i--)if(u32(i)===0x06054b50&&i+22+u16(i+20)===b.length){end=i;break}
 if(end<0||u16(end+4)!==0||u16(end+6)!==0)throw Error('这不是可读取的 .xlsx 台账。');
 const count=u16(end+10), start=u32(end+16);
 if(count>512||count!==u16(end+8)||start+u32(end+12)!==end)throw Error('台账结构不受支持。');
 const entries=new Map();let total=0;
 for(let i=0,at=start;i<count;i++){
  if(at+46>end||u32(at)!==0x02014b50)throw Error('台账目录不完整。');
  const len=u16(at+28),ext=u16(at+30),comment=u16(at+32),next=at+46+len+ext+comment;
  if(next>end)throw Error('台账目录不完整。');
  const name=decoder.decode(b.subarray(at+46,at+46+len));
  const flags=u16(at+8),method=u16(at+10),size=u32(at+24),packed=u32(at+20),local=u32(at+42);
  if(/^(?:xl\/worksheets\/[^/]+\.xml|xl\/(?:workbook\.xml|sharedStrings\.xml|_rels\/workbook\.xml\.rels))$/.test(name)){
   if(entries.has(name)||flags&1||![0,8].includes(method)||size>LIMIT||local+30>start||u32(local)!==0x04034b50)throw Error('台账加密、损坏或超出读取限制。');
   total+=size;if(total>LIMIT)throw Error('台账内容太大，无法在本机读取。');
   const data=local+30+u16(local+26)+u16(local+28);
   if(data+packed>start||(method===0&&packed!==size))throw Error('台账文件不完整。');
   entries.set(name,{method,data,size,packed});
  }
  at=next;
 }
 return async name=>{
  const e=entries.get(name);if(!e)return null;
  const bytes=b.subarray(e.data,e.data+e.packed);
  if(e.method===0)return decoder.decode(bytes);
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const out=new Uint8Array(e.size);let offset=0;
  try{
   for(;;){const {done,value}=await reader.read();if(done)break;if(offset+value.length>out.length)throw Error('台账解压超出限制。');out.set(value,offset);offset+=value.length}
   if(offset!==out.length)throw Error('台账读取不完整。');
   return decoder.decode(out);
  }finally{await reader.cancel().catch(()=>{})}
 };
}
const text=(v,max=2500)=>typeof v==='string'?v.replace(/\u0000/g,'').trim().slice(0,max):'';
const key=v=>text(v).normalize('NFKC').toLowerCase();
const XML=(source)=>{
 if(source===null||/<!DOCTYPE|<!ENTITY/i.test(source))throw Error('缺少工作表，或其中有不支持的内容。');
 const doc=new DOMParser().parseFromString(source,'application/xml');
 if(doc.getElementsByTagName('parsererror').length)throw Error('工作表格式不正确。');
 return doc;
};
const tags=(n,k)=>Array.from(n.getElementsByTagNameNS('*',k));
const strings=(n)=>tags(n,'t').map(t=>t.textContent||'').join('');
const fields={
 channel:['一级渠道','渠道背景/公司','地区','渠道级别','渠道类型','当前状态','本周进展','下一步动作','备注','重点'],
 customer:['企业/客户','来源渠道','原渠道','Pipeline阶段','可拓展项目','多项目状态','项目机会备注','规模/符合人数','当前情况','下一步动作','关键人/协同','地区','备注','重点']
};
function rows(doc,shared){
 return tags(doc,'row').slice(0,3004).map(row=>{
  const cells=new Map();
  for(const c of tags(row,'c')){
   const id=(c.getAttribute('r')||'').match(/^[A-Z]{1,3}/)?.[0];if(!id)continue;
   const kind=c.getAttribute('t'),v=tags(c,'v')[0]?.textContent||'';
   if(tags(c,'f').length)continue;
   const value=kind==='s'?shared[Number(v)]||'':kind==='inlineStr'?strings(c):kind==='e'?'':v;
   if(value.trim())cells.set(id,text(value));
  }
  cells.rowNumber=Number(row.getAttribute('r'));
  return cells;
 });
}
const list=(values)=>[...new Set(values.filter(Boolean))];
export function makeLedger(channelRows,customerRows){
 function read(worksheet,cols){
  const at=worksheet.findIndex(r=>Array.from(r.values()).includes(cols[0]));
  if(at<0||at>8)throw Error('未找到「'+cols[0]+'」字段，请选原版台账。');
  const header=new Map(Array.from(worksheet[at],([k,v])=>[key(v),k]));
  if(!header.has(key(cols[0]))||!header.has(key(cols[1])))throw Error('台账列名不匹配，未更改现有记录。');
  return worksheet.slice(at+1).map((row,n)=>{
   const parts=cols.map(c=>row.get(header.get(key(c)))||'');
   return {parts,row:row.rowNumber||at+n+2};
  }).filter(({parts})=>parts[0]);
 }
 const ch=new Map(),cus=new Map();
 for(const {parts:p,row} of read(channelRows,fields.channel)){
  const id=key(p[0]);const item=ch.get(id)||{id,name:p[0],entries:[]};item.entries.push({row,background:p[1],region:p[2],level:p[3],type:p[4],stage:p[5],progress:p[6],next:p[7],note:p[8],priority:p[9]});ch.set(id,item);
 }
 for(const {parts:p,row} of read(customerRows,fields.customer)){
  const id=key(p[0]);const item=cus.get(id)||{id,name:p[0],entries:[],channelIds:[]};
  const sources=list([p[1],p[2]]),matches=new Map();
  const link=(value,kind)=>{
   const exact=key(value);
   const names=ch.has(exact)?[exact]:list(value.split(/[、，,；;\n]+/).map(key)).filter(k=>ch.has(k));
   for(const name of names){const match=matches.get(name)||[];if(!match.includes(kind))match.push(kind);matches.set(name,match)}
  };
  link(p[1],'来源渠道');link(p[2],'原渠道');
  item.entries.push({row,source:p[1],original:p[2],sources,links:[...matches].map(([id,kinds])=>({id,kinds})),stage:p[3],projects:p[4],projectStage:p[5],projectNote:p[6],size:p[7],progress:p[8],next:p[9],contact:p[10],region:p[11],note:p[12],priority:p[13]});
  item.channelIds=list([...item.channelIds,...matches.keys()]);cus.set(id,item);
 }
 if(!ch.size||!cus.size||ch.size>1000||cus.size>3000)throw Error('台账无有效记录或超出本机容量。');
 return {version:1,channels:[...ch.values()],customers:[...cus.values()]};
}
export async function parseWorkbook(input){
 const read=await unzipWorkbook(input);
 const wb=XML(await read('xl/workbook.xml')), rel=XML(await read('xl/_rels/workbook.xml.rels'));
 const raw=await read('xl/sharedStrings.xml'), shared=raw?tags(XML(raw),'si').map(strings):[];
 const load=async name=>{
   const sheet=tags(wb,'sheet').find(x=>x.getAttribute('name')===name);
   if(!sheet)throw Error('台账里找不到「'+name+'」工作表。');
   const id=Array.from(sheet.attributes).find(a=>a.localName==='id')?.value;
   const target=tags(rel,'Relationship').find(r=>r.getAttribute('Id')===id&&r.getAttribute('TargetMode')!=='External')?.getAttribute('Target')||'';
   const path=target.startsWith('/')?target.slice(1):'xl/'+target;
   if(!/^xl\/worksheets\/[^/]+\.xml$/.test(path))throw Error('工作表路径无效。');
   return rows(XML(await read(path)),shared);
 };
 return makeLedger(await load('渠道总表'),await load('企业项目总表'));
}
