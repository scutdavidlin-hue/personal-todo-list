import http from 'node:http';
import {readFileSync,statSync} from 'node:fs';
import {resolve,extname} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
const temp=process.env.POS_MATRIX_ROOT||'/tmp/pos-release-matrix-20261229';
const program=JSON.parse(readFileSync(new URL('./PROGRAM-SHA256.json',import.meta.url)));
const env={SUPABASE_URL:'https://matrix-fixture.invalid',SUPABASE_SERVICE_ROLE_KEY:'fixture-only-service',SUPABASE_ANON_KEY:'fixture-only-public',GOOGLE_OAUTH_CLIENT_ID:'fixture-only-id',GOOGLE_OAUTH_CLIENT_SECRET:'fixture-only-secret',GOOGLE_TOKEN_ENCRYPTION_KEY:'fixture-only-encryption-key-not-real-1234'};
const handlers={};let handlerKey='';
globalThis.Deno={env:{get:k=>env[k]},serve:h=>{handlers[handlerKey]=h}};
let state={front:'65',edge:'old',bridge:null,missingVersioned:false,retainAssets:false,scale:50,owner:'A'};
let rows={},counts={},audits=new Map();
const increment=k=>counts[k]=(counts[k]||0)+1;
function date(n){return new Date(Date.now()+n*86400000).toISOString().slice(0,10)}
function reset(scale){
 state.scale=scale;counts={};audits=new Map();rows={};
 for(const owner of ['A','B'])rows[owner]=Array.from({length:132*scale},(_,i)=>({id:owner+'-fixture-'+i,title:owner+' 合成'+(i<32*scale?'待办':'历史')+String(i).padStart(5,'0'),notes:'synthetic only',due:date(i%20-3)+'T00:00:00Z',status:i<32*scale?'needsAction':'completed',completed:i<32*scale?undefined:date(-(i%180))+'T02:00:00Z'}));
}
reset(50);
const ownerId=a=>'owner-'+a;
function ownerFrom(token){return token==='Bearer fixture-A'?'A':token==='Bearer fixture-B'?'B':null}
const json=x=>Response.json(x);
const sort=x=>Array.isArray(x)?x.map(sort):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,sort(x[k])])):x;
function seed(owner,key,task,status='succeeded'){
 const id=owner+'-created-'+key.replace(/[^a-z0-9]/ig,'').slice(-24);
 const canonical={id,title:task.title,notes:task.notes||'',dueDate:task.dueDate||null,status:'open',done:false};
 const audit={id:'audit-'+id,owner_id:ownerId(owner),idempotency_key:key,request_hash:createHash('sha256').update(JSON.stringify(sort({action:'create',task}))).digest('hex'),status,updated_at:new Date().toISOString(),response_status:201,response:{success:true,partial:false,task:canonical,receipt:{task_id:id,task_save_status:'verified'},projection:{success:true},idempotency_key:key}};
 audits.set(ownerId(owner)+'/'+key,audit);
 if(!rows[owner].some(r=>r.id===id))rows[owner].unshift({...canonical,status:'needsAction',due:task.dueDate?task.dueDate+'T00:00:00Z':undefined});
 return audit;
}
function queryAudit(url){return audits.get(url.searchParams.get('owner_id')?.slice(3)+'/'+url.searchParams.get('idempotency_key')?.slice(3))}
globalThis.fetch=async (urlIn,opts={})=>{
 const url=new URL(urlIn),headers=new Headers(opts.headers),verb=opts.method||'GET',p=url.pathname;
 const body=opts.body?JSON.parse(typeof opts.body==='string'?opts.body:String(opts.body)):null;
 if(url.hostname==='matrix-fixture.invalid'){
  if(p==='/auth/v1/user'){increment('auth-user');const o=ownerFrom(headers.get('authorization'));return o?json({id:ownerId(o)}):Response.json({message:'unauthorized'},{status:401})}
  if(p.endsWith('/rpc/claim_google_auth_refresh')){
   increment('auth-context');const o=body.target_owner?.slice(-1);
   if(!['A','B'].includes(o))throw Error('invalid fixture owner');
   return json([{outcome:'cached',tasklist_id:'list-'+o,access_token:'google-'+o,google_subject:'subject-'+o}]);
  }
  if(p.endsWith('/task_schedule_metadata'))return json([]);
  if(p.endsWith('/personal_os_intake_audit')){
   if(verb==='POST'){increment('audit-reserve');if(!audits.has(body.owner_id+'/'+body.idempotency_key))throw Error('Fixture only allows precommitted audit replay; no provider write');return json([])}
   if(verb==='GET'){increment('audit-read-exact');const row=queryAudit(url);return json(row?[row]:[])}
  }
  throw Error('Unexpected internal synthetic route '+p+' '+verb);
 }
 if(url.host==='tasks.googleapis.com'){
  if(verb!=='GET'){increment('forbidden-provider-write');throw Error('Provider writes are prohibited in matrix')}
  const auth=headers.get('authorization');const o=auth?.at(-1);
  if(!['A','B'].includes(o)||!p.startsWith('/tasks/v1/lists/list-'+o+'/tasks'))throw Error('cross-owner provider call');
  const id=p.split('/tasks/').at(-1);
  if(!p.endsWith('/tasks')){
   increment('provider-exact-'+o);const row=rows[o].find(r=>r.id===decodeURIComponent(id));
   return row?json(row):Response.json({error:{message:'missing'}},{status:404});
  }
  const all=url.searchParams.get('showCompleted')==='true',list=all?rows[o]:rows[o].filter(r=>r.status!=='completed');
  const cursor=url.searchParams.get('pageToken')||'';
  const prefix=o+'-'+(all?'all':'open')+'-';
  if(cursor&&!cursor.startsWith(prefix))return Response.json({error:{message:'cursor not valid for owner/list'}},{status:400});
  const at=cursor?Number(cursor.slice(prefix.length)):0;
  if(!Number.isInteger(at)||at<0)return Response.json({error:{message:'invalid cursor'}},{status:400});
  const size=Number(url.searchParams.get('maxResults')||100);
  increment('provider-pages-'+o+'-'+(all?'all':'open'));
  const items=list.slice(at,at+size);
  return json({items,nextPageToken:at+size<list.length?prefix+(at+size):undefined});
 }
 throw Error('Unexpected external fetch blocked '+url.hostname);
};
for(const k of ['old','new']){handlerKey=k;await import(pathToFileURL(resolve(temp,'edge-'+k,'supabase/functions/google-tasks/index.ts')).href)}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.txt':'text/plain','.json':'application/json','.png':'image/png','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
function send(res,status,data,type='application/json'){
 const b=Buffer.isBuffer(data)?data:Buffer.from(typeof data==='string'?data:JSON.stringify(data));
 res.writeHead(status,{'Content-Type':type,'Content-Length':b.length,'Cache-Control':'no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Authorization,apikey,Content-Type,Idempotency-Key','Access-Control-Allow-Methods':'GET,POST,PATCH,OPTIONS'});res.end(b);
}
const server=http.createServer(async(req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1');
 try{
  let chunks=[];for await(const c of req)chunks.push(c);const buf=Buffer.concat(chunks);
  if(req.method==='OPTIONS')return send(res,204,'');
  if(u.pathname==='/control'){
   if(req.method==='POST'){
    const data=JSON.parse(buf.toString());
    for(const k of ['front','edge','bridge','missingVersioned','retainAssets','owner'])if(k in data)state[k]=data[k];
    if(data.reset)reset(data.scale||50);
    if(data.add){
     const o=data.owner||state.owner;rows[o].unshift({id:o+'-cross-device',title:o+' 合成另一设备新增',notes:'fixture only',due:'2020-01-01T00:00:00Z',status:'needsAction'});
    }
    if(data.seed){seed(data.seed.owner,data.seed.key,data.seed.task,data.seed.status)}
   }
   return send(res,200,{state,counts,rows:Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v.length])),audits:audits.size});
  }
  if(u.pathname.startsWith('/api/')){
   const p=u.pathname.slice(4),o=ownerFrom(req.headers.authorization);
   if(p==='/functions/v1/google-tasks'){
    increment('edge-'+state.edge+'-'+(u.searchParams.get('resource')||u.searchParams.get('action')||u.searchParams.get('filter')||req.method));
    const request=new Request('https://matrix-fixture.invalid'+p+u.search,{method:req.method,headers:req.headers,...(buf.length?{body:buf}: {})});
    const response=await handlers[state.edge](request);
    return send(res,response.status,Buffer.from(await response.arrayBuffer()),response.headers.get('content-type')||'application/json');
   }
   if(!o)return send(res,401,{message:'unauthorized'});
   if(p==='/auth/v1/user')return send(res,200,{id:ownerId(o)});
   if(p==='/rest/v1/goals_plans')return send(res,200,[{id:o+'-goal',type:'LongTermItem',status:'Active',title:o+' 合成长目标',horizon:'long',original_input:'personal-os-planner-goal-v1'}]);
   if(p==='/rest/v1/task_context_links')return send(res,200,[]);
   if(p==='/functions/v1/task-scheduler')return send(res,200,req.method==='GET'?{schedules:[]}:{events:[],date_from:'2026-12-01',date_to:'2027-01-10'});
   return send(res,404,{message:'unknown synthetic API'});
  }
  if(u.pathname.startsWith('/personal-todo-list/')){
   let rel=decodeURIComponent(u.pathname.slice('/personal-todo-list/'.length));
   if(!rel||rel.endsWith('/'))rel+='index.html';
   if(rel==='runtime-config.js')return send(res,200,"window.TASK_SYNC_CONFIG={supabaseUrl:'https://matrix-fixture.supabase.co',supabaseAnonKey:'synthetic-fixture-not-a-real-key-123456'};",'text/javascript');
   if(/^planner\/cloud-bridge-[a-f0-9]{16}\.mjs$/.test(rel)&&state.missingVersioned){increment('missing-versioned-bridge');return send(res,404,'versioned bridge unavailable','text/plain')}
   const front=state.bridge&&rel==='planner/cloud-bridge.mjs'?state.bridge:state.front;
   if(/^planner\/cloud-bridge(?:-[a-f0-9]{16})?\.mjs$/.test(rel))increment('serve-bridge-'+front+':'+rel);
   const v=program[front].program_files[rel]?front:state.retainAssets&&rel.startsWith('planner/planner-assets/static/')?['68','67','66','65'].find(v=>program[v].program_files[rel]):null;
   if(!v)return send(res,404,'not a program asset','text/plain');
   const data=readFileSync(resolve(temp,'front'+v,rel));
   return send(res,200,data,mime[extname(rel)]||'application/octet-stream');
  }
  return send(res,404,'not found','text/plain');
 }catch(error){console.error('fixture failure',error?.message);send(res,500,{message:'fixture internal failure'})}
});
server.listen(0,'127.0.0.1',()=>console.log(JSON.stringify({origin:'http://127.0.0.1:'+server.address().port})));
