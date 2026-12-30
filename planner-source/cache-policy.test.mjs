import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('shell precaches its exported assets and serves cached fingerprinted JS without a network round trip',async()=>{
 const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 const html=readFileSync(new URL('../planner/index.html',import.meta.url),'utf8');
 for(const [,name] of html.matchAll(/\/personal-todo-list\/(planner\/planner-assets\/static\/[^"\s]+\.(?:js|css))/g)){
  assert.ok(sw.includes('"./'+name+'"'));
  assert.ok(existsSync(new URL('../'+name,import.meta.url)));
 }
 let hits=0,handler;
 const scope='https://fixture.test';
 const saved=new Map(), cache={
  match:async req=>saved.get(typeof req==='string'?req:req.url)?.clone(),
  put:async(req,r)=>saved.set(req.url,r)
 };
 runInNewContext(sw,{URL,self:{registration:{scope:scope+"/personal-todo-list/"},location:{origin:scope},addEventListener:(key,fn)=>{if(key==='fetch')handler=fn}},
  caches:{open:async()=>cache},
  fetch:async()=>{hits++;return new Response(String(hits))}
 });
 const updates=[];
 const load=(path,mode='cors')=>new Promise(resolve=>handler({
  request:{method:'GET',url:scope+path,mode},waitUntil:promise=>updates.push(promise),respondWith:value=>resolve(value)
 }));
 const asset='/personal-todo-list/planner/planner-assets/static/chunks/page-ac170386a05f6d80.js';
 assert.equal(await (await load(asset)).text(),'1');
 assert.equal(await (await load(asset)).text(),'1');
 assert.equal(hits,1);
 const bridge='/personal-todo-list/planner/cloud-bridge-0123456789abcdef.mjs';
 assert.equal(await (await load(bridge)).text(),'2');
 assert.equal(await (await load(bridge)).text(),'2');
 assert.equal(hits,2);
 const styles=[...html.matchAll(/href="(\/personal-todo-list\/planner\/planner-assets\/static\/css\/[a-f0-9]+\.css)"/g)];
 assert.ok(styles.length>0);
 const seenStyles=new Set();
 for(const [,path] of styles){
  const before=hits;
  const first=await (await load(path)).text();
  assert.equal(await (await load(path)).text(),first);
  assert.equal(hits,before+(seenStyles.has(path)?0:1));
  seenStyles.add(path);
 }
 for(const path of ['/personal-todo-list/planner/planner-assets/static/css/site.css','/personal-todo-list/planner/planner-assets/static/css/abcd.css']){
  assert.notEqual(await (await load(path)).text(),await (await load(path)).text());
 }
 for(const path of ['/personal-todo-list/planner/cloud-bridge.mjs','/personal-todo-list/runtime-config.js']){
  assert.notEqual(await (await load(path)).text(),await (await load(path)).text());
 }
 const launch='/personal-todo-list/planner/';
 const first=await (await load(launch,'navigate')).text();
 await Promise.all(updates);
 assert.equal(await (await load(launch,'navigate')).text(),first);
 await Promise.all(updates);
 assert.notEqual(await (await load(launch,'navigate')).text(),first);
 const query=launch+'?login=retry';
 assert.notEqual(await (await load(query,'navigate')).text(),await (await load(query,'navigate')).text());
});


test('installed planner paint does not wait for a delayed refresh; callbacks, cross-origin data and writes are untouched', async()=>{
 const origin='https://fixture.test', scope=origin+'/personal-todo-list/';
 let handle,released,seen=0;
 const pending=new Promise(resolve=>{released=resolve});
 const cache={match:async()=>new Response('static planner shell'),put:async()=>{}};
 runInNewContext(readFileSync(new URL('../sw.js',import.meta.url),'utf8'),{
  URL,self:{location:{origin},registration:{scope},addEventListener:(key,fn)=>{if(key==='fetch')handle=fn}},
  caches:{open:async()=>cache},fetch:async()=>{seen++;await pending;return new Response('new static shell')}
 });
 let navigation,refresh;
 handle({request:{url:scope+'planner/',method:'GET',mode:'navigate'},respondWith:p=>navigation=p,waitUntil:p=>refresh=p});
 assert.equal(await (await navigation).text(),'static planner shell');
 assert.equal(seen,1);
 for (const [url,method,mode] of [[scope+'planner/?code=synthetic','GET','navigate'],['https://fixture-api.test/calendar','GET','cors'],[scope+'planner/','POST','cors']]){
  handle({request:{url,method,mode},respondWith:()=>assert.fail('unexpected cache interception')});
 }
 released();
 await refresh;
});
