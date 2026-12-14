import test from 'node:test';
import assert from 'node:assert/strict';
import {getMark,isCooperative,parseProjects,projectGroups,setMark} from './app/customer-projects.mjs';
test('only customers with explicit cooperation evidence get a checklist',()=>{
 assert.ok(isCooperative('won',[]));assert.ok(isCooperative(undefined,[' 已合作 ']));
 assert.equal(isCooperative('active',['待合作','未合作','合作意向','已签约待确认']),false);
});
test('one assumed default only; corrections are isolated by customer and survive serialization',()=>{
 let rows=parseProjects(null);
 const ids=projectGroups.flatMap(x=>x.items.map(i=>i[0]));
 assert.deepEqual(ids.filter(id=>getMark(rows,'client-a',id).checked),['poverty']);
 rows=setMark(rows,'client-a','poverty',false);rows=setMark(rows,'client-a','realHiring',true);
 const next=parseProjects(JSON.stringify(rows));
 assert.deepEqual(getMark(next,'client-a','poverty'),{checked:false,initial:false});
 assert.deepEqual(getMark(next,'client-b','poverty'),{checked:true,initial:true});
 assert.equal(getMark(next,'client-b','realHiring').checked,false);
 assert.equal(getMark(next,'client-a','realHiring').checked,true);
 assert.throws(()=>setMark(next,'client','unexpected',true));
});
