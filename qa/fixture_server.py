"""Local synthetic provider and exact public program files. No real config/data."""
import datetime as dt,hashlib,json,mimetypes,os,subprocess,threading,time,uuid,math
from http.server import ThreadingHTTPServer,BaseHTTPRequestHandler
from pathlib import Path
from urllib.parse import urlsplit,parse_qs,unquote
SYNTHETIC_HOST='https://fixture-test.supabase.co'
SYNTHETIC_CONFIG="window.TASK_SYNC_CONFIG={supabaseUrl:'https://fixture-test.supabase.co',supabaseAnonKey:'synthetic-fixture-not-a-real-key-123456'};"
CAP=5000
class State:
 def __init__(self,scale=1,mode='before64',page_ms=60,base_ms=120):
  self.scale=scale;self.mode=mode;self.page_ms=page_ms;self.base_ms=base_ms;self.write_ms=500;self.offline=False
  self.lock=threading.RLock();self.counts={};self.calls=[];self.inflight=0;self.max_inflight=0;self.mutations={};self.fail_once=False;self.fail_keys=set();self.fails=0
  today=dt.datetime.now(dt.timezone(dt.timedelta(hours=8))).date()
  self.rows=[{'id':f'fixture-task-{i:05}','title':f'合成待办{i:05}' if i<32*scale else f'合成历史{i:05}','notes':'仅合成性能夹具','dueDate':(today+dt.timedelta(days=i%20-3)).isoformat(),'status':'open' if i<32*scale else 'completed','done':i>=32*scale,'completedAt':(today-dt.timedelta(days=i%180)).isoformat()+'T02:00:00Z' if i>=32*scale else None,'priority':'high' if i%11==0 else 'normal'} for i in range(132*scale)]
  self.static_counts={}
 def snapshot(self):
  with self.lock:return {'counts':dict(self.counts),'static_counts':dict(self.static_counts),'calls':list(self.calls),'max_inflight_tasks':self.max_inflight,'mutations':{k:{'id':v['id'],'title':v['title']} for k,v in self.mutations.items()},'rows':len(self.rows),'open':sum(not r['done'] for r in self.rows),'failures_after_commit':self.fails}
 def count(self,key):
  with self.lock:self.counts[key]=self.counts.get(key,0)+1
 def api(self,method,path,query,body,headers):
  if self.offline:return 503,{'message':'合成网络离线','code':'FIXTURE_OFFLINE'}
  if path=='/auth/v1/user':
   self.count('auth-user');time.sleep(.08);return 200,{'id':'fixture-owner','email':'fixture-only@example.invalid'}
  if path=='/functions/v1/google-tasks':
   if method=='GET':
    full=query.get('showCompleted',['false'])[0]=='true';key='all' if full else 'open'
    start=time.monotonic()
    with self.lock:
     matching=[r.copy() for r in self.rows if full or not r['done']]
     self.count('tasks-'+key);self.inflight+=1;self.max_inflight=max(self.max_inflight,self.inflight)
    pages=min(math.ceil(len(matching)/100),math.ceil(CAP/100))
    try:
     time.sleep((self.base_ms+self.page_ms*pages)/1000)
     if len(matching)>CAP:return 503,{'message':'任务列表超过当前完整读取上限，不能显示为全部结果','code':'TASK_LIST_TRUNCATED'}
     return 200,{'tasks':matching}
    finally:
     with self.lock:
      self.inflight-=1;self.calls.append({'kind':key,'rows':len(matching),'simulated_pages':pages,'fixture_elapsed_ms':round((time.monotonic()-start)*1000,1),'capped':len(matching)>CAP})
   key=headers.get('Idempotency-Key','');action=body.get('action')
   self.count('write-'+str(action));time.sleep(self.write_ms/1000)
   if action=='create':
    task=body.get('task',{});assert key and key.startswith('planner:'),key
    with self.lock:
     existing=self.mutations.get(key)
     if existing is None:
      existing={'id':'fixture-created-'+uuid.uuid4().hex,'title':task['title'],'notes':task.get('notes',''),'dueDate':task.get('dueDate'),'status':'open','done':False}
      self.mutations[key]=existing;self.rows.append(existing)
     if self.fail_once and key not in self.fail_keys and self.fails==0:
      self.fail_keys.add(key);self.fails+=1;return 503,{'message':'合成：服务已写入但回执丢失','code':'FIXTURE_RECEIPT_LOST'}
    return 200,{'success':True,'partial':False,'task':existing,'receipt':{'task_id':existing['id'],'task_save_status':'verified'},'projection':{'success':True}}
   if action in ('complete','reopen'):
    with self.lock:
     row=next(r for r in self.rows if r['id']==body['id'])
     row['done']=action=='complete' and body.get('completed',True);row['status']='completed' if row['done'] else 'open';row['completedAt']=dt.datetime.now(dt.timezone.utc).isoformat() if row['done'] else None
    return 200,{'success':True,'partial':False,'task':row.copy(),'receipt':{'task_id':row['id'],'task_save_status':'verified'},'projection':{'success':True}}
   raise ValueError('Unsupported synthetic write '+str(action))
  if path=='/functions/v1/task-scheduler':
   self.count('scheduler-'+method);time.sleep(.10)
   if method=='GET':return 200,{'schedules':[]}
   return 200,{'calendar_id':'primary','date_from':body.get('date_from'),'date_to':body.get('date_to'),'events':[]}
  if path=='/rest/v1/task_context_links':self.count('links');time.sleep(.08);return 200,[]
  if path=='/rest/v1/goals_plans':
   self.count('goals');time.sleep(.09)
   return 200,[{'id':'fixture-goal','title':'合成长目标','type':'LongTermItem','status':'Thinking','horizon':'long','notes':'合成备忘','description':'合成下一步','original_input':'personal-os-planner-goal-v1'}]
  raise ValueError('Unexpected synthetic API '+path)
 def static(self,path):raise NotImplementedError('Use explicit program-only fixture root')
def start(state):
 class Handler(BaseHTTPRequestHandler):
  def log_message(self,*a):pass
  def send(self,status,data,mime='application/json'):
   if not isinstance(data,bytes):data=json.dumps(data,ensure_ascii=False).encode()
   self.send_response(status);self.send_header('Content-Type',mime);self.send_header('Content-Length',str(len(data)));self.send_header('Cache-Control','no-store');self.send_header('Access-Control-Allow-Origin','*');self.send_header('Access-Control-Allow-Headers','authorization, apikey, content-type, idempotency-key');self.send_header('Access-Control-Allow-Methods','GET,POST,PATCH,OPTIONS');self.end_headers()
   try:self.wfile.write(data)
   except (BrokenPipeError,ConnectionResetError):pass
  def do_OPTIONS(self):self.send(204,b'')
  def do_GET(self):self.handle_request('GET')
  def do_POST(self):self.handle_request('POST')
  def do_PATCH(self):self.handle_request('PATCH')
  def handle_request(self,method):
   u=urlsplit(self.path)
   try:
    if u.path.startswith('/__fixture/'):
     raw=self.rfile.read(int(self.headers.get('Content-Length',0)));body=json.loads(raw) if raw else {}
     status,data=state.api(method,u.path.removeprefix('/__fixture'),parse_qs(u.query),body,self.headers);return self.send(status,data)
    if method!='GET':return self.send(405,{'error':'fixture only'})
    data,mime,_=state.static(u.path);self.send(200,data,mime)
   except (FileNotFoundError,ValueError,AssertionError) as e:self.send(404,{'error':str(e)})
 srv=ThreadingHTTPServer(('127.0.0.1',0),Handler);thread=threading.Thread(target=srv.serve_forever,daemon=True);thread.start()
 return srv,f'http://127.0.0.1:{srv.server_port}'
