import assert from 'node:assert/strict';
import test from 'node:test';
// Run the actual TypeScript Edge handler under a mocked Deno environment.
// Never read process.env or perform actual network I/O.
let handler;
const env={SUPABASE_URL:'https://fixture-edge.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture-service',SUPABASE_ANON_KEY:'fixture-public',GOOGLE_OAUTH_CLIENT_ID:'fixture-id',GOOGLE_OAUTH_CLIENT_SECRET:'fixture-only',GOOGLE_TOKEN_ENCRYPTION_KEY:'fixture-encryption-key-not-real-1234567890'};
globalThis.Deno={env:{get:k=>env[k]},serve:h=>{handler=h}};
const requests=[];
const all=Array.from({length:6600},(_,i)=>({id:'fixture-'+i,title:'Synthetic '+i,status:i<1600?'needsAction':'completed',completed:i<1600?undefined:'2026-12-28T00:00:00Z'}));
globalThis.fetch=async(u,opts={})=>{
 const url=new URL(u),headers=new Headers(opts.headers),verb=opts.method||'GET';
 requests.push({host:url.host,path:url.pathname,query:Object.fromEntries(url.searchParams),verb});
 if(url.hostname==='fixture-edge.invalid'&&url.pathname==='/auth/v1/user'){
  const token=headers.get('Authorization');
  if(token==='Bearer fixture-A'||token==='Bearer fixture-B')return Response.json({id:token.endsWith('A')?'owner-A':'owner-B'});
  return Response.json({message:'bad auth'},{status:401});
 }
 if(url.hostname==='fixture-edge.invalid'&&url.pathname.endsWith('/rpc/claim_google_auth_refresh')){
  const owner=JSON.parse(opts.body).target_owner;
  assert.ok(['owner-A','owner-B'].includes(owner));
  return Response.json([{outcome:'cached',tasklist_id:'list-'+owner.at(-1),access_token:'google-'+owner.at(-1),google_subject:'subject-'+owner.at(-1)}]);
 }
 if(url.hostname==='fixture-edge.invalid'&&url.pathname.endsWith('/task_schedule_metadata'))return Response.json([]);
 if(url.host==='tasks.googleapis.com'){
  assert.equal(verb,'GET');const owner=headers.get('Authorization')?.at(-1);
  assert.ok(['A','B'].includes(owner));assert.match(url.pathname,new RegExp('/lists/list-'+owner+'/tasks'));
  if(url.pathname.endsWith('/tasks')){
   assert.equal(url.searchParams.get('maxResults'),'100');
   assert.equal(url.searchParams.get('showCompleted'),'true');assert.equal(url.searchParams.get('showDeleted'),'false');
   const cursor=url.searchParams.get('pageToken')||'';
   if(cursor==='malformed')return Response.json({error:{message:'invalid cursor'}},{status:400});
   if(cursor&& !cursor.startsWith(owner+'-'))return Response.json({error:{message:'wrong account cursor'}},{status:400});
   const at=cursor?Number(cursor.slice(2)):0;
   return Response.json({items:all.slice(at,at+100).map(x=>({...x,id:owner+'-'+x.id})),nextPageToken:at+100<all.length?owner+'-'+(at+100):undefined});
  }
  const row=all.find(x=>url.pathname.endsWith('/'+owner+'-'+x.id));
  return row?Response.json({...row,id:owner+'-'+row.id}):Response.json({error:{message:'missing task'}},{status:404});
 }
 throw Error('No external fetch '+url.href);
};
await import('../supabase/functions/google-tasks/index.ts');
const call=(q,owner='A')=>handler(new Request('https://fixture-edge.invalid/functions/v1/google-tasks?'+q,{headers:owner?{Authorization:'Bearer fixture-'+owner}:{}}));
test('actual Edge handler reads only authenticated owner, bounded five requests, no-store, all 5000 historical records are browseable',async()=>{
 const unauthorized=await call('resource=completed_history',null);assert.equal(unauthorized.status,401);
 let cursor='',sum=0,windows=0;
 do{
  const before=requests.filter(r=>r.host==='tasks.googleapis.com').length;
  const response=await call('resource=completed_history&tasklist_id=list-B&owner_id=owner-B&cursor='+encodeURIComponent(cursor));
  assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'no-store');
  const data=await response.json();assert.equal(data.historyWindow,true);assert.ok(data.tasks.every(r=>r.id.startsWith('A-')&&r.status==='completed'));
  assert.ok(requests.filter(r=>r.host==='tasks.googleapis.com').length-before<=5);
  sum+=data.tasks.length;cursor=data.nextCursor;windows++;
 }while(cursor);
 assert.equal(sum,5000);assert.equal(windows,14);
 const other=await call('resource=completed_history&cursor=A-100','B');assert.notEqual(other.status,200);
 const huge=await call('resource=completed_history&cursor='+('x'.repeat(2049)));assert.equal(huge.status,400);
});
test('exact task endpoint returns verified same-id record, explicit missing and no list scan',async()=>{
 const before=requests.filter(r=>r.host==='tasks.googleapis.com').length;
 const res=await call('action=get&task_id=A-fixture-1600');
 assert.equal(res.status,200);assert.equal((await res.json()).task.status,'completed');
 const missing=await call('action=get&task_id=B-fixture-1600');assert.equal(missing.status,404);assert.equal((await missing.json()).code,'TASK_NOT_FOUND');
 assert.equal(requests.filter(r=>r.host==='tasks.googleapis.com').length-before,2);
});
