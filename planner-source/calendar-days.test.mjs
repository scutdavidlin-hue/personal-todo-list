import test from 'node:test';
import assert from 'node:assert/strict';
import {specialDayLabels} from './app/calendar-days.mjs';
test('uses checked Gregorian and HKO lunar holiday dates',()=>{
 assert.deepEqual(specialDayLabels('2026-12-25'),['圣诞节']);
 assert.deepEqual(specialDayLabels('2027-02-05'),['除夕']);
 assert.deepEqual(specialDayLabels('2027-02-06'),['春节']);
 assert.deepEqual(specialDayLabels('2027-02-07'),[]);
 assert.deepEqual(specialDayLabels('2027-02-20'),['元宵节']);
 assert.deepEqual(specialDayLabels('2027-09-15'),['中秋节']);
});
test('uses explicit events and not shopping or scheduling notes',()=>{
 assert.deepEqual(specialDayLabels('2026-12-31',['测试伙伴生日','买妈妈生日礼物','结婚纪念日','测试伙伴生日']),['测试伙伴生日','结婚纪念日']);
 assert.deepEqual(specialDayLabels('2026-12-31'),[]);
});

import {lunarDayInfo} from './app/calendar-days.mjs';
test('always shows lunar dates and uses the verified date of a solar term',()=>{
 assert.deepEqual(lunarDayInfo('2026-12-20'),{lunar:'冬月十二',short:'十二',term:''});
 assert.deepEqual(lunarDayInfo('2026-12-22'),{lunar:'冬月十四',short:'冬至',term:'冬至'});
 assert.deepEqual(lunarDayInfo('2027-02-06'),{lunar:'正月初一',short:'正月',term:''});
 assert.deepEqual(lunarDayInfo('2028-06-23'),{lunar:'闰五月初一',short:'闰五月',term:''});
 assert.equal(lunarDayInfo('2030-12-31').lunar,'腊月初七');
 assert.deepEqual(lunarDayInfo('2027-02-30'),{lunar:'',short:'',term:''});
});
test('includes all 24 solar terms in each covered year',()=>{
 for(let y=2025;y<=2030;y++){
  let count=0;
  for(let d=new Date(Date.UTC(y,0,1));d.getUTCFullYear()===y;d.setUTCDate(d.getUTCDate()+1)){
   if(lunarDayInfo(d.toISOString().slice(0,10)).term)count++;
  }
  assert.equal(count,24);
 }
});
