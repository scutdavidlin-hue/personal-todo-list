import test from 'node:test';
import assert from 'node:assert/strict';
import {taskEmptyState,goalReadPresentation} from './app/read-state.mjs';
const base={hasRead:true,settled:true,state:'任务已同步',scope:'all',filter:'all'};
test('uncertain date and goal never claim empty',()=>{for(const scope of ['date','goal','all']){const x=taskEmptyState({...base,scope,settled:false});assert.equal(x.kind,'uncertain');assert.match(x.detail,/不代表没有任务/)}});
test('first read error and loading distinct',()=>{assert.equal(taskEmptyState({...base,hasRead:false,state:'任务未能读取'}).kind,'uncertain');assert.equal(taskEmptyState({...base,hasRead:false,state:'正在读取'}).kind,'loading')});
test('verified empties name exact filter and scope',()=>{for(const [filter,title] of Object.entries({all:'没有待办任务',star:'暂无星标待办',unscheduled:'暂无未定日期待办',done:'暂无已完成任务'}))assert.equal(taskEmptyState({...base,filter}).title,title);assert.equal(taskEmptyState({...base,scope:'date'}).title,'这一天没有任务');assert.equal(taskEmptyState({...base,scope:'goal'}).title,'此目标暂无关联任务')});
test('goal error no data and prior data distinct, successful result no warning',()=>{assert.match(goalReadPresentation('暂未读取',false).detail,/尚不能确认/);assert.match(goalReadPresentation('暂未读取',true).detail,/保留上次/);assert.equal(goalReadPresentation('',false),null)});
