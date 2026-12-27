// A temporary owner-scoped browser outbox, never a second task database.
// Only confirmed canonical create receipts remove a submitted draft.
export const outboxKey=owner=>'personal-os-planner-create-outbox-v1:'+owner;
export function readOutbox(storage,owner){
 if(!owner)return [];
 try{
  const rows=JSON.parse(storage.getItem(outboxKey(owner))||'[]');
  return Array.isArray(rows)?rows.filter(r=>r?.draft?.id===''&&!r.draft.goal&&!r.draft.previous&&typeof r.draft.mutationKey==='string'&&typeof r.draft.title==='string'&&typeof r.draft.note==='string'&&typeof r.draft.date==='string'&&['queued','sending','retry'].includes(r.status)).map(r=>r.status==='sending'?{...r,...failedCreate(r,'上次保存结果待核对')}:r):[];
 }catch{return []}
}
export function persistOutbox(storage,owner,rows){
 if(!owner)throw Error('账号未确认');
 if(rows.length)storage.setItem(outboxKey(owner),JSON.stringify(rows));else storage.removeItem(outboxKey(owner));
}
export function enqueueCreate(rows,draft){return rows.some(r=>r.draft.mutationKey===draft.mutationKey)?rows:[...rows,{draft,status:'queued'}]}
export function updateCreate(rows,key,patch){return rows.map(r=>r.draft.mutationKey===key?{...r,...patch}:r)}
export function confirmCreate(rows,key){return rows.filter(r=>r.draft.mutationKey!==key)}

// Bound automatic reconciliation; manual retry always keeps the original key.
export function failedCreate(row,error,now=Date.now()){
 const failureCount=(Number.isInteger(row.failureCount)?row.failureCount:0)+1;
 const delay=[15000,60000,120000][failureCount-1];
 return {status:'retry',error,failureCount,nextAttemptAt:delay?now+delay:undefined};
}
export function nextCreate(rows,now=Date.now()){
 return rows.find(r=>r.status==='queued')||rows.find(r=>r.status==='retry'&&Number.isFinite(r.nextAttemptAt)&&r.nextAttemptAt<=now);
}
export function nextRetryAt(rows){return Math.min(...rows.filter(r=>r.status==='retry'&&Number.isFinite(r.nextAttemptAt)).map(r=>r.nextAttemptAt))}
