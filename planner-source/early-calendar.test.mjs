import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('export ships the interactive local calendar with the same lunar tables and civil dates as the app',()=>{
 const html=read('../planner/index.html');
 const source=['app/calendar-days.mjs','app/planner-date.mjs','early-calendar.js'].map(p=>read(p).replaceAll('export function ','function ')).join('\n');
 assert.ok(html.includes('<div id="local-calendar" class="calendar-layout"><script>(()=>{\n'+source+'\n})()</script>'));
 assert.doesNotThrow(()=>new Script('(()=>{'+source+'\n})()'));
 assert.doesNotMatch(source,/\b(?:fetch|XMLHttpRequest|localStorage|sessionStorage|indexedDB|innerHTML|eval|document\.cookie)\b/);
 assert.doesNotMatch(html,/class="[^"]*entry-placeholders/);
});
