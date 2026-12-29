"""True compiled #63/#64 browser UI plus explicit provider latency/cap fixture."""
import argparse,asyncio,json,math,os,statistics,time,traceback
from pathlib import Path
from urllib.parse import urlsplit
from playwright.async_api import async_playwright
from fixture_server import State,start,SYNTHETIC_HOST
HERE=Path(__file__).resolve().parent
EXE=Path(os.environ.get('POS_CHROMIUM_EXECUTABLE',str(HERE.parent.parent/'linlab04-dot-20261228/tools/browser/chromium')))
def metric(values):
 if not values:return {'count':0}
 return {'count':len(values),'median_ms':round(statistics.median(values),2),'p95_ms':round(sorted(values)[math.ceil(.95*len(values))-1],2),'max_ms':round(max(values),2)}
INIT="""(()=>{
 const original=Date.now.bind(Date);window.__fixtureShift=0;Date.now=()=>original()+window.__fixtureShift;
 if(location.hostname==='127.0.0.1'){
  const k='task-sync-auth-session-v1';
  if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify({access_token:'synthetic-fixture-token',refresh_token:'synthetic-fixture-refresh',expires_at:Math.floor(original()/1000)+31536000,user:{id:'fixture-owner'}}));
 }
 const trace=[];window.__trace=trace;
 function check(){let st=document.querySelector('.sync-strip span')?.textContent||'',r=document.querySelectorAll('.task-area .task-link').length,partial=document.querySelector('.task-area [role=status]')?.textContent||'',t=performance.now();
 const last=trace.at(-1);
 if(!last||st!==last.state||r!==last.rows||partial!==last.partial)trace.push({ms:t,state:st,rows:r,partial});
 }
 new MutationObserver(check).observe(document,{subtree:true,childList:true,characterData:true,attributes:true});
 document.addEventListener('DOMContentLoaded',check);
})()"""
async def setup(browser,state,service_workers='block',cpu=4):
 srv,origin=start(state)
 context=await browser.new_context(viewport={'width':429,'height':932},device_scale_factor=1,is_mobile=True,has_touch=True,service_workers=service_workers)
 await context.add_init_script(INIT)
 async def route(r):
  u=urlsplit(r.request.url)
  if r.request.url.startswith(origin+'/'):return await r.continue_()
  if r.request.url.startswith(SYNTHETIC_HOST+'/'):
   if state.offline:return await r.abort('internetdisconnected')
   try:
    resp=await r.fetch(url=origin+'/__fixture'+u.path+('?' +u.query if u.query else ''),timeout=45000,max_redirects=0)
    return await r.fulfill(response=resp)
   except Exception:
    return await r.abort('failed')
  # no external services, no real credentials or auth calls
  return await r.abort('blockedbyclient')
 await context.route('**/*',route)
 page=await context.new_page()
 cdp=await context.new_cdp_session(page)
 if cpu>1:await cdp.send('Emulation.setCPUThrottlingRate',{'rate':cpu})
 return srv,origin,context,page,cdp
async def settle(page,scale):
 if scale==50:await page.get_by_text('任务列表超过当前完整读取上限',exact=False).first.wait_for(timeout=15000)
 else:await page.get_by_text('任务已同步',exact=True).wait_for(timeout=15000)
async def task_tab(page):
 n=page.locator('nav button:nth-child(2):visible').first
 await n.wait_for(timeout=15000);await n.click()
async def snap(page):return await page.evaluate("""()=>({state:document.querySelector('.sync-strip span')?.textContent,trace:window.__trace,rows:document.querySelectorAll('.task-area .task-link').length,visibleText:document.querySelector('.task-area')?.innerText.slice(0,180),width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,dom:document.querySelectorAll('*').length})""")
