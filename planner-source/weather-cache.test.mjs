import test from 'node:test';
import assert from 'node:assert/strict';
import {readForecast,writeForecast,forgetForecast,WEATHER_TTL_MS} from './app/weather-cache.mjs';
const city=(label,lat=1,lon=2)=>({label,lat,lon});
const w={now:23,code:0,feels:24,days:[]};
test('successful public city reused only inside fresh window',()=>{
 const p=city('fixture1');assert.equal(writeForecast(p,w,1000),true);
 assert.deepEqual(readForecast({...p},1001),{weather:w,remainingMs:WEATHER_TTL_MS-1});
 assert.equal(readForecast(p,1000+WEATHER_TTL_MS),null);
});
test('same label different coordinates and distinct names do not reuse',()=>{
 const p=city('fixture2');writeForecast(p,w,2000);
 assert.equal(readForecast(city('fixture2',9,9),2001),null);
 assert.equal(readForecast(city('fixture3'),2001),null);
});
test('geolocation and invalid inputs are never cached',()=>{
 assert.equal(writeForecast(city('当前位置'),w,3000),false);
 assert.equal(readForecast(city('当前位置'),3001),null);
 assert.equal(writeForecast(city('fixture4',NaN),w,3000),false);
});
test('explicit retry invalidates and clock rollback rejects',()=>{
 const p=city('fixture5');writeForecast(p,w,5000);assert.equal(readForecast(p,4999),null);
 writeForecast(p,w,5000);forgetForecast(p);assert.equal(readForecast(p,5001),null);
});
test('four-city bounded memory',()=>{
 const places=Array.from({length:5},(_,i)=>city('bounded-'+i,i,i));
 places.forEach(p=>writeForecast(p,w,9000));assert.equal(readForecast(places[0],9001),null);
 places.slice(1).forEach(p=>assert.ok(readForecast(p,9001)));
});
