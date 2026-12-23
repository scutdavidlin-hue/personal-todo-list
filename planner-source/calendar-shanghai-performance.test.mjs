import test from 'node:test';
import assert from 'node:assert/strict';
import { eventOnDay, shanghaiTime } from '../src/calendar-view.js';
test('shared Shanghai formatter keeps local date and exact day boundaries',()=>{
 assert.equal(shanghaiTime('2026-12-31T16:00:00Z'),'2027-01-01T00:00');
 assert.equal(shanghaiTime('2026-12-31T16:00:00Z'),'2027-01-01T00:00');
 assert.equal(shanghaiTime(undefined),'');
 const event={start:{dateTime:'2026-12-31T15:30:00Z'},end:{dateTime:'2026-12-31T16:00:00Z'}};
 assert.equal(eventOnDay(event,'2026-12-31'),true);
 assert.equal(eventOnDay(event,'2027-01-01'),false);
});