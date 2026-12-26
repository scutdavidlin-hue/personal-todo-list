import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
test('weather replaces the duplicate day panel without removing calendar or task interactions',()=>{
 const page=read('./app/page.tsx');
 assert.match(page,/<WeatherCard\/>/);
 assert.doesNotMatch(page,/className="calendar-events-trigger"/);
 // The new return control lives in the toolbar only when viewing a different day.
 // Do not revive the duplicate day panel or its always-present action.
 assert.equal((page.match(/aria-label="回到今天"/g)||[]).length,1);
 assert.match(page,/day!==today&&<button type="button" className="calendar-return-today" onClick=\{\(\)=>selectDate\(today\)\} aria-label="回到今天"/);
 assert.match(page,/onClick=\{\(\)=>selectDate\(d\)\}/);assert.match(page,/onClick=\{\(\)=>openTasksDate\(day\)\}/);
 assert.match(page,/hidden=\{view!=='calendar'\}/);
 const css=read('./app/style.css');
 assert.match(css,/overscroll-behavior-y:none/);
 assert.match(page,/aria-label="按日期排列的任务"/);
 assert.doesNotMatch(page,/当天安排|显示更多当天任务/);
});
test('weather can be manually chosen and GPS remains click-only and nonpersistent',()=>{
 const card=read('./app/WeatherCard.tsx');
 assert.match(card,/className="weather-dialog"/);
 assert.match(card,/onClick=\{locate\}/);
 assert.equal(card.match(/geolocation\.getCurrentPosition/g)?.length,1);
 assert.match(card,/Math\.round\(position\.latitude\*10\)\/10/);
 assert.match(card,/Math\.round\(position\.longitude\*10\)\/10/);
 assert.match(card,/label:'当前位置'[\s\S]*?\},false\)/);
 assert.match(card,/if\(manual\)try\{localStorage\.setItem/);
 assert.match(card,/credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'/);
 assert.match(card,/geocoding-api\.open-meteo\.com\/v1\/search/);
});

test('weather layout fills available mobile space without requiring new private data',()=>{
 const card=read('./app/WeatherCard.tsx'), css=read('./app/style.css');
 assert.match(card,/temperature_2m,weather_code,apparent_temperature/);
 assert.match(card,/Number\.isFinite\(apparent\)\?apparent:null/);
 assert.match(card,/weather\.feels\?\?weather\.now/);
 assert.match(card,/weather-glyph/);
 assert.match(css,/calendar-layout:not\(\[hidden\]\):not\(\.entry-preview\)\{display:flex;flex-direction:column;align-items:stretch/);
});

test('one request includes today and three days, with only future days rendered',()=>{
 const card=read('./app/WeatherCard.tsx'),css=read('./app/style.css');
 assert.match(card,/forecast_days:'4'/);
 assert.match(card,/const i=offset\+1/);
 assert.match(card,/length:3/);
 assert.match(card,/aria-label="未来三天天气/);
 assert.match(css,/\.weather-split\{display:grid/);
});
