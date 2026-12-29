// Public city weather is safe to keep briefly in this tab's memory; no storage,
// account data, geolocation results, in-flight requests or errors are retained.
// A fresh entry is shown only for the exact manually selected city.
export const WEATHER_TTL_MS=5*60*1000;
const LIMIT=4;
const rows=new Map();
const key=p=>p&&p.label!=='当前位置'&&typeof p.label==='string'&&Number.isFinite(p.lat)&&Number.isFinite(p.lon)?JSON.stringify([p.label,p.lat,p.lon]):null;
export function readForecast(place,now=Date.now()){
 const id=key(place);if(!id)return null;
 const row=rows.get(id);if(!row)return null;
 const age=now-row.at;
 if(age<0||age>=WEATHER_TTL_MS){rows.delete(id);return null}
 return {weather:row.weather,remainingMs:WEATHER_TTL_MS-age};
}
export function writeForecast(place,weather,now=Date.now()){
 const id=key(place);if(!id||!weather||!Number.isFinite(now))return false;
 rows.delete(id);rows.set(id,{weather,at:now});
 while(rows.size>LIMIT)rows.delete(rows.keys().next().value);
 return true;
}
export function forgetForecast(place){const id=key(place);if(id)rows.delete(id)}
