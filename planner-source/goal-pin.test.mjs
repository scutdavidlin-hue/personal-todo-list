import test from 'node:test';
import assert from 'node:assert/strict';
import {toggleGoalPin,orderPinnedGoals} from './app/goal-pin.mjs';
test('single goal pin changes order without duplicating or modifying any goal',()=>{
 const rows=Object.freeze([{id:'a',period:'month:2026-12'},{id:'b',period:'month:2027-01'},{id:'c',period:'other'}].map(Object.freeze));
 assert.deepEqual(orderPinnedGoals(rows,'b').map(x=>x.id),['b','a','c']);
 assert.equal(orderPinnedGoals(rows,'b')[0],rows[1]);
 assert.equal(orderPinnedGoals(rows,'missing'),rows);
 assert.equal(orderPinnedGoals(rows,toggleGoalPin('b','b')),rows);
 assert.equal(toggleGoalPin('b','c'),'c');
 assert.equal(toggleGoalPin('b',''),'b');
});
