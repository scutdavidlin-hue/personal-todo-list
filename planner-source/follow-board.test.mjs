import test from 'node:test';
import assert from 'node:assert/strict';
import {addHistory,bucket,mergeFocus,parseFocus,readBatch,validDate} from './app/follow-board.mjs';
test('bulk input is atomic, dedupes case and preserves saved notes',()=>{
 const old=readBatch('Test Adviser｜已经发过材料');
 const data=readBatch('test adviser｜不应覆盖\n示例联系人\t确认对接人');
 const result=mergeFocus(old,data);
 assert.equal(result.skipped,1);assert.equal(result.added,1);
 assert.equal(result.records[0].note,'已经发过材料');assert.equal(result.records[1].date,'');
 assert.throws(()=>readBatch('A｜一\na｜二'));
 assert.throws(()=>parseFocus('{"broken":true}'));
});
test('sorts into due, future and separately unscheduled and validates date',()=>{
 assert.equal(bucket('2026-12-12','2026-12-15'),'due');
 assert.equal(bucket('2026-12-15','2026-12-15'),'due');
 assert.equal(bucket('2026-12-16','2026-12-15'),'future');
 assert.equal(bucket('','2026-12-15'),'undated');
 assert.equal(validDate('2026-02-29'),false);assert.equal(validDate('2028-02-29'),true);
});
test('follow-up history keeps newest record first and bounds size',()=>{
 let h=[];for(let i=0;i<35;i++)h=addHistory(h,'note'+i,'','2026-12-15T03:00:00Z');
 assert.equal(h.length,30);assert.equal(h[0].note,'note34');assert.equal(h[29].note,'note5');
});
