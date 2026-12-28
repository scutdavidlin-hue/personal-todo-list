"""Actual service worker upgrade, cache loss and offline behavior on synthetic site."""
import asyncio,json,time
from playwright.async_api import async_playwright
from pressure_browser import setup,HERE,EXE,task_tab,settle
from history_browser import Current
import re
from pathlib import Path
NEW_PAGE=re.search(r"page-[a-f0-9]+\.js",(Path(__file__).resolve().parents[1]/"planner/index.html").read_text()).group(0)
URL='/personal-todo-list/planner/'
async def poll(test,timeout=20):
 start=time.monotonic()
 while time.monotonic()-start<timeout:
  v=await test()
  if v:return v
  await asyncio.sleep(.1)
 raise RuntimeError('service worker expectation timed out')
async def dump(page):
 return await page.evaluate("""async()=>{let names=await caches.keys(),data={};for(let n of names){let c=await caches.open(n);data[n]=(await c.keys()).map(r=>new URL(r.url).pathname+'?'+new URL(r.url).search)}return {names,data,controlled:!!navigator.serviceWorker.controller,url:location.pathname}}""")
async def main():
 state=Current(1,'base66')
 async with async_playwright() as pw:
  browser=await pw.chromium.launch(executable_path=str(EXE),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--host-resolver-rules=MAP fixture-test.supabase.co ~NOTFOUND,EXCLUDE localhost'])
  srv,origin,c,page,cdp=await setup(browser,state,service_workers='allow',cpu=2)
  out={}
  try:
   await page.goto(origin+URL,wait_until='domcontentloaded')
   await task_tab(page);await settle(page,1)
   async def old_control():
    v=await dump(page)
    return v if v['controlled'] and any('20261229-history-cap' in n for n in v['names']) else None
   out['before']=await poll(old_control,25)
   # Switch exact same origin program generation; browser's original cache persists.
   state.mode='candidate'
   await page.evaluate("async()=>{let r=await navigator.serviceWorker.getRegistration();await r.update()}")
   async def new_cache():
    v=await dump(page);return v if any('20261229-history-window' in n for n in v['names']) else None
   out['after_upgrade']=await poll(new_cache,25)
   # First navigation after worker update and subsequent refresh; actual build markers.
   await page.reload(wait_until='domcontentloaded');await task_tab(page);await settle(page,1)
   out['new_launch']=await page.evaluate("""()=>({scripts:[...document.querySelectorAll('script[src]')].map(r=>r.src.split('/').at(-1)).filter(x=>x.startsWith('page-')),status:document.querySelector('.sync-strip span')?.textContent})""")
   await page.reload(wait_until='domcontentloaded');await task_tab(page);await settle(page,1)
   out['second_launch']=await page.evaluate("""()=>({scripts:[...document.querySelectorAll('script[src]')].map(r=>r.src.split('/').at(-1)).filter(x=>x.startsWith('page-')),status:document.querySelector('.sync-strip span')?.textContent})""")
   out['cache_after_launch']=await dump(page)
   # Simulate an aged/evicted immutable fingerprint; online reload must recover
   # without touching protected provider data.
   out['eviction']=await page.evaluate("""async()=>{let n=(await caches.keys()).find(x=>x.includes('20261229-history-window'));let c=await caches.open(n);let r=(await c.keys()).find(r=>r.url.includes('/chunks/app/page-'));return {name:n,asset:r?.url.split('/').at(-1),deleted:r?await c.delete(r):false}}""")
   await page.reload(wait_until='domcontentloaded');await task_tab(page);await settle(page,1)
   out['recovered']=await dump(page)
   # Offline reload: only static shell is permitted; tasks should not appear
   # as fully synchronized from a cached API response.
   state.offline=True;await c.set_offline(True)
   try:
    await page.reload(wait_until='domcontentloaded',timeout=12000);await asyncio.sleep(.6)
    out['offline']={'url':page.url,'body':(await page.locator('body').inner_text())[:250],'sync':await page.locator('.sync-strip').count(),'task_rows':await page.locator('.task-link').count()}
   except Exception as e:out['offline']={'error':str(e)[:500]}
   state.offline=False;await c.set_offline(False)
   await page.reload(wait_until='domcontentloaded');await task_tab(page);await settle(page,1)
   out['reconnected']=await dump(page)
   all_paths=[p for paths in out['reconnected']['data'].values() for p in paths]
   assert not any('/functions/v1/' in p or '/auth/v1/' in p or '/rest/v1/' in p or '__fixture' in p for p in all_paths)
   assert NEW_PAGE in out['second_launch']['scripts']
   out['fixture']=state.snapshot()
   print(json.dumps({k:v for k,v in out.items() if k in ('new_launch','second_launch','eviction','offline')},ensure_ascii=False),flush=True)
  except Exception as e:
   out['error']=str(e);out['body']=(await page.locator('body').inner_text())[:500] if await page.locator('body').count() else ''
   print(json.dumps({'error':out['error'],'body':out['body']},ensure_ascii=False),flush=True);raise
  finally:
   (HERE/'history-cache-aging.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));await c.close();srv.shutdown();srv.server_close();await browser.close()
if __name__=='__main__':asyncio.run(main())
