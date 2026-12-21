import test from 'node:test';
import assert from 'node:assert/strict';
import {completionFields,orderCompletedTasks} from './app/completed-task-order.mjs';

test('history follows the provider’s completion timestamps, ignoring original due dates and open rows',()=>{
 const synthetic=[
  {id:'same-day-earlier',done:true,date:'2026-12-29',completedAt:'2026-12-21T16:05:00Z'},
  {id:'older',done:true,date:'2026-12-30',completedAt:'2026-12-21T15:59:59Z'},
  {id:'undated',done:true,date:'2026-12-22'},
  {id:'legacy-day',done:true,date:'2026-10-01',completedDate:'2026-12-22'},
  {id:'same-day-newest',done:true,date:'2026-01-01',completedAt:'2026-12-22T00:15:01+08:00'},
  {id:'still-open',done:false,completedAt:'2026-12-22T11:00:01+08:00'},
 ];
 const snapshot=structuredClone(synthetic);
 assert.deepEqual(orderCompletedTasks(synthetic).map(t=>[t.id,t.completedDate]),[
  ['same-day-newest','2026-12-22'],['same-day-earlier','2026-12-22'],['legacy-day','2026-12-22'],
  ['older','2026-12-21'],['undated','']
 ]);
 assert.deepEqual(synthetic,snapshot);
});
test('completion fields use Beijing midnight and leave unknown timestamps unknown',()=>{
 assert.deepEqual(completionFields('2026-12-21T16:00:00Z'),{completedAt:'2026-12-21T16:00:00Z',completedDate:'2026-12-22'});
 assert.deepEqual(completionFields('bad'),{});
 assert.deepEqual(completionFields('2026-12-22T08:00:00'),{});
});
