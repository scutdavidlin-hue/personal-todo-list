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

test('one monthly plan carries unfinished goals across months without duplicating or moving records',async()=>{
 const {planMonthlyGoals}=await import('./public/goal-periods.mjs');
 const prior=Object.freeze({id:'prior',period:'month:2026-11',status:'Active'});
 const current=Object.freeze({id:'current',period:'month:2026-12',status:'Thinking'});
 const next=Object.freeze({id:'next',period:'month:2027-01',status:'Planning'});
 const done=Object.freeze({id:'done',period:'month:2026-12',status:'Completed'});
 const paused=Object.freeze({id:'paused',period:'month:2026-12',status:'Paused'});
 const year=Object.freeze({id:'year',period:'year:2026',status:'Active'});
 const timeless=Object.freeze({id:'other',period:'other'});
 const records=Object.freeze([next,current,prior,done,paused,year,timeless,prior]);
 const december=planMonthlyGoals(records,goalWindow('2026-12-31'));
 assert.equal(december.next,'month:2027-01');
 assert.deepEqual(december.monthly.map(x=>[x.goal.id,x.kind]),[['prior','carry'],['current','current'],['next','planned']]);
 assert.deepEqual(december.other,[timeless]);
 assert.deepEqual(december.history.map(([_,a])=>a.map(g=>g.id)),[['done','paused']]);
 const january=planMonthlyGoals(records,goalWindow('2027-01-01'));
 assert.equal(january.next,'month:2027-02');
 assert.deepEqual(january.monthly.map(x=>[x.goal.id,x.kind]),[['current','carry'],['prior','carry'],['next','current']]);
 assert.equal(january.monthly.find(x=>x.goal.id==='current').goal,current);
 assert.equal(current.period,'month:2026-12');
});
