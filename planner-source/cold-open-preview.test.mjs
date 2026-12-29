import assert from 'node:assert/strict';
import test from 'node:test';
import {createPlannerBridge} from '../planner/cloud-bridge.mjs';
const key='task-sync-auth-session-v1',auth={access_token:'synthetic-test-token',expires_at:Date.now()/1000+1000,user:{id:'owner-A'}};
const row=(id)=>({id,title:'Synthetic '+id,status:'open',done:false});
const def=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{resolve,promise}};
const tick=()=>new Promise(r=>setImmediate(r));
function make({current='owner-A',failed=false}={}){
 const items=new Map([[key,JSON.stringify(auth)]]);globalThis.localStorage={getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,v),removeItem:k=>items.delete(k)};
 globalThis.window={TASK_SYNC_CONFIG:{supabaseUrl:'https://fixture-test.supabase.co',supabaseAnonKey:'synthetic-key-not-a-real-credential'}};
 const verify=def(),history=def(),primed=def(),requests=[];let opened=0,full=0;
 globalThis.fetch=async(u,opts={})=>{const url=new URL(u);const path=url.pathname;assert.equal(url.hostname,'fixture-test.supabase.co');
  if(path.endsWith('/user')){requests.push('verify');await verify.promise;return Response.json({id:current})}
  if(path.endsWith('/google-tasks')){const filter=url.searchParams.get('filter');requests.push(filter);if(filter==='open'){
   opened++;if(opened===1){await primed.promise;return failed?Response.json({message:'temporary'},{status:503}):Response.json({tasks:[row('primed-A')]})}
   return Response.json({tasks:[row('fresh-'+current)]});}
   full++;if(full===1){await history.promise;return Response.json({tasks:[row('full-A')]})}return Response.json({tasks:[row('full-'+current)]});}
  if(path.endsWith('/task-scheduler'))return Response.json(opts.method==='POST'?{events:[]}:{schedules:[]});
  if(path.endsWith('/task_context_links'))return Response.json([]);throw new Error(path);
 };
 return {bridge:createPlannerBridge(),verify,primed,history,requests,items};
}
test('cold open and full read overlap verification but callback waits for verified identity',async()=>{
 const f=make();f.bridge.prime('2026-12-01','2026-12-31');const verification=f.bridge.session();await tick();assert.equal(f.requests.filter(x=>x==='open').length,1);assert.equal(f.requests.filter(x=>x==='all').length,1);assert.ok(f.requests.includes('verify'));
 f.primed.resolve();await tick();f.verify.resolve();assert.equal(await verification,true);
 const preview=def();const result=f.bridge.tasks(undefined,preview.resolve,true);assert.equal((await preview.promise)[0].id,'primed-A');f.history.resolve();assert.equal((await result)[0].id,'full-A');assert.equal(f.requests.filter(x=>x==='open').length,1);
});
test('ownership mismatch discards speculative open and full results; fresh requests only',async()=>{
 const f=make({current:'owner-B'});f.bridge.prime('2026-12-01','2026-12-31');const verification=f.bridge.session();await tick();f.primed.resolve();f.history.resolve();f.verify.resolve();assert.equal(await verification,true);
 const previews=[];const result=await f.bridge.tasks(undefined,rows=>previews.push(...rows),true);assert.equal(result[0].id,'full-owner-B');assert.ok(previews.every(r=>r.id==='fresh-owner-B'));assert.equal(f.requests.filter(x=>x==='open').length,2);
});
test('failed speculation retries only the normal open read; new read cannot reuse its preview',async()=>{
 const f=make({failed:true});f.bridge.prime('2026-12-01','2026-12-31');const verification=f.bridge.session();await tick();f.primed.resolve();f.verify.resolve();await verification;const preview=def();const first=f.bridge.tasks(undefined,preview.resolve,true);assert.equal((await preview.promise)[0].id,'fresh-owner-A');f.history.resolve();await first;assert.equal(f.requests.filter(x=>x==='open').length,2);
 await f.bridge.tasks(undefined,()=>{},true);assert.equal(f.requests.filter(x=>x==='open').length,3);
});
