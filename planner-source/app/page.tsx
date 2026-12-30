'use client';
import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import {BRIDGE_FILE} from './bridge-version';
import type {Goal} from './GoalBoard';
import {orderPinnedGoals,toggleGoalPin} from './goal-pin.mjs';
import {OTHER_GOALS,goalWindow,periodLabel} from '../public/goal-periods.mjs';
import WeatherCard from './WeatherCard';
import DailyRoutine from './DailyRoutine';
import {ROUTINE_IMPORT_KEY,readShortReminderImport} from './daily-routine.mjs';
import MonthNotes from './MonthNotes';
import {lunarDayInfo,specialDayLabels} from './calendar-days.mjs';
import {completionFields,orderCompletedTasks} from './completed-task-order.mjs';
import {readOutbox,persistOutbox,enqueueCreate,updateCreate,confirmCreate,failedCreate,nextCreate,nextRetryAt,type OutboxRow} from './create-outbox.mjs';
import {taskOverdueLabel} from './task-overdue.mjs';
import {dayFocus,dayHasUnverifiedWrite} from './day-focus.mjs';
import {indexGoalTasks,goalRelationUncertain,goalTaskSummary,goalStepKind} from './goal-task-context.mjs';
import {formatPlannerDate} from './planner-date.mjs';
import {taskQueueSummary,showTaskQueueSummary} from './task-queue-summary.mjs';
import {dateWaypoints,showDateWaypoints} from './date-waypoints.mjs';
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
function RangePaper(){return <div className="queue-tail-paper" aria-hidden="true"><svg viewBox="0 0 360 100" preserveAspectRatio="xMidYMax meet" focusable="false"><defs><linearGradient id="queue-hill" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#c7d2b5" stopOpacity=".18"/><stop offset="1" stopColor="#a7bc95" stopOpacity=".7"/></linearGradient></defs><path fill="url(#queue-hill)" d="M0 100V72l55-15 43 11 69-28 62 28 55-24 76 22v34Z"/><path fill="#879f83" fillOpacity=".27" d="M0 100V86l84-12 39 4 65-13 62 17 55-14 55 11v21Z"/><circle cx="299" cy="37" r="11" fill="#d4ab65" fillOpacity=".65"/><path d="M12 84c39-9 56-8 87-2m87-9c38-5 54 7 91 8" fill="none" stroke="#6a8a72" strokeOpacity=".38" strokeLinecap="round"/><g fill="none" stroke="#678770" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" opacity=".62"><path d="M34 91V75m0 6-7-7m7 2 6-7M322 88V75m0 6-5-6m5 1 6-6"/></g></svg></div>}
type Task={id:string,title:string,note:string,date:string,time?:string,scheduledDate?:string,projection?:string,originalTitle?:string,originalNote?:string,originalDate?:string,mutationKey?:string,star?:boolean,done?:boolean,goal?:string,followUpOf?:string,previous?:Previous|null,completedAt?:string,completedDate?:string};
type Entry={id:string,title:string,days:string[],time:string,length:string,projected:boolean};
type CalendarResult={items:Entry[],partial:boolean};
type CalendarCache={tick:number,returnedAt:number,data?:CalendarResult,pending?:Promise<CalendarResult>};
function byDay<T>(items:T[],days:(item:T)=>string[]){
 const m=new Map<string,T[]>();
 for(const item of items)for(const d of days(item)){if(!m.has(d))m.set(d,[]);m.get(d)!.push(item)}
 return m;
}
type CompletionReceipt={id:string,done:boolean,date:string};
type TaskRows=Task[] & {historyPartial?:boolean;historyDeferred?:boolean;readCompleteness?:{links:boolean,schedules:boolean}};
const OPEN_SYNCED='待办已同步，历史按需读取';
const taskReadState=(rows:TaskRows)=>rows.historyDeferred?(rows.readCompleteness?.schedules&&rows.readCompleteness?.links?OPEN_SYNCED:'待办已读取，排程或目标关联未读全'):rows.historyPartial?'历史未读全，已刷新待办':rows.readCompleteness?.schedules&&rows.readCompleteness?.links?'任务已同步':'任务已读取，排程或目标关联未读全';
type Bridge={prime?(from:string,to:string):void;session():Promise<boolean>;account():string;login():void;tasks(onCore?:(rows:Task[])=>void,onOpen?:(rows:Task[])=>void,allowPartial?:boolean):Promise<TaskRows>;openTasks?():Promise<TaskRows>;rememberCompletion(check:CompletionReceipt):void;pendingCompletion():CompletionReceipt|null;forgetCompletion():void;rememberLink(check:{id:string,goalId:string}):void;pendingLink():{id:string,goalId:string}|null;forgetLink():void;retryGoalLink(id:string,goalId:string):Promise<Task|void>;readExactTask?(id:string):Promise<Task|null>;verifyLink?(id:string):Promise<{task:Task|null,linkedGoal:string|null}>;historyPage?(cursor?:string):Promise<{rows:Task[],nextCursor:string|null,scanned:number}>;calendar(from:string,to:string):Promise<{items:Entry[],partial:boolean}>;saveTask(t:Task):Promise<{linked:boolean,confirmedEdit?:Partial<Task>,confirmedCreate?:string}>;goals():Promise<Goal[]>;saveGoal(g:Goal,body?:string):Promise<Goal>;changeGoalArchive(id:string,archived:boolean):Promise<Goal>;complete(id:string,on:boolean):Promise<unknown>;star(id:string,on:boolean):void};
const ROOT='/personal-todo-list/planner/';
const BRIDGE_MISMATCH='工作台版本尚未同步，请刷新后重试；已读记录和原请求保留。';
const supportsExactRecovery=(c:Bridge|null)=>typeof c?.readExactTask==='function'&&typeof c?.verifyLink==='function';
async function loadPlannerModule(){
 // Immutable bridge matches this build. A stale cached shell may run after
 // rollback; the stable bridge is a read-compatible fallback, with capability
 // guards before any new/recovery action.
 try{return await import(/* webpackIgnore: true */ ROOT+BRIDGE_FILE)}
 catch{return await import(/* webpackIgnore: true */ ROOT+'cloud-bridge.mjs')}
}
const shanghaiDay=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
const todayISO=()=>shanghaiDay.format(new Date());
// Limit the first paint; every pending task remains available via Show more.
const TASK_PAGE_SIZE=12;
const TASK_MORE_SIZE=40;
const nav:{id:View,label:string,icon:IconName}[]=[{id:'calendar',label:'日历',icon:'calendar'},{id:'tasks',label:'任务',icon:'today'},{id:'goals',label:'长期目标',icon:'plans'}];
const pad=(i:number)=>String(i).padStart(2,'0');
const ymd=(d:Date)=>[d.getUTCFullYear(),pad(d.getUTCMonth()+1),pad(d.getUTCDate())].join('-');
const plus=(d:string,n:number)=>ymd(new Date(Date.parse(d+'T00:00:00Z')+86400000*n));
const monthLabel=(d:string)=>Number(d.slice(0,4))+' 年 '+Number(d.slice(5,7))+' 月';
const blankGoal=(period:string=OTHER_GOALS):Goal=>({id:'',title:'',scope:'long',next:'',period});
const goalDraftChanged=(g:Goal)=>g.title!==(g.originalTitle??'')||(g.note??'')!==(g.originalNote??'')||g.next!==(g.originalNext??'')||Boolean(g.originalPeriod&&g.period!==g.originalPeriod)||Boolean(typeof g.done==='boolean'&&g.done!==(g.status==='Completed'));
const editTask=(t:Task):Task=>({...t,originalTitle:t.title,originalNote:t.note,originalDate:t.date});
const blankTask=(date:string):Task=>({id:'',title:'',note:'',date,mutationKey:'planner:'+globalThis.crypto.randomUUID()});
export default function Page(){
 const [tasks,setTasks]=useState<Task[]>([]),[goals,setGoals]=useState<Goal[]>([]),[calendarView,setCalendarView]=useState<{key:string,items:Entry[]}>({key:'',items:[]}),[view,setView]=useState<View>('calendar');
 const [today,setToday]=useState(todayISO),[month,setMonth]=useState(()=>todayISO().slice(0,7)),[day,setDay]=useState(todayISO),[span,setSpan]=useState<'week'|'month'>('month');
 const fmt=(date:string)=>formatPlannerDate(date,today);
 const [filter,setFilter]=useState<'all'|'star'|'done'|'unscheduled'>('all'),[task,setTask]=useState<Task|null>(null),[goal,setGoal]=useState<Goal|null>(null),[event,setEvent]=useState<Entry|null>(null),[toast,setToast]=useState('');
 const [status,setStatus]=useState<'checking'|'login'|'ready'|'error'>('checking'),[refreshTick,setRefreshTick]=useState(0),[taskState,setTaskState]=useState(''),[calState,setCalState]=useState(''),[goalState,setGoalState]=useState('正在读取备忘…'),[busy,setBusy]=useState(false),[fault,setFault]=useState(''),[discard,setDiscard]=useState(false),[composing,setComposing]=useState(false);
 const [bridgeNeedsUpdate,setBridgeNeedsUpdate]=useState(false);
 const [mounted,setMounted]=useState(false),[openPreviewOnly,setOpenPreviewOnly]=useState(false),[goalRemoveConfirm,setGoalRemoveConfirm]=useState(false),[goalArchiveOpen,setGoalArchiveOpen]=useState(false),[goalArchiveLimit,setGoalArchiveLimit]=useState(20);
 const [tasksDate,setTasksDate]=useState(''),[todaySpecialEvents,setTodaySpecialEvents]=useState<{date:string,titles:string[]}>({date:'',titles:[]});
 const [tasksGoalId,setTasksGoalId]=useState(''),[goalPeekId,setGoalPeekId]=useState('');
 const goalBackScroll=useRef(0);const restoreGoalScroll=useRef(false);
 const [visibleTaskCount,setVisibleTaskCount]=useState(TASK_PAGE_SIZE);
 // History browsing is a bounded display window, not a complete task dataset.
 const [historyWindow,setHistoryWindow]=useState<{rows:Task[],nextCursor:string|null,scanned:number,cursors:string[]}|null>(null);
 const [historyBusy,setHistoryBusy]=useState(false),[historyFault,setHistoryFault]=useState('');
 const historyTicket=useRef(0),historyPending=useRef(false);
 function resetHistory(){++historyTicket.current;historyPending.current=false;setHistoryWindow(null);setHistoryBusy(false);setHistoryFault('')}

 const taskCounts=useMemo(()=>({open:tasks.filter(t=>!t.done).length,today:tasks.filter(t=>!t.done&&(t.scheduledDate||t.date)===today).length,star:tasks.filter(t=>!t.done&&t.star).length,done:tasks.filter(t=>t.done).length}),[tasks,today]);
 const [taskReadTick,setTaskReadTick]=useState(0),[goalReadTick,setGoalReadTick]=useState(0);
 const [historyDeferred,setHistoryDeferred]=useState(false);const openOnlyRead=useRef(false);
 const [justDone,setJustDone]=useState<Task|null>(null);
 const [pendingToggle,setPendingToggle]=useState<{id:string,done:boolean}|null>(null);
 const [ordinarySaves,setOrdinarySaves]=useState<OutboxRow<Task>[]>([]);
 const ordinaryRef=useRef<OutboxRow<Task>[]>([]);
 const [newSave,setNewSave]=useState<{draft:Task,status:'sending'|'retry',error?:string,checked?:boolean}|null>(null);
 const [editSave,setEditSave]=useState<{draft:Task,status:'sending'|'retry',error?:string,checked?:boolean}|null>(null);
 const [completionCheck,setCompletionCheck]=useState<{id:string,title:string,done:boolean,error:string,date:string,missing?:boolean}|null>(null);
 const [linkCheck,setLinkCheck]=useState<{id:string,goalId:string,title:string,checked?:boolean}|null>(null);
 const [followUpSave,setFollowUpSave]=useState<{draft:Task,status:'sending'|'retry',error?:string,checked?:boolean}|null>(null);
 const queueSummary=useMemo(()=>taskQueueSummary(tasks,today),[tasks,today]);
 const queueSettled=(taskState==='任务已同步'||taskState===OPEN_SYNCED)&&!ordinarySaves.length&&!newSave&&!editSave&&!followUpSave&&!completionCheck&&!pendingToggle;
 const nearbyDates=useMemo(()=>dateWaypoints(tasks,tasksDate,queueSettled),[tasks,tasksDate,queueSettled]);
 const goalIndex=useMemo(()=>indexGoalTasks(tasks),[tasks]);
 const goalsById=useMemo(()=>new Map(goals.map(g=>[g.id,g])),[goals]);
 const goalSummaries=useMemo(()=>new Map(goals.map(g=>[g.id,goalTaskSummary(g.id,goalIndex,taskState,goalRelationUncertain(g.id,{tasks,newSave,editSave,followUpSave,completionCheck,pendingToggle,linkCheck}))])),[goals,goalIndex,taskState,tasks,newSave,editSave,followUpSave,completionCheck,pendingToggle,linkCheck]);
 const scopedGoal=goalsById.get(tasksGoalId),scopeSummary=goalSummaries.get(tasksGoalId);
 const scopedGoalCanAdd=Boolean(scopedGoal&&!['Completed','Archived'].includes(scopedGoal.status||'')&&scopeSummary?.settled&&!newSave&&!followUpSave&&!linkCheck);
 useLayoutEffect(()=>{
  const local=document.getElementById('local-calendar');
  const picked=local?.dataset.date;
  if(picked&&/^\d{4}-\d{2}-\d{2}$/.test(picked)){
   selectDate(picked);
   setSpan(local?.dataset.span==='week'?'week':'month');
  }
  const intent=local?.dataset.startView;
  if(local)delete local.dataset.startView;
  if(intent==='tasks'||intent==='goals')mainNav(intent);
  setMounted(true);
 },[]);
 useEffect(()=>{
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
 const ordinaryDraft=Boolean(task&&!task.id&&!task.goal&&!task.previous);
 const editorBusy=busy&&!ordinaryDraft;
 const goalPinKey=goalAccount?'personal-os-goal-pin-v1:'+goalAccount:'';
 useEffect(()=>{
  if(!goalPinKey){setPinnedGoalId('');return;}
  try{setPinnedGoalId(localStorage.getItem(goalPinKey)||'')}catch{setPinnedGoalId('')}
 },[goalPinKey]);
 const orderedGoals=useMemo(()=>orderPinnedGoals(goals.filter(g=>g.status!=='Archived'),pinnedGoalId),[goals,pinnedGoalId]);
 const archivedGoals=useMemo(()=>goals.filter(g=>g.status==='Archived'),[goals]);
 function pinGoal(g:Goal){
  if(!goalPinKey)return;
  const next=toggleGoalPin(pinnedGoalId,g.id);
  try{
   if(next)localStorage.setItem(goalPinKey,next);else localStorage.removeItem(goalPinKey);
   setPinnedGoalId(next);setToast(next?'已置顶':'已取消置顶');
  }catch{setToast('此浏览器不能保存置顶。')}
 }
 function requestRefresh(openOnly=false){if(!operation.current){openOnlyRead.current=openOnly;if(reconcile.current){clearTimeout(reconcile.current);reconcile.current=null}setRefreshTick(n=>n+1)}}
 useEffect(()=>()=>{if(reconcile.current)clearTimeout(reconcile.current)},[]);
 function reconnect(){bridge.current?.login()}
 useEffect(()=>{
  if(status!=='ready')return;
  const refresh=()=>{const now=todayISO();setToday(now);if(document.visibilityState==='visible'&&!dlg.current?.open&&!operation.current&&!reading.current&&Date.now()-lastAutoRefresh.current>=15000){lastAutoRefresh.current=Date.now();requestRefresh(view==='tasks'&&!tasksDate&&!tasksGoalId&&filter!=='done')}};
  window.addEventListener('focus',refresh);window.addEventListener('online',refresh);document.addEventListener('visibilitychange',refresh);
  const clock=setInterval(()=>setToday(todayISO()),30000);
  return()=>{clearInterval(clock);window.removeEventListener('focus',refresh);window.removeEventListener('online',refresh);document.removeEventListener('visibilitychange',refresh)};
 },[status,view,tasksDate,tasksGoalId,filter]);
 function errText(e:unknown){return e instanceof Error?e.message:'暂时无法连接，请重试。'}
 function authError(e:unknown){return (e as {status?:number})?.status===401||['GOOGLE_REAUTH_REQUIRED','GOOGLE_TASKS_NOT_CONNECTED'].includes((e as {code?:string})?.code||'')}
 useEffect(()=>{
  if(status!=='ready'||!bridge.current)return;
  const c=bridge.current;
  let valid=true;const epoch=++ticket.current;reading.current=true;resetHistory();
  const onlyOpen=openOnlyRead.current&&typeof c.openTasks==='function';const wasDeferred=historyDeferred;openOnlyRead.current=false;setHistoryDeferred(false);setTaskState(hasTasks.current?'正在后台更新任务…':'正在读取任务…');
  const pending=onlyOpen?c.openTasks!():c.tasks(hasTasks.current?undefined:rows=>{
   if(valid&&ticket.current===epoch){setTasks(rows);setOpenPreviewOnly(false);hasTasks.current=true;setTaskState('任务已载入，正在同步排程…')}
  },hasTasks.current?undefined:rows=>{
   if(valid&&ticket.current===epoch&&!hasTasks.current){setTasks(rows);setOpenPreviewOnly(true);hasTasks.current=true;setTaskState('待办已载入，正在读取历史与排程…')}
  },true);
  void pending.then(rows=>{if(valid&&ticket.current===epoch){setTasks(rows);setOpenPreviewOnly(Boolean(rows.historyPartial));hasTasks.current=true;setHistoryDeferred(Boolean(rows.historyDeferred));setTaskState(taskReadState(rows))}}).catch(e=>{
   if(!valid||ticket.current!==epoch)return;
   setTaskState((hasTasks.current?'显示上次同步结果，':'')+'任务未能读取：'+errText(e));
   if(authError(e)){setTasks([]);setOpenPreviewOnly(false);setHistoryDeferred(false);hasTasks.current=false;setFault(errText(e));setStatus('login')}else if(onlyOpen&&wasDeferred)setHistoryDeferred(true);
  }).finally(()=>{if(ticket.current===epoch)reading.current=false});
  return()=>{valid=false};
 },[status,refreshTick,taskReadTick]);
 // A user entering a scope that requires history starts the original full
 // read once. No foreground event can reset or repeat an active read.
 useEffect(()=>{
  if(status!=='ready'||!historyDeferred)return;
  if(view!=='tasks'||tasksDate||tasksGoalId||filter==='done'){
   setHistoryDeferred(false);openOnlyRead.current=false;setTaskReadTick(n=>n+1);
  }
 },[status,historyDeferred,view,tasksDate,tasksGoalId,filter]);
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
 useEffect(()=>{const e=titleRef.current;if(!e)return;e.style.height='auto';e.style.height=e.scrollHeight+2+'px'},[task?.title,goalPeekId]);

 useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(status==='ready'&&!task&&!goal&&!event)openTaskDraft()}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[view,day,tasksDate,tasksGoalId,scopedGoalCanAdd,task,goal,event,status]);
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
 const dates=useMemo(()=>Array.from({length:count},(_,i)=>{const date=plus(gridStart,i);return {date,label:fmt(date),info:lunarDayInfo(date)}}),[count,gridStart,today.slice(0,4)]);
 const from=plus(dateStart,-mondayShift(dateStart));
 const to=plus(from,Math.ceil((mondayShift(dateStart)+monthLength)/7)*7-1);
 const initialRange=useRef({from,to});
 useLayoutEffect(()=>{if(mounted)initialRange.current={from,to}},[mounted,from,to]);
 useEffect(()=>{
  try{const params=new URLSearchParams(window.location.hash.slice(1));if(params.size===1&&params.has('pos-reminders')){const titles=readShortReminderImport(params.get('pos-reminders'));if(titles){window.sessionStorage.setItem(ROUTINE_IMPORT_KEY,JSON.stringify(titles));window.history.replaceState(null,'',window.location.pathname+window.location.search)}}}catch{}
 },[]);
 useEffect(()=>{
  let valid=true;
  const load=async()=>{
   const configReady=async()=>{
    // Render the local calendar immediately. Never start a provider call before config.
    if((window as Window & {TASK_SYNC_CONFIG?:unknown}).TASK_SYNC_CONFIG)return;
    const script=document.getElementById('planner-config');
    if(!script||document.readyState==='complete')return;
    await new Promise<void>(resolve=>{
     const finish=()=>{
      clearTimeout(timer);
      script.removeEventListener('load',finish);
      script.removeEventListener('error',finish);
      resolve();
     };
     const timer=setTimeout(finish,10000);
     script.addEventListener('load',finish);
     script.addEventListener('error',finish);
    });
   };
   const [mod]=await Promise.all([loadPlannerModule(),configReady()]);
   if(!valid)return;
   bridge.current=mod.createPlannerBridge();
   setBridgeNeedsUpdate(!supportsExactRecovery(bridge.current)||typeof bridge.current?.historyPage!=='function');
   bridge.current!.prime?.(initialRange.current.from,initialRange.current.to);
   const ok=await bridge.current!.session();
   if(valid){lastAutoRefresh.current=Date.now();if(ok){const saved=readOutbox<Task>(sessionStorage,bridge.current!.account());ordinaryRef.current=saved;setOrdinarySaves(saved);const receipt=bridge.current!.pendingCompletion?.();if(receipt)setCompletionCheck({...receipt,title:'原任务',error:'重新连接后，请先回读核对。'});const relation=bridge.current!.pendingLink?.();if(relation)setLinkCheck({...relation,title:'原任务'})}setStatus(ok?'ready':'login')}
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
 const showingCompleted=!tasksDate&&!tasksGoalId&&filter==='done';
 const filteredTasks=useMemo(()=>{
  if(tasksGoalId){const summary=goalTaskSummary(tasksGoalId,goalIndex,taskState);return [...summary.pending,...summary.completed];}
  if(tasksDate){const rows=tasks.filter(t=>(t.scheduledDate||t.date)===tasksDate);return [...rows.filter(t=>!t.done).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99')),...orderCompletedTasks(rows)];}
  if(showingCompleted)return orderCompletedTasks(historyWindow?historyWindow.rows:tasks);
  return tasks.filter(t=>!t.done&&(filter==='star'?t.star:filter==='unscheduled'?!t.date:true))
   .sort((a,b)=>a.date===b.date?0:!a.date?1:!b.date?-1:a.date<b.date?-1:1);
 },[tasks,filter,tasksDate,tasksGoalId,goalIndex,taskState,showingCompleted,historyWindow]);
 const taskGroups=useMemo(()=>byDay(filteredTasks.slice(0,visibleTaskCount),t=>[tasksGoalId?(t.done?'goal:done':'goal:open'):showingCompleted?t.completedDate||'':tasksDate||t.date]),[filteredTasks,visibleTaskCount,tasksDate,tasksGoalId,showingCompleted]);
 const groups=useMemo(()=>Array.from(taskGroups.keys()),[taskGroups]);
 const familyNotes=useMemo(()=>status==='ready'?[...(calendarView.key===range?calendarView.items.filter(e=>!e.projected).map(e=>({title:e.title,dates:e.days})):[]),...tasks.map(t=>({title:t.title,dates:[t.scheduledDate||t.date]}))]:[],[status,range,calendarView,tasks]);
 const todayLunar=useMemo(()=>lunarDayInfo(today),[today]);
 const selectedLunar=useMemo(()=>lunarDayInfo(tasksDate),[tasksDate]);
 const dayUncertain=ordinarySaves.some(r=>r.draft.date===day)||dayHasUnverifiedWrite(day,{newSave,editSave,followUpSave,completionCheck,pendingToggle,tasks});
 const selectedFocus=useMemo(()=>dayFocus(day,tasks,calendarView.key===range?calendarView.items:[],taskState==='任务已同步'&&!dayUncertain,calendarView.key===range&&calState==='Google Calendar 已同步'),[day,tasks,calendarView,range,taskState,calState,dayUncertain]);
 const titles={calendar:mounted?(specialLabels[0]||fmt(today)):'日历',tasks:'任务清单',goals:'目标手账'};
 const desc={calendar:'同一张日历，看清日程和到期任务。',tasks:'按日期安排 · 每件事都有去处。',goals:''};
 function close(){setGoalRemoveConfirm(false);setGoalPeekId('');setTask(null);setGoal(null);setEvent(null);setAgendaOpen(false);setFault('');setDiscard(false);setComposing(false)}
 function requestClose(){if(operation.current&&!ordinaryDraft)return;if(goalPeekId){setGoalPeekId('');return;}if(goalRemoveConfirm){setGoalRemoveConfirm(false);return;}if((goal&&goalDraftChanged(goal))||task&&(task.id?Object.keys(taskChanges(task)).length>0:!!(task.title.trim()||task.note.trim()||(task.previous&&task.date)))){setDiscard(true);return}close()}
 function moveOverflow(){if(!task)return;const {head,tail}=splitTitleOverflow(task.title);if(!tail)return;setTask({...task,title:head,note:task.note?task.note+'\n\n'+tail:tail});setFault('');setToast('多出的文字已移到备注，保存前可以再检查。')}

 const scrollPane=useRef<HTMLElement>(null);
 useLayoutEffect(()=>{if(view==='goals'&&restoreGoalScroll.current&&scrollPane.current){scrollPane.current.scrollTop=goalBackScroll.current;restoreGoalScroll.current=false}},[view]);
 function openTaskDraft(){if(view==='tasks'&&tasksGoalId){if(!scopedGoalCanAdd){setToast('关联任务尚需核对，暂不新增。');return}setTask({...blankTask(''),goal:tasksGoalId});return}setTask(blankTask(view==='calendar'?day:view==='tasks'?tasksDate:''))}
 function openGoalTasks(g:Goal){goalBackScroll.current=scrollPane.current?.scrollTop||0;setTasksGoalId(g.id);setTasksDate('');setFilter('all');setVisibleTaskCount(TASK_PAGE_SIZE);switchView('tasks')}
 function returnGoals(){setTasksGoalId('');restoreGoalScroll.current=true;switchView('goals')}

 function switchView(v:View){if(view===v)return;if(task||goal||event||agendaOpen)close();setView(v);if(scrollPane.current)scrollPane.current.scrollTop=0;if(window.scrollY!==0)window.scrollTo({top:0,behavior:'instant'})}
 async function operate(action:(c:Bridge)=>Promise<string>,closeAfter=true,onFailure?:(message:string)=>void,readAfter:'task'|'goal'|'local'='task',reauthOnFailure=false){
  const c=bridge.current;if(!c||operation.current||status!=='ready')return;
  operation.current=true;++historyTicket.current;historyPending.current=false;setHistoryBusy(false);setBusy(true);setFault('');
  const restartRead=readAfter!=='goal'&&reading.current;
  const queuedRead=readAfter!=='goal'&&reconcile.current!==null;
  if(readAfter!=='goal'){++ticket.current;reading.current=false;if(reconcile.current){clearTimeout(reconcile.current);reconcile.current=null}}
  let committed=false;
  try{const message=await action(c);committed=true;if(closeAfter)close();setToast(message);if(readAfter==='goal')setGoalReadTick(n=>n+1)}
  catch(e){if(onFailure)onFailure(errText(e));else{setFault(errText(e));setToast('未完成：'+errText(e))}if(authError(e)&&(!onFailure||reauthOnFailure)){setFault(errText(e));setStatus('login')}}
  finally{
   operation.current=false;setBusy(false);
   if(restartRead||queuedRead||(committed&&readAfter==='task')){reconcile.current=setTimeout(()=>{reconcile.current=null;setTaskReadTick(n=>n+1)},400)}
  }
 }
 function mergeVerifiedTask(row:Task){
  // Exact read only updates that identity, preserving unrelated tasks and
  // previously read linkage. It never confirms all history or projections.
  const merge=(old:Task)=>({...old,...row,goal:row.goal??old.goal});
  setTasks(rows=>rows.some(t=>t.id===row.id)?rows.map(t=>t.id===row.id?merge(t):t):row.done?rows:[row,...rows]);
  setHistoryWindow(w=>w?{...w,rows:w.rows.map(t=>t.id===row.id?merge(t):t).filter(t=>t.done)}:w);
 }
 function verifyPendingWrite(){
  if(operation.current||status!=='ready')return;
  // A keyed create/edit can safely recover through its canonical audited action.
  // No global task search can prove the requested operation's identity.
  if(!completionCheck&&!linkCheck){
   if(newSave?.status==='retry'){saveNewTask(newSave.draft);return}
   if(editSave?.status==='retry'){saveExistingEdit(editSave.draft);return}
   if(followUpSave?.status==='retry'){saveFollowUp(followUpSave.draft);return}
  }
  void operate(async c=>{
   if(completionCheck){
    if(typeof c.readExactTask!=='function')throw new Error(BRIDGE_MISMATCH);
    const actual=await c.readExactTask(completionCheck.id);
    if(!actual){setCompletionCheck({...completionCheck,missing:true,error:'已回读，但没有找到原任务。可停止核对，不代表任务已完成。'});setTasks(rows=>rows.filter(t=>t.id!==completionCheck.id));setHistoryWindow(w=>w?{...w,rows:w.rows.filter(t=>t.id!==completionCheck.id)}:w);return '未找到原任务；未再次写入';}
    mergeVerifiedTask(actual);c.forgetCompletion?.();setCompletionCheck(null);
    if(Boolean(actual.done)===completionCheck.done){if(actual.done)setJustDone(actual);return '已回读核实任务状态；未再次写入，日历请另行核对';}
    return '已回读：原任务状态未改变。可重新操作';
   }
   if(linkCheck){
    if(typeof c.verifyLink!=='function')throw new Error(BRIDGE_MISMATCH);
    const result=await c.verifyLink(linkCheck.id);
    if(result.task){
     // For an exact link check, absence is authoritative for this ID only.
     setTasks(rows=>rows.map(t=>t.id===linkCheck.id?{...t,goal:result.linkedGoal||undefined}:t));
     setHistoryWindow(w=>w?{...w,rows:w.rows.map(t=>t.id===linkCheck.id?{...t,goal:result.linkedGoal||undefined}:t)}:w);
    }
    if(result.task&&result.linkedGoal===linkCheck.goalId){c.forgetLink?.();setLinkCheck(null);return '已回读确认原任务的目标关联'}
    // Both exact reads completed, including a proven 404. Dismissal clears
    // only this receipt; it never modifies task or association.
    setLinkCheck({...linkCheck,checked:true});
    return result.task?'目标关联尚未确认，请勿重复新建':'已核对，未找到原任务；可停止核对，不代表已关联';
   }
   return '没有待核实的原请求';
  },false,error=>setToast('核对未完成：'+error),'local',Boolean(completionCheck||linkCheck));
 }
 function dismissCompletion(){if(!completionCheck?.missing||operation.current||status!=='ready')return;bridge.current?.forgetCompletion?.();setCompletionCheck(null);setToast('已停止核对；没有变更任务状态。')}
 function dismissLink(){if(!linkCheck?.checked||operation.current||status!=='ready')return;bridge.current?.forgetLink?.();setLinkCheck(null);setToast('已停止补关联；原任务和关联均未修改。')}
 function retryPendingLink(){
  if(!linkCheck||operation.current||status!=='ready')return;
  const check=linkCheck;
  void operate(async c=>{
   if(!supportsExactRecovery(c))throw new Error(BRIDGE_MISMATCH);
   const row=await c.retryGoalLink(check.id,check.goalId);
   if(!row||row.id!==check.id||row.goal!==check.goalId)throw new Error('关联尚未核实，请刷新核对。');
   mergeVerifiedTask(row);
   c.forgetLink?.();setLinkCheck(null);return '已关联原任务，没有重复新建';
  },false,error=>setToast('关联未完成：'+error),'local',true);
 }
 async function readHistory(cursors:string[]){
  if(historyPending.current||operation.current||reading.current||status!=='ready'||!openPreviewOnly)return;
  const c=bridge.current;if(!c)return;
  if(typeof c.historyPage!=='function'){setHistoryFault(BRIDGE_MISMATCH);return}
  historyPending.current=true;const epoch=++historyTicket.current,account=c.account();
  setHistoryBusy(true);setHistoryFault('');
  try{
   const result=await c.historyPage(cursors.at(-1)||'');
   if(epoch!==historyTicket.current||c.account()!==account)return;
   if(result.nextCursor&&cursors.includes(result.nextCursor))throw new Error('历史游标未推进，请重新读取。');
   setHistoryWindow({...result,cursors});setVisibleTaskCount(TASK_PAGE_SIZE);
  }catch(e){if(epoch===historyTicket.current)setHistoryFault('历史未读到：'+errText(e))}
  finally{if(epoch===historyTicket.current){historyPending.current=false;setHistoryBusy(false)}}
 }
 function showVerifiedCreate(t:Task,id:string,linked:boolean){
  // A successful readback, not an optimistic placeholder. Keep richer metadata if the row already exists.
  setTasks(rows=>rows.some(row=>row.id===id)?rows:[{id,title:t.title,note:t.note,date:t.date,done:false,followUpOf:t.followUpOf,previous:t.previous,goal:linked?t.goal:undefined},...rows]);
 }
 function nextTask(t:Task){
  if(followUpSave||newSave){setToast('先处理上一条新建的保存结果。');return}
  try{const previous=snapshotPrevious(t);close();setTask({...blankTask(''),previous,followUpOf:t.id});if(t.id===justDone?.id)setJustDone(null)}
  catch(e){setToast(errText(e))}
 }
 function saveFollowUp(draft:Task){
  if(operation.current||status!=='ready')return;
  if(!supportsExactRecovery(bridge.current)){setFault(BRIDGE_MISMATCH);setToast(BRIDGE_MISMATCH);return}
  draft={...draft,mutationKey:draft.mutationKey||'planner:'+globalThis.crypto.randomUUID()};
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
   setHistoryWindow(w=>w?{...w,rows:w.rows.map(row=>row.id===input.id?{...row,...result.confirmedEdit}:row)}:w);
   setJustDone(row=>row?.id===input.id?{...row,...result.confirmedEdit}:row);
   setEditSave(null);return '任务修改已保存';
  },false,error=>setEditSave({draft:input,status:'retry',error}),Object.hasOwn(taskChanges(input),'due')?'task':'local');
 }
 // Queue independent ordinary tasks immediately, even while a previous request is in flight.
 function changeOrdinary(next:OutboxRow<Task>[]){
  ordinaryRef.current=next;setOrdinarySaves(next);
  try{persistOutbox(sessionStorage,bridge.current?.account()||'',next);return true}catch{return false}
 }
 function queueOrdinary(draft:Task){
  const input={...draft,mutationKey:draft.mutationKey||'planner:'+globalThis.crypto.randomUUID()};
  const next=enqueueCreate(ordinaryRef.current,input);
  if(next===ordinaryRef.current)return;
  const persisted=changeOrdinary(next);close();
  setToast(persisted?'已暂存，正在排队同步，可继续记任务':'已在本页暂存，请等同步完成再关闭页面');
 }
 function sendOrdinary(row:OutboxRow<Task>){
  if(operation.current||status!=='ready'||!row.draft.mutationKey)return;
  const key=row.draft.mutationKey;
  changeOrdinary(updateCreate(ordinaryRef.current,key,{status:'sending',error:undefined}));
  void operate(async c=>{
   // The audited create endpoint first reads the exact owner/key/hash reservation
   // and replays its verified receipt. A history scan cannot establish identity.
   // Never mint a new key for an uncertain request; keep original draft intact.
   const result=await c.saveTask(row.draft);
   if(!result.confirmedCreate)throw new Error('新任务的保存结果尚未确认。');
   showVerifiedCreate(row.draft,result.confirmedCreate,result.linked);
   changeOrdinary(confirmCreate(ordinaryRef.current,key));
   return '新任务已保存';
  },false,error=>{changeOrdinary(updateCreate(ordinaryRef.current,key,failedCreate(row,error)));setToast('这条任务待核对，可继续新增其他任务')});
 }
 useEffect(()=>{
  if(status!=='ready'||busy||operation.current)return;
  let timer:ReturnType<typeof setTimeout>|undefined;let active=true;
  function drain(){
   if(timer){clearTimeout(timer);timer=undefined}
   if(!active||operation.current||!navigator.onLine)return;
   const next=nextCreate(ordinaryRef.current);
   if(next){sendOrdinary(next);return}
   const at=nextRetryAt(ordinaryRef.current);
   if(Number.isFinite(at))timer=setTimeout(drain,Math.max(10,at-Date.now()));
  }
  drain();window.addEventListener('online',drain);
  return()=>{active=false;if(timer)clearTimeout(timer);window.removeEventListener('online',drain)};
 },[status,busy,ordinarySaves]);
 function saveNewTask(draft:Task){
  if(operation.current||status!=='ready')return;
  if(!supportsExactRecovery(bridge.current)){setFault(BRIDGE_MISMATCH);setToast(BRIDGE_MISMATCH);return}
  const input={...draft,mutationKey:draft.mutationKey||'planner:'+globalThis.crypto.randomUUID()};
  close();setNewSave({draft:input,status:'sending'});
  void operate(async c=>{
   const result=await c.saveTask(input);
   if(!result.confirmedCreate)throw new Error('新任务的保存结果尚未确认。');
   showVerifiedCreate(input,result.confirmedCreate,result.linked);
   setNewSave(null);if(!result.linked&&input.goal){const check={id:result.confirmedCreate,goalId:input.goal,title:input.title};c.rememberLink?.(check);setLinkCheck(check)};return result.linked?'新任务已保存':'任务已保存，但未关联到长期目标。请勿重复新建。';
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
  if(!t.goal){queueOrdinary(t);return}
  if(newSave||followUpSave||linkCheck){setFault('该目标关联结果尚未确认，请先核对原记录。');return}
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

 function archiveGoal(g:Goal,archived:boolean){
  if(!g.id||busy)return;
  void operate(async c=>{
   const changed=await c.changeGoalArchive(g.id,archived);
   setGoals(rows=>rows.map(row=>row.id===g.id?changed:row));
   if(archived&&pinnedGoalId===g.id)pinGoal(g);
   setGoalRemoveConfirm(false);
   return archived?'目标已删除（可恢复）':'已恢复为进行中目标';
  },true,undefined,'goal');
 }
 function step(g:Goal){
  const summary=goalSummaries.get(g.id)||goalTaskSummary(g.id,goalIndex,taskState);
  const kind=goalStepKind(g,summary,linkCheck);
  if(kind==='review'){const stored=tasks.find(t=>t.id===linkCheck?.id);if(stored){close();setTask(editTask(stored))}else requestRefresh();return}
  if(kind==='many'){openGoalTasks(g);return}
  if(kind==='one'){close();setTask(editTask(summary.pending[0]));return}
  if(kind==='hold'){requestRefresh();return}
  if(newSave||followUpSave||linkCheck){setToast('先核对上一条任务结果。');return}
  close();setTask({...blankTask(''),title:g.next,goal:g.id});
 }
 function taskSourceLabels(t:Task){
  const labels:string[]=[];
  if(linkCheck?.id===t.id)labels.push('目标关联待核对');
  else if(t.goal&&!(view==='tasks'&&tasksGoalId))labels.push(goalsById.get(t.goal)?'目标 · '+goalsById.get(t.goal)!.title:'关联目标 · 详情待读');
  const inScopedDay=view==='calendar'||Boolean(tasksDate);
  if(view==='tasks'&&tasksGoalId){if(t.date)labels.push('任务日期 '+fmt(t.date));if(t.scheduledDate)labels.push('排程 '+fmt(t.scheduledDate)+(t.time?' '+t.time:''));else if(t.time)labels.push('排程时间 '+t.time);if(t.done&&t.completedDate)labels.push('完成 '+fmt(t.completedDate));}
  else if(t.scheduledDate){if(inScopedDay){if(t.date&&t.date!==t.scheduledDate)labels.push('任务日期 '+fmt(t.date));if(t.time)labels.push('排程时间 '+t.time)}else labels.push('排程 '+fmt(t.scheduledDate)+(t.time?' '+t.time:''));}
  else if(t.time)labels.push('排程时间 '+t.time);
  return labels;
 }

 function toggle(t:Task,key:'star'|'done'){
  if(key==='star'){try{bridge.current?.star(t.id,!t.star);setTasks(a=>a.map(x=>x.id===t.id?{...x,star:!x.star}:x));setHistoryWindow(w=>w?{...w,rows:w.rows.map(x=>x.id===t.id?{...x,star:!x.star}:x)}:w);setToast(t.star?'已取消本机星标':'已添加本机星标')}catch(e){setToast(errText(e))}}
  else if(!operation.current&&status==='ready'&&!completionCheck){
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
     mergeVerifiedTask({...t,done,...completion});
     if(done&&!partial)setJustDone({...t,done,...completion});else if(justDone?.id===t.id)setJustDone(null);
     return partial?(done?'任务已完成，日历待同步':'任务已恢复，日历待同步'):(done?'已在 Google Tasks 标记完成':'已恢复待办');
    } finally {setPendingToggle(null)}
   },false,error=>{const check={id:t.id,title:t.title,done,error,date:t.scheduledDate||t.date};bridge.current?.rememberCompletion?.(check);setCompletionCheck(check)},'task',true);
  }
 }
 function selectDate(d:string){setDay(d);setMonth(d.slice(0,7))}
 function clearTaskScope(){setTasksGoalId('');setTasksDate('');setFilter('all');setVisibleTaskCount(TASK_PAGE_SIZE);if(scrollPane.current)scrollPane.current.scrollTop=0}
 function mainNav(v:View){if(v==='tasks')clearTaskScope();switchView(v)}
 function openTasksDate(d:string){selectDate(d);setTasksGoalId('');setTasksDate(d);setVisibleTaskCount(TASK_PAGE_SIZE);switchView('tasks');if(scrollPane.current)scrollPane.current.scrollTop=0}
 function returnCalendar(){setTasksDate('');switchView('calendar')}

 function move(n:number){if(span==='week'){selectDate(plus(day,n*7));return}const d=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5))-1+n,1));selectDate(ymd(d))}
 const rowToggle=useRef(toggle);
 useLayoutEffect(()=>{rowToggle.current=toggle});
 function taskRow(t:Task){const pending=pendingToggle?.id===t.id?pendingToggle:null;const visibleDone=Boolean(t.done);const overdue=taskOverdueLabel(t.date||t.scheduledDate||'',today,Boolean(t.done));return <div className="task new-task" key={t.id}><button disabled={busy||!!pending||!!completionCheck} className={'task-check '+(visibleDone?'checked':'')+(pending?' pending-check':'')} aria-label={(t.done?'恢复：':'完成：')+t.title} aria-busy={!!pending} onClick={()=>rowToggle.current(t,'done')}>{visibleDone&&<Icon name="check" size={14}/>}</button><button className="task-link" disabled={editSave?.draft.id===t.id} onClick={()=>setTask(editTask(t))}><strong>{t.title}</strong>{overdue&&<small className="task-overdue"><Icon name="clock" size={13}/>{overdue}</small>}{editSave?.draft.id===t.id&&<small className="follow-up-tag">{editSave.status==='sending'?'正在保存修改…':'修改待确认'}</small>}{completionCheck?.id===t.id&&<small className="follow-up-tag">状态待核对</small>}{pending&&<small role="status" className="follow-up-tag">{pending.done?'正在确认完成…':'正在恢复待办…'}</small>}{t.followUpOf&&<small className="follow-up-tag">跟进待办</small>}{taskSourceLabels(t).map(label=><small className="task-source-tag" key={label}>{label}</small>)}{t.note&&<span>{t.note}</span>}</button><button className={'icon-button star '+(t.star?'starred':'')} aria-label={(t.star?'取消星标：':'加星标：')+t.title} aria-pressed={!!t.star} onClick={()=>rowToggle.current(t,'star')}><Icon name="star" size={20}/></button></div>}
 const visibleRows=useMemo(()=>groups.map(d=><div key={d} className="date-group"><h2>{d==='goal:open'?'关联待办':d==='goal:done'?'关联已完成':d===today?(showingCompleted?'今天完成':'今天'):d?fmt(d):showingCompleted?'完成时间未记录':'未定日期'}{d===today&&<small>北京时间</small>}</h2>{taskGroups.get(d)?.map(taskRow)}</div>),[groups,taskGroups,today,showingCompleted,busy,pendingToggle,completionCheck,editSave,tasksGoalId,tasksDate,view,goalsById,linkCheck]);
 return <div className={'shell view-'+view}><aside className="rail">
  <div className="brand"><div className="mark live-mark"><img src={ROOT+'paper-motif-v1.png'} alt="" width={44} height={44}/></div><div><strong>Personal OS</strong><small>个人规划工作台</small></div></div>
  <div className="nav-label">规划空间</div><nav aria-label="主导航">{nav.map(s=><button key={s.id} data-start-view={s.id} className={view===s.id?'selected':''} onClick={()=>mainNav(s.id)} aria-current={view===s.id?'page':undefined}><Icon name={s.icon}/><span>{s.label}</span></button>)}</nav>
  <button className="rail-add" disabled={status!=='ready'||(view==='tasks'&&Boolean(tasksGoalId)&&!scopedGoalCanAdd)} onClick={openTaskDraft}><Icon name="plus" size={19}/> {view==='tasks'&&tasksGoalId?'记目标待办':'记一件事'} <kbd>⌘ K</kbd></button>
  <div className="rail-bottom"><div className="sandbox"><i/>个人规划空间</div><p>Google Calendar · Google Tasks</p></div>
 </aside><div className="workspace">
  <header className="top"><div className="crumb"><span>Personal OS</span><Icon name="chevron" size={14}/><strong>{nav.find(s=>s.id===view)?.label}</strong></div><div className="top-actions"><span className="preview-tag live-badge"><i/>{status==='ready'?'已登录':'私人工作台'}</span><button className="primary" disabled={status!=='ready'||(view==='tasks'&&Boolean(tasksGoalId)&&!scopedGoalCanAdd)} onClick={()=>view==='goals'?setGoal(blankGoal(windows.months[1])):openTaskDraft()}><Icon name="plus" size={18}/> {view==='goals'?'写个目标':view==='tasks'&&tasksGoalId?'记目标待办':'记一件事'}</button></div></header>
  <main className="planner-main" ref={scrollPane}>
  {view==='calendar'?<section className="today-card" aria-label="今天">
   <header className="today-card-head">
    <div><p className="today-year">{mounted?monthLabel(today):'今天'}</p><h1>{mounted?fmt(today):'日历'}</h1>
    {mounted&&<p className="today-lunar">{[todayLunar.lunar?'农历'+todayLunar.lunar:'',todayLunar.term,...specialLabels.filter(s=>s!==todayLunar.term)].filter(Boolean).join(' · ')}</p>}</div>
    {canSeeLayout&&<WeatherCard/>}
   </header>
   {status==='ready'&&bridge.current?.account()&&<DailyRoutine key={bridge.current.account()} account={bridge.current.account()} date={today}/>}
  </section>:<div className="heading planner-heading live-heading"><div><div className="eyebrow"><i aria-hidden="true"/> {view==='tasks'?'和时间做朋友':'给长远留一页'}</div><h1>{titles[view]}</h1><p>{desc[view]}</p></div><div className="hero-art"><svg className="header-logo" viewBox="0 0 100 100" aria-hidden="true"><path fill="#fff1d5" d="M50 8a42 42 0 0 0-38 36Q35 36 50 50Zm0 42L92 38A42 42 0 0 1 50 92ZM8 52A42 42 0 0 0 40 92Q35 69 50 50Z"/><circle cx="77" cy="22" r="8" fill="#ffc14c"/></svg></div></div>}

  {!mounted&&<div id="local-calendar" className="calendar-layout" suppressHydrationWarning dangerouslySetInnerHTML={{__html:'<!--local-calendar-->'}}/>}
  {(status==='login'||status==='error')&&<section className="auth-card"><h2>{status==='error'?'暂未连接到工作台':'登录后查看你的日历和任务'}</h2><p>{fault||(status==='login'?'请使用原有的 Google 账号。':'先检查网络，再试一次。')}</p>{status==='login'?<button className="primary" onClick={reconnect}>使用原有 Google 登录</button>:<button className="primary" onClick={()=>window.location.reload()}>重试连接</button>}</section>}
  {status==='ready'&&<div className="sync-strip" data-settled={taskState==='任务已同步'&&calState==='Google Calendar 已同步'} role="status"><span>{taskState}</span>{view==='calendar'&&<span>{calState}</span>}<button className="textbtn" disabled={busy} onClick={()=>requestRefresh()}>刷新</button></div>}
  {canSeeLayout&&<div className="calendar-layout" hidden={view!=='calendar'}>
   <section className="calendar-card" aria-label="日历">
    <div className="calendar-toolbar"><div><span className="cal-kicker">规划视图</span><h2>{monthLabel(month)}</h2></div><div className="calendar-controls"><div className="segments" aria-label="日历视图"><button aria-pressed={span==='month'} onClick={()=>setSpan('month')}>月</button><button aria-pressed={span==='week'} onClick={()=>setSpan('week')}>周</button></div><button className="icon-button prev" aria-label="上一段" onClick={()=>move(-1)}><Icon name="chevron" size={19}/></button><button className="icon-button" aria-label="下一段" onClick={()=>move(1)}><Icon name="chevron" size={19}/></button></div></div>
    <div className="calendar-grid weekday">{['一','二','三','四','五','六','日'].map(d=><span key={d}>周{d}</span>)}</div>
    <div className={'calendar-grid dates '+(span==='week'?'week-only':'')}>{dates.map(({date:d,label,info})=>{const e=calendarView.key===range?eventsByCalendarDay.get(d)||[]:[],t=tasksByCalendarDay.get(d)||[];return <button key={d} aria-label={label+(info.lunar?'，农历'+info.lunar:'')+(info.term?'，'+info.term:'')+(calendarUnloaded||!hasTasks.current?'':', '+e.length+' 个日程，'+t.length+' 个任务')} aria-pressed={day===d} onClick={()=>selectDate(d)} className={(d.slice(0,7)===month?'':'outside ')+(d===today?'anchor':'')}><span className="date-number">{Number(d.slice(-2))}</span>{info.short&&<span aria-hidden="true" className={'date-lunar'+(info.term?' solar-term':'')}>{info.short}</span>}<span className="date-tags">{e.length>0&&<i className="e-dot" title="有日程"/>}{t.length>0&&<i className="t-dot" title="有任务"/>}</span></button>})}</div>
    <div className="legend"><span><i className="e-dot"/>日历日程</span><span><i className="t-dot"/>到期任务</span></div>
   </section>
   <section className="day-focus" aria-label="所选日期安排">
    <div className="day-focus-header"><button className="icon-button prev" aria-label="前一天" onClick={()=>selectDate(plus(day,-1))}><Icon name="chevron" size={17}/></button><button className="calendar-focus-shortcut" type="button" aria-label="查看完整日期安排" onClick={()=>openTasksDate(day)}><strong>{day===today?'今天 · ':''}{fmt(day)}</strong><span>{selectedFocus.tasksSettled?'待办':'已读待办'}{selectedFocus.pending.length}项 · {selectedFocus.tasksSettled?'已完成':'已读完成'}{selectedFocus.completed.length} · {selectedFocus.calendarSettled?'日程':'已读日程'}{selectedFocus.events.length}项 <Icon name="chevron" size={12}/></span></button><button className="icon-button" aria-label="后一天" onClick={()=>selectDate(plus(day,1))}><Icon name="chevron" size={17}/></button></div>
    {(!selectedFocus.tasksSettled||!selectedFocus.calendarSettled)&&<p className="day-focus-caution" role="status">{dayUncertain?'有操作结果待核对，以下只显示已确认读取的记录。':'还有资料在同步或尚未读全，以下为已读记录。'}</p>}
    <div className="day-focus-list">{selectedFocus.pending.slice(0,2).map(taskRow)}{selectedFocus.events.slice(0,1).map(e=><button type="button" className="day-event" key={e.id} onClick={()=>setEvent(e)}><time>{e.time}{e.length?'–'+e.length:''}</time><strong>{e.title}</strong></button>)}
    {selectedFocus.tasksSettled&&selectedFocus.calendarSettled&&!selectedFocus.pending.length&&!selectedFocus.events.length&&<div className="day-clear"><Icon name="today" size={20}/><span>{selectedFocus.completed.length?'当天待办已完成':'当天没有待办或日程'} · 可以留一点时间给自己。</span></div>}</div>
   </section>
   <MonthNotes month={month} today={today} family={familyNotes}/>
  </div>}
  {canSeeLayout&&view==='tasks'&&<div className="task-area">
   {bridgeNeedsUpdate&&<p className="queue-tail-caution" role="status">工作台版本尚未同步 · 待办可继续查看，历史和精确核对需刷新后使用。</p>}
   {!tasksDate&&!tasksGoalId&&<div className="task-overview" aria-label="任务概览">{hasTasks.current?<><strong>{queueSettled?'待办':'已读待办'} {taskCounts.open}</strong><span>今天 {taskCounts.today} · 星标 {taskCounts.star}</span></>:<span>{taskState.includes('未能')?'任务暂未读到':'正在读任务'}</span>}</div>}

   {tasksDate&&<section className="task-date-context" aria-label="日期范围"><div className="date-scope-controls"><button className="icon-button prev" aria-label="前一天" onClick={()=>openTasksDate(plus(tasksDate,-1))}><Icon name="chevron"/></button><div><strong>{fmt(tasksDate)}的安排</strong><small className="task-lunar-date">{selectedLunar.lunar?'农历'+selectedLunar.lunar+' · ':''}{selectedFocus.tasksSettled?'待办':'已读待办'}{selectedFocus.pending.length} · {selectedFocus.tasksSettled?'完成':'已读完成'}{selectedFocus.completed.length}</small></div><button className="icon-button" aria-label="后一天" onClick={()=>openTasksDate(plus(tasksDate,1))}><Icon name="chevron"/></button></div><div className="date-scope-links"><button type="button" className="textbtn" onClick={returnCalendar}>返回日历</button><button type="button" className="textbtn" onClick={clearTaskScope}>查看全部待办</button><button type="button" className="textbtn" aria-haspopup="dialog" onClick={()=>setAgendaOpen(true)}>{selectedFocus.calendarSettled?'日程':'已读日程'} {dateEvents.length} 项</button></div>{(!selectedFocus.tasksSettled||!selectedFocus.calendarSettled)&&<small role="status">资料未读全或有未确认的操作 · 以下为已读记录</small>}</section>}
   {tasksGoalId&&<section className="goal-task-scope" aria-label="关联长期目标"><span className="cal-kicker">关联长期目标</span><strong>{scopedGoal?.title||'目标详情尚未读取'}</strong>{scopedGoal&&<span>{periodLabel(scopedGoal.period)}</span>}<span>{scopeSummary?.settled?'待办':'已读待办'} {scopeSummary?.pending.length||0} · {scopeSummary?.settled?'已完成':'已读完成'} {scopeSummary?.completed.length||0}</span>{!scopeSummary?.settled&&<small role="status">关联记录尚需核对；不可据此重复新建</small>}<div><button className="textbtn" onClick={returnGoals}>返回长期目标</button><button className="textbtn" onClick={clearTaskScope}>查看全部待办</button></div></section>}
   {!tasksDate&&!tasksGoalId&&<div className="task-filters" aria-label="任务筛选">{([['all','全部待办'],['star','星标'],['unscheduled','未定日期'],['done','已完成']] as const).map(([k,l])=><button key={k} aria-pressed={!tasksDate&&filter===k} onClick={()=>{if(tasksDate||filter!==k){setTasksDate('');setVisibleTaskCount(TASK_PAGE_SIZE);setFilter(k)}}}>{l}</button>)}</div>}
   {tasksDate&&dateEvents.length>0&&<section className="date-events-inline" aria-label="当日日程">{dateEvents.map(e=><button className="day-event" key={e.id} onClick={()=>setEvent(e)}><time>{e.time}{e.length?'–'+e.length:''}</time><strong>{e.title}</strong></button>)}</section>}
   <section className="list-panel chrono" aria-label="按日期排列的任务">
    {openPreviewOnly&&<p role="status">{showingCompleted&&historyWindow?'本页已读完成记录 '+historyWindow.rows.length+' 条；仅本页按完成时间排序，不是全量历史。':historyDeferred?'待办已更新；打开已完成、日历或目标时再核对历史。':'仅显示已读待办，历史与排程尚未读全。'}</p>}
    {showingCompleted&&openPreviewOnly&&<div className="queue-tail-note history-controls" aria-label="历史分页">
     {historyFault&&<p role="alert">{historyFault}</p>}
     {historyWindow?<><span>第 {historyWindow.cursors.length} 页 · 已扫描 {historyWindow.scanned} 条</span>{!historyWindow.nextCursor&&<span> · 此次浏览已到末尾</span>}<div>
      {historyWindow.cursors.length>1&&<button className="subtle" disabled={historyBusy||busy||reading.current} onClick={()=>readHistory(historyWindow.cursors.slice(0,-1))}>上一页</button>}
      {historyWindow.nextCursor&&<button className="subtle" disabled={historyBusy||busy||reading.current} onClick={()=>readHistory([...historyWindow.cursors,historyWindow.nextCursor!])}>下一页</button>}
      <button className="textbtn" disabled={historyBusy||busy||reading.current} onClick={()=>readHistory([''])}>重新读取首页</button>
     </div></>:<button className="subtle" disabled={historyBusy||busy||reading.current} onClick={()=>readHistory([''])}>读取历史记录</button>}
     {historyBusy&&<span role="status">正在读取历史…</span>}
    </div>}
    {groups.length?visibleRows:<div className="empty"><Icon name="today" size={25}/><strong>{!hasTasks.current?(taskState.includes('未能')?'暂未读到任务':'正在同步任务…'):openPreviewOnly&&!(historyDeferred&&queueSettled&&!showingCompleted&&!tasksGoalId&&!tasksDate)?(showingCompleted&&historyWindow?'本页未读到完成记录，仍可继续分页':'对应记录尚未读全'):'这里还没有任务'}</strong>{hasTasks.current&&!openPreviewOnly&&<span>{tasksDate?'这一天还没有任务。':'新记录随时能放进来。'}</span>}</div>}
    {filteredTasks.length>visibleTaskCount&&<button className="textbtn task-show-more" onClick={()=>setVisibleTaskCount(n=>n+TASK_MORE_SIZE)}>显示更多任务（剩 {filteredTasks.length-visibleTaskCount} 条）</button>}
   </section>
   {showDateWaypoints({view,tasksDate,tasksGoalId,hasRead:hasTasks.current,recordCount:filteredTasks.length,visibleCount:visibleTaskCount,eventCount:dateEvents.length})&&<section className="day-route-tail" aria-label="其他有待办的日期" data-settled={nearbyDates.settled}>
    <header className="queue-tail-head"><div><h2>其他有待办的日期</h2><p>按实际排程优先，未排程按任务日期 · 不含日程</p></div><Icon name="calendar" size={21}/></header>
    {!nearbyDates.settled?<p className="queue-tail-caution" role="status">任务记录尚需核对，确认后再显示其他日期。</p>:<>
     {nearbyDates.points.length>0?<div className="day-route-points">{nearbyDates.points.map(point=><button key={point.date} type="button" className="day-route-waypoint" onClick={()=>openTasksDate(point.date)} aria-label={'查看'+fmt(point.date)+'，'+point.count+'项待办'}><span className="day-route-date"><small>{point.kind==='prior'?'之前最近':point.kind==='next'?'下一次待办':'再下一次待办'} · {Math.abs(point.daysAway)}天{point.daysAway<0?'前':'后'}</small><strong>{fmt(point.date)}</strong></span><span className="day-route-count">{point.count}项 <Icon name="chevron" size={16}/></span></button>)}</div>:<p className="queue-tail-note">其他日期暂无已定待办。</p>}
     {nearbyDates.undated>0&&<p className="queue-tail-note">另有 {nearbyDates.undated} 项未定安排日期，不计入这些日期。</p>}
     {nearbyDates.invalid>0&&<p className="queue-tail-caution" role="status">{nearbyDates.invalid} 项日期待核对。</p>}
    </>}
    <RangePaper/>
   </section>}
   {showTaskQueueSummary({view,filter,tasksDate,tasksGoalId,hasRead:hasTasks.current,openCount:taskCounts.open,visibleCount:visibleTaskCount})&&<section className="task-queue-tail" aria-label="安排节奏" data-settled={queueSettled}>
    <header className="queue-tail-head"><div><h2>{queueSettled?'安排节奏':'已读安排'}</h2><p>按实际排程，无排程按任务日期</p></div><Icon name="calendar" size={21}/></header>
    <dl className="queue-tail-counts"><div><dt>较早安排</dt><dd>{queueSummary.earlier}</dd></div><div><dt>未来已定</dt><dd>{queueSummary.future}</dd></div><div><dt>未定日期</dt><dd>{queueSummary.undated}</dd></div></dl>
    {queueSummary.invalid>0&&<p className="queue-tail-caution" role="status">{queueSummary.invalid} 项日期待核对。</p>}
    {!queueSettled?<p className="queue-tail-caution" role="status">有资料待核对，仅显示已读日期记录。</p>:queueSummary.nextDate?<button className="queue-tail-next" type="button" onClick={()=>openTasksDate(queueSummary.nextDate)}><span><small>下一次已定安排</small><strong>{fmt(queueSummary.nextDate)}</strong></span><span className="queue-next-count">{queueSummary.nextCount}项 <Icon name="chevron" size={16}/></span></button>:<p className="queue-tail-note">{queueSummary.undated>0?'还有未定日期的任务，可按需要安排。':queueSummary.earlier>0?'没有未来已定安排，较早的任务仍保留。':'暂无未来已定安排。'}</p>}
    <RangePaper/>
   </section>}
   </div>}
  {status==='ready'&&view==='goals'&&<div className="plan-grid goal-grid">
   {goalState&&<p className="goal-status" role="status">{goalState}</p>}
   {!goalState&&!orderedGoals.length&&<div className="plan-card empty-goals"><span className="mini mint"><Icon name="plans"/></span><h2>目标备忘留给你填写</h2><button className="primary" onClick={()=>setGoal(blankGoal(windows.months[1]))}>写下第一个目标</button></div>}
   {orderedGoals.map(g=>{const summary=goalSummaries.get(g.id)!;const kind=goalStepKind(g,summary,linkCheck);const labels={review:'查看已保存任务（关联待核）',many:'查看全部关联任务',one:'打开关联任务',hold:taskState.includes('正在')?'关联任务同步中':'核对关联任务',repeat:'再次安排这一步',new:'把这一步加入任务'};return <article className={'plan-card goal-card'+(g.id===pinnedGoalId?' goal-card-pinned':'')} key={g.id}>
    <div className="goal-meta"><span className="mini mint"><Icon name="plans"/></span><span className="goal-meta-label">{g.period?.startsWith('month:')?periodLabel(g.period):({short:'短期',medium:'中期',long:'长期'} as Record<string,string>)[g.scope]||'长期'}</span>
    {g.id===pinnedGoalId&&<span className="goal-pin-label">置顶</span>}
    <div className="goal-card-actions"><button type="button" className="icon-button goal-pin" aria-pressed={g.id===pinnedGoalId} title={g.id===pinnedGoalId?'取消置顶':'置顶'} aria-label={(g.id===pinnedGoalId?'取消置顶：':'置顶：')+g.title} onClick={()=>pinGoal(g)}><Icon name="pin" size={19}/></button><button type="button" className="icon-button" onClick={()=>setGoal({...g,originalNote:g.note??'',originalTitle:g.title,originalNext:g.next,originalPeriod:g.period,done:g.status==='Completed'})} aria-label={'编辑目标：'+g.title}><Icon name="edit" size={18}/></button></div></div>
    <h2>{g.title}</h2>{g.status==='Completed'&&<small className="goal-origin">已完成</small>}{g.note?.trim()&&<p className="goal-note">{g.note}</p>}
    <div className="goal-task-summary"><span>{summary.readAny?(summary.settled?'待办 '+summary.pending.length+' · 已完成 '+summary.completed.length:'已读待办 '+summary.pending.length+' · 已读完成 '+summary.completed.length):'关联任务尚未读到'}</span>{summary.pending[0]&&<strong>接下来 · {summary.pending[0].title}</strong>}{!summary.settled&&<small>关联尚需核对</small>}</div>
    {g.next&&g.status!=='Completed'&&<div className="next-step"><span>想做的下一步</span><p>{g.next}</p><button disabled={kind==='hold'&&taskState.includes('正在')} onClick={()=>step(g)}>{labels[kind]}<Icon name="chevron" size={16}/></button></div>}
    {(summary.pending.length+summary.completed.length>0)&&((kind!=='many')||!g.next||g.status==='Completed')&&<button className="goal-all-task-btn textbtn" onClick={()=>openGoalTasks(g)}>查看全部关联任务 <Icon name="chevron" size={16}/></button>}
   </article>})}
   {!!archivedGoals.length&&<details className="goal-archive" aria-label="已删除目标" open={goalArchiveOpen} onToggle={e=>{setGoalArchiveOpen(e.currentTarget.open);if(!e.currentTarget.open)setGoalArchiveLimit(20)}}><summary>已删除目标（{archivedGoals.length}）</summary>{goalArchiveOpen&&archivedGoals.slice(0,goalArchiveLimit).map(g=><div key={g.id} className="goal-archive-row"><div><strong>{g.title}</strong><small>{periodLabel(g.period)} · 关联任务保留</small></div><button type="button" className="subtle" disabled={busy} onClick={()=>archiveGoal(g,false)}>恢复为进行中</button>{(goalSummaries.get(g.id)?.pending.length||0)+(goalSummaries.get(g.id)?.completed.length||0)>0&&<button type="button" className="textbtn" onClick={()=>openGoalTasks(g)}>关联任务</button>}</div>)}{goalArchiveOpen&&archivedGoals.length>goalArchiveLimit&&<button type="button" className="textbtn" onClick={()=>setGoalArchiveLimit(n=>n+20)}>显示更多已删除目标</button>}</details>}
  </div>}

  <footer><span>Personal OS</span><span>·</span><span>北京时间 · 星标保存在当前设备</span></footer>
  </main>{(ordinarySaves.length>0||newSave||editSave||followUpSave||completionCheck||linkCheck||justDone)&&<section className="action-dock" aria-label="操作回执">
  {ordinarySaves.map(row=><div key={row.draft.mutationKey} className="follow-up-nudge write-feedback" role={row.status==='retry'?'alert':'status'}><div><strong>{row.status==='queued'?'待同步 · 已暂存':row.status==='sending'?'正在同步新任务…':row.nextAttemptAt?'待核对 · 将自动重试':'待核对 · 可继续新增'}</strong><span>{row.draft.title}{row.draft.date?' · '+row.draft.date:''}{row.error?' · '+row.error:''}</span></div>{row.status==='retry'&&<button className="subtle" disabled={busy||status!=='ready'} onClick={()=>sendOrdinary(row)}>核对并重试</button>}</div>)}
  {newSave&&<div className="follow-up-nudge write-feedback" role={newSave.status==='sending'?'status':'alert'}><div><strong>{newSave.status==='sending'?'正在保存新任务…':newSave.error}</strong><span>{newSave.draft.title}{newSave.draft.date?' · '+newSave.draft.date:''}</span></div>{newSave.status==='retry'&&<button className="subtle" disabled={busy||status!=='ready'} onClick={()=>saveNewTask(newSave.draft)}>核对并重试原新建</button>}</div>}
  {editSave&&<div className="follow-up-nudge write-feedback" role={editSave.status==='sending'?'status':'alert'}><div><strong>{editSave.status==='sending'?'正在保存任务修改…':editSave.error}</strong><span>{editSave.draft.title}</span></div>{editSave.status==='retry'&&<button className="subtle" disabled={busy||status!=='ready'} onClick={()=>saveExistingEdit(editSave.draft)}>核对并重试原修改</button>}</div>}
  {followUpSave&&<div className="follow-up-nudge write-feedback" role={followUpSave.status==='sending'?'status':'alert'}><div><strong>{followUpSave.status==='sending'?'正在保存跟进待办…':'保存结果尚未确认'}</strong><span>{followUpSave.status==='sending'?'可以继续查看页面，确认后会提示。':followUpSave.error+'。本页保留了原内容，请勿重新新建。'}</span></div>{followUpSave.status==='retry'&&<button className="subtle" disabled={busy||status!=='ready'} onClick={()=>saveFollowUp(followUpSave.draft)}>核对并重试原跟进</button>}</div>}
  {status==='ready'&&justDone&&!newSave&&!editSave&&!followUpSave&&!completionCheck&&!linkCheck&&<div className="follow-up-nudge" role="status"><div><strong>已完成</strong><span>{justDone.title}</span></div><button className="subtle" disabled={busy||completionCheck?.id===justDone.id} onClick={()=>toggle(justDone,'done')}>撤销</button><button className="subtle" onClick={()=>nextTask(tasks.find(t=>t.id===justDone.id&&t.done)||justDone)}>安排下一步</button><button className="icon-button" aria-label="关闭完成提示" onClick={()=>setJustDone(null)}><Icon name="close" size={18}/></button></div>}
  {completionCheck&&<div className="follow-up-nudge write-feedback" role="alert"><div><strong>任务状态待核对</strong><span>{completionCheck.title} · {completionCheck.error}</span></div><button className="subtle" disabled={busy||status!=='ready'} onClick={verifyPendingWrite}>刷新核对</button>{completionCheck.missing&&<button className="subtle" disabled={busy||status!=='ready'} onClick={dismissCompletion}>停止核对</button>}</div>}
  {linkCheck&&<div className="follow-up-nudge write-feedback" role="alert"><div><strong>任务已保存 · 目标关联待核对</strong><span>{linkCheck.title}，请勿重复新建</span></div><button className="subtle" disabled={busy||status!=='ready'} onClick={verifyPendingWrite}>刷新核对</button><button className="subtle" disabled={busy||status!=='ready'} onClick={retryPendingLink}>补关联</button>{linkCheck.checked&&<button className="subtle" disabled={busy||status!=='ready'} onClick={dismissLink}>停止补关联</button>}<button className="icon-button" onClick={()=>{const t=tasks.find(row=>row.id===linkCheck.id);if(t)setTask(editTask(t))}} aria-label="查看已保存任务"><Icon name="chevron"/></button></div>}
  </section>}</div>
 <dialog ref={dlg} className={textEditorOpen?'task-editor':undefined} onCancel={e=>{e.preventDefault();requestClose()}} onClick={e=>{if(e.target===dlg.current&&!task)requestClose()}} aria-labelledby="dialog-title"><div className="dialog-inner"><button className="icon-button dismiss" aria-label="关闭" disabled={editorBusy} onClick={requestClose}><Icon name="close"/></button>
 {task&&goalPeekId?<section className="goal-linked-peek" aria-label="关联目标详情"><span className="cal-kicker">任务的目标来源 · 只读</span><h2 id="dialog-title">{goalsById.get(goalPeekId)?.title||'目标详情尚未读取'}</h2>{goalsById.get(goalPeekId)?<><p>{periodLabel(goalsById.get(goalPeekId)!.period)} · {goalsById.get(goalPeekId)?.status==='Archived'?'已删除 · 关联任务保留':goalsById.get(goalPeekId)?.status==='Completed'?'已完成':'进行中的目标'}</p>{goalsById.get(goalPeekId)?.note&&<p>{goalsById.get(goalPeekId)?.note}</p>}{goalsById.get(goalPeekId)?.next&&<p>想做的下一步：{goalsById.get(goalPeekId)?.next}</p>}{goalSummaries.get(goalPeekId)&&<small>{goalSummaries.get(goalPeekId)?.settled?'待办':'已读待办'} {goalSummaries.get(goalPeekId)?.pending.length} · {goalSummaries.get(goalPeekId)?.settled?'已完成':'已读完成'} {goalSummaries.get(goalPeekId)?.completed.length}</small>}</>:<button className="subtle" disabled={busy} onClick={()=>requestRefresh()}>刷新核对目标</button>}<button type="button" className="primary wide" onClick={()=>setGoalPeekId('')}>返回原任务</button></section>:
 task?<form onSubmit={saveTask} className="task-editor-form"><span className="eyebrow">TASK</span><h2 id="dialog-title">{task.id?'任务详情':draftingFollowUp?'安排下一步':'记一件事'}</h2>
 {(predecessor||task.previous)&&<section className="task-lineage" aria-label="上一步"><span className="cal-kicker">上一步</span><strong>{predecessor?.title||task.previous?.title}</strong><small>{predecessor?(predecessor.done?('已完成'+(predecessor.completedDate?' · '+predecessor.completedDate:'')):'原任务待办'):(task.previous?.status+' · 保存时记录')}</small>{previousNote&&<p>{previousNote}</p>}{task.id&&!predecessor&&task.previous&&<small>暂时打不开原任务，以上为安排跟进时保留的记录。</small>}{predecessor&&task.id&&<button className="textbtn" type="button" disabled={busy} onClick={()=>{if(Object.keys(taskChanges(task)).length){setFault('请先保存当前改动，再打开上一步。');return}setDiscard(false);setFault('');setTask(editTask(predecessor))}}>查看原任务 <Icon name="chevron" size={14}/></button>}</section>}
 <div className="form-fields"><div className="title-editor"><label htmlFor="task-title">{draftingFollowUp?'下一步做什么':'任务名称'}</label><textarea id="task-title" ref={titleRef} rows={3} required aria-describedby="task-title-hint" aria-invalid={titleLength(task.title)>TASK_TITLE_LIMIT&&!canSaveTitle(task)} value={task.title} readOnly={editorBusy} onCompositionStart={()=>setComposing(true)} onCompositionEnd={()=>setComposing(false)} onChange={e=>{setTask({...task,title:e.target.value});setFault('')}} placeholder={draftingFollowUp?'例如：联系对方确认反馈，约定下次会议':'写下一件要做的事'}/>
 <div className="title-hint"><span id="task-title-hint">{titleLength(task.title)>TASK_TITLE_LIMIT?(canSaveTitle(task)?'原有长标题已保留。修改标题时最多 500 字。':'超过 500 字，超出部分可以移到备注。'):'名称最多 500 字，较长的说明可放备注。'}</span><span className={titleLength(task.title)>TASK_TITLE_LIMIT&&!canSaveTitle(task)?'count-over':''}>{titleLength(task.title)} / {TASK_TITLE_LIMIT}</span></div>
 {titleLength(task.title)>TASK_TITLE_LIMIT&&<button className="subtle overflow-note" type="button" onClick={moveOverflow} disabled={editorBusy||composing}>把超出的文字移到备注</button>}</div>
 {(task.goal||linkCheck?.id===task.id)&&<section className="task-goal-source" aria-label="任务的目标来源"><span className="cal-kicker">{!task.id?'将关联长期目标':linkCheck?.id===task.id?'目标关联待核对':'任务的目标来源'}</span><strong>{goalsById.get(linkCheck?.id===task.id?linkCheck.goalId:task.goal||'')?.title||'关联目标详情待核对'}</strong>{linkCheck?.id===task.id?<small>任务已保存，关联未获确认，请勿重复新建。</small>:<small>{goalsById.get(task.goal||'')?periodLabel(goalsById.get(task.goal||'')!.period):'目标详情尚未读取'}</small>}<button type="button" className="textbtn" onClick={()=>setGoalPeekId(linkCheck?.id===task.id?linkCheck.goalId:task.goal||'')}>查看关联目标 <Icon name="chevron" size={15}/></button></section>}
 <label>{draftingFollowUp||task.followUpOf?'跟进日期':'日期（可留空）'}<input type="date" value={task.date} required={draftingFollowUp} readOnly={editorBusy} onChange={e=>setTask({...task,date:e.target.value})}/></label>
 {task.id&&task.scheduledDate&&<section className="task-date-evidence" aria-label="已读日期记录"><strong>已读日期记录</strong><span>Google Tasks 任务日期：{task.originalDate?fmt(task.originalDate):'未定日期'}</span><span>实际排程：{fmt(task.scheduledDate)}{task.time?' '+task.time:''}</span></section>}
 {draftingFollowUp&&<button type="button" className="subtle follow-up-shortcut" disabled={busy} onClick={()=>setTask({...task,date:plus(today,7)})}>一周后</button>}
 <label>备注<textarea value={task.note} readOnly={editorBusy} onChange={e=>setTask({...task,note:e.target.value})} placeholder="还有什么想记的？"/></label></div>
 {task.id&&<section className="task-lineage" aria-label="下一步安排"><span className="cal-kicker">下一步</span>{sequels.map(next=><button key={next.id} type="button" className="follow-up-linked" disabled={busy} onClick={()=>{if(Object.keys(taskChanges(task)).length){setFault('请先保存当前改动，再打开下一步。');return}setDiscard(false);setFault('');setTask(editTask(next))}}><strong>{next.title}</strong><small>{next.date||'未定日期'} · {next.done?'已完成':'待跟进'}</small><Icon name="chevron" size={16}/></button>)}<button type="button" className="subtle" disabled={busy} onClick={()=>{if(Object.keys(taskChanges(task)).length){setFault('请先保存当前改动，再安排下一步。');return}nextTask(task)}}><Icon name="plus" size={16}/> 安排下一步</button></section>}
 {fault&&<p className="form-fault"  role="alert">{fault}</p>}
 <div className="task-editor-actions">{discard?<div className="discard-box" role="alert"><strong>改动还没保存。</strong><div><button type="button" className="subtle" onClick={()=>setDiscard(false)}>继续编辑</button><button type="button" className="subtle" onClick={close}>放弃改动</button></div></div>:<button className="primary wide" disabled={editorBusy||composing||!canSaveTitle(task)} type="submit">{editorBusy?'正在保存…':draftingFollowUp?'保存跟进待办':'保存任务'}</button>}</div></form>:
 goal?<form className="task-editor-form" onSubmit={saveGoal}><span className="eyebrow">目标手账 · {periodLabel(goal.period)}</span>
 <h2 id="dialog-title">{goal.id?'编辑目标':'写个目标'}</h2>
 <div className="form-fields">
  <label>目标名称<input required value={goal.title} onChange={e=>setGoal({...goal,title:e.target.value})} maxLength={100} readOnly={busy} placeholder="最想达成什么？"/></label>
  <label>目标归属<select disabled={busy} value={goal.period} onChange={e=>setGoal({...goal,period:e.target.value})}>
   {!([...windows.months,OTHER_GOALS].includes(goal.period))&&<option value={goal.period}>{periodLabel(goal.period)}（原归属）</option>}
   <optgroup label="月度目标">{windows.months.map(p=><option key={p} value={p}>{periodLabel(p)}</option>)}</optgroup>
   <option value={OTHER_GOALS}>其他目标（不限时间）</option>
  </select></label>
  {goal.id&&<label className="goal-completion-toggle"><input type="checkbox" checked={goal.done===true} disabled={busy} onChange={e=>setGoal({...goal,done:e.target.checked})}/> 已完成</label>}
 <label>目标正文<textarea id="goal-body" rows={3} value={goal.note??''} readOnly={busy} onChange={e=>setGoal({...goal,note:e.target.value})} placeholder="写下做到什么样算达成（可留空）。"/></label>
  <label>想做的下一步（可留空）<input value={goal.next} onChange={e=>setGoal({...goal,next:e.target.value})} maxLength={120} readOnly={busy}/></label>
 </div>{fault&&<p className="form-fault" role="alert">{fault}</p>}
 <div className="task-editor-actions">{goal.id&&(goalRemoveConfirm?<div className="discard-box" role="alert"><strong>删除这个目标？</strong><p>将从长期目标列表移除，可在已删除目标中恢复；关联的任务、日程和历史记录都保留。未保存的修改不会保留。</p><div><button type="button" className="subtle" disabled={busy} onClick={()=>setGoalRemoveConfirm(false)}>取消删除</button><button type="button" className="goal-delete" disabled={busy} onClick={()=>archiveGoal(goal,true)}>{busy?'正在确认…':'确认删除目标'}</button></div></div>:<button type="button" className="goal-delete" disabled={busy} onClick={()=>setGoalRemoveConfirm(true)}>删除目标</button>)}{discard?<div className="discard-box" role="alert"><strong>改动还没保存。</strong><div><button type="button" className="subtle" onClick={()=>setDiscard(false)}>继续编辑</button><button type="button" className="subtle" onClick={close}>放弃改动</button></div></div>:<button type="submit" className="primary wide" disabled={busy||goalRemoveConfirm||!goal.title.trim()}>{busy?'正在保存…':'保存目标'}</button>}</div></form>:

 event?<><span className="eyebrow">Google 日历 · 只读示例</span><h2 id="dialog-title">{event.title}</h2><p>{fmt(day)}，{event.time}{event.length?'–'+event.length:''}</p><p>这条日程来自 Google Calendar，不需要另建待办。</p><button className="subtle" onClick={agendaOpen?()=>setEvent(null):close}>{agendaOpen?'返回日程':'知道了'}</button></>:
 agendaOpen?<><h2 id="dialog-title">{fmt(day)}的日程</h2>{!selectedFocus.calendarSettled&&dateEvents.length>0&&<p className="form-fault" role="status">日程尚未读全，以下仅为已读记录。</p>}<div className="calendar-events-list">{dateEvents.length?dateEvents.map(e=><button className="day-event" key={e.id} onClick={()=>setEvent(e)}><time>{e.time}{e.length?'–'+e.length:''}</time><strong>{e.title}</strong><span className="origin">Google 日历</span></button>):<p className="no-line">{selectedFocus.calendarSettled?'没有日程。':calState.includes('未能')?'暂未读到日程。':'日程尚未读全，不能确认是否还有日程。'}</p>}</div></>:
 null}
 </div></dialog>{toast&&<div className="toast" role="status"><Icon name="check" size={18}/>{toast}</div>}</div>
}
