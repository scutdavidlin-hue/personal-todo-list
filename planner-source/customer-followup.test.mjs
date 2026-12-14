import assert from 'node:assert/strict';
import test from 'node:test';
import {countOrder,parseFollowups} from './app/customer-followup.mjs';
test('prioritizes cards, sorts dates and rejects invalid storage instead of replacing it',()=>{
 const a={id:'a',name:'原台账'},b={id:'b',name:'优先',source:'retained-contact',status:'active',priority:'urgent',progress:'',next:'',date:'2026-12-14'},c={...b,id:'c',name:'优先二',date:'2026-12-18'};
 const state=parseFollowups(JSON.stringify({b,c}));
 assert.equal(state.b.source,'retained-contact');
 assert.deepEqual([a,c,b].sort((a,b)=>countOrder(a,b,state)),[b,c,a]);
 assert.throws(()=>parseFollowups('[]'));
 assert.throws(()=>parseFollowups('{"b":{"foo":"bar"}}'));
});
