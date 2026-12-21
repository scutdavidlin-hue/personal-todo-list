import test from 'node:test';
import assert from 'node:assert/strict';
import {familyTitle,monthNotes} from './app/month-notes.mjs';
test('December shows the verified seasonal days with useful notes without family entries',()=>{
 const {terms,family}=monthNotes('2026-12','2026-12-22');
 assert.deepEqual(terms.map(x=>[x.date,x.title]),[['2026-12-07','大雪'],['2026-12-22','冬至']]);
 assert.match(terms[1].note,/汤圆/);
 assert.match(terms[0].note,/不是广州会下雪/);
 assert.deepEqual(family,[]);
});
test('lower panel admits family days, not customers, work, or birthday errands',()=>{
 for(const x of ['客户生日','客户妈妈生日','公司成立纪念日','买妈妈生日蛋糕','生日提醒','投资会'])assert.equal(familyTitle(x),'',x);
 const family=monthNotes('2026-12','2026-12-22',[
  {title:'妈妈生日',dates:['2026-12-20','2027-01-01']},
  {title:'家庭：奶奶生日',dates:['2026-12-27']},
  {title:'奶奶生日',dates:['2026-12-27','2026-12-32']},
  {title:'我们结婚纪念日',dates:['2026-12-23']},
  {title:'客户生日',dates:['2026-12-23']},
 ]).family;
 assert.deepEqual(family.map(x=>[x.date,x.title]),[['2026-12-23','我们结婚纪念日'],['2026-12-27','奶奶生日'],['2026-12-20','妈妈生日']]);
});
