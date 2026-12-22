'use client';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {Goal} from './GoalBoard';
import {orderPinnedGoals,toggleGoalPin} from './goal-pin.mjs';
import {OTHER_GOALS,goalWindow,periodLabel} from '../public/goal-periods.mjs';
import WeatherCard from './WeatherCard';
import DailyRoutine from './DailyRoutine';
import {ROUTINE_IMPORT_KEY,readShortReminderImport} from './daily-routine.mjs';
import MonthNotes from './MonthNotes';
import {lunarDayInfo,specialDayLabels} from './calendar-days.mjs';
import {completionFields,orderCompletedTasks} from './completed-task-order.mjs';
import {taskOverdueLabel} from './task-overdue.mjs';
import {TASK_TITLE_LIMIT,normalizeTitle,titleLength,splitTitleOverflow,taskChanges,canSaveTitle} from '../public/task-editor-core.mjs';

import {snapshotPrevious,validFollowUpDate,type Previous} from '../public/follow-up-core.mjs';

type View='calendar'|'tasks'|'goals';
type IconName='today'|'inbox'|'plans'|'runs'|'logo'|'star'|'plus'|'check'|'calendar'|'more'|'play'|'close'|'clock'|'reset'|'chevron'|'voice'|'edit'|'channel'|'pin';
const drawings:Record<IconName,React.ReactNode> = {
 pin:<><path d="M15 4l5 5-2.5 1-3 3-.5 4-7-7 4-.5 3-3L15 4Z"/><path d="m10.5 13.5-5 5"/></>,
 channel:<><circle cx="5" cy="12" r="2.5"/><circle cx="18.5" cy="5.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/><path d="m7.3 11 8.9-4.5m-8.9 6.5 8.9 4.5"/></>,
 star:<path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z"/>,
 logo:<><path d="M12 2 22 12 12 22 2 12Z"/><path d="M12 7v10M7 12h10"/></>,
 today:<><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M8 12h8m-4-4v8"/></>,
 inbox:<><path d="M4 9 7 4h10l3 5v10H4Z"/><path d="M4 11h5l1 3h4l1-3h5"/></>,
 plans:<><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></>,
 runs:<path d="M2.5 12h4l3-7 4.5 14 3-7h5"/>,
 plus:<path d="M12 5v14M5 12h14"/>,
 check:<path d="m5 12 4 4L19 6"/>,
 calendar:<><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4m8-4v4M4 10h16"/></>,
 more:<><circle cx="6" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="18" cy="12" r="1"/></>,
 play:<path d="m9 5 11 7-11 7Z"/>,
 close:<path d="m6 6 12 12M18 6 6 18"/>,
 clock:<><circle cx="12" cy="12" r="8.5"/><path d="M12 7v5l3 2"/></>,
 reset:<path d="M5 9a8 8 0 1 1-.2 6M5 4v5h5"/>,
 chevron:<path d="m9 5 7 7-7 7"/>,
 voice:<><rect x="9" y="3" width="6" height="12" rx="3"/><path d="M5 11v1a7 7 0 0 0 14 0v-1m-7 8v3m-3 0h6"/></>,
 edit:<path d="m5 15-1 5 5-1L20 8l-4-4Zm9-9 4 4"/>,
};
function Icon({name,size=21}:{name:IconName,size?:number}) {return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{drawings[name]}</svg>}
type Task={id:string,title:string,note:string,date:string,time?:string,scheduledDate?:string,projection?:string,originalTitle?:string,originalNote?:string,originalDate?:string,mutationKey?:string,star?:boolean,done?:boolean,goal?:string,followUpOf?:string,previous?:Previous|null,completedAt?:string,completedDate?:string};
type Entry={id:string,title:string,days:string[],time:string,length:string,projected:boolean};
type CalendarResult={items:Entry[],partial:boolean};
type CalendarCache={tick:number,returnedAt:number,data?:CalendarResult,pending?:Promise<CalendarResult>};
function byDay<T>(items:T[],days:(item:T)=>string[]){
 const m=new Map<string,T[]>();
 for(const item of items)for(const d of days(item)){if(!m.has(d))m.set(d,[]);m.get(d)!.push(item)}
 return m;
}
type Bridge={prime?(from:string,to:string):void;session():Promise<boolean>;account():string;login():void;tasks(onCore?:(rows:Task[])=>void):Promise<Task[]>;calendar(from:string,to:string):Promise<{items:Entry[],partial:boolean}>;saveTask(t:Task):Promise<{linked:boolean,confirmedEdit?:Partial<Task>,confirmedCreate?:string}>;goals():Promise<Goal[]>;saveGoal(g:Goal,body?:string):Promise<Goal>;complete(id:string,on:boolean):Promise<unknown>;star(id:string,on:boolean):void};
const ROOT='/personal-todo-list/planner/';
const shanghaiDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
const todayISO=()=>shanghaiDay.format(new Date());
// Limit the first paint; every pending task remains available via Show more.
const TASK_PAGE_SIZE=12;
const TASK_MORE_SIZE=40;
const nav:{id:View,label:string,icon:IconName}[]=[{id:'calendar',label:'日历',icon:'calendar'},{id:'tasks',label:'任务',icon:'today'},{id:'goals',label:'长期目标',icon:'plans'}];
const pad=(i:number)=>String(i).padStart(2,'0');
const ymd=(d:Date)=>[d.getUTCFullYear(),pad(d.getUTCMonth()+1),pad(d.getUTCDate())].join('-');
const dayFormatter=new Intl.DateTimeFormat('zh-CN',{month:'long',day:'numeric',weekday:'short',timeZone:'UTC'});
const fmt=(d:string)=>dayFormatter.format(new Date(d+'T12:00:00Z'));
const plus=(d:string,n:number)=>ymd(new Date(Date.parse(d+'T00:00:00Z')+86400000*n));
const monthLabel=(d:string)=>Number(d.slice(0,4))+' 年 '+Number(d.slice(5,7))+' 月';
const blankGoal=(period:string=OTHER_GOALS):Goal=>({id:'',title:'',scope:'long',next:'',period});
const goalDraftChanged=(g:Goal)=>g.title!==(g.originalTitle??'')||(g.note??'')!==(g.originalNote??'')||g.next!==(g.originalNext??'')||Boolean(g.originalPeriod&&g.period!==g.originalPeriod)||Boolean(typeof g.done==='boolean'&&g.done!==(g.status==='Completed'));
const editTask=(t:Task):Task=>({...t,originalTitle:t.title,originalNote:t.note,originalDate:t.date});
const blankTask=(date:string):Task=>({id:'',title:'',note:'',date,mutationKey:'planner:'+globalThis.crypto.randomUUID()});
export default function Page(){
 const [tasks,setTasks]=useState<Task[]>([]),[goals,setGoals]=useState<Goal[]>([]),[calendarView,setCalendarView]=useState<{key:string,items:Entry[]}>({key:'',items:[]}),[view,setView]=useState<View>('calendar');
 const [today,setToday]=useState(todayISO),[month,setMonth]=useState(()=>todayISO().slice(0,7)),[day,setDay]=useState(todayISO),[span,setSpan]=useState<'week'|'month'>('month');
 const [filter,setFilter]=useState<'all'|'star'|'done'|'unscheduled'>('all'),[task,setTask]=useState<Task|null>(null),[goal,setGoal]=useState<Goal|null>(null),[event,setEvent]=useState<Entry|null>(null),[toast,setToast]=useState('');
 const [status,setStatus]=useState<'checking'|'login'|'ready'|'error'>('checking'),[refreshTick,setRefreshTick]=useState(0),[taskState,setTaskState]=useState(''),[calState,setCalState]=useState(''),[goalState,setGoalState]=useState('正在读取备忘…'),[busy,setBusy]=useState(false),[fault,setFault]=useState(''),[discard,setDiscard]=useState(false),[composing,setComposing]=useState(false);
 const [mounted,setMounted]=useState(false);
 const [tasksDate,setTasksDate]=useState(''),[todaySpecialEvents,setTodaySpecialEvents]=useState<{date:string,titles:string[]}>({date:'',titles:[]});
 const [visibleTaskCount,setVisibleTaskCount]=useState(TASK_PAGE_SIZE);
 const [taskReadTick,setTaskReadTick]=useState(0),[goalReadTick,setGoalReadTick]=useState(0);
 const [justDone,setJustDone]=useState<Task|null>(null);
 const [pendingToggle,setPendingToggle]=useState<{id:string,done:boolean}|null>(null);
 const [newSave,setNewSave]=useState<{draft:Task,status:'sending'|'retry',error?:string}|null>(null);
 const [editSave,setEditSave]=useState<{draft:Task,status:'sending'|'retry',error?:string}|null>(null);
 const [followUpSave,setFollowUpSave]=useState<{draft:Task,status:'sending'|'retry',error?:string}|null>(null);
 useEffect(()=>{
  setMounted(true);
  if('serviceWorker' in navigator)void navigator.serviceWorker.register('/personal-todo-list/sw.js',{updateViaCache:'none'}).catch(()=>{});
  const url=new URL(window.location.href);
  const legacyChannelAnchor=url.hash==='#channels';
  if(legacyChannelAnchor)url.hash='';
  if(url.searchParams.get('login')==='retry'){
   setFault('Google 授权没有完成，请重新登录。');
   url.searchParams.delete('login');
   window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
  }else if(legacyChannelAnchor){
   window.history.replaceState(window.history.state,'',url.pathname+url.search);
  }
 },[]);
 const [agendaOpen,setAgendaOpen]=useState(false);
 const textEditorOpen=!!(task||goal);
 const windows=useMemo(()=>goalWindow(today),[today]);
 const titleRef=useRef<HTMLTextAreaElement>(null),dlg=useRef<HTMLDialogElement>(null),bridge=useRef<Bridge|null>(null),goalRead=useRef({at:0,refresh:-1,write:-1}),reconcile=useRef<ReturnType<typeof setTimeout>|null>(null),operation=useRef(false),reading=useRef(false),hasTasks=useRef(false),ticket=useRef(0),calendarCache=useRef(new Map<string,CalendarCache>()),lastAutoRefresh=useRef(0);
 const [pinnedGoalId,setPinnedGoalId]=useState('');
 const goalAccount=status==='ready'?bridge.current?.account()||'':'';
 const goalPinKey=goalAccount?'personal-os-goal-pin-v1:'+goalAccount:'';
 useEffect(()=>{
  if(!goalPinKey){setPinnedGoalId('');return;}
  try{setPinnedGoalId(localStorage.getItem(goalPinKey)||'')}catch{setPinnedGoalId('')}
 },[goalPinKey]);
 const orderedGoals=useMemo(()=>orderPinnedGoals(goals,pinnedGoalId),[goals,pinnedGoalId]);
 function pinGoal(g:Goal){
  if(!goalPinKey)return;
  const next=toggleGoalPin(pinnedGoalId,g.id);
  try{
   if(next)localStorage.setItem(goalPinKey,next);else localStorage.removeItem(goalPinKey);
   setPinnedGoalId(next);setToast(next?'已置顶':'已取消置顶');
  }catch{setToast('此浏览器不能保存置顶。')}
 }
 function requestRefresh(){if(!operation.current){if(reconcile.current){clearTimeout(reconcile.current);reconcile.current=null}setRefreshTick(n=>n+1)}}
 useEffect(()=>()=>{if(reconcile.current)clearTimeout(reconcile.current)},[]);
 function reconnect(){bridge.current?.login()}
 useEffect(()=>{
  if(status!=='ready')return;
  const refresh=()=>{const now=todayISO();setToday(now);if(document.visibilityState==='visible'&&!dlg.current?.open&&!operation.current&&Date.now()-lastAutoRefresh.current>=15000){lastAutoRefresh.current=Date.now();requestRefresh()}};
  window.addEventListener('focus',refresh);window.addEventListener('online',refresh);document.addEventListener('visibilitychange',refresh);
  const clock=setInterval(()=>setToday(todayISO()),30000);
  return()=>{clearInterval(clock);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[status]);
 function errText(e:unknown){return e instanceof Error?e.message:'暂时无法连接，请重试。'}
 function authError(e:unknown){return (e as {status?:number})?.status===401||['GOOGLE_REAUTH_REQUIRED','GOOGLE_TASKS_NOT_CONNECTED'].includes((e as {code?:string})?.code||'')}
 useEffect(()=>{
  if(status!=='ready'||!bridge.current)return;
  const c=bridge.current;
  let valid=true;const epoch=++ticket.current;reading.current=true;setTaskState('正在读取任务…');
  void c.tasks(hasTasks.current?undefined:rows=>{
   if(valid&&ticket.current===epoch){setTasks(rows);hasTasks.current=true;setTaskState('任务已载入，正在同步排程…')}
  }).then(rows=>{if(valid&&ticket.current===epoch){setTasks(rows);hasTasks.current=true;setTaskState('任务已同步')}}).catch(e=>{
   if(!valid||ticket.current!==epoch)return;
   setTaskState((hasTasks.current?'显示上次同步结果，':'')+'任务未能读取：'+errText(e));
   if(authError(e)&&!hasTasks.current){setFault(errText(e));setStatus('login')}
  }).finally(()=>{if(ticket.current===epoch)reading.current=false});
  return()=>{valid=false};
 },[status,refreshTick,taskReadTick]);
 useEffect(()=>{
  if(status!=='ready'||!bridge.current)return;
  if(goalRead.current.refresh===refreshTick&&goalRead.current.write===goalReadTick&&Date.now()-goalRead.current.at<60000)return;
  let valid=true;setGoalState('正在读取备忘…');
  void bridge.current.goals().then(rows=>{if(valid){goalRead.current={at:Date.now(),refresh:refreshTick,write:goalReadTick};setGoals(rows);setGoalState('')}}).catch(e=>{if(valid)setGoalState('暂未读取到目标备忘：'+errText(e))});
  return()=>{valid=false};
 },[status,refreshTick,goalReadTick]);
 useEffect(()=>{if(!toast)return;const tm=setTimeout(()=>setToast(''),2300);return()=>clearTimeout(tm)},[toast]);
 useLayoutEffect(()=>{const d=dlg.current;if(!d)return;const open=Boolean(task||goal||event||agendaOpen);if(open&&!d.open)d.showModal();else if(!open&&d.open)d.close()},[task,goal,event,agendaOpen]);
 useEffect(()=>{
  const d=dlg.current,vv=window.visualViewport;if(!textEditorOpen||!d||!vv)return;
  const size=()=>{d.style.setProperty('--task-vv-height',vv.height+'px');d.style.setProperty('--task-vv-top',vv.offsetTop+'px');};
  size();vv.addEventListener('resize',size);vv.addEventListener('scroll',size);
  return()=>{vv.removeEventListener('resize',size);vv.removeEventListener('scroll',size);d.style.removeProperty('--task-vv-height');d.style.removeProperty('--task-vv-top');};
 },[textEditorOpen]);
 useEffect(()=>{const e=titleRef.current;if(!e)return;e.style.height='auto';e.style.height=e.scrollHeight+2+'px'},[task?.title]);

 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(status==='ready'&&!task&&!goal&&!event)setTask(blankTask(view==='calendar'?day:view==='tasks'?tasksDate:''))}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[view,day,tasksDate,task,goal,event,status]);
 const tasksByCalendarDay=useMemo(()=>byDay(tasks.filter(t=>!t.done),t=>[t.scheduledDate||t.date]),[tasks]);
 const eventsByCalendarDay=useMemo(()=>byDay(calendarView.items.filter(e=>!e.projected),e=>e.days),[calendarView.items]);
 const predecessor=useMemo(()=>task&&tasks.find(t=>t.id===(task.followUpOf||task.previous?.id)),[task?.followUpOf,task?.previous?.id,tasks]);
 const previousNote=predecessor?predecessor.note:(task?.previous?.note||'');
 const sequels=useMemo(()=>task?.id?tasks.filter(t=>t.followUpOf===task.id).sort((a,b)=>(a.date||'9999').localeCompare(b.date||'9999')):[],[task?.id,tasks]);
 const draftingFollowUp=Boolean(task&&!task.id&&task.previous);
 const dateStart=month+'-01';
 const mondayShift=(d:string)=>(new Date(d+'T00:00:00Z').getUTCDay()+6)%7;
 const gridStart=span==='month'?plus(dateStart,-mondayShift(dateStart)):plus(day,-mondayShift(day));
 const nextMonth=ymd(new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),1))).slice(0,7);
 const monthLength=Number(plus(nextMonth+'-01',-1).slice(-2));
 const count=span==='month'?Math.ceil((mondayShift(dateStart)+monthLength)/7)*7:7;
 const dates=useMemo(()=>Array.from({length:count},(_,i)=>{const date=plus(gridStart,i);return {date,label:fmt(date),info:lunarDayInfo(date)}}),[count,gridStart]);
 const from=plus(dateStart,-mondayShift(dateStart));
 const to=plus(from,Math.ceil((mondayShift(dateStart)+monthLength)/7)*7-1);
 const initialRange=useRef({from,to});
 useEffect(()=>{
  try{const params=new URLSearchParams(window.location.hash.slice(1));if(params.size===1&&params.has('pos-reminders')){const titles=readShortReminderImport(params.get('pos-reminders'));if(titles){window.sessionStorage.setItem(ROUTINE_IMPORT_KEY,JSON.stringify(titles));window.history.replaceState(null,'',window.location.pathname+window.location.search)}}}catch{}
 },[]);
 useEffect(()=>{
  let valid=true;
  const load=async()=>{
   const configReady=async()=>{
    for(let attempt=0;attempt<20;attempt++){
     if((window as Window & {TASK_SYNC_CONFIG?:unknown}).TASK_SYNC_CONFIG)return;
     await new Promise(r=>setTimeout(r,120));
    }
   };
   const [mod]=await Promise.all([import(/* webpackIgnore: true */ ROOT+'cloud-bridge.mjs'),configReady()]);
   if(!valid)return;
   bridge.current=mod.createPlannerBridge();
   bridge.current!.prime?.(initialRange.current.from,initialRange.current.to);
   const ok=await bridge.current!.session();
   if(valid){lastAutoRefresh.current=Date.now();setStatus(ok?'ready':'login')}
  };
  void load().catch((e:unknown)=>{if(valid){setFault(errText(e));setStatus('error')}});
  return()=>{valid=false};
 },[]);
 const range=from+'/'+to;
 const calendarUnloaded=calendarView.key!==range;
 const canSeeLayout=mounted&&(status==='checking'||status==='ready');
 const dateEvents=useMemo(()=>calendarView.key===range?[...(eventsByCalendarDay.get(day)||[])].sort((a,b)=>a.time.localeCompare(b.time)):[],[calendarView.key,range,day,eventsByCalendarDay]);
 useEffect(()=>{
  if(status!=='ready'||!bridge.current)return;
  const c=bridge.current,cache=calendarCache.current;
  let valid=true;
  let entry=cache.get(range);
  const show=(r:CalendarResult)=>{if(valid){setCalendarView({key:range,items:r.items});const current=todayISO();if(from<=current&&current<=to)setTodaySpecialEvents({date:current,titles:r.items.filter(e=>!e.projected&&e.days.includes(current)).map(e=>e.title)});setCalState(r.partial?'日程读取达到上限，部分缺失':'Google Calendar 已同步')}};
  if(entry?.data&&entry.tick===refreshTick&&Date.now()-entry.returnedAt<60000){show(entry.data);return}
  if(entry?.data)setCalendarView({key:range,items:entry.data.items});
  if(!entry?.pending||entry.tick!==refreshTick){
   const fresh:CalendarCache={tick:refreshTick,returnedAt:0,data:entry?.data};
   fresh.pending=c.calendar(from,to).then(data=>{fresh.data=data;fresh.returnedAt=Date.now();return data}).finally(()=>{fresh.pending=undefined});
   cache.delete(range);cache.set(range,fresh);entry=fresh;
   if(cache.size>6)cache.delete(cache.keys().next().value!);
  }
  setCalState(entry.data?'正在更新日历…':'正在读取日历…');
  void entry.pending!.then(show).catch(e=>{if(valid)setCalState((entry!.data?'显示上次同步结果，':'')+'日历未能读取：'+errText(e))});
  return()=>{valid=false};
 },[status,from,to,range,refreshTick]);
 const specialLabels=useMemo(()=>specialDayLabels(today,[...(todaySpecialEvents.date===today?todaySpecialEvents.titles:[]),...tasks.filter(t=>(t.scheduledDate||t.date)===today).map(t=>t.title)]),[today,todaySpecialEvents,tasks]);
 const showingCompleted=!tasksDate&&filter==='done';
 const filteredTasks=useMemo(()=>{
  if(tasksDate)return tasks.filter(t=>(t.scheduledDate||t.date)===tasksDate);
  if(showingCompleted)return orderCompletedTasks(tasks);
  return tasks.filter(t=>!t.done&&(filter==='star'?t.star:filter==='unscheduled'?!t.date:true))
   .sort((a,b)=>a.date===b.date?0:!a.date?1:!b.date?-1:a.date<b.date?-1:1);
 },[tasks,filter,tasksDate,showingCompleted]);
 const taskGroups=useMemo(()=>byDay(filteredTasks.slice(0,visibleTaskCount),t=>[showingCompleted?t.completedDate||'':tasksDate||t.date]),[filteredTasks,visibleTaskCount,tasksDate,showingCompleted]);
 const groups=useMemo(()=>Array.from(taskGroups.keys()),[taskGroups]);
 const familyNotes=useMemo(()=>status==='ready'?[...(calendarView.key===range?calendarView.items.filter(e=>!e.projected).map(e=>({title:e.title,dates:e.days})):[]),...tasks.map(t=>({title:t.title,dates:[t.scheduledDate||t.date]}))]:[],[status,range,calendarView,tasks]);
 const todayLunar=useMemo(()=>lunarDayInfo(today),[today]);
 const selectedLunar=useMemo(()=>lunarDayInfo(tasksDate),[tasksDate]);
 const titles={calendar:mounted?(specialLabels[0]||fmt(today)):'日历',tasks:'任务清单',goals:'目标手账'};
 const desc={calendar:'同一张日历，看清日程和到期任务。',tasks:'照着日期往下看，知道这周和接下来一个月要做什么。',goals:''};
 function close(){setTask(null);setGoal(null);setEvent(null);setAgendaOpen(false);setFault('');setDiscard(false);setComposing(false)}
 function requestClose(){if(operation.current)return;if((goal&&goalDraftChanged(goal))||task&&(task.id?Object.keys(taskChanges(task)).length>0:!!(task.title.trim()||task.note.trim()||(task.previous&&task.date)))){setDiscard(true);return}close()}
 function moveOverflow(){if(!task)return;const {head,tail}=splitTitleOverflow(task.title);if(!tail)return;setTask({...task,title:head,note:task.note?task.note+'\n\n'+tail:tail});setFault('');setToast('多出的文字已移到备注，保存前可以再检查。')}

 const scrollPane=useRef<HTMLElement>(null);
 function switchView(v:View){if(view===v)return;if(task||goal||event||agendaOpen)close();setView(v);if(scrollPane.current)scrollPane.current.scrollTop=0;if(window.scrollY!==0)window.scrollTo({top:0,behavior:'instant'})}
 async function operate(action:(c:Bridge)=>Promise<string>,closeAfter=true,onFailure?:(message:string)=>void,readAfter:'task'|'goal'|'local'='task'){
  const c=bridge.current;if(!c||operation.current||status!=='ready')return;
  operation.current=true;setBusy(true);setFault('');
  const restartRead=readAfter!=='goal'&&reading.current;
  const queuedRead=readAfter!=='goal'&&reconcile.current!==null;
  if(readAfter!=='goal'){++ticket.current;reading.current=false;if(reconcile.current){clearTimeout(reconcile.current);reconcile.current=null}}
  let committed=false;
  try{const message=await action(c);committed=true;if(closeAfter)close();setToast(message);if(readAfter==='goal')setGoalReadTick(n=>n+1)}
  catch(e){if(onFailure)onFailure(errText(e));else{setFault(errText(e));setToast('未完成：'+errText(e));if(authError(e))setStatus('login')}}
  finally{
   operation.current=false;setBusy(false);
   if(restartRead||queuedRead||(committed&&readAfter==='task')){reconcile.current=setTimeout(()=>{reconcile.current=null;setTaskReadTick(n=>n+1)},400)}
  }
 }
 function showVerifiedCreate(t:Task,id:string,linked:boolean){
  // A successful readback, not an optimistic placeholder. Keep richer metadata if the row already exists.
  setTasks(rows=>rows.some(row=>row.id===id)?rows:[{id,title:t.title,note:t.note,date:t.date,done:false,followUpOf:t.followUpOf,previous:t.previous,goal:linked?t.goal:undefined},...rows]);
 }
 function nextTask(t:Task){
  if(followUpSave){setToast('先处理上一条跟进的保存结果。');return}
  try{const previous=snapshotPrevious(t);close();setTask({...blankTask(''),previous,followUpOf:t.id});if(t.id===justDone?.id)setJustDone(null)}
  catch(e){setToast(errText(e))}
 }
 function saveFollowUp(draft:Task){
  if(operation.current||status!=='ready')return;
  close();
  setFollowUpSave({draft,status:'sending'});
  void operate(async c=>{
   const r=await c.saveTask(draft);
   if(!r.linked||!r.confirmedCreate)throw new Error('任务已写入，但关联尚未确认。');
   showVerifiedCreate(draft,r.confirmedCreate,r.linked);
   setFollowUpSave(null);
   return '下一步已安排，原任务保持不变';
  },false,error=>setFollowUpSave({draft,status:'retry',error}));
 }
 function saveExistingEdit(draft:Task){
  if(operation.current||status!=='ready')return;
  const input={...draft,mutationKey:draft.mutationKey||'planner-edit:'+globalThis.crypto.randomUUID()};
  close();setEditSave({draft:input,status:'sending'});
  void operate(async c=>{
   const result=await c.saveTask(input);
   if(!result.confirmedEdit)throw new Error('任务修改的保存结果尚未确认。');
   setTasks(rows=>rows.map(row=>row.id===input.id?{...row,...result.confirmedEdit}:row));
   setJustDone(row=>row?.id===input.id?{...row,...result.confirmedEdit}:row);
   setEditSave(null);return '任务修改已保存';
  },false,error=>setEditSave({draft:input,status:'retry',error}),Object.hasOwn(taskChanges(input),'due')?'task':'local');
 }
 function saveNewTask(draft:Task){
  if(operation.current||status!=='ready')return;
  const input={...draft,mutationKey:draft.mutationKey||'planner:'+globalThis.crypto.randomUUID()};
  close();setNewSave({draft:input,status:'sending'});
  void operate(async c=>{
   const result=await c.saveTask(input);
   if(!result.confirmedCreate)throw new Error('新任务的保存结果尚未确认。');
   showVerifiedCreate(input,result.confirmedCreate,result.linked);
   setNewSave(null);return result.linked?'新任务已保存':'任务已保存，但未关联到长期目标。请勿重复新建。';
  },false,error=>setNewSave({draft:input,status:'retry',error}));
 }
 function saveTask(e:React.FormEvent){
  e.preventDefault();if(!task||composing)return;
  if(!canSaveTitle(task)){setFault('任务名称最多 500 字。可以把超出部分移到备注，文字不会丢。');titleRef.current?.focus();return}
  if(draftingFollowUp&&!validFollowUpDate(task.date)){setFault('先选跟进日期。');return}
  const t={...task,title:normalizeTitle(task.title)};
  if(draftingFollowUp){saveFollowUp(t);return}
  if(t.id){
   const changes=Object.keys(taskChanges(t));
   if(!changes.length){close();return}
   if(editSave){setFault('请先处理前一次任务修改的保存结果。');return}
   saveExistingEdit(t);return
  }
  if(newSave){setFault('上一条新任务的结果还未确认，请先重试原请求。');return}
  saveNewTask(t);
 }
 function saveGoal(e:React.FormEvent){
  e.preventDefault();if(!goal?.title.trim())return;
  const g={...goal,title:goal.title.trim()};
  const body=(g.note??'')!==(g.originalNote??'')?(g.note??''):undefined;
  void operate(async c=>{
   const saved=await c.saveGoal(g,body);
   setGoals(rows=>g.id?rows.map(row=>row.id===g.id?saved:row):[saved,...rows.filter(row=>row.id!==saved.id)]);
   return '目标已保存';
  },true,undefined,'goal');
 }

 function step(g:Goal){const old=tasks.find(t=>t.goal===g.id&&!t.done);close();setTask(old?editTask(old):{...blankTask(''),title:g.next,goal:g.id})}
 function toggle(t:Task,key:'star'|'done'){
  if(key==='star'){try{bridge.current?.star(t.id,!t.star);setTasks(a=>a.map(x=>x.id===t.id?{...x,star:!x.star}:x));setToast(t.star?'已取消本机星标':'已添加本机星标')}catch(e){setToast(errText(e))}}
  else if(!operation.current&&status==='ready'){
   const done=!t.done;
   setPendingToggle({id:t.id,done});
   void operate(async c=>{
    try {
     const r=await c.complete(t.id,done) as {success?:boolean,partial?:boolean,receipt?:{task_save_status?:string},projection?:{success?:boolean,sync_required?:boolean},task?:{id?:string,status?:string,completedAt?:string,completed_at?:string}};
     if(!r?.task||r.task.id!==t.id||r.task.status!==(done?'completed':'open')||r.receipt?.task_save_status!=='verified'){
      throw new Error('任务状态尚未确认，请刷新核对。');
     }
     const partial=r.partial===true||r.success===false||r.projection?.success===false||r.projection?.sync_required===true;
     if(!partial&&r.success!==true)throw new Error('任务状态尚未确认，请刷新核对。');
     const completed=done?completionFields(r.task.completedAt??r.task.completed_at):{};
     const completion={completedAt:completed.completedAt,completedDate:completed.completedDate};
     setTasks(rows=>rows.map(row=>row.id===t.id?{...row,done,...completion}:row));
     if(done&&!partial)setJustDone({...t,done,...completion});else if(justDone?.id===t.id)setJustDone(null);
     return partial?(done?'任务已完成，日历待同步':'任务已恢复，日历待同步'):(done?'已在 Google Tasks 标记完成':'已恢复待办');
    } finally {setPendingToggle(null)}
   },false);
  }
 }
 function selectDate(d:string){setDay(d);setMonth(d.slice(0,7))}
 function openTasksDate(d:string){selectDate(d);setTasksDate(d);setVisibleTaskCount(TASK_PAGE_SIZE);switchView('tasks')}
 function move(n:number){if(span==='week'){selectDate(plus(day,n*7));return}const d=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5))-1+n,1));selectDate(ymd(d))}
 const rowToggle=useRef(toggle);
 useLayoutEffect(()=>{rowToggle.current=toggle});
 function taskRow(t:Task){const pending=pendingToggle?.id===t.id?pendingToggle:null;const visibleDone=pending?.done??Boolean(t.done);const overdue=taskOverdueLabel(t.date||t.scheduledDate||'',today,Boolean(t.done));return <div className="task new-task" key={t.id}><button disabled={busy||!!pending} className={'task-check '+(visibleDone?'checked':'')+(pending?' pending-check':'')} aria-label={(t.done?'恢复：':'完成：')+t.title} aria-busy={!!pending} onClick={()=>rowToggle.current(t,'done')}>{visibleDone&&<Icon name="check" size={14}/>}</button><button className="task-link" disabled={editSave?.draft.id===t.id} onClick={()=>setTask(editTask(t))}><strong>{t.title}</strong>{overdue&&<small className="task-overdue"><Icon name="clock" size={13}/>{overdue}</small>}{editSave?.draft.id===t.id&&<small className="follow-up-tag">{editSave.status==='sending'?'正在保存修改…':'修改待确认'}</small>}{pending&&<small role="status" className="follow-up-tag">{pending.done?'正在确认完成…':'正在恢复待办…'}</small>}{t.followUpOf&&<small className="follow-up-tag">跟进待办</small>}{t.note&&<span>{t.note}</span>}</button><button className={'icon-button star '+(t.star?'starred':'')} aria-label={(t.star?'取消星标：':'加星标：')+t.title} aria-pressed={!!t.star} onClick={()=>rowToggle.current(t,'star')}><Icon name="star" size={20}/></button></div>}
 const visibleRows=useMemo(()=>groups.map(d=><div key={d} className="date-group"><h2>{d===today?(showingCompleted?'今天完成':'今天'):d?fmt(d):showingCompleted?'完成时间未记录':'未定日期'}{d===today&&<small>北京时间</small>}</h2>{taskGroups.get(d)?.map(taskRow)}</div>),[groups,taskGroups,today,showingCompleted,busy,pendingToggle,editSave]);
 return <div className={'shell view-'+view}><aside className="rail">
  <div className="brand"><div className="mark live-mark"><img src={ROOT+'paper-motif-v1.png'} alt="" width={44} height={44}/></div><div><strong>Personal OS</strong><small>个人规划工作台</small></div></div>
  <div className="nav-label">规划空间</div><nav aria-label="主导航">{nav.map(s=><button key={s.id} className={view===s.id?'selected':''} onClick={()=>switchView(s.id)} aria-current={view===s.id?'page':undefined}><Icon name={s.icon}/><span>{s.label}</span></button>)}</nav>
  <button className="rail-add" disabled={status!=='ready'} onClick={()=>setTask(blankTask(view==='calendar'?day:view==='tasks'?tasksDate:''))}><Icon name="plus" size={19}/> 记一件事 <kbd>⌘ K</kbd></button>
  <div className="rail-bottom"><div className="sandbox"><i/>个人规划空间</div><p>Google Calendar · Google Tasks</p></div>
 </aside><div className="workspace">
  <header className="top"><div className="crumb"><span>Personal OS</span><Icon name="chevron" size={14}/><strong>{nav.find(s=>s.id===view)?.label}</strong></div><div className="top-actions"><span className="preview-tag live-badge"><i/>{status==='ready'?'已登录':'私人工作台'}</span><button className="primary" disabled={status!=='ready'} onClick={()=>view==='goals'?setGoal(blankGoal(windows.months[1])):setTask(blankTask(view==='calendar'?day:view==='tasks'?tasksDate:''))}><Icon name="plus" size={18}/> {view==='goals'?'写个目标':'记一件事'}</button></div></header>
  <main className="planner-main" ref={scrollPane}>
  {view==='calendar'?<section className="today-card" aria-label="今天">
   <header className="today-card-head">
    <div><p className="today-year">{mounted?monthLabel(today):'今天'}</p><h1>{mounted?fmt(today):'日历'}</h1>
    {mounted&&<p className="today-lunar">{[todayLunar.lunar?'农历'+todayLunar.lunar:'',todayLunar.term,...specialLabels.filter(s=>s!==todayLunar.term)].filter(Boolean).join(' · ')}</p>}</div>
    {canSeeLayout&&<WeatherCard/>}
   </header>
   {status==='ready'&&bridge.current?.account()&&<DailyRoutine key={bridge.current.account()} account={bridge.current.account()} date={today}/>}
  </section>:<div className="heading planner-heading live-heading"><div><div className="eyebrow"><i aria-hidden="true"/> {view==='tasks'?'和时间做朋友':'给长远留一页'}</div><h1>{titles[view]}</h1><p>{desc[view]}</p></div><div className="hero-art"><svg className="header-logo" viewBox="0 0 100 100" aria-hidden="true"><path fill="#fff1d5" d="M50 8a42 42 0 0 0-38 36Q35 36 50 50Zm0 42L92 38A42 42 0 0 1 50 92ZM8 52A42 42 0 0 0 40 92Q35 69 50 50Z"/><circle cx="77" cy="22" r="8" fill="#ffc14c"/></svg></div></div>}

  {!mounted&&<div className="calendar-layout entry-preview" aria-busy="true">
   <section className="calendar-card" aria-label="日历准备中">
    <div className="calendar-toolbar"><div><span className="cal-kicker">规划视图</span><h2>日历</h2></div></div>
    <div className="calendar-grid weekday" aria-hidden="true">{['一','二','三','四','五','六','日'].map(d=><span key={d}>周{d}</span>)}</div>
    <div className="calendar-grid dates entry-placeholders" aria-hidden="true">{Array.from({length:35},(_,i)=><span key={i}/>)}</div>
   </section>

  </div>}
  {(status==='login'||status==='error')&&<section className="auth-card"><h2>{status==='error'?'暂未连接到工作台':'登录后查看你的日历和任务'}</h2><p>{fault||(status==='login'?'请使用原有的 Google 账号。':'先检查网络，再试一次。')}</p>{status==='login'?<button className="primary" onClick={reconnect}>使用原有 Google 登录</button>:<button className="primary" onClick={()=>window.location.reload()}>重试连接</button>}</section>}
  {status==='ready'&&<div className="sync-strip" data-settled={taskState==='任务已同步'&&calState==='Google Calendar 已同步'} role="status"><span>{taskState}</span>{view==='calendar'&&<span>{calState}</span>}<button className="textbtn" disabled={busy} onClick={requestRefresh}>刷新</button></div>}
  {newSave&&<div className="follow-up-nudge write-feedback" role={newSave.status==='sending'?'status':'alert'}><div><strong>{newSave.status==='sending'?'正在保存新任务…':newSave.error}</strong><span>{newSave.draft.title}{newSave.draft.date?' · '+newSave.draft.date:''}</span></div>{newSave.status==='retry'&&<button className="subtle" disabled={busy||status!=='ready'} onClick={()=>saveNewTask(newSave.draft)}>重试原新建</button>}</div>}
  {editSave&&<div className="follow-up-nudge write-feedback" role={editSave.status==='sending'?'status':'alert'}><div><strong>{editSave.status==='sending'?'正在保存任务修改…':editSave.error}</strong><span>{editSave.draft.title}</span></div>{editSave.status==='retry'&&<button className="subtle" disabled={busy||status!=='ready'} onClick={()=>saveExistingEdit(editSave.draft)}>重试原修改</button>}</div>}
  {followUpSave&&<div className="follow-up-nudge write-feedback" role={followUpSave.status==='sending'?'status':'alert'}><div><strong>{followUpSave.status==='sending'?'正在保存跟进待办…':'保存结果尚未确认'}</strong><span>{followUpSave.status==='sending'?'可以继续查看页面，确认后会提示。':followUpSave.error+'。本页保留了原内容，请勿重新新建。'}</span></div>{followUpSave.status==='retry'&&<button className="subtle" disabled={busy||status!=='ready'} onClick={()=>saveFollowUp(followUpSave.draft)}>重试这条跟进</button>}</div>}
  {status==='ready'&&justDone&&view==='tasks'&&<div className="follow-up-nudge" role="status"><div><strong>已完成</strong><span>{justDone.title}</span></div><button className="subtle" onClick={()=>nextTask(tasks.find(t=>t.id===justDone.id&&t.done)||justDone)}>安排下一步</button><button className="icon-button" aria-label="关闭完成提示" onClick={()=>setJustDone(null)}><Icon name="close" size={18}/></button></div>}
  {canSeeLayout&&<div className="calendar-layout" hidden={view!=='calendar'}>
   <section className="calendar-card" aria-label="日历">
    <div className="calendar-toolbar"><div><span className="cal-kicker">规划视图</span><h2>{monthLabel(month)}</h2></div><div className="calendar-controls"><div className="segments" aria-label="日历视图"><button aria-pressed={span==='month'} onClick={()=>setSpan('month')}>月</button><button aria-pressed={span==='week'} onClick={()=>setSpan('week')}>周</button></div><button className="icon-button prev" aria-label="上一段" onClick={()=>move(-1)}><Icon name="chevron" size={19}/></button><button className="icon-button" aria-label="下一段" onClick={()=>move(1)}><Icon name="chevron" size={19}/></button></div></div>
    <div className="calendar-grid weekday">{['一','二','三','四','五','六','日'].map(d=><span key={d}>周{d}</span>)}</div>
    <div className={'calendar-grid dates '+(span==='week'?'week-only':'')}>{dates.map(({date:d,label,info})=>{const e=calendarView.key===range?eventsByCalendarDay.get(d)||[]:[],t=tasksByCalendarDay.get(d)||[];return <button key={d} aria-label={label+(info.lunar?'，农历'+info.lunar:'')+(info.term?'，'+info.term:'')+(calendarUnloaded||!hasTasks.current?'':', '+e.length+' 个日程，'+t.length+' 个任务')} aria-pressed={day===d} onClick={()=>openTasksDate(d)} className={(d.slice(0,7)===month?'':'outside ')+(d===today?'anchor':'')}><span className="date-number">{Number(d.slice(-2))}</span>{info.short&&<span aria-hidden="true" className={'date-lunar'+(info.term?' solar-term':'')}>{info.short}</span>}<span className="date-tags">{e.length>0&&<i className="e-dot" title="有日程"/>}{t.length>0&&<i className="t-dot" title="有任务"/>}</span></button>})}</div>
    <div className="legend"><span><i className="e-dot"/>日历日程</span><span><i className="t-dot"/>到期任务</span></div>

   </section>
   <MonthNotes month={month} today={today} family={familyNotes}/>
  </div>}
  {canSeeLayout&&view==='tasks'&&<div className="task-area">
   {tasksDate&&<div className="task-date-context"><strong>{fmt(tasksDate)}的任务</strong>{selectedLunar.lunar&&<span className="task-lunar-date">农历{selectedLunar.lunar}{selectedLunar.term?' · '+selectedLunar.term:''}</span>}<button type="button" className="textbtn" onClick={()=>{setTasksDate('');setVisibleTaskCount(TASK_PAGE_SIZE)}}>返回常用筛选</button>{dateEvents.length>0&&<button type="button" className="textbtn" aria-haspopup="dialog" onClick={()=>setAgendaOpen(true)}>日程 {dateEvents.length} 项</button>}</div>}
   <div className="task-filters" aria-label="任务筛选">{([['all','全部待办'],['star','星标'],['unscheduled','未定日期'],['done','已完成']] as const).map(([k,l])=><button key={k} aria-pressed={!tasksDate&&filter===k} onClick={()=>{if(tasksDate||filter!==k){setTasksDate('');setVisibleTaskCount(TASK_PAGE_SIZE);setFilter(k)}}}>{l}</button>)}</div>
   <section className="list-panel chrono" aria-label="按日期排列的任务">
    {groups.length?visibleRows:<div className="empty"><Icon name="today" size={25}/><strong>{!hasTasks.current?(taskState.includes('未能')?'暂未读到任务':'正在同步任务…'):'这里还没有任务'}</strong>{hasTasks.current&&<span>{tasksDate?'这一天还没有任务。':'新记录随时能放进来。'}</span>}</div>}
    {filteredTasks.length>visibleTaskCount&&<button className="textbtn task-show-more" onClick={()=>setVisibleTaskCount(n=>n+TASK_MORE_SIZE)}>显示更多任务（剩 {filteredTasks.length-visibleTaskCount} 条）</button>}
   </section></div>}
  {status==='ready'&&view==='goals'&&<div className="plan-grid goal-grid">
   {goalState&&<p className="goal-status" role="status">{goalState}</p>}
   {!goalState&&!goals.length&&<div className="plan-card empty-goals"><span className="mini mint"><Icon name="plans"/></span><h2>目标备忘留给你填写</h2><button className="primary" onClick={()=>setGoal(blankGoal(windows.months[1]))}>写下第一个目标</button></div>}
   {orderedGoals.map(g=><article className={'plan-card goal-card'+(g.id===pinnedGoalId?' goal-card-pinned':'')} key={g.id}>
    <div className="goal-meta"><span className="mini mint"><Icon name="plans"/></span><span className="goal-meta-label">{g.period?.startsWith('month:')?periodLabel(g.period):({short:'短期',medium:'中期',long:'长期'} as Record<string,string>)[g.scope]||'长期'}</span>
    {g.id===pinnedGoalId&&<span className="goal-pin-label">置顶</span>}
    <div className="goal-card-actions"><button type="button" className="icon-button goal-pin" aria-pressed={g.id===pinnedGoalId} title={g.id===pinnedGoalId?'取消置顶':'置顶'} aria-label={(g.id===pinnedGoalId?'取消置顶：':'置顶：')+g.title} onClick={()=>pinGoal(g)}><Icon name="pin" size={19}/></button><button type="button" className="icon-button" onClick={()=>setGoal({...g,originalNote:g.note??'',originalTitle:g.title,originalNext:g.next,originalPeriod:g.period,done:g.status==='Completed'})} aria-label={'编辑目标：'+g.title}><Icon name="edit" size={18}/></button></div></div>
    <h2>{g.title}</h2>{g.note?.trim()&&<p className="goal-note">{g.note}</p>}
    {g.next&&g.status!=='Completed'&&<div className="next-step"><span>想做的下一步</span><p>{g.next}</p><button onClick={()=>step(g)}>{tasks.some(t=>t.goal===g.id&&!t.done)?'打开关联任务':'把这一步加入任务'}<Icon name="chevron" size={16}/></button></div>}
   </article>)}
  </div>}

  <footer><span>Personal OS</span><span>·</span><span>北京时间 · 星标保存在当前设备</span></footer>
  </main></div>
 <dialog ref={dlg} className={textEditorOpen?'task-editor':undefined} onCancel={e=>{e.preventDefault();requestClose()}} onClick={e=>{if(e.target===dlg.current&&!task)requestClose()}} aria-labelledby="dialog-title"><div className="dialog-inner"><button className="icon-button dismiss" aria-label="关闭" disabled={busy} onClick={requestClose}><Icon name="close"/></button>
 {task?<form onSubmit={saveTask} className="task-editor-form"><span className="eyebrow">TASK</span><h2 id="dialog-title">{task.id?'任务详情':draftingFollowUp?'安排下一步':'记一件事'}</h2>
 {(predecessor||task.previous)&&<section className="task-lineage" aria-label="上一步"><span className="cal-kicker">上一步</span><strong>{predecessor?.title||task.previous?.title}</strong><small>{predecessor?(predecessor.done?('已完成'+(predecessor.completedDate?' · '+predecessor.completedDate:'')):'原任务待办'):(task.previous?.status+' · 保存时记录')}</small>{previousNote&&<p>{previousNote}</p>}{task.id&&!predecessor&&task.previous&&<small>暂时打不开原任务，以上为安排跟进时保留的记录。</small>}{predecessor&&task.id&&<button className="textbtn" type="button" disabled={busy} onClick={()=>{if(Object.keys(taskChanges(task)).length){setFault('请先保存当前改动，再打开上一步。');return}setDiscard(false);setFault('');setTask(editTask(predecessor))}}>查看原任务 <Icon name="chevron" size={14}/></button>}</section>}
 <div className="form-fields"><div className="title-editor"><label htmlFor="task-title">{draftingFollowUp?'下一步做什么':'任务名称'}</label><textarea id="task-title" ref={titleRef} rows={3} required aria-describedby="task-title-hint" aria-invalid={titleLength(task.title)>TASK_TITLE_LIMIT&&!canSaveTitle(task)} value={task.title} readOnly={busy} onCompositionStart={()=>setComposing(true)} onCompositionEnd={()=>setComposing(false)} onChange={e=>{setTask({...task,title:e.target.value});setFault('')}} placeholder={draftingFollowUp?'例如：联系对方确认反馈，约定下次会议':'写下一件要做的事'}/>
 <div className="title-hint"><span id="task-title-hint">{titleLength(task.title)>TASK_TITLE_LIMIT?(canSaveTitle(task)?'原有长标题已保留。修改标题时最多 500 字。':'超过 500 字，超出部分可以移到备注。'):'名称最多 500 字，较长的说明可放备注。'}</span><span className={titleLength(task.title)>TASK_TITLE_LIMIT&&!canSaveTitle(task)?'count-over':''}>{titleLength(task.title)} / {TASK_TITLE_LIMIT}</span></div>
 {titleLength(task.title)>TASK_TITLE_LIMIT&&<button className="subtle overflow-note" type="button" onClick={moveOverflow} disabled={busy||composing}>把超出的文字移到备注</button>}</div>
 <label>{draftingFollowUp||task.followUpOf?'跟进日期':'日期（可留空）'}<input type="date" value={task.date} required={draftingFollowUp} readOnly={busy} onChange={e=>setTask({...task,date:e.target.value})}/></label>
 {draftingFollowUp&&<button type="button" className="subtle follow-up-shortcut" disabled={busy} onClick={()=>setTask({...task,date:plus(today,7)})}>一周后</button>}
 <label>备注<textarea value={task.note} readOnly={busy} onChange={e=>setTask({...task,note:e.target.value})} placeholder="还有什么想记的？"/></label></div>
 {task.id&&<section className="task-lineage" aria-label="下一步安排"><span className="cal-kicker">下一步</span>{sequels.map(next=><button key={next.id} type="button" className="follow-up-linked" disabled={busy} onClick={()=>{if(Object.keys(taskChanges(task)).length){setFault('请先保存当前改动，再打开下一步。');return}setDiscard(false);setFault('');setTask(editTask(next))}}><strong>{next.title}</strong><small>{next.date||'未定日期'} · {next.done?'已完成':'待跟进'}</small><Icon name="chevron" size={16}/></button>)}<button type="button" className="subtle" disabled={busy} onClick={()=>{if(Object.keys(taskChanges(task)).length){setFault('请先保存当前改动，再安排下一步。');return}nextTask(task)}}><Icon name="plus" size={16}/> 安排下一步</button></section>}
 {fault&&<p className="form-fault"  role="alert">{fault}</p>}
 <div className="task-editor-actions">{discard?<div className="discard-box" role="alert"><strong>改动还没保存。</strong><div><button type="button" className="subtle" onClick={()=>setDiscard(false)}>继续编辑</button><button type="button" className="subtle" onClick={close}>放弃改动</button></div></div>:<button className="primary wide" disabled={busy||composing||!canSaveTitle(task)} type="submit">{busy?'正在保存…':draftingFollowUp?'保存跟进待办':'保存任务'}</button>}</div></form>:
 goal?<form className="task-editor-form" onSubmit={saveGoal}><span className="eyebrow">目标手账 · {periodLabel(goal.period)}</span>
 <h2 id="dialog-title">{goal.id?'编辑目标':'写个目标'}</h2>
 <div className="form-fields">
  <label>目标名称<input required value={goal.title} onChange={e=>setGoal({...goal,title:e.target.value})} maxLength={100} readOnly={busy} placeholder="最想达成什么？"/></label>
  <label>目标归属<select disabled={busy} value={goal.period} onChange={e=>setGoal({...goal,period:e.target.value})}>
   {!([...windows.months,OTHER_GOALS].includes(goal.period))&&<option value={goal.period}>{periodLabel(goal.period)}（原归属）</option>}
   <optgroup label="月度目标">{windows.months.map(p=><option key={p} value={p}>{periodLabel(p)}</option>)}</optgroup>
   <option value={OTHER_GOALS}>其他目标（不限时间）</option>
  </select></label>
  {goal.id&&goal.period.startsWith('month:')&&<label className="goal-completion-toggle"><input type="checkbox" checked={goal.done===true} disabled={busy} onChange={e=>setGoal({...goal,done:e.target.checked})}/> 已完成</label>}
 <label>目标正文<textarea id="goal-body" rows={3} value={goal.note??''} readOnly={busy} onChange={e=>setGoal({...goal,note:e.target.value})} placeholder="写下做到什么样算达成（可留空）。"/></label>
  <label>想做的下一步（可留空）<input value={goal.next} onChange={e=>setGoal({...goal,next:e.target.value})} maxLength={120} readOnly={busy}/></label>
 </div>{fault&&<p className="form-fault" role="alert">{fault}</p>}
 <div className="task-editor-actions">{discard?<div className="discard-box" role="alert"><strong>改动还没保存。</strong><div><button type="button" className="subtle" onClick={()=>setDiscard(false)}>继续编辑</button><button type="button" className="subtle" onClick={close}>放弃改动</button></div></div>:<button type="submit" className="primary wide" disabled={busy||!goal.title.trim()}>{busy?'正在保存…':'保存目标'}</button>}</div></form>:

 event?<><span className="eyebrow">Google 日历 · 只读示例</span><h2 id="dialog-title">{event.title}</h2><p>{fmt(day)}，{event.time}{event.length?'–'+event.length:''}</p><p>这条日程来自 Google Calendar，不需要另建待办。</p><button className="subtle" onClick={agendaOpen?()=>setEvent(null):close}>{agendaOpen?'返回日程':'知道了'}</button></>:
 agendaOpen?<><h2 id="dialog-title">{fmt(day)}的日程</h2><div className="calendar-events-list">{dateEvents.length?dateEvents.map(e=><button className="day-event" key={e.id} onClick={()=>setEvent(e)}><time>{e.time}{e.length?'–'+e.length:''}</time><strong>{e.title}</strong><span className="origin">Google 日历</span></button>):<p className="no-line">{calendarUnloaded?(calState.includes('未能')?'暂未读到日程。':'正在同步日程…'):'没有日程。'}</p>}</div></>:
 null}
 </div></dialog>{toast&&<div className="toast" role="status"><Icon name="check" size={18}/>{toast}</div>}</div>
}
