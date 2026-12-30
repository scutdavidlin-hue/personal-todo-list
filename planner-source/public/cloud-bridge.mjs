import {fromDatabaseTask} from '../src/core.js';
import { TaskCloudClient } from '../src/cloud-client.js';
import { eventOnDay, shanghaiTime } from '../src/calendar-view.js';
import {taskChanges,normalizeTitle,verifiedTaskEdit,verifiedTaskCreate} from './task-editor-core.mjs';

import {notesWithPrevious,splitFollowUpNote,validFollowUpDate} from './follow-up-core.mjs';

import {goalPeriodPatch,storedGoalPeriod} from './goal-periods.mjs';

const ROOT='/personal-todo-list/';
const KEY='personal-os-planner-return-v1';
const GOAL_MARK='personal-os-planner-goal-v1';
const COMPLETION_KEY='personal-os-planner-completion-recovery-v1:';
const LINK_KEY='personal-os-planner-link-recovery-v1:';
function requireConfig(){
 const client=new TaskCloudClient(window.TASK_SYNC_CONFIG||{});
 if(!client.isConfigured())throw Object.assign(new Error('正式连接配置未加载'),{code:'CONFIG'});
 return client;
}
const date=x=>/^\d{4}-\d{2}-\d{2}/.exec(String(x||''))?.[0]||'';
function goalView(g){
 return {id:g.id,title:g.title,scope:g.horizon,note:typeof g.notes==='string'?g.notes:'',next:g.description||'',period:storedGoalPeriod(g),status:g.status};
}
function readStars(id){
 try{return JSON.parse(localStorage.getItem('personal-os-planner-stars-v1:'+id)||'{}')}catch{return {}}
}
// Single handoff per page. Only prime existing-token reads. Session is verified by the app.
let prepared,claimed=false;
export function preparePlannerReads(from,to,previewOpen=false){
 if(claimed||prepared||!window.TASK_SYNC_CONFIG)return;
 const config=window.TASK_SYNC_CONFIG;
 const bridge=makeBridge(true,previewOpen);
 bridge.prime(from,to);
 prepared={config,bridge};
}
export function createPlannerBridge(){
 claimed=true;
 const previous=prepared;
 prepared=null;
 return previous&&previous.config===window.TASK_SYNC_CONFIG?previous.bridge:makeBridge();
}
function makeBridge(verifyEarly=false,previewOpen=false){
 const client=requireConfig();
 let owner='', opening=null, historyCap=null;
 const isCap=e=>e?.code==='TASK_LIST_TRUNCATED';
 const tokenScope=()=>owner&&client.session()?.user?.id===owner?owner:null;
 const capped=()=>historyCap?.owner===tokenScope()&&Date.now()<historyCap.until;
 // Use only the already valid token for speculative reads. Never refresh or
 // mutate a login from these requests; normal reads remain the fallback.
 function prime(from,to){
  if(opening)return;
  const saved=client.session();
  if(!saved?.user?.id||!saved.access_token||!(Number(saved.expires_at)>Date.now()/1000+90))return;
  const read=new TaskCloudClient(window.TASK_SYNC_CONFIG);
  read.accessToken=async()=>saved.access_token;
  const request=read.authenticatedRequest.bind(read);
  read.authenticatedRequest=(path,init)=>request(path,init,{retry:false});
  // Keep speculative identity read-only. Only the normal session gate can adopt it.
  const identity=verifyEarly?read.authenticatedRequest('/auth/v1/user',{method:'GET'}).catch(()=>null):null;
  // The Planner always loads open rows and history on first render.
  // Start the shorter read now, and let takeOpening validate it before display.
  const preview=previewOpen?read.listOpenTasks().catch(()=>null):null;
  opening={identity,preview,user:saved.user.id,token:saved.access_token,range:from+'/'+to,
   tasks:read.getTasks().catch(error=>isCap(error)?{capError:error}:null), calendar:readCalendar(read,from,to).catch(()=>null)};
 }
 async function takeOpening(key,range){
  const first=opening;
  if(!first)return null;
  const pending=first[key];
  first[key]=null;
  if(!first.tasks&&!first.calendar)opening=null;
  const matches=()=>owner&&first.user===owner&&client.session()?.access_token===first.token;
  if(!pending||!matches()||(range&&first.range!==range))return null;
  const result=await pending;
  return matches()?result:null;
 }
 const login=()=>{sessionStorage.setItem(KEY,'1');client.requestGoogleLogin(location.origin+ROOT+'index.html');};
 async function session(){
  if(!client.session()?.access_token)return false;
  try {
   const first=opening;
   let u;
   if(first?.identity){
    const pending=first.identity;
    first.identity=null;
    const verified=await pending;
    const current=client.session();
    if(current?.access_token!==first.token||current?.user?.id!==first.user){
     opening=null;
     return false;
    }
    if(verified?.id===first.user&&Number(current.expires_at)>Date.now()/1000+90){
     client.saveSession({...current,user:verified});
     u=verified;
    }
   }
   if(!u)u=await client.getUser();
   owner=u?.id||'';
   if(!owner)opening=null;
   return !!owner;
  } catch(error) {
   opening=null;
   // A rejected refresh may clear the saved session; a transient outage does not.
   if((error?.status===400||error?.status===401)&&!client.session()?.access_token)return false;
   throw error;
  }
 }
 async function tasks(onCore,onOpen,allowPartial=false){
  const links=client.listTaskContextLinks().then(x=>Array.isArray(x)?x:null).catch(()=>null);
  const schedules=client.listSchedules().then(x=>Array.isArray(x?.schedules)&&!x.hasMore&&!x.partial?x:null).catch(()=>null);
  // Cold start only: publish a verified open-task preview before years of completed
  // history finish paging. Never treat it as a full read or a mutation receipt.
  let fullSettled=false;
  const openingOwner=owner;
  const sameOwner=()=>Boolean(openingOwner&&owner===openingOwner&&client.session()?.user?.id===openingOwner);
  const preview=(typeof onOpen==='function'||(allowPartial&&capped()))&&sameOwner()
   ?(opening?.preview
      ?takeOpening('preview').then(rows=>rows??client.listOpenTasks())
      :client.listOpenTasks()).then(rows=>{
      if(!fullSettled&&sameOwner()&&typeof onOpen==='function')onOpen(taskRows(rows.filter(t=>!t.done),[],{}));
      return rows;
    }):null;
  // A speculative preview must not leak an unhandled rejection.
  preview?.catch(()=>{});
  try{
   let rows,partial=false;
   try{
    if(allowPartial&&capped())throw Object.assign(new Error('历史读取超过上限'),{code:'TASK_LIST_TRUNCATED'});
    const primed=await takeOpening('tasks');
    if(primed?.capError)throw primed.capError;
    rows=primed??await client.getTasks();
    historyCap=null;
   }catch(error){
    if(!allowPartial||!isCap(error)||!sameOwner())throw error;
    if(!capped())historyCap={owner:openingOwner,until:Date.now()+300000};
    rows=await (preview??client.listOpenTasks());
    partial=true;
   }
   if(allowPartial&&!sameOwner())throw new Error('账号已变化，请重新登录核对。');
   fullSettled=true;
   if(!partial&&typeof onCore==='function')onCore(taskRows(rows,[],{}));
   const [relation,placement]=await Promise.all([links,schedules]);
   if(allowPartial&&!sameOwner())throw new Error('账号已变化，请重新登录核对。');
   const result=taskRows(partial?rows.filter(t=>!t.done):rows,relation||[],placement||{});
   Object.defineProperty(result,'readCompleteness',{value:{links:relation!==null,schedules:placement!==null}});
   if(partial)Object.defineProperty(result,'historyPartial',{value:true});
   return result;
  }finally{fullSettled=true}
 }

 // A return to the active task list needs fresh open records and their
 // metadata, not a scan of years of completed history. This read never
 // verifies mutations or changes the full-history cap state.
 async function openTasks(){
  const account=tokenScope();
  if(!account)throw new Error('账号尚未核实，请重新登录核对。');
  const [rows,relation,placement]=await Promise.all([
   client.listOpenTasks(),
   client.listTaskContextLinks().then(x=>Array.isArray(x)?x:null).catch(()=>null),
   client.listSchedules().then(x=>Array.isArray(x?.schedules)&&!x.hasMore&&!x.partial?x:null).catch(()=>null)
  ]);
  if(tokenScope()!==account)throw new Error('账号已变化，请重新登录核对。');
  const result=taskRows(rows.filter(t=>!t.done),relation||[],placement||{});
  Object.defineProperties(result,{readCompleteness:{value:{links:relation!==null,schedules:placement!==null}},historyPartial:{value:true},historyDeferred:{value:true}});
  return result;
 }

 function taskRows(rows,links,schedules){
  const star=readStars(owner);
  const schedule=new Map((schedules.schedules||[]).map(s=>[s.google_task_id,s]));
  const goalsByTask=new Map(links.slice().reverse().map(l=>[l.google_task_id,l.goal_plan_id]));
  return rows.filter(t=>t.status!=='cancelled').map(t=>{
   const parsed=splitFollowUpNote(t.notes), meta=schedule.get(t.id);
   const completedAt=t.done&&(t.completedAt||t.completed_at)||'';
   return {
   id:t.id,title:t.title,note:parsed.previous?parsed.note:(t.notes||''),previous:parsed.previous,
   followUpOf:meta?.follow_up_of||parsed.previous?.id,completedAt,completedDate:completedAt&&Number.isFinite(Date.parse(completedAt))?shanghaiTime(completedAt).slice(0,10):'',
   date:date(t.dueDate||t.date),scheduledDate:date(schedule.get(t.id)?.scheduled_date),
   time:schedule.get(t.id)?.scheduled_start?.slice(0,5)||t.time,projection:schedule.get(t.id)?.calendar_event_id||'',
   done:t.done,star:Object.hasOwn(star,t.id)?star[t.id]:t.priority==='high',goal:goalsByTask.get(t.id)||undefined
  }});
 }
 // Store only the unresolved operation identity in this tab across the normal
 // OAuth redirect. Never persist task text, credentials, or replay a write.
 function rememberCompletion(check){
  if(!owner||!check?.id||typeof check.done!=='boolean')return;
  try{sessionStorage.setItem(COMPLETION_KEY+owner,JSON.stringify({id:check.id,done:check.done,date:date(check.date)}))}catch{}
 }
 function pendingCompletion(){
  if(!owner)return null;
  try{const value=JSON.parse(sessionStorage.getItem(COMPLETION_KEY+owner)||'null');return value&&typeof value.id==='string'&&value.id&&typeof value.done==='boolean'?{id:value.id,done:value.done,date:date(value.date)}:null}catch{return null}
 }
 function forgetCompletion(){if(owner)try{sessionStorage.removeItem(COMPLETION_KEY+owner)}catch{}}
 function rememberLink(check){
  if(!owner||!check?.id||!check?.goalId)return;
  try{sessionStorage.setItem(LINK_KEY+owner,JSON.stringify({id:check.id,goalId:check.goalId}))}catch{}
 }
 function pendingLink(){
  if(!owner)return null;
  try{const value=JSON.parse(sessionStorage.getItem(LINK_KEY+owner)||'null');return value&&typeof value.id==='string'&&value.id&&typeof value.goalId==='string'&&value.goalId?{id:value.id,goalId:value.goalId}:null}catch{return null}
 }
 function forgetLink(){if(owner)try{sessionStorage.removeItem(LINK_KEY+owner)}catch{}}
 // Exact owner-authorized task + association reads. No all-history scan.
 async function readExactTask(id){
  if(!tokenScope()||!id)throw new Error('原任务未核实。');
  const currentOwner=owner;
  const query=new URLSearchParams({action:'get',task_id:id});
  try{
   const r=await client.tasksRequest('GET',null,'?'+query);
   if(tokenScope()!==currentOwner||r?.success!==true||r.task?.id!==id||!['open','completed'].includes(r.task.status))throw new Error('原任务身份或状态未核实。');
   const meta=r.task.schedule?[{...r.task.schedule,google_task_id:id}]:[];
   const [row]=taskRows([fromDatabaseTask(r.task)],[],{schedules:meta});
   if(!row)throw new Error('原任务未核实。');
   return row;
  }catch(e){
   if(tokenScope()===currentOwner&&e?.status===404&&e?.code==='TASK_NOT_FOUND')return null;
   throw e;
  }
 }
 async function readExactLink(id){
  const currentOwner=tokenScope();
  if(!currentOwner||!id)throw new Error('原任务未核实。');
  const query=new URLSearchParams({google_task_id:'eq.'+id,select:'google_task_id,goal_plan_id',limit:'2'});
  const rows=await client.authenticatedRequest('/rest/v1/task_context_links?'+query,{method:'GET'});
  if(tokenScope()!==currentOwner||!Array.isArray(rows)||rows.length>1||rows.some(r=>r.google_task_id!==id))throw new Error('目标关联尚未核实。');
  return rows[0]||null;
 }
 async function verifyLink(id){
  const [task,link]=await Promise.all([readExactTask(id),readExactLink(id)]);
  return {task:task?{...task,goal:link?.goal_plan_id||undefined}:null,linkedGoal:link?.goal_plan_id||null};
 }
 async function retryGoalLink(id,goalId){
  if(!owner||!id||!goalId)throw new Error('原任务或目标未核实。');
  const [checked,availableGoals]=await Promise.all([verifyLink(id),goals()]);
  if(!checked.task||!availableGoals.some(g=>g.id===goalId&&!['Completed','Archived'].includes(g.status)))throw new Error('原任务或目标未核实。');
  if(checked.linkedGoal===goalId)return checked.task;
  if(checked.linkedGoal)throw new Error('原任务已有其他关联，不能覆盖。');
  const u=await client.getUser();if(u?.id!==owner)throw new Error('账号已变化，请重新登录核对。');
  await client.authenticatedRequest('/rest/v1/task_context_links?on_conflict=owner_id%2Cgoogle_task_id&select=*',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=representation'},body:JSON.stringify({google_task_id:id,goal_plan_id:goalId})},{retry:false});
  const confirmed=await verifyLink(id);
  if(!confirmed.task||confirmed.linkedGoal!==goalId)throw new Error('目标关联尚未确认，未覆盖其他关联。');
  return confirmed.task;
 }
 async function historyPage(cursor=''){
  const currentOwner=tokenScope();
  if(!currentOwner)throw new Error('账号未核实。');
  if(typeof cursor!=='string'||cursor.length>2048)throw new Error('历史游标无效。');
  const q=new URLSearchParams({resource:'completed_history',cursor});
  const r=await client.tasksRequest('GET',null,'?'+q);
  if(tokenScope()===currentOwner&&r?.historyWindow!==true&&Array.isArray(r?.tasks))throw new Error('历史接口尚未提供分页能力，请刷新后重试；已读记录保留。');
  if(tokenScope()!==currentOwner||r?.historyWindow!==true||!Array.isArray(r.tasks)||r.tasks.length>500||
     !r.tasks.every(t=>t.id&&t.status==='completed')||!Number.isInteger(r.scanned)||r.scanned<r.tasks.length||r.scanned>500||
     !(r.nextCursor===null||typeof r.nextCursor==='string'&&r.nextCursor.length>0&&r.nextCursor.length<=2048&&r.nextCursor!==cursor))throw new Error('历史分页未核实。');
  const unique=[...new Map(r.tasks.map(t=>[t.id,t])).values()];
  return {rows:taskRows(unique.map(fromDatabaseTask),[],{}),nextCursor:r.nextCursor,scanned:r.scanned};
 }
 async function calendar(from,to){
  return await takeOpening('calendar',from+'/'+to)??readCalendar(client,from,to);
 }
 async function readCalendar(source,from,to){
  const result=await source.listCalendarEvents({dateFrom:from,dateTo:to,limit:100});
  return {items:(result.events||[]).filter(e=>e.status!=='cancelled').map(e=>{
   const days=[];
   for(let t=Date.parse(from+'T00:00:00Z'),end=Date.parse(to+'T00:00:00Z');t<=end;t+=86400000){
    const d=new Date(t).toISOString().slice(0,10);
    if(eventOnDay(e,d))days.push(d);
   }
   return {id:e.id,title:e.summary||'未命名日程',days,time:e.start?.date?'全天':shanghaiTime(e.start?.dateTime).slice(11),length:e.start?.date?'':shanghaiTime(e.end?.dateTime).slice(11),projected:!!e.personal_os_projection};
  }),partial:!!result.hasMore};
 }
 async function saveTask(t){
  if(t.id){
   const changes=taskChanges(t);
   if(Object.hasOwn(changes,'notes')&&t.previous)changes.notes=notesWithPrevious(changes.notes,t.previous);
   if(Object.keys(changes).length&&t.mutationKey){
    const result=await client.updateTask(t.id,changes,{idempotencyKey:t.mutationKey,fullResponse:true});
    const confirmed=verifiedTaskEdit(result,t.id,changes);
    const fields={};
    if(Object.hasOwn(changes,'title'))fields.title=confirmed.title;
    if(Object.hasOwn(changes,'notes'))fields.note=splitFollowUpNote(confirmed.notes).note;
    if(Object.hasOwn(changes,'due'))Object.assign(fields,{date:date(confirmed.dueDate||confirmed.due||confirmed.date),scheduledDate:date(confirmed.schedule?.scheduled_date||confirmed.requested_date),time:confirmed.schedule?.scheduled_start?.slice(0,5)||confirmed.requested_time||undefined,projection:confirmed.calendar_event_id||''});
    return {linked:true,confirmedEdit:fields};
   }
   if(Object.keys(changes).length)await client.updateTask(t.id,changes);
   return {linked:true};
  }
  if(t.previous&&!validFollowUpDate(t.date))throw new Error('请选定跟进日期再保存。');
  const data={title:normalizeTitle(t.title),notes:notesWithPrevious(t.note,t.previous),dueDate:t.date||null,source:'manual',originalIntent:t.title,idempotency_key:t.mutationKey};
  if(t.previous)Object.assign(data,{task_type:'follow_up',follow_up_of:t.previous.id,requested_date:t.date});
  if(t.mutationKey){
   const receipt=await client.createTask(data,{fullResponse:true});
   const confirmedCreate=verifiedTaskCreate(receipt,data);
   if(t.previous&&(confirmedCreate===t.previous.id||splitFollowUpNote(receipt.task.notes).previous?.id!==t.previous.id))throw new Error('跟进待办身份尚未核实。');
   let linked=true;
   if(t.goal){try{await retryGoalLink(confirmedCreate,t.goal)}catch{linked=false}}
   return {linked,confirmedCreate};
  }
  const added=await client.createTask(data);
  if(t.previous&&(!added?.id||added.id===t.previous.id||date(added.dueDate||added.date)!==t.date||splitFollowUpNote(added.notes).previous?.id!==t.previous.id)){
   throw new Error('跟进待办尚未核实，请刷新查看；不要重复创建。');
  }
  if(t.goal){try{await retryGoalLink(added.id,t.goal)}catch{return {linked:false}}}
  return {linked:true,confirmedCreate:added.id};
 }
 async function goals(){
  return (await client.listGoals()).filter(g=>g.type==='LongTermItem'&&g.original_input===GOAL_MARK&&g.status!=='Dropped').map(goalView);
 }
 async function saveGoal(g,body){
  const hasPeriod=typeof g.period==='string'&&(!g.id||g.period!==g.originalPeriod);
  const data={title:g.title,description:g.next,horizon:g.scope,...(hasPeriod?goalPeriodPatch(g.period):{})};
  const changed=typeof body==='string';
  const status=g.id&&typeof g.done==='boolean'&&g.done!==(g.status==='Completed')?(g.done?'Completed':'Active'):null;
  const changes=status?{...data,status}:data;
  const payload=changed?{...changes,notes:body}:changes;
  const saved=g.id
   ? await client.updateGoal(g.id,payload)
   : await client.createGoal({...payload,status:'Thinking',type:'LongTermItem',category:'Personal',original_input:GOAL_MARK});
  if(changed&&saved.notes!==body)throw new Error('未能确认正文已保存，请核对后重试。');
  if(hasPeriod&&storedGoalPeriod(saved)!==g.period)throw new Error('未能确认目标归属，请刷新核对。');
  if(status&&saved.status!==status)throw new Error('未能确认目标状态，请刷新核对。');
  return goalView(saved);
 }
 async function changeGoalArchive(id,archived){
  if(!id)throw new Error('目标不存在');
  // Reversible removal: the existing owner-only PATCH preserves task context links.
  const current=(await client.listGoals()).find(g=>g.id===id&&g.type==='LongTermItem'&&g.original_input===GOAL_MARK);
  if(!current||current.status==='Dropped')throw new Error('目标不存在或不允许修改');
  const status=archived?'Archived':'Active';
  if((archived&&current.status==='Archived')||(!archived&&current.status==='Active'))return goalView(current);
  if(!archived&&current.status!=='Archived')throw new Error('仅可恢复已删除目标');
  const saved=await client.updateGoal(id,{status,archived_at:archived?new Date().toISOString():null});
  if(saved.id!==id||saved.status!==status)throw new Error('目标状态尚未确认，请刷新核对。');
  return goalView(saved);
 }
 function star(id,on){
  const stored=readStars(owner);
  stored[id]=on;localStorage.setItem('personal-os-planner-stars-v1:'+owner,JSON.stringify(stored));
 }
 return {prime,session,account:()=>owner,login,tasks,openTasks,calendar,saveTask,goals,saveGoal,changeGoalArchive,rememberCompletion,pendingCompletion,forgetCompletion,rememberLink,pendingLink,forgetLink,retryGoalLink,readExactTask,verifyLink,historyPage,complete:(id,on)=>on?client.completeTask(id,true,{fullResponse:true}):client.reopenTask(id,{fullResponse:true}),star};
}
