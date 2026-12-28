"""Real Chromium isolation test. No internet requests, real API, credentials or data."""
import asyncio, json, os, pathlib, threading, time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs
from playwright.async_api import async_playwright, expect
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Handler(SimpleHTTPRequestHandler):
 def translate_path(self,path):
  parts=urlparse(path).path
  assert parts.startswith('/personal-todo-list/'),parts
  return str(ROOT/parts[len('/personal-todo-list/'):])
 def log_message(self,*a): pass
server=ThreadingHTTPServer(('127.0.0.1',0),Handler);port=server.server_port
threading.Thread(target=server.serve_forever,daemon=True).start()
BASE=f'http://127.0.0.1:{port}'
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(executable_path=os.environ.get('CHROMIUM_EXECUTABLE'),args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu'])
  for width in (320,390,430):
   ctx=await browser.new_context(viewport={'width':width,'height':844},has_touch=True,is_mobile=True,service_workers='block')
   page=await ctx.new_page()
   rows=[{'id':'g1','title':'合成已完成目标','notes':'保留正文','description':'下一步','horizon':'long','status':'Completed','type':'LongTermItem','original_input':'personal-os-planner-goal-v1'}]
   tasks=[{'id':'t1','title':'合成关联待办','status':'open','dueDate':'2026-12-29'}]
   writes=[];failed=False;errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   await ctx.add_init_script("localStorage.setItem('task-sync-auth-session-v1',JSON.stringify({access_token:'synthetic-only',expires_at:Date.now()/1000+1000,user:{id:'fixture-owner'}}))")
   async def route(r):
    nonlocal failed
    u=urlparse(r.request.url);method=r.request.method
    if r.request.url.startswith(BASE):
     if u.path.endswith('/runtime-config.js'):
      return await r.fulfill(content_type='application/javascript',body="window.TASK_SYNC_CONFIG={supabaseUrl:'https://fixture-test.supabase.co',supabaseAnonKey:'synthetic-key-not-a-real-credential'};")
     return await r.continue_()
    if u.hostname!='fixture-test.supabase.co':return await r.abort()
    if method=='OPTIONS':return await r.fulfill(status=204,headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET,PATCH,OPTIONS,POST','Access-Control-Allow-Headers':'*'})
    async def response(x,status=200):return await r.fulfill(status=status,json=x,headers={'Access-Control-Allow-Origin':'*'})
    if u.path=='/auth/v1/user':return await response({'id':'fixture-owner'})
    if u.path.endswith('goals_plans'):
     if method=='GET':return await response(rows)
     assert method=='PATCH'
     assert parse_qs(u.query)['id']==['eq.g1']
     data=r.request.post_data_json
     if failed:return await response({'message':'合成拒绝'},503)
     writes.append(data);rows[0].update(data);return await response(rows)
    if u.path.endswith('google-tasks'):
     assert method=='GET';return await response({'tasks':tasks})
    if u.path.endswith('task_context_links'):
     assert method=='GET';return await response([{'google_task_id':'t1','goal_plan_id':'g1'}])
    if u.path.endswith('task-scheduler'):
     return await response({'schedules':[]} if method=='GET' else {'events':[]})
    raise AssertionError((u.path,method))
   await page.route('**/*',route)
   await page.goto(BASE+'/personal-todo-list/planner/')
   await page.get_by_role('button',name='长期目标',exact=True).first.click()
   await expect(page.get_by_role('heading',name='合成已完成目标')).to_be_visible(timeout=10000)
   await page.get_by_role('button',name='编辑目标：合成已完成目标').click()
   await page.get_by_role('button',name='删除目标',exact=True).click()
   await expect(page.get_by_text('关联的任务、日程和历史记录都保留。',exact=False)).to_be_visible()
   await page.get_by_role('button',name='取消删除').click()
   assert not writes
   await page.get_by_role('button',name='删除目标',exact=True).click()
   failed=True
   await page.get_by_role('button',name='确认删除目标').click()
   await expect(page.get_by_role('alert').filter(has_text='合成拒绝').first).to_be_visible()
   assert rows[0]['status']=='Completed' and not writes
   failed=False
   await page.get_by_role('button',name='确认删除目标').click()
   await expect(page.get_by_role('button',name='编辑目标：合成已完成目标')).to_have_count(0)
   await expect(page.get_by_text('已删除目标（1）',exact=True)).to_be_visible()
   assert rows[0]['status']=='Archived' and len(writes)==1
   await page.reload()
   await page.get_by_role('button',name='长期目标',exact=True).first.click()
   await page.get_by_text('已删除目标（1）',exact=True).click()
   await expect(page.get_by_text('合成已完成目标',exact=True)).to_be_visible()
   await expect(page.get_by_role('button',name='关联任务',exact=True)).to_be_visible()
   await page.get_by_role('button',name='关联任务',exact=True).click()
   await expect(page.locator('.task-area').get_by_text('合成关联待办',exact=True)).to_be_visible()
   await expect(page.get_by_role('button',name='记目标待办')).to_be_disabled()
   await page.get_by_role('button',name='返回长期目标').click()
   await page.get_by_role('button',name='恢复为进行中').click()
   await expect(page.get_by_role('heading',name='合成已完成目标')).to_be_visible()
   assert rows[0]['status']=='Active' and rows[0]['notes']=='保留正文'
   assert len(writes)==2 and len(tasks)==1 and rows[0]['archived_at'] is None
   assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   assert not errors,errors
   print(f'{width}px: cancel, rejected PATCH, archive, reload, preserved task, restore + no overflow PASS',flush=True)
   await ctx.close()
  await browser.close()
try:asyncio.run(main())
finally:server.shutdown()
