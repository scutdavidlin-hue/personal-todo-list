"""Exact compiled UI × actual TS Edge handlers, synthetic data only."""
import asyncio, json, time, os, re, urllib.request
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parent
ORIGIN=json.loads((ROOT/'matrix-node.log').read_text().splitlines()[0])['origin']
SYNTH='https://matrix-fixture.supabase.co'
EXE=os.environ.get('POS_CHROMIUM_EXECUTABLE',str(ROOT.parent.parent.parent/'linlab04-dot-20261228/tools/browser/chromium'))
URL=ORIGIN+'/personal-todo-list/planner/'
def ctl(**body):
 req=urllib.request.Request(ORIGIN+'/control',data=json.dumps(body).encode() if body else None,headers={'Content-Type':'application/json'})
 return json.load(urllib.request.urlopen(req,timeout=15))
def api(query='',owner='A',body=None,key=None):
 path=ORIGIN+'/api/functions/v1/google-tasks'+query
 h={'Content-Type':'application/json'}
 if owner:h['Authorization']='Bearer fixture-'+owner
 if key:h['Idempotency-Key']=key
 req=urllib.request.Request(path,data=json.dumps(body).encode() if body is not None else None,headers=h)
 try:
  with urllib.request.urlopen(req,timeout=15) as r:return r.status,json.load(r)
 except urllib.error.HTTPError as e:return e.code,json.load(e)
async def wait(test,timeout=20):
 end=time.monotonic()+timeout
 while time.monotonic()<end:
  if await test():return
  await asyncio.sleep(.04)
 raise RuntimeError('expectation timeout')
async def make_ctx(browser,owner='A',workers='block'):
 ctx=await browser.new_context(viewport={'width':429,'height':932},device_scale_factor=1,is_mobile=True,has_touch=True,service_workers=workers)
 await ctx.add_init_script(f"""(()=>{{const k='task-sync-auth-session-v1';if(location.hostname==='127.0.0.1'&&!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({{access_token:'fixture-{owner}',expires_at:Date.now()/1000+10000,user:{{id:'owner-{owner}'}}}}))}})()""")
 async def route(r):
  url=r.request.url
  if url.startswith(ORIGIN+'/'):return await r.continue_()
  if url.startswith(SYNTH+'/'):
   u=urlsplit(url)
   try:return await r.fulfill(response=await r.fetch(url=ORIGIN+'/api'+u.path+('?' +u.query if u.query else ''),timeout=45000,max_redirects=0))
   except:return await r.abort('failed')
  return await r.abort('blockedbyclient')
 await ctx.route('**/*',route)
 return ctx
async def tab(page):
 n=page.locator('nav button:nth-child(2):visible').first;await n.wait_for(timeout=20000);await n.click()
async def label(page,v,scale):
 text='任务已同步' if scale==1 else ('任务列表超过当前完整读取上限' if v=='65' else '历史未读全，已刷新待办')
 await page.get_by_text(text,exact=scale==1 or v!='65').first.wait_for(timeout=30000)
async def script_sha(page):
 return await page.evaluate("()=>[...document.querySelectorAll('script[src]')].map(x=>x.src.split('/').at(-1)).filter(x=>x.startsWith('page-'))")
async def one(browser,v,edge,scale):
 ctl(front=v,edge=edge,bridge=None,retainAssets=False,reset=True,scale=scale,owner='A')
 ctx=await make_ctx(browser);page=await ctx.new_page()
 try:
  started=time.monotonic();await page.goto(URL,wait_until='domcontentloaded');await tab(page);await label(page,v,scale)
  initial={'ms':round((time.monotonic()-started)*1000,1),'counts':ctl()['counts'],'scripts':await script_sha(page)}
  ctl(add=True,owner='A')
  t=time.monotonic();await page.get_by_role('button',name='刷新',exact=True).click()
  key='edge-'+edge+('-open' if scale==50 and v!='65' else '-all')
  async def requested():return ctl()['counts'].get(key,0)>initial['counts'].get(key,0)
  await wait(requested);await label(page,v,scale)
  visible=await page.get_by_text('A 合成另一设备新增',exact=True).count()>0
  # Under #65 large-history cap the known original defect is a stale preview,
  # not a regression caused by the additive backend.
  assert visible==(scale==1 or v!='65'),(v,edge,scale,visible)
  assert not await page.get_by_text('B 合成另一设备新增',exact=True).count()
  result={'front':v,'edge':edge,'scale':scale,'initial':initial,'refresh_ms':round((time.monotonic()-t)*1000,1),'fresh_cross_device_visible':visible,'state':(await page.locator('.task-area').inner_text())[:200],'counts':ctl()['counts']}
  if scale==50 and v=='67':
   await page.get_by_role('button',name='已完成',exact=True).click();await page.get_by_role('button',name='读取历史记录').click()
   if edge=='old':
    await page.get_by_text('历史未读到',exact=False).first.wait_for()
    assert not await page.get_by_text('本页已读完成记录',exact=False).count()
    result['history']='explicit failure (old backend no historyWindow), no fabricated completed rows'
    await page.screenshot(path=str(ROOT/'67-old-backend-history.png'))
   else:
    section=page.get_by_label('历史分页')
    for n in range(1,5):
     await section.get_by_text(f'第 {n} 页',exact=False).wait_for()
     if n<4:await section.get_by_role('button',name='下一页',exact=True).click()
    assert await page.locator('.task-area .task-link').count()>0
    result['history']='actual Edge pages, real completed records visible'
    await page.screenshot(path=str(ROOT/'67-new-backend-history.png'))
  print(json.dumps({k:v for k,v in result.items() if k not in ('state','counts','initial')},ensure_ascii=False),flush=True)
  return result
 finally:await ctx.close()
async def mixed(browser):
 # New compiled #67 plus old #66 mutable bridge is a non-atomic rollback risk.
 ctl(front='67',edge='new',bridge='66',retainAssets=True,reset=True,scale=50,owner='A')
 ctx=await make_ctx(browser);page=await ctx.new_page()
 try:
  await page.goto(URL,wait_until='domcontentloaded');await tab(page);await label(page,'67',50)
  await page.get_by_role('button',name='已完成',exact=True).click();await page.get_by_role('button',name='读取历史记录').click()
  await page.get_by_text('历史未读到',exact=False).first.wait_for()
  result={'mixed_new_html_old_bridge_error':await page.get_by_text('历史未读到',exact=False).first.inner_text()}
  assert 'historyPage' in result['mixed_new_html_old_bridge_error']
  assert not await page.get_by_text('本页已读完成记录',exact=False).count()
 finally:await ctx.close()
 # Safe rollback compatibility: old #66 page with newer bridge remains working,
 # including old backend on API rollback. Keep additive bridge/hashed chunks.
 ctl(front='66',edge='old',bridge='67',retainAssets=True,reset=True,scale=50,owner='A')
 ctx=await make_ctx(browser);page=await ctx.new_page()
 try:
  await page.goto(URL,wait_until='domcontentloaded');await tab(page);await label(page,'66',50)
  ctl(add=True)
  await page.get_by_role('button',name='刷新',exact=True).click()
  await page.get_by_text('A 合成另一设备新增',exact=True).wait_for()
  result['older_html_new_bridge_rollback']='pending refresh PASS with old API, cap still incomplete'
 finally:await ctx.close()
 return result
def audit_matrix():
 result=[]
 for edge in ['old','new']:
  ctl(edge=edge,reset=True,scale=1)
  # Two distinct owners, same key and draft. Seed each durable committed receipt
  # in synthetic storage. Actual audited handler must read only own owner/key/hash.
  key='matrix-fixed-original-key'
  task={'title':'合成审计原请求','notes':'synthetic','dueDate':'2027-01-01','source':'manual','idempotency_key':key}
  for owner in ['A','B']:ctl(seed={'owner':owner,'key':key,'task':task})
  before=ctl()['counts'].copy()
  for owner in ['A','B']:
   for _ in range(2):
    status,row=api(owner=owner,key=key,body={'action':'create','task':task})
    assert status==201 and row['replayed'] and row['task']['id'].startswith(owner+'-')
   status,row=api(owner=owner,key=key,body={'action':'create','task':{**task,'title':'改写了原请求'}})
   assert status==409 and row['code']=='IDEMPOTENCY_CONFLICT'
   status,row=api('?action=get&task_id='+('B' if owner=='A' else 'A')+'-fixture-1',owner=owner)
   assert status==404 and row['code']=='TASK_NOT_FOUND'
  assert api('?resource=completed_history',owner=None)[0]==401
  counts=ctl()['counts'];assert not counts.get('forbidden-provider-write',0)
  result.append({'edge':edge,'audits':ctl()['audits'],'same_key_two_owners_replay':'PASS','changed_payload_409':'PASS','other_owner_id_404':'PASS','anonymous_401':'PASS','provider_write_count':counts.get('forbidden-provider-write',0),'audit_exact_reads':counts.get('audit-read-exact',0)})
 return result
async def main():
 out={'audit':audit_matrix(),'frontend_matrix':[]}
 async with async_playwright() as pw:
  b=await pw.chromium.launch(executable_path=EXE,headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-gpu','--host-resolver-rules=MAP matrix-fixture.supabase.co ~NOTFOUND,EXCLUDE localhost'])
  try:
   for scale in [1,50]:
    for v in ['65','66','67']:
     for edge in ['old','new']:
      out['frontend_matrix'].append(await one(b,v,edge,scale))
      (ROOT/'matrix-result.json').write_text(json.dumps(out,ensure_ascii=False,indent=2))
   out['mixed']=await mixed(b)
  finally:
   (ROOT/'matrix-result.json').write_text(json.dumps(out,ensure_ascii=False,indent=2));await b.close()
 print('MATRIX COMPLETE',flush=True)
if __name__=="__main__":asyncio.run(main())
