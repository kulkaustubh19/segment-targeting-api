"use client";
import { useEffect, useRef, useState } from "react";
import { validateUnderstanding, type UnderstandingResult } from "@/lib/understanding";
import type { Channel } from "@/lib/simulatorData";
import Image from "next/image";
import AIBadge from "./AIBadge";
async function capture(file:File) {
 const url=URL.createObjectURL(file),video=document.createElement("video");video.muted=true;video.playsInline=true;video.preload="auto";
 function wait(event:string,action:()=>void) {return new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>done(new Error("Clip could not be decoded. Try another file.")),8000);const success=()=>done(),error=()=>done(new Error("This video format is not supported."));function done(reason?:Error){clearTimeout(timer);video.removeEventListener(event,success);video.removeEventListener("error",error);reason?reject(reason):resolve();}video.addEventListener(event,success,{once:true});video.addEventListener("error",error,{once:true});action();});}
 try {
  await wait("loadeddata",()=>{video.src=url;video.load();});
  if(!Number.isFinite(video.duration)||video.duration<=0||!video.videoWidth||!video.videoHeight)throw new Error("Choose a playable clip.");
  const canvas=document.createElement("canvas"),scale=Math.min(1,512/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw new Error("Frame capture is unavailable in this browser.");
  const frames:string[]=[];
  for(const fraction of [.1,.35,.6,.85]){await wait("seeked",()=>{video.currentTime=video.duration*fraction;});ctx.drawImage(video,0,0,canvas.width,canvas.height);frames.push(canvas.toDataURL("image/jpeg",.7));}
  return frames;
 }finally{video.pause();video.removeAttribute("src");video.load();URL.revokeObjectURL(url);}
}
export default function TryOwn({disabled,channel:activeChannel,onReady,onBusy,onCall}:{disabled:boolean;channel:Channel;onReady:(result:UnderstandingResult,channel:Channel,originalText?:string)=>void;onBusy:(busy:boolean)=>void;onCall:(request:unknown,response:unknown,status:number,latency:number)=>void}) {
 const [open,setOpen]=useState(false),[tab,setTab]=useState("Paste link"),[url,setURL]=useState(""),[text,setText]=useState(""),[title,setTitle]=useState(""),[transcript,setTranscript]=useState(""),[frames,setFrames]=useState<string[]>([]),[working,setWorking]=useState(false),[error,setError]=useState(""),[result,setResult]=useState<UnderstandingResult|null>(null);
 const controller=useRef<AbortController|null>(null),generation=useRef(0);
 useEffect(()=>()=>{generation.current++;controller.current?.abort();},[]);
 async function upload(file?:File) {
  if(!file)return;const token=++generation.current;setFrames([]);setError("");setResult(null);
  if(!file.type.startsWith("video/")||file.size>100*1024*1024){setError("Choose a video clip under 100 MB.");return;}
  setWorking(true);onBusy(true);
  try{const images=await capture(file);if(token===generation.current){setFrames(images);setTitle(file.name.replace(/\.[^.]+$/,""));}}
  catch(error){if(token===generation.current)setError(error instanceof Error?error.message:"Clip capture failed.");}
  finally{if(token===generation.current){setWorking(false);onBusy(false);}}
 }
 async function analyse() {
  if(working||disabled)return;setWorking(true);onBusy(true);setError("");const token=++generation.current;
  controller.current?.abort();const abort=new AbortController();controller.current=abort;
  const timer=setTimeout(()=>abort.abort(),tab==="Upload clip"?16000:9000);
  const channel:Channel=tab==="Upload clip"?"video":tab==="Paste link"?"web":activeChannel;
  const payload=tab==="Paste link"?{url,channel}:tab==="Paste text"?{text,channel}:{frames:frames.map(frame=>frame.split(",")[1]),title,transcript,channel};
  const started=performance.now();
  const safeRequest=tab==="Upload clip"?{channel,frameCount:frames.length,title,transcript,images:"4 JPEGs · binary omitted"}:payload;
  try {
   const response=await fetch("/api/understand",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),signal:abort.signal});
   const data=await response.json();if(token!==generation.current)return;
   onCall(safeRequest,data,response.status,Math.round(performance.now()-started));
   if(!response.ok)throw new Error(typeof data.error==="string"?data.error:"Could not analyse this content.");
   const parsed=validateUnderstanding(data);
   if(!parsed||!["gemini","simulated"].includes(data.source)||!["fetched","blocked","not_applicable"].includes(data.fetchStatus))throw new Error("The service returned an unreadable card. Please retry.");
   const output:UnderstandingResult={...parsed,source:data.source,model:typeof data.model==="string"?data.model:null,fallbackModel:data.fallbackModel===true,pageLanguage:typeof data.pageLanguage === "string" ? data.pageLanguage : undefined,fetchStatus:data.fetchStatus,title:typeof data.title==="string"?data.title:undefined,url:typeof data.url==="string"?data.url:undefined};
   setResult(output);onReady(output,channel,typeof data.excerpt === "string" ? data.excerpt.slice(0,3000) : undefined);
  }catch(error){if(token===generation.current)setError(abort.signal.aborted?"Analysis timed out. Please retry; your previous result is safe.":error instanceof Error?error.message:"Service unavailable. Please retry.");}
  finally{clearTimeout(timer);if(token===generation.current){setWorking(false);onBusy(false);}}
 }
 return <details className="mt-3" open={open} onToggle={event=>setOpen(event.currentTarget.open)}><summary className="cursor-pointer list-none text-xs font-semibold text-indigo-700 underline underline-offset-4">Try your own</summary>{open&&<div className="mt-3 space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4"><div role="tablist" aria-label="Your content input" className="flex flex-wrap gap-2">{["Paste link","Paste text","Upload clip"].map(value=><button type="button" role="tab" aria-selected={tab===value} key={value} disabled={working||disabled} className={tab===value?"btn-primary btn-compact":"btn-secondary btn-compact"} onClick={()=>{setTab(value);setError("");setResult(null);}}>{value}</button>)}</div>
 {tab==="Paste link"&&<label className="block text-xs font-semibold">Public page link<input type="url" maxLength={3000} className="field mt-1" value={url} disabled={working||disabled} onChange={event=>setURL(event.target.value)} placeholder="https://…"/></label>}
 {tab==="Paste text"&&<label className="block text-xs font-semibold">Content<textarea rows={4} maxLength={3000} className="field mt-1" value={text} disabled={working||disabled} onChange={event=>setText(event.target.value)} placeholder="Paste up to 3,000 characters…"/></label>}
 {tab==="Upload clip"&&<><label className="block text-xs font-semibold">Video file · stays in your browser<input type="file" accept="video/*" className="field mt-1" disabled={working||disabled} onChange={event=>void upload(event.target.files?.[0])}/></label>{frames.length>0&&<div className="grid grid-cols-4 gap-2">{frames.map((frame,index)=><Image unoptimized width={512} height={288} key={index} src={frame} alt={`Preview frame at ${[10,35,60,85][index]} percent`} className="aspect-video w-full rounded object-cover"/>)}</div>}<p className="text-[11px] text-slate-600">Only 4 frames sent · video never uploaded</p><label className="block text-xs font-semibold">Title<input className="field mt-1" maxLength={3000-transcript.length} value={title} disabled={working||disabled} onChange={event=>setTitle(event.target.value)}/></label><label className="block text-xs font-semibold">Transcript (optional)<textarea className="field mt-1" rows={2} maxLength={3000-title.length} value={transcript} disabled={working||disabled} onChange={event=>setTranscript(event.target.value)}/></label></>}
 <div className="flex flex-wrap items-center gap-3"><button type="button" className="btn-primary btn-compact" disabled={working||disabled||(tab==="Paste link"?!url.trim():tab==="Paste text"?!text.trim():frames.length!==4)} onClick={()=>void analyse()}>{working?"Preparing…":"Analyse content"}</button>{result&&<><AIBadge source={result.source} model={result.model} fallbackModel={result.fallbackModel}/><span className="text-xs text-slate-600">Ready · press Play</span></>}</div>{error&&<p role="alert" className="text-xs text-red-800">{error}</p>}</div>}</details>;
}
