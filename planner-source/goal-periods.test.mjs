import test from 'node:test';
import assert from 'node:assert/strict';
import {groupGoals,goalWindow,goalPeriodPatch,periodLabel,storedGoalPeriod} from './public/goal-periods.mjs';

test('home rolls precisely across December and January',()=>{
 assert.deepEqual(goalWindow('2026-12-31'),{years:['year:2026','year:2027'],months:['month:2026-12','month:2027-01']});
 assert.deepEqual(goalWindow('2027-01-01'),{years:['year:2027','year:2028'],months:['month:2027-01','month:2027-02']});
 assert.deepEqual(goalWindow('2028-02-29').months,['month:2028-02','month:2028-03']);
});
test('periods age into history without deleting goals or changing their period',()=>{
 const records=[{id:1,period:'month:2026-12'},{id:2,period:'month:2027-01'},{id:3,period:'year:2026'},{id:4},{id:5,period:'month:2027-07'},{id:6,period:'day:2026-12-16'}];
 const {buckets,history}=groupGoals(records,goalWindow('2027-01-01'));
 assert.deepEqual([...buckets.keys()],['month:2027-01','month:2027-02','year:2027','year:2028','other']);
 assert.deepEqual(buckets.get('month:2027-01'),[records[1]]);
 assert.deepEqual(buckets.get('other'),[records[3]]);
 assert.deepEqual(history.map(([,v])=>v[0].id),[5,6,1,3]);
 assert.equal(records[0].period,'month:2026-12');
});
test('writes existing mutually exclusive date fields and keeps legacy dates distinguishable',()=>{
 assert.deepEqual(goalPeriodPatch('year:2027'),{target_date:null,target_month:null,target_year:2027});
 assert.deepEqual(goalPeriodPatch('month:2027-02'),{target_date:null,target_month:'2027-02',target_year:null});
 assert.deepEqual(goalPeriodPatch('other'),{target_date:null,target_month:null,target_year:null});
 assert.equal(storedGoalPeriod({target_date:'2026-12-20'}),'day:2026-12-20');
 assert.equal(storedGoalPeriod({target_year:'2026'}),'year:2026');
 assert.equal(storedGoalPeriod({target_month:'2026-12'}),'month:2026-12');
 assert.equal(storedGoalPeriod({horizon:'short'}),'other');
 assert.equal(periodLabel('month:2027-01'),'2027 年 1 月');
 assert.throws(()=>goalPeriodPatch('month:2027-13'),RangeError);
});
