import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const html = readFileSync(new URL('../planner/index.html', import.meta.url),'utf8');
test('calendar CSS precedes early controls and the complete stylesheet precedes hydration',()=>{
 const preload=html.match(/<link rel="preload" as="style" href="([^"]+)"\/>/);
 const full=html.match(/<link rel="stylesheet" href="([^"]+)" data-precedence="next"\/>/);
 assert.ok(preload && full);
 assert.equal(full[1],preload[1]);
 const calendar=html.indexOf('id="local-calendar"');
 const css=html.match(/<style>([\s\S]+?)<\/style>/);
 assert.ok(css && css.index<calendar && preload.index<calendar);
 assert.ok(calendar<full.index && full.index<html.indexOf('id="_R_"'));
 assert.match(css[1],/\.calendar-grid/);
 assert.match(css[1],/\.day-focus/);
 assert.doesNotMatch(css[1],/\.task-area|@import|<script/);
});
test('critical layout retains the exclusion for preview mode',()=>{
 const css=html.match(/<style>([\s\S]+?)<\/style>/)[1];
 assert.ok(css.includes('.calendar-layout:not([hidden]):not(.entry-preview)'));
});
