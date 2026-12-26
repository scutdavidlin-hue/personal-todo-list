import test from 'node:test';import assert from 'node:assert/strict';
import {goalStatusLabel,goalContextFresh} from './app/read-state.mjs';
import {goalStepKind} from './app/goal-task-context.mjs';
test('goal status uses one truthful mapping on card, scope, and read-only peek',()=>{for(const [status,label] of Object.entries({Active:'进行中',Completed:'已完成',Paused:'已暂停',Thinking:'构思中',Planning:'计划中',Unrecognized:'状态待核'})){assert.equal(goalStatusLabel(status),label);assert.equal(goalStatusLabel(status,true),'上次状态 · '+label)}assert.equal(goalStatusLabel(undefined),'状态待核')});
test('synchronizing and inaccessible goal metadata cannot open new linked draft',()=>{for(const state of ['正在读取备忘…','暂未读取到目标备忘'])assert.equal(goalContextFresh(state,{id:'g',status:'Active'}),false);assert.equal(goalContextFresh('',undefined),false);assert.equal(goalContextFresh('',{id:'g',status:'Active'}),true)});
test('stale goal metadata preserves canonical task access and blocks only new and repeat',()=>{const g={id:'g',next:'行动'},task={id:'t',title:'行动'},s={settled:true,pending:[],completed:[]};assert.equal(goalStepKind(g,s,null,false),'hold');assert.equal(goalStepKind(g,{...s,completed:[task]},null,false),'hold');assert.equal(goalStepKind(g,{...s,pending:[task]},null,false),'one');assert.equal(goalStepKind(g,{...s,pending:[task,{...task,id:'t2'}]},null,false),'many');assert.equal(goalStepKind(g,s,{id:'t',goalId:'g'},false),'review');assert.equal(goalStepKind(g,s,null,true),'new');assert.equal(goalStepKind(g,{...s,completed:[task]},null,true),'repeat')});
test('a freshly fetched completed or missing goal cannot accept a new linked draft',async()=>{
 const {linkedDraftBlock}=await import('./app/read-state.mjs');
 assert.equal(linkedDraftBlock('g',[{id:'g',status:'Active'}]),null);
 assert.equal(linkedDraftBlock('g',[{id:'g',status:'Paused'}]),null);
 assert.match(linkedDraftBlock('g',[{id:'g',status:'Completed'}]),/已完成/);
 assert.match(linkedDraftBlock('g',[{id:'other',status:'Active'}]),/未找到/);
});
