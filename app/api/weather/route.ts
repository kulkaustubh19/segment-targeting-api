import { boundedJson,errorResponse,InputError,textInput } from "@/lib/server/guards";
import type { LiveWeather } from "@/lib/understanding";
export const runtime="nodejs";
export const maxDuration=8;
const locations:Record<string,[number,number]>={Mumbai:[19.076,72.8777],Delhi:[28.6139,77.209],Bangalore:[12.9716,77.5946],Chicago:[41.8781,-87.6298],"New York":[40.7128,-74.006]};
const globalCache=globalThis as typeof globalThis & {contextWeatherCache?:Map<string,{expires:number;data:LiveWeather}>};
const cache=globalCache.contextWeatherCache??=new Map();
export async function POST(request:Request) {
 const deadline=Date.now()+8000;
 try {
  const body=await boundedJson(request,deadline); if(Object.keys(body).some(key=>key!=="city"))throw new InputError("Choose a supported city."); const city=textInput(body.city,"City",true),location=locations[city];
  if(!location)throw new InputError("Choose one of the five supported cities.");
  const cached=cache.get(city);if(cached&&cached.expires>Date.now())return Response.json(cached.data,{headers:{"Cache-Control":"no-store"}});
  try {
   const url=new URL("https://api.open-meteo.com/v1/forecast");url.search=new URLSearchParams({latitude:String(location[0]),longitude:String(location[1]),current:"temperature_2m,weather_code,is_day",timezone:"auto"}).toString();
   const result=await fetch(url,{signal:AbortSignal.timeout(Math.max(1,Math.min(4000,deadline-Date.now()))),cache:"no-store"});if(!result.ok)throw new Error();
   const data=await result.json(),current=data.current;
   if(!current||typeof current.temperature_2m!=="number"||!Number.isFinite(current.temperature_2m)||typeof current.weather_code!=="number"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(current.time)||typeof data.utc_offset_seconds!=="number")throw new Error();
   if(![0,1,2,3,45,48,51,53,55,56,57,61,63,65,66,67,71,73,75,77,80,81,82,85,86,95,96,99].includes(current.weather_code))throw new Error();
   const code=current.weather_code,hour=Number(current.time.slice(11,13));
   const snow=[71,73,75,77,85,86].includes(code),rain=[51,53,55,56,57,61,63,65,66,67,80,81,82,95,96,99].includes(code);
   const value:LiveWeather={weather:snow?"Snow":rain?"Rain":current.temperature_2m>=32?"Hot":"Clear",tempC:current.temperature_2m,localTime:current.time,timeOfDay:hour>=5&&hour<12?"Morning":hour>=12&&hour<21?"Evening":"Night",updatedAt:new Date(Date.parse(current.time+"Z")-data.utc_offset_seconds*1000).toISOString()};
   cache.set(city,{expires:Date.now()+600000,data:value});return Response.json(value,{headers:{"Cache-Control":"no-store"}});
  }catch{return Response.json({unavailable:true},{headers:{"Cache-Control":"no-store"}});}
 }catch(error){return errorResponse(error);}
}
