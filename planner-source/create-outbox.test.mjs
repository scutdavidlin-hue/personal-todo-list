import test from 'node:test';
import assert from 'node:assert/strict';
import {readOutbox,persistOutbox,enqueueCreate,updateCreate,confirmCreate,failedCreate,nextCreate,nextRetryAt} from './app/create-outbox.mjs';
const storage={m:new Map(),getItem(k){return this.m.get(k)||null},setItem(k,v){this.m.set(k,v)},removeItem(k){this.m.delete(k)}};
const draft=(key,title,date='2026-12-29')=>({id:'',title,date,note:'fixture',mutationKey:key});
test('a lost receipt never blocks other draft submissions; retry same key; independent confirmation',()=>{
 const a=draft('planner:original','A'),b=draft('planner:next','B'),c=draft('planner:third','C');
 let q=enqueueCreate([],a);q=updateCreate(q,a.mutationKey,{status:'sending'});
 q=enqueueCreate(q,b);assert.equal(enqueueCreate(q,b),q);
 q=updateCreate(q,a.mutationKey,{status:'retry',error:'timeout'});q=enqueueCreate(q,c);
 assert.equal(q.find(x=>x.status==='queued').draft.mutationKey,b.mutationKey);
 q=confirmCreate(q,b.mutationKey);assert.deepEqual(q.map(x=>[x.draft.title,x.status]),[['A','retry'],['C','queued']]);
 q=updateCreate(q,a.mutationKey,{status:'sending'});assert.equal(q[0].draft,a);q=confirmCreate(q,a.mutationKey);assert.equal(q[0].draft,c);
});
test('reload preserves submitted drafts in same tab and owner; interrupted writes require readback and never auto-replay',()=>{
 const a=draft('planner:1','A'),b=draft('planner:2','B');
 const q=updateCreate(enqueueCreate(enqueueCreate([],a),b),a.mutationKey,{status:'sending'});
 persistOutbox(storage,'owner-a',q);assert.deepEqual(readOutbox(storage,'owner-b'),[]);
 const resumed=readOutbox(storage,'owner-a');assert.deepEqual(resumed.map(x=>x.status),['retry','queued']);assert.deepEqual(resumed[0].draft,a);
 persistOutbox(storage,'owner-a',[]);assert.deepEqual(readOutbox(storage,'owner-a'),[]);
});

test('new tasks always take priority; automatic reconciliation uses bounded backoff',()=>{
 const a=draft('planner:4','A'),b=draft('planner:5','B');let q=enqueueCreate([],a);
 q=updateCreate(q,a.mutationKey,failedCreate(q[0],'timeout',1000));
 assert.equal(nextRetryAt(q),16000);assert.equal(nextCreate(q,15000),undefined);assert.equal(nextCreate(q,16000).draft,a);
 q=enqueueCreate(q,b);assert.equal(nextCreate(q,20000).draft,b);q=confirmCreate(q,b.mutationKey);
 q=updateCreate(q,a.mutationKey,failedCreate(q[0],'timeout',16000));assert.equal(nextRetryAt(q),76000);
 q=updateCreate(q,a.mutationKey,failedCreate(q[0],'timeout',76000));assert.equal(nextRetryAt(q),196000);
 q=updateCreate(q,a.mutationKey,failedCreate(q[0],'timeout',196000));assert.equal(nextRetryAt(q),Infinity);assert.equal(nextCreate(q,999999),undefined);
});
