import test from 'node:test';
import assert from 'node:assert/strict';
import {makeLedger,unzipWorkbook} from './app/workbook.mjs';
const rows=(d)=>d.map(Object.entries).map(x=>new Map(x));
test('explicit current and original channel links and grouped client projects',()=>{
 const c=rows([{B:'一级渠道',C:'渠道背景/公司'},{B:'样例甲'},{B:'样例乙'}]);
 const b=rows([{B:'企业/客户',C:'来源渠道',D:'原渠道'},{B:'样例客户一',C:' 样例甲 ',D:'样例乙'},{B:'样例客户一',C:'样例甲、样例乙'},{B:'样例客户二',C:'样例甲子公司'}]);
 const l=makeLedger(c,b);
 assert.equal(l.channels.length,2);assert.equal(l.customers.length,2);
 assert.equal(l.customers[0].entries.length,2);assert.deepEqual(l.customers[0].channelIds,['样例甲','样例乙']);
 assert.deepEqual(l.customers[0].entries[0].links,[{id:'样例甲',kinds:['来源渠道']},{id:'样例乙',kinds:['原渠道']}]);
 assert.deepEqual(l.customers[1].channelIds,[]);assert.equal(l.customers[1].entries[0].source,'样例甲子公司');
});
test('missing expected sheet headings and malformed ZIP stop before saving',async()=>{
 assert.throws(()=>makeLedger(rows([{A:'其他'}]),[]),/未找到/);
 await assert.rejects(unzipWorkbook(new Uint8Array(28)),/不是/);
});
