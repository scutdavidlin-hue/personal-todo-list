import test from 'node:test';
import assert from 'node:assert/strict';
import {makeBackup,restoreBackup,counts} from './app/migrate-data.mjs';
const mem=entries=>{const m=new Map(entries);return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}};
const person={id:'p1',name:'Example',company:'',role:'',note:'',status:'known',via:['self']};
const seed=mem([['personal-os-channels-v1:old',JSON.stringify([person])],['task-sync-auth-session-v1','not-exported']]);
test('channel-only backup copies stable IDs, never copies personal tasks or auth, and refuses conflicts',()=>{
 const saved=makeBackup(seed,'old');
 assert.deepEqual(Object.keys(saved.records),['contacts']);
 assert.equal(counts(saved).contacts,1);
 const target=mem([]);
 restoreBackup(target,'new',saved);
 assert.equal(JSON.parse(target.getItem('personal-os-channels-v1:new'))[0].id,'p1');
 assert.equal(target.getItem('task-sync-auth-session-v1'),null);
 restoreBackup(target,'new',saved);
 target.setItem('personal-os-channels-v1:new',JSON.stringify([{...person,name:'Existing'}]));
 assert.throws(()=>restoreBackup(target,'new',saved),/未覆盖/);
 assert.equal(JSON.parse(target.getItem('personal-os-channels-v1:new'))[0].name,'Existing');
});
