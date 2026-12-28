"""Real compiled #68 mixed bridge release scenarios; actual #65/#67 Edge shim."""
import asyncio, importlib.util, json, re
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location('matrix_browser',ROOT/'matrix-browser.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
data=json.loads((ROOT/'PROGRAM-SHA256.json').read_text())
versioned=next(x for x in data['68']['program_files'] if re.fullmatch(r'planner/cloud-bridge-[a-f0-9]{16}\.mjs',x))
async def start(browser,front='68',edge='new',bridge='66',missing=False,workers='block'):
 m.ctl(front=front,edge=edge,bridge=bridge,missingVersioned=missing,retainAssets=True,reset=True,scale=50,owner='A')
 ctx=await m.make_ctx(browser,workers=workers);page=await ctx.new_page()
 await page.goto(m.URL,wait_until='domcontentloaded');await m.tab(page);await m.label(page,front,50)
 return ctx,page
async def history(page,success):
 await page.get_by_role('button',name='已完成',exact=True).click()
 await page.get_by_role('button',name='读取历史记录').click()
 if success:
  panel=page.get_by_label('历史分页')
  for n in range(1,5):
   await panel.get_by_text(f'第 {n} 页',exact=False).wait_for()
   if n<4:await panel.get_by_role('button',name='下一页',exact=True).click()
  assert await page.locator('.task-area .task-link').count()>0
  return 'actual completed records visible'
 else:
  alert=page.get_by_label('历史分页').locator('[role=alert]')
  await alert.wait_for();msg=await alert.inner_text()
  assert 'not a function' not in msg and not await page.get_by_text('本页已读完成记录',exact=False).count()
  return msg
async def main():
 out={}
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path=m.EXE,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--host-resolver-rules=MAP matrix-fixture.supabase.co ~NOTFOUND,EXCLUDE localhost'])
  try:
   # Correct fingerprint overrides old stable bridge: no reliance on it.
   ctx,page=await start(b)
   assert not await page.get_by_text('工作台版本尚未同步',exact=False).count()
   out['new_html_old_stable_versioned_available']=await history(page,True)
   counts=m.ctl()['counts']
   assert counts.get('serve-bridge-68:'+versioned,0)>0 and not counts.get('serve-bridge-66:planner/cloud-bridge.mjs',0)
   out['correct_versioned_bridge_requests']=counts.get('serve-bridge-68:'+versioned)
   await page.screenshot(path=str(ROOT/'versioned-available.png'));await ctx.close()
   # Missing fingerprint AND old stable bridge: explicit downgrade, no unsupported calls.
   ctx,page=await start(b,missing=True)
   await page.get_by_text('工作台版本尚未同步 · 待办可继续查看',exact=False).wait_for()
   before=m.ctl()['counts'].copy();out['missing_fingerprint_old_bridge']=await history(page,False)
   after=m.ctl()['counts'];assert after.get('edge-new-completed_history',0)==before.get('edge-new-completed_history',0)
   assert after.get('missing-versioned-bridge',0)>0 and after.get('serve-bridge-66:planner/cloud-bridge.mjs',0)>0
   await page.screenshot(path=str(ROOT/'explicit-version-fallback.png'))
   await page.get_by_role('button',name='全部待办',exact=True).click()
   m.ctl(add=True);await page.get_by_role('button',name='刷新',exact=True).click();await page.get_by_text('A 合成另一设备新增',exact=True).wait_for()
   # New nonordinary request remains unsubmitted when exact bridge unavailable.
   await page.get_by_text('A 合成另一设备新增',exact=True).click()
   await page.get_by_role('button',name='安排下一步',exact=False).click()
   await page.locator('dialog[open] #task-title').fill('合成跟进草稿保留')
   await page.get_by_role('button',name='一周后').click()
   await page.get_by_role('button',name='保存跟进待办').click()
   await page.locator('dialog[open]').wait_for();assert await page.locator('dialog[open] #task-title').input_value()=='合成跟进草稿保留'
   await page.locator('dialog[open]').get_by_text('工作台版本尚未同步',exact=False).wait_for()
   out['blocked_followup_draft']='retained, no write, explicit compatible refresh prompt'
   await page.close();page=await ctx.new_page()
   # Restore unresolved old session identities; exact actions must not drop or write.
   await page.goto(m.URL,wait_until='domcontentloaded')
   await page.evaluate("""()=>{sessionStorage.setItem('personal-os-planner-completion-recovery-v1:owner-A',JSON.stringify({id:'A-fixture-1',done:true,date:'2027-01-01'}));sessionStorage.setItem('personal-os-planner-link-recovery-v1:owner-A',JSON.stringify({id:'A-fixture-2',goalId:'A-goal'}));}""")
   await page.reload();await m.tab(page);await m.label(page,'68',50)
   await page.get_by_text('任务状态待核对',exact=True).wait_for()
   await page.get_by_role('button',name='刷新核对',exact=True).first.click()
   await page.get_by_text('核对未完成：工作台版本尚未同步',exact=False).wait_for()
   await page.get_by_role('button',name='补关联',exact=True).click()
   await page.get_by_text('关联未完成：工作台版本尚未同步',exact=False).wait_for()
   assert await page.evaluate("()=>!!sessionStorage.getItem('personal-os-planner-completion-recovery-v1:owner-A')&&!!sessionStorage.getItem('personal-os-planner-link-recovery-v1:owner-A')")
   assert not m.ctl()['counts'].get('forbidden-provider-write',0)
   out['pending_receipts_retained']='both owner-bound IDs retained; no unsupported exact requests or writes'
   await ctx.close()
   # Missing hashed file with #67 stable bridge is safe compatible fallback.
   ctx,page=await start(b,bridge='67',missing=True)
   out['missing_fingerprint_newer_stable']=await history(page,True)
   await ctx.close()
   # Correct bridge but backend not upgraded: specific API capability failure.
   ctx,page=await start(b,edge='old')
   out['new_bridge_old_edge']=await history(page,False)
   assert '历史接口尚未提供分页能力' in out['new_bridge_old_edge']
   await ctx.close()
   # Old #67 page still imports stable #68 bridge; newest stable compatible.
   ctx,page=await start(b,front='67',bridge='68',missing=False)
   out['old_html_new_stable_bridge']=await history(page,True)
   await ctx.close()
   # Real service worker cache contains exact immutable module and no private API.
   ctx,page=await start(b,bridge='66',workers='allow')
   async def controlled():return await page.evaluate("()=>!!navigator.serviceWorker.controller")
   await m.wait(controlled,25)
   cached=await page.evaluate("""async()=>{const all=[];for(const n of await caches.keys())all.push(...(await(await caches.open(n)).keys()).map(k=>new URL(k.url).pathname));return all}""")
   assert any(x.endswith(versioned) for x in cached)
   assert not any('/api/' in x or '/auth/v1/' in x or '/functions/v1/' in x or '/rest/v1/' in x for x in cached)
   evicted=await page.evaluate("""async name=>{for(const n of await caches.keys()){let c=await caches.open(n);for(const k of await c.keys())if(new URL(k.url).pathname.endsWith(name))return await c.delete(k)}return false}""",versioned)
   assert evicted
   await page.reload();await m.tab(page);await m.label(page,'68',50)
   out['evicted_bridge_recovered_online']=await history(page,True)
   out['private_api_cache_count']=0
   await ctx.close()
  finally:
   (ROOT/'compat-result.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));await b.close()
 print(json.dumps(out,ensure_ascii=False),flush=True)
asyncio.run(main())
