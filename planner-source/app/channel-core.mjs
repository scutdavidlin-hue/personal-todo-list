export const ME='self';
export const MAX_PEOPLE=500;
export const stages={clue:'待核实',known:'已认识',ready:'可引荐'};
export const canonical=text=>String(text||'').normalize('NFKC').toLocaleLowerCase('zh-CN').trim();
export function pathsTo(nodes,id,limit=12){
 const by=new Map(nodes.map(x=>[x.id,x]));
 function visit(key,left,seen){
  if(key===ME)return [[]];
  if(left===0||seen.has(key)||!by.has(key))return [];
  const node=by.get(key), next=new Set([...seen,key]);
  return node.via.flatMap(ref=>visit(ref,left-1,next).map(route=>[...route,node]));
 }
 return visit(id,3,new Set()).sort((a,b)=>a.length-b.length||a.map(x=>x.name).join('').localeCompare(b.map(x=>x.name).join(''),'zh-CN')).slice(0,limit);
}
export function levels(nodes){
 const results=new Map(), pending=new Map();
 for(const person of nodes)for(const parent of person.via){
  if(!pending.has(parent))pending.set(parent,[]);
  pending.get(parent).push(person.id);
 }
 const queue=[[ME,0]];
 for(let i=0;i<queue.length;i++){
  const [id,depth]=queue[i];
  if(depth>=3)continue;
  for(const child of pending.get(id)||[]){
   if(results.has(child))continue;
   results.set(child,depth+1);queue.push([child,depth+1]);
  }
 }
 return results;
}
export function validate(nodes){
 if(!Array.isArray(nodes)||nodes.length>MAX_PEOPLE)return '这台设备最多保存 500 位联系人。';
 const map=new Map(nodes.map(p=>[p?.id,p]));
 if(map.size!==nodes.length||map.has(ME)||nodes.some(p=>!p||typeof p.id!=='string'||!p.id||typeof p.name!=='string'||!p.name.trim()||p.name.length>80||typeof p.company!=='string'||p.company.length>120||typeof p.role!=='string'||p.role.length>80||typeof p.note!=='string'||p.note.length>1200||!Object.hasOwn(stages,p.status)||!Array.isArray(p.via)||!p.via.length||p.via.length>4||new Set(p.via).size!==p.via.length||p.via.some(id=>id!==ME&&!map.has(id))))return '联系人记录或关系来源不完整。';
 const colors=new Map();
 function cycle(id){
  if(id===ME)return false;
  if(colors.get(id)===1)return true;
  if(colors.get(id)===2)return false;
  colors.set(id,1);
  if(map.get(id).via.some(cycle))return true;
  colors.set(id,2);
  return false;
 }
 if(nodes.some(p=>cycle(p.id)))return '这会形成一条绕回自己的关系，换一个介绍人试试。';
 if(levels(nodes).size!==nodes.length)return '有联系人会失去从你出发的 1–3 层路径。先给下游联系人补一个介绍人。';
 return '';
}
export function searchCompany(nodes,query,selected=''){
 const q=canonical(query);if(!q)return [];
 const targets=nodes.filter(p=>p.company&&(selected?canonical(p.company)===canonical(selected):canonical(p.company).includes(q)));
 const scored=targets.flatMap(p=>pathsTo(nodes,p.id,8)).sort((a,b)=>a.length-b.length||(a.at(-1)?.status==='ready'?-1:0)-(b.at(-1)?.status==='ready'?-1:0));
 return scored.slice(0,18);
}
