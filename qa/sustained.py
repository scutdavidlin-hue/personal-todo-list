import argparse,asyncio,json,time,statistics,math
from playwright.async_api import async_playwright
from pressure_browser import setup,State,EXE,HERE,metric,snap,settle,task_tab
URL='/personal-todo-list/planner/'
async def wait_until(test,timeout=25):
 start=time.monotonic()
 while time.monotonic()-start<timeout:
  if await test():return
  await asyncio.sleep(.025)
 raise RuntimeError('fixture expectation timed out')
async def local_metrics(page,scale,mode,rounds=12):
 await page.evaluate("""()=>{window.__paints=[];if(window.__paintHandler)document.removeEventListener('click',window.__paintHandler,true);window.__paintHandler=e=>{
  if(e.target.closest('nav button,.task-link,dialog .dismiss,.task-filters button')){
   let t=performance.now();requestAnimationFrame(()=>requestAnimationFrame(()=>window.__paints.push(performance.now()-t)))
  }
 };document.addEventListener('click',window.__paintHandler,true)}""")
 values=[];labels={}
 async def click(label,locator,expected=None):
  before=await page.evaluate('()=>window.__paints.length');await locator.click()
  if expected:await expected.wait_for(timeout=5000)
  async def seen():return await page.evaluate('()=>window.__paints.length')>before
  await wait_until(seen,5)
  value=await page.evaluate('()=>window.__paints.at(-1)');values.append(value);labels.setdefault(label,[]).append(value)
 if await page.locator('.task-area .task-link').count()==0:return {'unavailable':True,'reason':'full cap'}
 for i in range(rounds):
  await click('open_detail',page.locator('.task-area .task-link').first,page.locator('dialog[open]'))
  await click('close_detail',page.locator('dialog .dismiss'),page.locator('.task-area .task-link').first)
  await click('completed_filter',page.get_by_role('button',name='已完成',exact=True))
  if scale==50:
   assert await page.get_by_text('对应记录尚未读全',exact=True).count()>=1
  await click('open_filter',page.get_by_role('button',name='全部待办',exact=True),page.locator('.task-area .task-link').first)
 await click('goals_view',page.locator('nav button:nth-child(3):visible').first,page.locator('.goal-card').first)
 await click('calendar_view',page.locator('nav button:nth-child(1):visible').first,page.locator('.calendar-card:visible').first)
 await click('tasks_view',page.locator('nav button:nth-child(2):visible').first,page.locator('.task-area .task-link').first)
 return {'all':metric(values),'by_action':{k:metric(v) for k,v in labels.items()}}
async def create_task(page,title):
 await page.locator('.top .primary').click();await page.locator('dialog[open] #task-title').fill(title)
 await page.locator('dialog button[type=submit]').click()
 await page.locator('dialog[open]').wait_for(state='hidden',timeout=5000)
