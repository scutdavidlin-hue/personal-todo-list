import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('export ships the interactive local calendar with the same lunar tables and civil dates as the app',()=>{
 const html=read('../planner/index.html');
 const source=['app/calendar-days.mjs','early-date.mjs','early-calendar.js'].map(p=>read(p).replaceAll('export function ','function ')).join('\n');
 assert.ok(html.includes('<div id="local-calendar" class="calendar-layout"><script>(()=>{\n'+source+'\n})()</script>'));
 assert.doesNotThrow(()=>new Script('(()=>{'+source+'\n})()'));
 assert.doesNotMatch(source,/\b(?:fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB|innerHTML|eval|document\.cookie)\b/);
 assert.doesNotMatch(html,/class="[^"]*entry-placeholders/);
});
import {formatPlannerDate as early,beijingToday} from './early-date.mjs';
import {formatPlannerDate as app} from './app/planner-date.mjs';
test('local first paint matches full dates and Beijing midnight across year boundaries',()=>{
 const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'});
 for(let t=Date.UTC(2025,0,1,16);t<Date.UTC(2031,0,1,16);t+=86400000){
  const d=beijingToday(t);
  assert.equal(d,fmt.format(t));
  assert.equal(beijingToday(t-1),fmt.format(t-1));
  assert.equal(early(d,d),app(d,d));
  assert.equal(early(d,'2020-10-10'),app(d,'2020-10-10'));
 }
});
