import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const file=p=>readFileSync(new URL(p,import.meta.url));
test('immutable bridge and dependency graph match; stable old-client URL remains canonical',()=>{
 const canonical=file('./public/cloud-bridge.mjs'),stable=file('../planner/cloud-bridge.mjs');
 assert.deepEqual(canonical,stable);
 const manifest=JSON.parse(file('../planner/bridge-manifest.json'));
 assert.equal(manifest.format,1);
 const name=manifest.bridge,immutable=file('../planner/'+name);
 assert.equal(createHash('sha256').update(immutable).digest('hex'),manifest.bridgeSha256);
 assert.equal(name,'cloud-bridge-'+manifest.bridgeSha256.slice(0,16)+'.mjs');
 assert.equal(manifest.depsRoot,'bridge-assets/'+createHash('sha256').update(JSON.stringify(manifest.files)).digest('hex').slice(0,16));
 const sw=file('../sw.js').toString();
 const files=Object.keys(manifest.files);
 assert.deepEqual(files.sort(),['calendar-view.js','cloud-client.js','core.js','follow-up-core.mjs','goal-periods.mjs','goals.js','task-editor-core.mjs'].sort());
 for(const [dep,sha] of Object.entries(manifest.files)){
  const content=file('../planner/'+manifest.depsRoot+'/'+dep);
  const canonicalDep=file(dep.endsWith('.mjs')?'./public/'+dep:'../src/'+dep);
  assert.deepEqual(content,canonicalDep);
  assert.equal(createHash('sha256').update(content).digest('hex'),sha);
  assert.ok(sw.includes('./planner/'+manifest.depsRoot+'/'+dep));
  for(const [,rel] of content.toString().matchAll(/from\s+['"]\.\/([^'"]+)['"]/g))assert.ok(files.includes(rel));
 }
 const versioned=immutable.toString();
 const imports=[...versioned.matchAll(/from\s+['"]([^'"]+)['"]/g)].map(m=>m[1]);
 assert.equal(imports.length,6);
 for(const spec of imports){assert.ok(spec.startsWith('./'+manifest.depsRoot+'/'));assert.ok(files.includes(spec.split('/').at(-1)));}
 assert.match(file('./app/bridge-version.ts').toString(),new RegExp(name.replace('.','\\.')));
 assert.match(file('../planner/index.html').toString(),new RegExp('modulepreload[^>]*'+name.replace('.','\\.')));
 assert.ok(sw.includes('./planner/'+name));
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
