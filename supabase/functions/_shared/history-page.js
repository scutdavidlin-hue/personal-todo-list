// A browsing window, never a complete/snapshot task list. Bound provider requests
// even when all scanned rows are pending or already deleted.
export const HISTORY_PROVIDER_PAGES=5;
export async function completedHistoryWindow(readPage, cursor=''){
 if(typeof cursor!=='string'||cursor.length>2048)throw Object.assign(new Error('历史游标无效'),{code:'INVALID_HISTORY_CURSOR'});
 let nextCursor=cursor, scanned=0;
 const seen=new Set(cursor?[cursor]:[]), rows=new Map();
 for(let n=0;n<HISTORY_PROVIDER_PAGES;n++){
  const page=await readPage(nextCursor);
  if(!page||!Array.isArray(page.items)||page.items.length>100)throw Error('历史分页结果无效');
  scanned+=page.items.length;
  for(const r of page.items)if(r?.id&&r.status==='completed'&&!r.deleted)rows.set(r.id,r);
  const next=page.nextPageToken||'';
  if(typeof next!=='string'||next.length>2048||(next&&seen.has(next)))throw Error('历史游标未推进，请刷新后重试');
  nextCursor=next;
  if(!nextCursor)break;
  seen.add(nextCursor);
 }
 return {tasks:[...rows.values()],nextCursor:nextCursor||null,scanned,historyWindow:true};
}
