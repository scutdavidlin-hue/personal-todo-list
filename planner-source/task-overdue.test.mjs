import test from 'node:test';
import assert from 'node:assert/strict';
import {taskOverdueLabel} from './app/task-overdue.mjs';

test('unfinished yesterday is overdue without changing its date', () => {
 assert.equal(taskOverdueLabel('2026-12-16','2026-12-17',false),'已过期 1 天');
 assert.equal(taskOverdueLabel('2026-12-15','2026-12-17',false),'已过期 2 天');
 assert.equal(taskOverdueLabel('2026-12-31','2027-01-01',false),'已过期 1 天');
});
test('today, future dates, undated and completed tasks do not show overdue', () => {
 for (const [date, done] of [['2026-12-17',false],['2026-12-18',false],['',false],['2026-12-16',true]]) {
  assert.equal(taskOverdueLabel(date,'2026-12-17',done),'');
 }
});
