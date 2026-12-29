type Place={label:string,lat:number,lon:number};
type ForecastDay={date:string,code:number|null,low:number|null,high:number|null};
type Weather={now:number,code:number,feels:number|null,days:ForecastDay[]};
export const WEATHER_TTL_MS:number;
export function readForecast(place:Place|null,now?:number):{weather:Weather,remainingMs:number}|null;
export function writeForecast(place:Place|null,weather:Weather,now?:number):boolean;
export function forgetForecast(place:Place|null):void;
