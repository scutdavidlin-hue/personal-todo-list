'use client';
import {useEffect,useRef,useState} from 'react';

type Place={label:string,lat:number,lon:number};
const presets:Place[]=[
 {label:'广州',lat:23.13,lon:113.26},{label:'上海',lat:31.23,lon:121.47},
 {label:'深圳',lat:22.54,lon:114.06},{label:'杭州',lat:30.27,lon:120.16},
 {label:'福州',lat:26.08,lon:119.30},{label:'北京',lat:39.90,lon:116.41},
];
type Weather={now:number,low:number,high:number,code:number,feels:number|null};
const key='personal-os-weather-city-v2';
function coords(lat:unknown,lon:unknown){return typeof lat==='number'&&typeof lon==='number'&&Number.isFinite(lat)&&Number.isFinite(lon)&&Math.abs(lat)<=90&&Math.abs(lon)<=180}
function condition(code:number){
 if(code===0)return '晴';
 if(code<=3)return code===3?'阴':'多云';
 if(code===45||code===48)return '雾';
 if((code>=71&&code<=77)||code===85||code===86)return '雪';
 if(code>=95)return '雷雨';
 if((code>=51&&code<=67)||(code>=80&&code<=82))return '有雨';
 return '天气状况待确认';
}
function WeatherGlyph({code}:{code:number}){
 const sun=code>=0&&code<=2, fog=code===45||code===48, snow=(code>=71&&code<=77)||code===85||code===86, thunder=code>=95, rain=(code>=51&&code<=67)||(code>=80&&code<=82);
 return <svg className="weather-glyph" aria-hidden="true" viewBox="0 0 64 64" focusable="false">
  {sun&&<><circle cx={code===0?32:25} cy={code===0?32:23} r={code===0?17:14} fill="#f3bc59"/>{code===0&&<path d="M32 6v5m0 42v5M6 32h5m42 0h5M13 13l4 4m30 30 4 4m0-38-4 4M17 47l-4 4" fill="none" stroke="#b97834" strokeWidth="2.5" strokeLinecap="round"/>}</>}
  {code!==0&&!fog&&<path d="M18 46a9 9 0 1 1 1-18 13 13 0 0 1 25 2 8 8 0 0 1-1 16H18Z" fill="#fdfbf5" stroke="#596f91" strokeWidth="2"/>}
  {(rain||thunder)&&<path d={thunder?"M34 45l-9 10h7l-3 8 10-11h-7":"M21 52l-3 6m14-6-3 6m14-6-3 6"} fill="none" stroke="#416b90" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>}
  {snow&&<path d="M21 53v7m-3-4h6m18-3v7m-3-4h6m-15-4h6m-3-3v6" fill="none" stroke="#416b90" strokeWidth="2" strokeLinecap="round"/>}
  {fog&&<path d="M19 24h27M11 32h42M15 40h34m-25 8h16" fill="none" stroke="#526e85" strokeWidth="3" strokeLinecap="round"/>}
 </svg>;
}
function thermalHint(value:number){
 if(value<8)return '偏冷，出门多带一层';
 if(value<17)return '较凉，带件外套';
 if(value>=32)return '偏热，记得补水';
 if(value>=26)return '体感较暖';
 return '体感温和';
}
async function publicData(url:string,signal:AbortSignal){
 const res=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
 if(!res.ok)throw new Error('weather unavailable');
 return res.json();
}
export default function WeatherCard(){
 const [place,setPlace]=useState<Place|null>(null);
 const [weather,setWeather]=useState<Weather|null>(null),[error,setError]=useState(false);
 const [attempt,retry]=useState(0),[choose,setChoose]=useState(false);
 const [query,setQuery]=useState(''),[results,setResults]=useState<Place[]>([]),[notice,setNotice]=useState('');
 const [locating,setLocating]=useState(false);
 const pickerRef=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=pickerRef.current;if(!d)return;if(choose&&!d.open)d.showModal();else if(!choose&&d.open)d.close()},[choose]);
 const searchController=useRef<AbortController|null>(null),locationRequest=useRef(0);
 useEffect(()=>{
  let selected=presets[0];
  try{const saved=JSON.parse(localStorage.getItem(key)||'null');if(saved&&typeof saved.label==='string'&&saved.label.length>0&&saved.label.length<=160&&coords(saved.lat,saved.lon))selected=saved}catch{}
  setPlace(selected);
  return()=>{searchController.current?.abort();locationRequest.current++};
 },[]);
 useEffect(()=>{
  if(!place)return;
  let active=true;
  const controller=new AbortController();
  const timer=window.setTimeout(()=>controller.abort(),4500);
  const fields=new URLSearchParams({latitude:String(place.lat),longitude:String(place.lon),timezone:'auto',current:'temperature_2m,weather_code,apparent_temperature',daily:'temperature_2m_min,temperature_2m_max',forecast_days:'1'});
  void publicData('https://api.open-meteo.com/v1/forecast?'+fields,controller.signal).then(data=>{
   const value={now:data?.current?.temperature_2m,code:data?.current?.weather_code,low:data?.daily?.temperature_2m_min?.[0],high:data?.daily?.temperature_2m_max?.[0]};
   if(!Object.values(value).every(Number.isFinite))throw new Error('incomplete forecast');
   const apparent=data?.current?.apparent_temperature;
   if(active)setWeather({...value,feels:typeof apparent==='number'&&Number.isFinite(apparent)?apparent:null});
  }).catch(()=>{if(active)setError(true)}).finally(()=>window.clearTimeout(timer));
  return()=>{active=false;window.clearTimeout(timer);controller.abort()};
 },[place,attempt]);
 function apply(p:Place,manual:boolean){
  locationRequest.current++;setLocating(false);searchController.current?.abort();searchController.current=null;
  setWeather(null);setError(false);setPlace({...p});setChoose(false);setNotice('');setQuery('');setResults([]);
  if(manual)try{localStorage.setItem(key,JSON.stringify(p))}catch{}
 }
 function locate(){
  if(!navigator.geolocation){setChoose(true);setNotice('此浏览器不能定位，请手动选城市。');return}
  const ticket=++locationRequest.current;setLocating(true);setNotice('');
  navigator.geolocation.getCurrentPosition(({coords:position})=>{
   if(ticket!==locationRequest.current)return;
   if(!coords(position.latitude,position.longitude)){setLocating(false);setChoose(true);setNotice('定位未成功，请手动选城市。');return}
   apply({label:'当前位置',lat:Math.round(position.latitude*10)/10,lon:Math.round(position.longitude*10)/10},false);
  },()=>{
   if(ticket!==locationRequest.current)return;
   setLocating(false);setChoose(true);setNotice('定位未成功或未允许，仍可手动选城市。');
  },{enableHighAccuracy:false,maximumAge:300000,timeout:6500});
 }
 async function search(){
  const input=query.trim();if(!input)return;
  searchController.current?.abort();
  const local=presets.filter(p=>input===p.label||input===p.label+'市');
  setResults(local);setNotice('正在搜索…');
  const controller=new AbortController();searchController.current=controller;
  const timer=window.setTimeout(()=>controller.abort(),4000);
  try{
   const fields=new URLSearchParams({name:input,language:'zh',count:'8'});
   const data=await publicData('https://geocoding-api.open-meteo.com/v1/search?'+fields,controller.signal);
   if(searchController.current!==controller)return;
   const remote:Place[]=(Array.isArray(data?.results)?data.results:[]).flatMap((p:Record<string,unknown>)=>{
    if(!p||typeof p.name!=='string'||!coords(p.latitude,p.longitude))return [];
    return [{label:[...new Set([p.name,p.admin1,p.country].filter(v=>typeof v==='string'&&v))].join(' · ').slice(0,160),lat:Number(p.latitude),lon:Number(p.longitude)}];
   });
   const options=[...local,...remote].slice(0,8);setResults(options);
   setNotice(options.length?'':'没有找到，试试较完整的城市名。');
  }catch{if(searchController.current===controller)setNotice(local.length?'可先使用下面的常用城市。':'暂时无法搜索，可先选常用城市。')}
  finally{window.clearTimeout(timer)}
 }
 const feels=weather?(weather.feels??weather.now):null;
 const tone=feels===null?'neutral':feels<17?'cool':feels>=26?'warm':'mild';
 return <section className="weather-card" data-tone={tone} aria-label="今日天气">
  <div className="weather-top"><span className="weather-label"><span className="cal-kicker">今日天气</span><a className="weather-attribution" href="https://open-meteo.com/" target="_blank" rel="noreferrer" aria-label="天气来源：Open-Meteo">Open-Meteo</a></span><button className="textbtn weather-place" type="button" aria-haspopup="dialog" aria-expanded={choose} onClick={()=>setChoose(true)}>{place?.label??'选城市'} ▾</button></div>
  <div className="weather-main" role="status">{weather?<><WeatherGlyph code={weather.code}/><div className="weather-reading"><strong>{Math.round(weather.now)}°C</strong><span>{condition(weather.code)} <small>{Math.round(weather.low)}° / {Math.round(weather.high)}°</small></span></div></>:<span>{error?'天气暂不可用':'正在获取天气…'}</span>}</div>
  {weather&&feels!==null&&<p className="weather-hint">{weather.feels===null?'当前':'体感'} {Math.round(feels)}° · {thermalHint(feels)}</p>}
  <div className="weather-credit"><button className="textbtn" type="button" disabled={locating} onClick={locate}>{locating?'正在定位…':'我的定位'}</button>{error&&<button className="textbtn" type="button" onClick={()=>{setError(false);retry(n=>n+1)}}>重试</button>}</div>
  <dialog ref={pickerRef} className="weather-dialog" aria-labelledby="weather-picker-title" onClose={()=>setChoose(false)} onClick={e=>{if(e.target===e.currentTarget)setChoose(false)}}><div className="weather-picker"><div className="weather-picker-head"><h2 id="weather-picker-title">选择天气城市</h2><button type="button" className="textbtn" onClick={()=>setChoose(false)}>关闭</button></div><form onSubmit={e=>{e.preventDefault();void search()}}><input aria-label="搜索天气城市" placeholder="如上海、巴黎、Tokyo" value={query} onChange={e=>setQuery(e.target.value)} maxLength={70}/><button className="subtle" type="submit">搜索</button></form>
   {notice&&<p role="status">{notice}</p>}
   <ul aria-label={results.length?'搜索结果':'常用城市'}>{(results.length?results:presets).map((p,i)=><li key={p.label+':'+i}><button className="subtle" type="button" onClick={()=>apply(p,true)}>{p.label}</button></li>)}</ul>
   <small>手选城市只保存在此设备。定位仅用于本次天气。</small>
  </div></dialog>
 </section>;
}
