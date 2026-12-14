import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';

test('opening preloads just the public bridge, ahead of app scripts',()=>{
 const html=readFileSync(new URL('../planner/index.html',import.meta.url),'utf8');
 const start='<head><link rel="modulepreload" href="/personal-todo-list/planner/cloud-bridge.mjs"/>';
 assert.ok(html.includes(start));
 assert.equal((html.match(/rel="modulepreload"/g)||[]).length,1);
});
