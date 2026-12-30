// Runs only in the exported public shell. No account, storage or provider access.
const host=document.getElementById('local-calendar');
if(!host)return;
const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const iso=ms=>new Date(ms).toISOString().slice(0,10);
const step=(date,n)=>iso(Date.parse(date+'T00:00:00Z')+n*86400000);
const monday=d=>step(d,-((new Date(d+'T00:00:00Z').getUTCDay()+6)%7));
let selected=today,week=false;
const node=(tag,cls,text)=>{
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text)el.textContent=text;
 return el;
};
const card=node('section','calendar-card');
card.setAttribute('aria-label','日历');
const bar=node('div','calendar-toolbar'),label=node('div'),title=node('h2');
label.append(node('span','cal-kicker','规划视图'),title);
const controls=node('div','calendar-controls'),tabs=node('div','segments');
tabs.setAttribute('aria-label','日历视图');
// A dehydrated React boundary may intercept bubbling clicks before our handler.
const actions=new WeakMap();
function handle(e){
 const b=e.target.closest?.('button');
 const fn=actions.get(b);
 if(!fn||!host.contains(b))return;
 e.stopPropagation();
 fn();
}
function action(parent,cls,text,name,fn){
 const b=node('button',cls,text);b.type='button';b.setAttribute('aria-label',name);
 actions.set(b,fn);parent.append(b);return b;
}
const monthTab=action(tabs,'','月','月',()=>{week=false;render()});
const weekTab=action(tabs,'','周','周',()=>{week=true;render()});
controls.append(tabs);
function shift(n){
 const y=+selected.slice(0,4),m=+selected.slice(5,7);
 const next=week?step(selected,n*7):iso(Date.UTC(y,m+n-1,1));
 if(/^\d{4}-/.test(next)){selected=next;render()}
}
action(controls,'icon-button','‹','上一段',()=>shift(-1));
action(controls,'icon-button','›','下一段',()=>shift(1));
bar.append(label,controls);
const weekdays=node('div','calendar-grid weekday'),grid=node('div'),focus=node('section','day-focus');
for(const c of '一二三四五六日')weekdays.append(node('span','', '周'+c));
card.append(bar,weekdays,grid);
const dateTitle=node('strong');
focus.append(dateTitle,node('p','day-focus-caution','正在连接，任务与日程尚未同步'));
function render(){
 const month=selected.slice(0,7),first=month+'-01';
 const start=monday(week?selected:first);
 const end=week?step(start,7):iso(Date.UTC(+first.slice(0,4),+first.slice(5,7),1));
 title.textContent=(+first.slice(0,4))+' 年 '+(+first.slice(5,7))+' 月';
 monthTab.setAttribute('aria-pressed',String(!week));weekTab.setAttribute('aria-pressed',String(week));
 grid.className='calendar-grid dates'+(week?' week-only':'');
 const items=document.createDocumentFragment();
 for(let i=0;i<42;i++){
  const d=step(start,i);
  if(i%7===0&&d>=end)break;
  const info=lunarDayInfo(d);
  const name=formatPlannerDate(d,today)+(info.lunar?'，农历'+info.lunar:'')+(info.term?'，'+info.term:'');
  const b=action(items,(d.startsWith(month)?'':'outside ')+(d===today?'anchor':''),'',name,()=>{
   selected=d;render();grid.querySelector('[aria-pressed=true]')?.focus({preventScroll:true})
  });
  b.setAttribute('aria-pressed',String(d===selected));
  b.append(node('span','date-number',String(+d.slice(-2))));
  if(info.short)b.append(node('span','date-lunar'+(info.term?' solar-term':''),info.short));
  b.append(node('span','date-tags'));
 }
 grid.replaceChildren(items);
 dateTitle.textContent=formatPlannerDate(selected,today);
 host.dataset.date=selected;host.dataset.span=week?'week':'month';
}
render();host.replaceChildren(card,focus);

window.addEventListener('click',handle,true);
const cleanup=new MutationObserver(()=>{
 if(host.isConnected)return;
 window.removeEventListener('click',handle,true);
 cleanup.disconnect();
});
cleanup.observe(host.parentElement,{childList:true});
