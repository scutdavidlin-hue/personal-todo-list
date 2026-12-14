import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

test('shell precaches its exported assets and serves cached fingerprinted JS without a network round trip',async()=>{
 const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 const shell=sw.match(/const APP_SHELL = \[([\s\S]+?)\];/)[1];
 const entries=[...shell.matchAll(/"([^"]+)"/g)].map(m=>m[1]);
 assert.equal(new Set(entries).size,entries.length,'Cache.addAll rejects duplicate shell entries');
 const html=readFileSync(new URL('../planner/index.html',import.meta.url),'utf8');
 for(const [,name] of html.matchAll(/\/personal-todo-list\/(planner\/planner-assets\/static\/[^"\s]+\.(?:js|css))/g)){
  assert.ok(sw.includes('"./'+name+'"'));
  assert.ok(existsSync(new URL('../'+name,import.meta.url)));
 }
 let hits=0,handler;
 const scope='https://fixture.test';
 const saved=new Map(), cache={
  match:async req=>saved.get(typeof req==='string'?req:req.url),
  put:async(req,r)=>saved.set(req.url,r)
 };
 runInNewContext(sw,{URL,self:{location:{origin:scope},addEventListener:(key,fn)=>{if(key==='fetch')handler=fn}},
  caches:{open:async()=>cache},
  fetch:async()=>{hits++;return new Response(String(hits))}
 });
 const load=(path,mode='cors')=>new Promise(resolve=>handler({
  request:{method:'GET',url:scope+path,mode},respondWith:value=>resolve(value)
 }));
 const asset='/personal-todo-list/planner/planner-assets/static/chunks/page-ac170386a05f6d80.js';
 assert.equal(await (await load(asset)).text(),'1');
 assert.equal(await (await load(asset)).text(),'1');
 assert.equal(hits,1);
 for(const path of ['/personal-todo-list/planner/cloud-bridge.mjs','/personal-todo-list/runtime-config.js']){
  assert.notEqual(await (await load(path)).text(),await (await load(path)).text());
 }
 assert.notEqual(await (await load('/personal-todo-list/planner/','navigate')).text(),await (await load('/personal-todo-list/planner/','navigate')).text());
});
