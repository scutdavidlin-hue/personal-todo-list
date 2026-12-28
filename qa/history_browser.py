"""Real Chromium client, synthetic provider. Server helper separately tested by actual Edge handler tests."""
import asyncio,json,mimetypes,time,subprocess,os,datetime as dt
from pathlib import Path
from urllib.parse import unquote
from pressure_browser import setup,State,EXE,task_tab,snap
from sustained import wait_until,create_task
from fixture_server import SYNTHETIC_CONFIG
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[1]
BASE='f6faa8c2abccf3eb763079f43d648eabf4b763b8'
class Current(State):
 def __init__(self,*a,**kw):
  super().__init__(*a,**kw);self.linked={};self.completion_fail=True;self.edit_fail=True;self.edit_keys={};self.history_calls=[];self.write_ms=200
 def static(self,path):
  rel=unquote(path).removeprefix('/personal-todo-list/')
  if rel.endswith('/') or not rel:rel+='index.html'
  if rel=='runtime-config.js':return SYNTHETIC_CONFIG.encode(),'application/javascript',False
  if '..' in Path(rel).parts or not(rel.startswith(('planner/','src/')) or rel in ('sw.js','index.html','today.html','planner-entry.js','manifest.webmanifest')):raise FileNotFoundError(rel)
  data=subprocess.check_output(['git','show',BASE+':'+rel],cwd=ROOT) if self.mode=='base66' else (ROOT/rel).read_bytes()
  return data,('text/javascript' if rel.endswith(('.js','.mjs')) else mimetypes.guess_type(rel)[0] or 'application/octet-stream'),False
 def api(self,method,path,query,body,headers):
  if self.offline:return super().api(method,path,query,body,headers)
  if path.endswith('/google-tasks'):
   if method=='GET' and query.get('resource')==['completed_history']:
    self.count('history-window');at=int(query.get('cursor',[''])[0] or 0)
    with self.lock:rows=[x.copy() for x in self.rows[at:at+500]];total=len(self.rows)
    time.sleep((self.base_ms+self.page_ms*((len(rows)+99)//100))/1000)
    tasks=[x for x in rows if x['done']]
    self.history_calls.append({'at':at,'scanned':len(rows),'count':len(tasks)})
    return 200,{'tasks':tasks,'nextCursor':str(at+500) if at+500<total else None,'historyWindow':True,'scanned':len(rows)}
   if method=='GET' and query.get('action')==['get']:
    self.count('exact-read')
    with self.lock:row=next((r.copy() for r in self.rows if r['id']==query['task_id'][0]),None)
    return (200,{'success':True,'task':row}) if row else (404,{'code':'TASK_NOT_FOUND','message':'合成任务不存在'})
   if method=='PATCH' and body.get('action') in ('complete','reopen'):
    response=super().api(method,path,query,body,headers)
    if self.completion_fail:
     self.completion_fail=False;return 503,{'code':'FIXTURE_LOST','message':'合成提交成功回执丢失'}
    return response
   if method=='PATCH' and body.get('action') in ('update','edit','patch'):
    self.count('write-edit');key=headers['Idempotency-Key'];assert key
    with self.lock:
     row=next(r for r in self.rows if r['id']==body.get('id',body.get('task_id')))
     if key not in self.edit_keys:
      changes=body['changes'];row.update({k:v for k,v in changes.items() if k in ('title','notes')});self.edit_keys[key]=row.copy()
     if self.edit_fail:
      self.edit_fail=False;return 503,{'code':'FIXTURE_LOST','message':'合成修改已提交回执丢失'}
     r=self.edit_keys[key]
    return 200,{'success':True,'partial':False,'task':r,'receipt':{'task_id':r['id'],'task_save_status':'verified'},'projection':{'success':True}}
  if path.endswith('/task_context_links'):
   if method=='GET':
    self.count('link-exact' if 'google_task_id' in query else 'links')
    if 'google_task_id' in query:
     id=query['google_task_id'][0].removeprefix('eq.');row=self.linked.get(id);return 200,[row] if row else []
    return 200,list(self.linked.values())
   self.count('link-write');id=body['google_task_id']
   assert 'ignore-duplicates' in headers.get('Prefer',''),headers.get('Prefer')
   self.linked.setdefault(id,body);return 200,[self.linked[id]]
  return super().api(method,path,query,body,headers)
async def ready(page):
 await page.get_by_text('历史未读全，已刷新待办',exact=True).wait_for(timeout=25000)
async def main():
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path=str(EXE),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--host-resolver-rules=MAP fixture-test.supabase.co ~NOTFOUND,EXCLUDE localhost'])
  st=Current(50,'candidate',page_ms=20,base_ms=70);st.fail_once=True
  server,origin,ctx,page,_=await setup(b,st,cpu=1)
  try:
   await page.goto(origin+'/personal-todo-list/planner/',wait_until='domcontentloaded');await task_tab(page);await ready(page)
   await page.get_by_role('button',name='已完成',exact=True).click()
   await page.evaluate("()=>{window.__historyPaint=[];document.addEventListener('click',e=>{if(e.target.closest('.history-controls button')){const t=performance.now();requestAnimationFrame(()=>requestAnimationFrame(()=>window.__historyPaint.push(performance.now()-t))) }},true)}")
   await page.get_by_role('button',name='读取历史记录').click()
   window=page.get_by_label('历史分页');await window.get_by_text('第 1 页',exact=False).wait_for()
   # Fully browse all bounded pages (including 3 empty open-only windows).
   counts=[];max_dom=0
   for n in range(1,15):
    await window.get_by_text(f'第 {n} 页',exact=False).wait_for()
    counts.append(st.history_calls[-1]['count'])
    max_dom=max(max_dom,await page.locator('.task-area .task-link').count())
    if n<14:await window.get_by_role('button',name='下一页',exact=True).click()
   assert sum(counts)==5000 and max_dom<=12
   assert await window.get_by_role('button',name='上一页').evaluate('(el)=>el.getBoundingClientRect().height')>=44
   paints=await page.evaluate('()=>window.__historyPaint');assert len(paints)>=14
   from pressure_browser import metric
   paint_metric=metric(paints)
   await window.get_by_text('此次浏览已到末尾',exact=False).wait_for()
   await page.screenshot(path=str(ROOT/'qa/history-last-page.png'))
   await window.get_by_role('button',name='上一页').click()
   await window.get_by_text('第 13 页',exact=False).wait_for()
   # Offline history failure must preserve current page, not label empty/complete.
   st.offline=True;await ctx.set_offline(True);await window.get_by_role('button',name='下一页',exact=True).click()
   await window.get_by_text('历史未读到',exact=False).wait_for()
   await window.get_by_text('第 13 页',exact=False).wait_for()
   st.offline=False;await ctx.set_offline(False)
   # Restore via actual completed row from page. Lose receipt and verify exact ID, not all.
   row=page.locator('.task-area .task-link').first;title=await row.locator('strong').inner_text()
   await page.get_by_role('button',name='恢复：'+title,exact=True).click()
   await page.get_by_text('任务状态待核对',exact=True).wait_for()
   before=st.snapshot()['counts'].copy()
   await page.get_by_role('button',name='刷新核对',exact=True).click()
   await page.get_by_text('已回读核实任务状态',exact=False).wait_for()
   assert st.snapshot()['counts'].get('exact-read',0)>before.get('exact-read',0)
   assert st.snapshot()['counts'].get('write-reopen')==1
   # Ensure regular refresh still finds an actual cross-device creation.
   await page.get_by_role('button',name='全部待办',exact=True).click()
   with st.lock:st.rows.insert(0,{'id':'other-new','title':'合成跨设备新增','notes':'fixture','dueDate':'2020-01-01','done':False,'status':'open'})
   await page.get_by_role('button',name='刷新',exact=True).click();await ready(page)
   await page.get_by_text('合成跨设备新增',exact=True).wait_for()
   # Follow-up after 503: exact same key and actual predecessor notes.
   await page.get_by_text('合成跨设备新增',exact=True).click()
   await page.get_by_role('button',name='安排下一步',exact=False).click()
   await page.locator('dialog[open] #task-title').fill('合成非普通跟进')
   await page.get_by_role('button',name='一周后').click()
   await page.get_by_role('button',name='保存跟进待办').click()
   retry=page.get_by_role('button',name='核对并重试原跟进')
   await retry.wait_for(timeout=10000);before=st.snapshot()['counts'].copy()
   await retry.click();await page.get_by_text('下一步已安排，原任务保持不变',exact=True).wait_for()
   assert len(st.mutations)==1 and st.snapshot()['counts']['write-create']==2
   assert st.snapshot()['counts']['tasks-all']==before['tasks-all']
   # Edit loses receipt, same original key recovers without another mutation/full scan.
   await page.get_by_text('合成跨设备新增',exact=True).click()
   await page.locator('dialog[open] #task-title').fill('合成跨设备新增已编辑')
   await page.get_by_role('button',name='保存任务',exact=True).click()
   retry=page.get_by_role('button',name='核对并重试原修改');await retry.wait_for(timeout=10000)
   before=st.snapshot()['counts'].copy();await retry.click()
   await page.get_by_text('任务修改已保存',exact=True).wait_for();assert len(st.edit_keys)==1
   assert st.snapshot()['counts']['tasks-all']==before['tasks-all']
   # Session-resumed exact goal association: seed only identity, no private user content.
   await page.evaluate("""()=>sessionStorage.setItem('personal-os-planner-link-recovery-v1:fixture-owner', JSON.stringify({id:'other-new',goalId:'fixture-goal'}))""")
   await page.reload();await task_tab(page);await ready(page)
   await page.get_by_text('任务已保存 · 目标关联待核对',exact=True).wait_for()
   before=st.snapshot()['counts'].copy()
   await page.get_by_role('button',name='补关联',exact=True).click()
   await page.get_by_text('已关联原任务，没有重复新建',exact=True).wait_for()
   assert st.linked['other-new']['goal_plan_id']=='fixture-goal'
   assert st.snapshot()['counts']['tasks-all']==before['tasks-all']
   assert st.snapshot()['counts']['link-write']==1
   # A proven 404 permits dismissing only the recovery banner.
   await page.evaluate("()=>sessionStorage.setItem('personal-os-planner-link-recovery-v1:fixture-owner', JSON.stringify({id:'missing-fixture',goalId:'fixture-goal'}))")
   await page.reload();await task_tab(page);await ready(page)
   await page.get_by_text('任务已保存 · 目标关联待核对',exact=True).wait_for()
   await page.get_by_role('button',name='刷新核对',exact=True).click()
   await page.get_by_role('button',name='停止补关联',exact=True).wait_for()
   await page.get_by_role('button',name='停止补关联',exact=True).click()
   assert st.snapshot()['counts']['link-write']==1
   await page.screenshot(path=str(ROOT/'qa/history-exact-recovery.png'))
   result={'windows':counts,'completed_total':sum(counts),'maximum_visible_rows':max_dom,'history_calls':st.history_calls,'history_local_feedback':paint_metric,'counts':st.snapshot()['counts'],'completed_restore_patch_count':st.snapshot()['counts']['write-reopen'],'followup_unique':len(st.mutations),'edit_unique':len(st.edit_keys),'goal_link_unique':len(st.linked),'status':await snap(page)}
   (ROOT/'qa/history-browser-result.json').write_text(json.dumps(result,ensure_ascii=False,indent=2))
   print(json.dumps({k:v for k,v in result.items() if k!='status'},ensure_ascii=False),flush=True)
  finally:await ctx.close();server.shutdown();server.server_close();await b.close()
if __name__=="__main__":asyncio.run(main())
