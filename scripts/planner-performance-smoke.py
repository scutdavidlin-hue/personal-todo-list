import asyncio, os
# Synthetic-only browser benchmark. Run from a local fixture server on port 8770.
# Optional: CHROMIUM_EXECUTABLE=/path/to/chromium POS_CPU_RATE=4. No real API or session.
from playwright.async_api import async_playwright
FIXTURE="""export function createPlannerBridge(){
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 let tasks=Array.from({length:420},(_,i)=>({id:'test-'+i,title:'模拟任务 '+i,note:'仅测试',date:i%3===0?'2026-12-22':'2027-01-01',done:i>=300,completedDate:'2026-12-21'}));
 let goals=[{id:'g',title:'模拟目标',scope:'long',period:'other',next:'',note:'测试'}];
 return {prime(){},async session(){await sleep(140);return true},account(){return 'fixture'},async tasks(cb){await sleep(850);cb?.(tasks);await sleep(120);return tasks},async calendar(){await sleep(500);return {items:[],partial:false}},async goals(){await sleep(850);return goals},async saveTask(t){await sleep(850);if(t.id){tasks=tasks.map(x=>x.id===t.id?{...x,title:t.title,note:t.note,date:t.date}:x);return {linked:true,confirmedEdit:{title:t.title,note:t.note,date:t.date}}}tasks=[{...t,id:'created',done:false},...tasks];return {linked:true,confirmedCreate:'created'}},async complete(id,on){await sleep(850);tasks=tasks.map(t=>t.id===id?{...t,done:on,completedDate:'2026-12-22'}:t);return {success:true,receipt:{task_save_status:'verified'},task:{id,status:on?'completed':'open',completedAt:'2026-12-22T03:00:00Z'}}},async saveGoal(g){await sleep(850);return {...g,id:g.id||'new-goal'}},star(){}}
}"""
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  page=await browser.new_page(viewport={'width':440,'height':956},is_mobile=True,has_touch=True,service_workers='block')
  session=await page.context.new_cdp_session(page);await session.send('Emulation.setCPUThrottlingRate',{'rate':int(os.environ.get('POS_CPU_RATE','4'))})
  async def route(r):
   if r.request.url.endswith('/cloud-bridge.mjs'): await r.fulfill(content_type='application/javascript',body=FIXTURE)
   elif r.request.url.startswith('http://127.0.0.1:8770/'): await r.continue_()
   else: await r.abort()
  await page.route('**/*',route)
  await page.goto('http://127.0.0.1:8770/personal-todo-list/planner/')
  await page.get_by_text('任务已同步',exact=True).wait_for(timeout=15000)
  await page.wait_for_timeout(350)
  async def measure(label,selector,expected):
   elapsed=await page.evaluate("""async ([sel,expected])=>{const el=document.querySelector(sel);const t=performance.now();el.click();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));return {ms:Math.round(performance.now()-t),visible:!!document.querySelector(expected)?.getClientRects().length}}""",[selector,expected])
   print(label,elapsed,flush=True)
  await measure('任务列表','nav button:nth-child(2)','.task-link')
  await measure('详情','.task-link','dialog[open] #task-title')
  await measure('关闭','dialog .dismiss','.task-link')
  await measure('已完成','[aria-label="任务筛选"] button:nth-child(4)','.task-link')
  await measure('全部','[aria-label="任务筛选"] button:nth-child(1)','.task-link')
  await measure('勾选','.task-check','.pending-check')
  await page.get_by_text('已在 Google Tasks 标记完成',exact=True).wait_for()
  await measure('目标','nav button:nth-child(3)','.goal-card')
  await page.locator('.goal-card').first.wait_for()
  await measure('日历','nav button:nth-child(1)','.calendar-card')
  await measure('目标再次','nav button:nth-child(3)','.goal-card')
  await measure('任务再次','nav button:nth-child(2)','.task-link')
  await measure('详情再次','.task-link','dialog[open] #task-title')
  await page.locator('input[type=date]').fill('2027-02-01')
  await measure('改期保存','dialog button[type=submit]','.write-feedback')
  await page.get_by_text('任务修改已保存',exact=True).wait_for()
  await page.wait_for_timeout(1200)
  await measure('新建打开','.top .primary','dialog[open] #task-title')
  await page.locator('#task-title').fill('测试新建任务')
  await measure('新建保存','dialog button[type=submit]','.write-feedback')
  await page.get_by_text('新任务已保存',exact=True).wait_for()
  await page.wait_for_timeout(1300)
  await measure('已完成筛选','[aria-label="任务筛选"] button:nth-child(4)','.task-link')
  await measure('恢复待办','.task-check','.pending-check')
  await page.get_by_text('已恢复待办',exact=True).wait_for()
  await page.wait_for_timeout(1300)
  await measure('长期目标','nav button:nth-child(3)','.goal-card')
  await measure('目标编辑','.goal-card-actions button:nth-child(2)','dialog[open] input')
  await page.locator('dialog input').first.fill('模拟目标修改')
  await measure('目标保存','dialog button[type=submit]','dialog button[type=submit]:disabled')
  await page.get_by_text('目标已保存',exact=True).wait_for()
  await browser.close()
asyncio.run(main())
