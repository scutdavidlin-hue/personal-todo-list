import assert from 'node:assert/strict';
import { openPlanner } from '../planner-entry.js';
const run=async({search='',hash='',isConfigured=true,consume=true,user={id:'fixture'},throwFinalize=false}={})=>{
 const calls=[];
 const location={search,hash,replace(v){calls.push(['redirect',v])}};
 const client={isConfigured:()=>isConfigured,consumeAuthRedirect:()=>{calls.push(['consume']);return consume},getUser:async()=>{calls.push(['verify']);return user},finalizeGoogleTasksConnection:async()=>{calls.push(['finalize']);if(throwFinalize)throw Error('Fixture failure')}};
 await openPlanner(location,client,{removeItem:()=>calls.push(['clear'])});
 return calls;
};
assert.deepEqual(await run(),[['redirect','./planner/']]);
assert.deepEqual(await run({hash:'#private-route'}),[['redirect','./planner/']]);
assert.deepEqual(await run({hash:'#access_token=fixture&refresh_token=fixture'}),[['consume'],['verify'],['finalize'],['clear'],['redirect','./planner/']]);
assert.deepEqual(await run({hash:'#access_token=fixture',consume:false}),[['consume'],['clear'],['redirect','./planner/?login=retry']]);
assert.deepEqual(await run({search:'?error=fixture'}),[['clear'],['redirect','./planner/?login=retry']]);
assert.equal((await run({hash:'#access_token=fixture&refresh_token=fixture',throwFinalize:true})).at(-1)[1],'./planner/?login=retry');
const manifests=await Promise.all(['../manifest.webmanifest','../planner/manifest.webmanifest'].map(async p=>JSON.parse(await (await import('node:fs/promises')).readFile(new URL(p,import.meta.url),'utf8'))));
assert.equal(manifests[0].id,'./');
assert.match(manifests[0].start_url,/planner\/$/);
assert.match(manifests[1].start_url,/planner\/$/);
console.log('PASS: old install ID retained; both manifests open Planner; standard, successful and failed auth redirects tested');

// Keep the only inline redirect pinned by CSP and leave all callback handling to openPlanner.
const { readFile } = await import('node:fs/promises');
const { createHash } = await import('node:crypto');
const { runInNewContext } = await import('node:vm');
const entry = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const snippet = entry.match(/<script>([^<]+)<\/script>/)[1];
const digest = createHash('sha256').update(snippet).digest('base64');
assert.ok(entry.includes("script-src 'self' 'sha256-" + digest + "';"));
for (const [search, hash] of [['',''], ['?code=x',''], ['?error=x',''], ['','#error=x'], ['','#access_token=x'], ['','#refresh_token=x'], ['?other',''], ['','#other']]) {
  const redirects = [];
  runInNewContext(snippet, {location: {search, hash, replace: url => redirects.push(url)}});
  assert.deepEqual(redirects, search || hash ? [] : ['./planner/']);
}
