import test from 'node:test';
import assert from 'node:assert/strict';
import {readShortReminderImport,blankRoutine,readRoutine,setRoutineCheck,updateTitles} from './app/daily-routine.mjs';
test('three private-link values only, leaving the public default empty',()=>{
 const state=blankRoutine();
 assert.deepEqual(state.titles,['','','']);
 assert.deepEqual(readShortReminderImport('["示例一","示例二","示例三"]'),['示例一','示例二','示例三']);
 assert.equal(readShortReminderImport('["超出十个字的测试提醒内容","示例二","示例三"]'),null);
 assert.equal(readShortReminderImport('["示例一","示例二"]'),null);
 assert.deepEqual(readRoutine('{invalid/'),state);
});
test('reuses titles but not checkmarks across Beijing dates',()=>{
 let state=updateTitles(blankRoutine(),['一','二','三','不要第四项']);
 state=setRoutineCheck(state,'2026-12-31',0,true);
 assert.deepEqual(state.checks['2026-12-31'],[true,false,false]);
 assert.equal(state.checks['2027-01-01'],undefined);
 assert.deepEqual(readRoutine(JSON.stringify(state)),state);
});
test('renamed slot is unchecked but keeps the other slots',()=>{
 let s=updateTitles(blankRoutine(),['一','二']);
 s=setRoutineCheck(setRoutineCheck(s,'2026-12-21',0,true),'2026-12-21',1,true);
 const next=updateTitles(s,['另一个','二']);
 assert.deepEqual(next.checks['2026-12-21'],[false,true,false]);
});
