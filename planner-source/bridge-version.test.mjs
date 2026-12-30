import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const file=p=>readFileSync(new URL(p,import.meta.url));
test('immutable bridge, stable old-client URL, preload and source hash match exactly',()=>{
 const canonical=file('./public/cloud-bridge.mjs'),stable=file('../planner/cloud-bridge.mjs');
 assert.deepEqual(canonical,stable);
 const name=file('./app/bridge-version.ts').toString().match(/cloud-bridge-[a-f0-9]{16}\.mjs/)[0];
 const bytes=file('../planner/'+name);
 const digest=data=>createHash('sha256').update(data).digest('hex');
 assert.equal(name,'cloud-bridge-'+digest(bytes).slice(0,16)+'.mjs');
 const inputs=['../src/calendar-view.js','../src/cloud-client.js','../src/core.js','../src/goals.js',
  'public/cloud-bridge.mjs','public/follow-up-core.mjs','public/goal-periods.mjs','public/task-editor-core.mjs'];
 const stamp=inputs.map(path=>[path,digest(file(path))]);
 assert.equal(bytes.toString().split('\n')[0],'// source digests '+JSON.stringify(stamp));
 assert.doesNotMatch(bytes.toString(),/\bimport\s*[(\x22'{*]/);
 assert.match(file('./app/bridge-version.ts').toString(),new RegExp(name.replace('.','\\.')));
 assert.match(file('../planner/index.html').toString(),new RegExp('modulepreload[^>]*'+name.replace('.','\\.')));
 assert.ok(file('../sw.js').toString().includes('./planner/'+name));
});
test('old mutable bridge fallback checks capabilities before exact read or goal/followup write',()=>{
 const src=file('./app/page.tsx').toString();
 assert.match(src,/try\{return await import\(\/\* webpackIgnore: true \*\/ ROOT\+BRIDGE_FILE\)\}/);
 assert.match(src,/catch\{return await import\(\/\* webpackIgnore: true \*\/ ROOT\+'cloud-bridge.mjs'\)\}/);
 assert.match(src,/if\(typeof c.historyPage!=='function'\)\{setHistoryFault\(BRIDGE_MISMATCH\);return\}/);
 assert.match(src,/if\(typeof c.readExactTask!=='function'\)throw new Error\(BRIDGE_MISMATCH\)/);
 assert.match(src,/if\(typeof c.verifyLink!=='function'\)throw new Error\(BRIDGE_MISMATCH\)/);
 for(const fn of ['saveFollowUp','saveNewTask']){
  const text=src.slice(src.indexOf('function '+fn),src.indexOf('function '+fn)+400);
  assert.match(text,/if\(!supportsExactRecovery\(bridge.current\)\)\{setFault\(BRIDGE_MISMATCH\);setToast\(BRIDGE_MISMATCH\);return\}/);
 }
});
