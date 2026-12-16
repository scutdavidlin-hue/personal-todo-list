'use client';
import {useEffect,useRef,useState} from 'react';

type Place={label:string,lat:number,lon:number};
const presets:Place[]=[
 {label:'广州',lat:23.13,lon:113.26},{label:'上海',lat:31.23,lon:121.47},
 {label:'深圳',lat:22.54,lon:114.06},{label:'杭州',lat:30.27,lon:120.16},
 {label:'福州',lat:26.08,lon:119.30},{label:'北京',lat:39.90,lon:116.41},
];
type Weather={now:number,low:number,high:number,code:number};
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
  const fields=new URLSearchParams({latitude:String(place.lat),longitude:String(place.lon),timezone:'auto',current:'temperature_2m,weather_code',daily:'temperature_2m_min,temperature_2m_max',forecast_days:'1'});
  void publicData('https://api.open-meteo.com/v1/forecast?'+fields,controller.signal).then(data=>{
   const value={now:data?.current?.temperature_2m,code:data?.current?.weather_code,low:data?.daily?.temperature_2m_min?.[0],high:data?.daily?.temperature_2m_max?.[0]};
   if(!Object.values(value).every(Number.isFinite))throw new Error('incomplete forecast');
   if(active)setWeather(value);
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
 return <section className="weather-card" aria-label="今日天气">
  <div className="weather-top"><span className="weather-label"><span className="cal-kicker">今日天气</span><a className="weather-attribution" href="https://open-meteo.com/" target="_blank" rel="noreferrer" aria-label="天气来源：Open-Meteo">Open-Meteo</a></span><button className="textbtn weather-place" type="button" aria-haspopup="dialog" aria-expanded={choose} onClick={()=>setChoose(true)}>{place?.label??'选城市'} ▾</button></div>
  <div className="weather-main" role="status">{weather?<><strong>{Math.round(weather.now)}°C</strong><span>{condition(weather.code)}<small>今日 {Math.round(weather.low)}° / {Math.round(weather.high)}°</small></span></>:<span>{error?'天气暂不可用':'正在获取天气…'}</span>}</div>
  <div className="weather-credit"><button className="textbtn" type="button" disabled={locating} onClick={locate}>{locating?'正在定位…':'我的定位'}</button>{error&&<button className="textbtn" type="button" onClick={()=>{setError(false);retry(n=>n+1)}}>重试</button>}</div>
  <dialog ref={pickerRef} className="weather-dialog" aria-labelledby="weather-picker-title" onClose={()=>setChoose(false)} onClick={e=>{if(e.target===e.currentTarget)setChoose(false)}}><div className="weather-picker"><div className="weather-picker-head"><h2 id="weather-picker-title">选择天气城市</h2><button type="button" className="textbtn" onClick={()=>setChoose(false)}>关闭</button></div><form onSubmit={e=>{e.preventDefault();void search()}}><input aria-label="搜索天气城市" placeholder="如上海、巴黎、Tokyo" value={query} onChange={e=>setQuery(e.target.value)} maxLength={70}/><button className="subtle" type="submit">搜索</button></form>
   {notice&&<p role="status">{notice}</p>}
   <ul aria-label={results.length?'搜索结果':'常用城市'}>{(results.length?results:presets).map((p,i)=><li key={p.label+':'+i}><button className="subtle" type="button" onClick={()=>apply(p,true)}>{p.label}</button></li>)}</ul>
   <small>手选城市只保存在此设备。定位仅用于本次天气。</small>
  </div></dialog>
 </section>;
}
