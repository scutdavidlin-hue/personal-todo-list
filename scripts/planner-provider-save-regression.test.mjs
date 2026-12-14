import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGoogleTaskPayload,updateGoogleTaskPayload,splitTaskNotes} from '../supabase/functions/_shared/google-tasks-core.js';
import {normalizeTaskPatch} from '../supabase/functions/_shared/task-lifecycle-core.js';

test('task create, update, and patch validate the same 500 Unicode code-point title limit',()=>{
  const title='中'.repeat(499)+'🙂';
  assert.equal(createGoogleTaskPayload({title}).title,title);
  assert.equal(updateGoogleTaskPayload({title}).title,title);
  assert.equal(normalizeTaskPatch({changes:{title}}).title,title);
  for(const f of [createGoogleTaskPayload,updateGoogleTaskPayload,normalizeTaskPatch]){
    assert.throws(()=>f({title:title+'尾'}),/500/);
  }
});

test('notes compare in provider form while preserving original intent and correlation',()=>{
  const {notes}=normalizeTaskPatch({changes:{notes:'  第一行\r\n第二行  '}});
  const payload=updateGoogleTaskPayload({notes,originalIntent:'保持旧记录',metadata:{request_id:'request-1',recurrence_key:'series-1'}});
  assert.deepEqual(splitTaskNotes(payload.notes),{notes:'第一行\n第二行',originalIntent:'保持旧记录',request_id:'request-1',recurrence_key:'series-1'});
  assert.equal(splitTaskNotes(updateGoogleTaskPayload({notes:null,originalIntent:'保持旧记录'}).notes).notes,'');
});
