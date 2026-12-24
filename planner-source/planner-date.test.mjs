import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {civilDate,formatPlannerDate} from './app/planner-date.mjs';
const ref='2026-12-25';
test('actual synthetic far-future date is 2027-12-25 Saturday, not 2026-12-25 Friday',()=>{
 const future=new Date(Date.parse(ref+'T00:00:00Z')+365*86400000).toISOString().slice(0,10);
 assert.equal(future,'2027-12-25');assert.equal(formatPlannerDate(ref,ref),'12月25日周五');assert.equal(formatPlannerDate(future,ref),'2027年12月25日周六');
 assert.equal(formatPlannerDate('2026-12-26',ref),'12月26日周六');assert.equal(formatPlannerDate('2027-01-01',ref),'2027年1月1日周五');
 assert.equal(formatPlannerDate('2025-12-25',ref),'2025年12月25日周四');
});
test('civil dates invariant in host time zones including extreme UTC offsets, year boundary and leap day',()=>{
 const url=new URL('./app/planner-date.mjs',import.meta.url).href;
 const source=`import {formatPlannerDate} from ${JSON.stringify(url)}; const ref=${JSON.stringify(ref)}; console.log(JSON.stringify(['2026-12-25','2027-01-01','2027-12-25','2028-02-29','2025-12-31'].map(d=>formatPlannerDate(d,ref))))`;
 const expected=['12月25日周五','2027年1月1日周五','2027年12月25日周六','2028年2月29日周二','2025年12月31日周三'];
 for(const TZ of ['Asia/Shanghai','Pacific/Kiritimati','Pacific/Pago_Pago','America/Los_Angeles','Europe/Berlin','UTC'])assert.deepEqual(JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',source],{encoding:'utf8',env:{...process.env,TZ}})),expected,TZ);
});
test('malformed/invalid dates never normalize into false dates or crash UI, missing reference keeps year',()=>{for(const p of ['2027-02-29','2027-02-30','2027-13-01','2027-1-1','','not a date']){assert.equal(civilDate(p),null);assert.equal(formatPlannerDate(p,ref),'日期待核对')};assert.equal(formatPlannerDate('2028-02-29',''),'2028年2月29日周二')});
test('all page display paths use shared civil formatter and reference-year calendar cache',()=>{const page=readFileSync(new URL('./app/page.tsx',import.meta.url),'utf8');assert.match(page,/const fmt=\(date:string\)=>formatPlannerDate\(date,today\)/);assert.match(page,/\[count,gridStart,today\.slice\(0,4\)\]/);assert.match(page,/任务日期 '\+fmt\(t\.date\)/);assert.match(page,/task\.originalDate\?fmt\(task\.originalDate\)/);assert.match(page,/fmt\(task\.scheduledDate\)/);assert.doesNotMatch(page,/new Intl.DateTimeFormat\('zh-CN',\{month:'long',day:'numeric',weekday:'short'/)});
