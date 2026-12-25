import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const scope='https://fixture.test/personal-todo-list/',origin='https://fixture.test';
const previous='personal-os-shell-planner-20261222-fast-interactions-v2-calendar-format';
const oldAsset='planner/planner-assets/static/chunks/app/page-55c7daeab1c63415.js';
const current=sw.match(/const CACHE_NAME = "([^"]+)"/)[1];
function fixture(){
  const store=new Map();let network=true,install,activate,handle;
  const key=r=>new URL(typeof r==='string'?r:r.url,scope).href;
  const caches={keys:async()=>[...store.keys()],delete:async n=>store.delete(n),open:async n=>{
    if(!store.has(n))store.set(n,new Map());const data=store.get(n);
    return{addAll:async paths=>{for(const path of paths)data.set(key(path),new Response('cached '+key(path)));},
      match:async r=>data.get(key(r))?.clone(),put:async(r,res)=>data.set(key(r),res.clone())};
  }};
  runInNewContext(sw,{URL,self:{location:{origin},registration:{scope},skipWaiting:()=>{},clients:{claim:()=>{}},addEventListener:(ev,f)=>{if(ev==='install')install=f;if(ev==='activate')activate=f;if(ev==='fetch')handle=f}},caches,fetch:async r=>{if(!network)throw Error('offline');return new Response('network '+key(r))}});
  return{store,caches,offline:()=>{network=false;},async upgrade(){
      let pending;install({waitUntil:v=>pending=v});await pending;
      activate({waitUntil:v=>pending=v});await pending;
    },async fetch(path,{mode='cors',method='GET'}={}){
      let result,wait;handle({request:{method,url:key(path),mode},respondWith:v=>result=v,waitUntil:v=>wait=v});
      const res=await result;await wait;return res?res.text():null;
    }};
}
async function upgraded(){
  const h=fixture(),old=await h.caches.open(previous);
  await old.put({url:scope+oldAsset},new Response('old immutable asset'));
  await old.put({url:scope+'planner/cloud-bridge.mjs'},new Response('old mutable bridge'));
  await h.caches.open('personal-os-shell-obsolete');await h.caches.open('unrelated-cache');
  await h.upgrade();return h;
}
test('retain exactly prior shell on activation and allow old fingerprinted assets to load offline',async()=>{
  assert.ok(existsSync(new URL('../'+oldAsset,import.meta.url)));
  const h=await upgraded();assert.ok(h.store.has(previous));assert.ok(h.store.has(current));assert.ok(h.store.has('unrelated-cache'));assert.equal(h.store.has('personal-os-shell-obsolete'),false);
  h.offline();assert.equal(await h.fetch(oldAsset),'old immutable asset');
  assert.equal(await h.fetch('planner/',{mode:'navigate'}),'cached '+scope+'planner/');
});
test('an upgrade never falls back to prior cache for mutable bridge, auth callbacks, data or writes',async()=>{
  const h=await upgraded();assert.equal(await h.fetch('planner/cloud-bridge.mjs'),'network '+scope+'planner/cloud-bridge.mjs');
  assert.equal(await h.fetch('runtime-config.js'),'network '+scope+'runtime-config.js');
  for(const [path,options] of [['planner/?code=fixture',{mode:'navigate'}],['https://fixture-api.test/private-data',{}],['planner/',{method:'POST'}]])assert.equal(await h.fetch(path,options),null);
});
