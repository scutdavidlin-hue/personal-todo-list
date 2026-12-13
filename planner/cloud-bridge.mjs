import { TaskCloudClient } from '../src/cloud-client.js';
import { eventOnDay, shanghaiTime } from '../src/calendar-view.js';
import {taskChanges,normalizeTitle} from './task-editor-core.mjs';

const ROOT='/personal-todo-list/';
const KEY='personal-os-planner-return-v1';
const GOAL_MARK='personal-os-planner-goal-v1';
function requireConfig(){
 const client=new TaskCloudClient(window.TASK_SYNC_CONFIG||{});
 if(!client.isConfigured())throw Object.assign(new Error('正式连接配置未加载'),{code:'CONFIG'});
 return client;
}
const date=x=>/^\d{4}-\d{2}-\d{2}/.exec(String(x||''))?.[0]||'';
function goalView(g){
 return {id:g.id,title:g.title,scope:g.horizon,note:g.notes||'',next:g.description||''};
}
function readStars(id){
 try{return JSON.parse(localStorage.getItem('personal-os-planner-stars-v1:'+id)||'{}')}catch{return {}}
}
export function createPlannerBridge(){
 const client=requireConfig();
 let owner='';
 const login=()=>{sessionStorage.setItem(KEY,'1');client.requestGoogleLogin(location.origin+ROOT+'index.html');};
 async function session(){
  if(!client.session()?.access_token)return false;
  const u=await client.getUser();
  owner=u?.id||'';
  return !!owner;
 }
 async function tasks(){
  const [rows, links, schedules] = await Promise.all([client.getTasks(),client.listTaskContextLinks().catch(()=>[]),client.listSchedules().catch(()=>({}))]);
  const star=readStars(owner);
  const schedule=new Map((schedules.schedules||[]).map(s=>[s.google_task_id,s]));
  return rows.filter(t=>t.status!=='cancelled').map(t=>({
   id:t.id,title:t.title,note:t.notes||'',date:date(t.dueDate||t.date),scheduledDate:date(schedule.get(t.id)?.scheduled_date),
   time:schedule.get(t.id)?.scheduled_start?.slice(0,5)||t.time,projection:schedule.get(t.id)?.calendar_event_id||'',
   done:t.done,star:Object.hasOwn(star,t.id)?star[t.id]:t.priority==='high',goal:links.find(l=>l.google_task_id===t.id)?.goal_plan_id||undefined
  }));
 }
 async function calendar(from,to){
  const result=await client.listCalendarEvents({dateFrom:from,dateTo:to,limit:100});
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
   if(Object.keys(changes).length)await client.updateTask(t.id,changes);
   return {linked:true};
  }
  const added=await client.createTask({title:normalizeTitle(t.title),notes:t.note,dueDate:t.date||null,source:'manual',originalIntent:t.title,idempotency_key:t.mutationKey});
  if(t.goal){try{await client.linkTaskContext(added.id,t.goal)}catch{return {linked:false}}}
  return {linked:true};
 }
 async function goals(){
  return (await client.listGoals()).filter(g=>g.type==='LongTermItem'&&g.original_input===GOAL_MARK&&!['Archived','Dropped'].includes(g.status)).map(goalView);
 }
 async function saveGoal(g){
  const data={title:g.title,notes:g.note,description:g.next,horizon:g.scope};
  if(g.id)await client.updateGoal(g.id,data);
  else await client.createGoal({...data,status:'Thinking',type:'LongTermItem',category:'Personal',original_input:GOAL_MARK});
 }
 function star(id,on){
  const stored=readStars(owner);
  stored[id]=on;localStorage.setItem('personal-os-planner-stars-v1:'+owner,JSON.stringify(stored));
 }
 return {session,account:()=>owner,login,tasks,calendar,saveTask,goals,saveGoal,complete:(id,on)=>on?client.completeTask(id):client.reopenTask(id),star};
}
