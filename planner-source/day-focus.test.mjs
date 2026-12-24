import test from 'node:test';
import assert from 'node:assert/strict';
import {dayFocus,dayHasUnverifiedWrite} from './app/day-focus.mjs';
const day='2026-12-25',future='2026-12-26';
const split={id:'split',date:future,scheduledDate:day,time:'10:20'},ordinary={id:'other',date:day},done={id:'done',date:day,done:true};
const events=[{id:'e',days:[day],time:'11:00'},{id:'projected',days:[day],time:'10:20',projected:true}];
test('selected day respects independent actual task projection and excludes projected events',()=>{const rows=dayFocus(day,[ordinary,split,done],events,true,true);assert.deepEqual(rows.pending,[split,ordinary]);assert.deepEqual(rows.completed,[done]);assert.deepEqual(rows.events,[events[0]]);});
test('unknown new/edit/followup/completion writes qualify only affected days',()=>{for(const name of ['newSave','editSave','followUpSave'])assert.equal(dayHasUnverifiedWrite(day,{[name]:{draft:ordinary}}),true);assert.equal(dayHasUnverifiedWrite(day,{editSave:{draft:{...ordinary,date:future,originalDate:day}}}),true);assert.equal(dayHasUnverifiedWrite(day,{completionCheck:{id:split.id,date:future},tasks:[split]}),true);assert.equal(dayHasUnverifiedWrite(day,{newSave:{draft:{id:'future',date:future}}}),false);assert.equal(dayHasUnverifiedWrite(day,{pendingToggle:{id:split.id},tasks:[split]}),true);assert.equal(dayHasUnverifiedWrite(day,{}),false)});
test('zero while unread is not a confirmed empty day',()=>{const r=dayFocus(day,[],[],false,false);assert.equal(r.pending.length,0);assert.equal(r.tasksSettled,false);assert.equal(r.calendarSettled,false)});
