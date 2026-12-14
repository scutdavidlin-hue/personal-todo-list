export const priorities={urgent:'优先跟进',normal:'常规跟进',low:'暂缓'};
export const statuses={new:'待接洽',active:'跟进中',waiting:'等对方',won:'已合作',paused:'暂缓'};
export function countOrder(a,b,drafts){
 const x=drafts[a.id],y=drafts[b.id];
 const rank={urgent:0,normal:1,low:2};
 return (rank[x?.priority]??3)-(rank[y?.priority]??3) ||
 (x?.date||'9999').localeCompare(y?.date||'9999') || a.name.localeCompare(b.name,'zh-CN');
}
export function parseFollowups(raw){
 const value=JSON.parse(raw||'{}');
 if(!value||Object.getPrototypeOf(value)!==Object.prototype)throw Error('invalid');
 for(const [key,item] of Object.entries(value)){
  if(!item||typeof item!=='object'||key!==item.id||
    !['id','name','source','progress','next','date','status','priority'].every(k=>typeof item[k]==='string')||
    !Object.hasOwn(priorities,item.priority)||!Object.hasOwn(statuses,item.status)||
    (item.date&&!/^\d{4}-\d{2}-\d{2}$/.test(item.date)))throw Error('invalid');
 }
 return value;
}
