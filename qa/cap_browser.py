"""Reproduce #65 historical cap and prove candidate on actual compiled UI, synthetic service only."""
import sys,asyncio,time,json,mimetypes,os
from pathlib import Path
from urllib.parse import unquote
ROOT=Path(__file__).resolve().parent.parent
from pressure_browser import setup,State,EXE,task_tab,snap,metric
from sustained import wait_until,create_task,local_metrics
from fixture_server import SYNTHETIC_CONFIG
from playwright.async_api import async_playwright
class Current(State):
 def static(self,path):
  rel=unquote(path).removeprefix('/personal-todo-list/')
  if rel.endswith('/') or not rel:rel+='index.html'
  if rel=='runtime-config.js':return SYNTHETIC_CONFIG.encode(),'application/javascript',False
  if '..' in Path(rel).parts or not(rel.startswith(('planner/','src/')) or rel in ('sw.js','index.html','today.html','planner-entry.js','manifest.webmanifest')):raise FileNotFoundError(rel)
  if self.mode=='candidate' and rel.startswith('planner/'):
   data=(ROOT/rel).read_bytes()
  else:
   # Exact #65 file from Git; never read a runtime-config file.
   import subprocess
   data=subprocess.check_output(['git','show','be84e1dd41184f6f3238ada95677ab9ec597a064:'+rel],cwd=ROOT)
  return data,('text/javascript' if rel.endswith(('.js','.mjs')) else mimetypes.guess_type(rel)[0] or 'application/octet-stream'),False
async def ready(page,mode,scale):
 label='历史未读全，已刷新待办' if scale==50 and mode=='candidate' else ('任务列表超过当前完整读取上限' if scale==50 else '任务已同步')
 await page.get_by_text(label,exact=scale<50 or mode=='candidate').first.wait_for(timeout=20000)
async def scenario(b,mode,scale):
 st=Current(scale,mode,page_ms=35);st.fail_once=True;st.write_ms=450
 server,origin,ctx,page,_=await setup(b,st,cpu=1)
 try:
  start=time.monotonic()
  await page.goto(origin+'/personal-todo-list/planner/',wait_until='domcontentloaded');await task_tab(page);await ready(page,mode,scale)
  initial={'time_ms':round((time.monotonic()-start)*1000,1),'counts':st.snapshot()['counts'],'open':st.snapshot()['open']}
  with st.lock:st.rows.insert(0,{'id':'other-device','title':'合成另一设备新增','notes':'测试','dueDate':'2020-01-01','status':'open','done':False})
  t=time.monotonic();await page.get_by_role('button',name='刷新',exact=True).click()
  # wait for new request then settled state.
  async def started():
   key='tasks-open' if scale==50 and mode=='candidate' else 'tasks-all'
   return st.snapshot()['counts'].get(key,0)>initial['counts'].get(key,0)
  await wait_until(started);await ready(page,mode,scale)
  refresh={'time_ms':round((time.monotonic()-t)*1000,1),'counts':st.snapshot()['counts'],'new_visible':await page.get_by_text('合成另一设备新增',exact=True).count()>0,'ui':(await snap(page))['visibleText']}
  if mode=='candidate':assert refresh['new_visible']
  if scale==50:await page.screenshot(path=str(ROOT/'qa'/f'{mode}-50-refresh.png'))
  await create_task(page,'合成A回执丢失');await create_task(page,'合成B连续写')
  async def both():return len(st.mutations)==2
  await wait_until(both)
  retry=page.get_by_role('button',name='核对并重试').first
  await retry.wait_for(timeout=10000)
  async def enabled():return await retry.is_enabled()
  await wait_until(enabled);pre=st.snapshot()
  t=time.monotonic();await retry.click()
  if mode=='candidate' or scale<50:
   async def done():return not await page.locator('.action-dock .write-feedback').count()
   await wait_until(done,15)
   assert len(st.mutations)==2
  else:
   async def began():return st.snapshot()['counts'].get('tasks-all',0)>pre['counts'].get('tasks-all',0)
   await wait_until(began);await retry.wait_for(timeout=15000);await wait_until(enabled)
  recovery={'time_ms':round((time.monotonic()-t)*1000,1),'writes_before':pre['counts'].get('write-create'),'writes_after':st.snapshot()['counts'].get('write-create'),'unique':len(st.mutations),'full_before':pre['counts'].get('tasks-all',0),'full_after':st.snapshot()['counts'].get('tasks-all',0),'unfinished':await page.locator('.action-dock .write-feedback').count()}
  if mode=='candidate':
   assert recovery['writes_after']==3 and recovery['unique']==2 and recovery['unfinished']==0
   st.offline=True;await ctx.set_offline(True);prior=st.snapshot()['counts']['write-create']
   await create_task(page,'合成离线C')
   await page.get_by_text('待同步 · 已暂存',exact=True).wait_for(timeout=5000)
   assert st.snapshot()['counts']['write-create']==prior
   st.offline=False;await ctx.set_offline(False)
   async def third():return len(st.mutations)==3 and not await page.locator('.action-dock .write-feedback').count()
   await wait_until(third)
   assert st.snapshot()['counts']['write-create']==4
  result={'mode':mode,'scale':scale,'initial':initial,'refresh':refresh,'recovery':recovery,'final_counts':st.snapshot()['counts'],'local_interaction':await local_metrics(page,scale,mode,rounds=6)}
  print(json.dumps(result,ensure_ascii=False),flush=True)
  (ROOT/'qa'/f'{mode}-{scale}.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
 finally:await ctx.close();server.shutdown();server.server_close()
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path=str(EXE),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--host-resolver-rules=MAP fixture-test.supabase.co ~NOTFOUND,EXCLUDE localhost'])
  for mode,scale in [('base65',50),('candidate',50),('candidate',10),('candidate',1)]:
   await scenario(b,mode,scale)
  await b.close()
asyncio.run(main())
