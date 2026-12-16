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
