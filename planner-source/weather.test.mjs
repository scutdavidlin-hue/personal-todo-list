import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
test('weather replaces the duplicate day panel without removing calendar or task interactions',()=>{
 const page=read('./app/page.tsx');
 assert.match(page,/<WeatherCard\/>/);
 assert.match(page,/<details className="calendar-events">/);
 assert.match(page,/aria-label="按日期排列的任务"/);
 assert.doesNotMatch(page,/当天安排|显示更多当天任务/);
});
test('weather can be manually chosen and GPS remains click-only and nonpersistent',()=>{
 const card=read('./app/WeatherCard.tsx');
 assert.match(card,/onClick=\{locate\}/);
 assert.equal(card.match(/geolocation\.getCurrentPosition/g)?.length,1);
 assert.match(card,/Math\.round\(position\.latitude\*10\)\/10/);
 assert.match(card,/Math\.round\(position\.longitude\*10\)\/10/);
 assert.match(card,/label:'当前位置'[\s\S]*?\},false\)/);
 assert.match(card,/if\(manual\)try\{localStorage\.setItem/);
 assert.match(card,/credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'/);
 assert.match(card,/geocoding-api\.open-meteo\.com\/v1\/search/);
});
