"use client";
import { useEffect, useRef, useState } from "react";
import { type LiveWeather } from "@/lib/understanding";
export default function LiveWeatherControl({city,enabled,disabled,onToggle,onWeather,onCall}:{city:string;enabled:boolean;disabled:boolean;onToggle:(enabled:boolean)=>void;onWeather:(data:LiveWeather|null)=>void;onCall:(request:unknown,response:unknown,status:number,latency:number)=>void}) {
 const [weather,setWeather]=useState<LiveWeather|null>(null),[error,setError]=useState(false),[loading,setLoading]=useState(false),[age,setAge]=useState(0);
 const lastKnown=useRef<{city:string;data:LiveWeather}|null>(null);
 const callback=useRef({onWeather,onCall});callback.current={onWeather,onCall};
 useEffect(()=>{if(!enabled){setWeather(null);setError(false);return;}
  let active=true;const controllers=new Set<AbortController>();
  async function refresh(){const abort=new AbortController();controllers.add(abort);const timer=setTimeout(()=>abort.abort(),5000),started=performance.now();setLoading(true);
   try{const response=await fetch("/api/weather",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({city}),signal:abort.signal});const data=await response.json();if(!active)return;callback.current.onCall({city},data,response.status,Math.round(performance.now()-started));
    if(!response.ok||data.unavailable||!["Rain","Snow","Clear","Hot"].includes(data.weather)||!["Morning","Evening","Night"].includes(data.timeOfDay)||typeof data.tempC!=="number"||!Number.isFinite(Date.parse(data.updatedAt)))throw new Error();
    data.source = "live"; lastKnown.current={city,data};setWeather(data);setAge(Math.max(0,Math.floor((Date.now()-Date.parse(data.updatedAt))/60000)));setError(false);callback.current.onWeather(data);
   }catch{if(active){const previous=lastKnown.current;const available=previous?.city===city && Date.now()-Date.parse(previous.data.updatedAt)<3600000 ? {...previous.data,source:"last_known" as const}:null;setWeather(available);if(available)setAge(Math.max(0,Math.floor((Date.now()-Date.parse(available.updatedAt))/60000)));setError(true);callback.current.onWeather(available);}}finally{clearTimeout(timer);controllers.delete(abort);if(active)setLoading(false);}}
  setWeather(null);setError(false);void refresh();const timer=setInterval(()=>void refresh(),600000);
  return()=>{active=false;clearInterval(timer);controllers.forEach(controller=>controller.abort());};
 },[city,enabled]);
 useEffect(()=>{if(!weather)return;const timer=setInterval(()=>setAge(Math.max(0,Math.floor((Date.now()-Date.parse(weather.updatedAt))/60000))),60000);return()=>clearInterval(timer);},[weather]);
 return <div className="mt-3 flex flex-wrap items-center gap-3"><label className="flex items-center gap-2 text-xs text-slate-700"><input type="checkbox" role="switch" className="size-4 accent-indigo-700" checked={enabled} disabled={disabled} onChange={event=>onToggle(event.target.checked)}/>Use live weather</label>{enabled&&loading&&<span role="status" className="text-[11px] text-slate-600">Fetching weather…</span>}{enabled&&weather&&<span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] text-emerald-800" title={`${weather.tempC} °C · ${weather.localTime}`}>{error?"Last known":"Live"} · updated {age} min ago</span>}{enabled&&error&&!weather&&<span role="status" className="text-[11px] text-amber-900">Live feed unavailable · manual controls</span>}</div>;
}
