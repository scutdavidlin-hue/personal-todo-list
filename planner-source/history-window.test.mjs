import test from 'node:test';
import assert from 'node:assert/strict';
import {completedHistoryWindow} from '../supabase/functions/_shared/history-page.js';
const rows=Array.from({length:6600},(_,i)=>({id:'fixture-'+i,status:i<1600?'open':'completed'}));
const read=async cursor=>{const start=Number(cursor||0);return {items:rows.slice(start,start+100),nextPageToken:start+100<rows.length?String(start+100):''}};
test('bounded five provider pages per window; can reach all 5000 completed across 6600 with empty early windows',async()=>{
 let cursor='',seen=new Set(),requests=0,windows=0;
 do{
  let before=requests;
  const result=await completedHistoryWindow(c=>{requests++;return read(c)},cursor);
  assert.ok(requests-before<=5);assert.ok(result.tasks.length<=500);assert.equal(result.historyWindow,true);assert.ok(result.tasks.every(t=>t.status==='completed'));
  for(const row of result.tasks){assert.ok(!seen.has(row.id));seen.add(row.id)}
  cursor=result.nextCursor;windows++;
 }while(cursor);
 assert.equal(seen.size,5000);assert.equal(requests,66);assert.equal(windows,14);
});
test('repeated cursor and invalid page fail without infinite search or partial success',async()=>{
 await assert.rejects(completedHistoryWindow(async()=>({items:[],nextPageToken:'same'}),'same'));
 await assert.rejects(completedHistoryWindow(async()=>({items:Array(101).fill({})})));
 await assert.rejects(completedHistoryWindow(async()=>{throw Error('provider failed')}));
});
