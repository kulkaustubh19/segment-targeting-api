"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { ArrowUpRight, Basket, BookOpen, Beer, HeartPulse, Info, Leaf, Newspaper, Plane, Shirt, Sparkles, Utensils, Zap, type LucideIcon } from "lucide-react";
import type { CreativeData, CreativeFormat, CreativeIcon } from "@/lib/creatives";
const icons:Record<CreativeIcon,LucideIcon>={food:Utensils,basket:Basket,energy:Zap,shirt:Shirt,news:Newspaper,book:BookOpen,plane:Plane,snack:Sparkles,brew:Beer,health:HeartPulse,pages:Leaf};
export default function AdCreative({data,format=data.format,onClick,clicked=false,preview=false}:{data:CreativeData;format?:CreativeFormat;onClick?:()=>void;clicked?:boolean;preview?:boolean}) {
 const [remaining,setRemaining]=useState(5),[companion,setCompanion]=useState(false),[whyOpen,setWhyOpen]=useState(false);
 const Icon=icons[data.icon];
 useEffect(()=>{setRemaining(5);setCompanion(false);setWhyOpen(false);},[data.brand,data.headline,format]);
 useEffect(()=>{if(format!=="video"||companion)return;const timer=setTimeout(()=>{if(remaining>1)setRemaining(remaining-1);else{setRemaining(0);setCompanion(true);}},1000);return()=>clearTimeout(timer);},[format,companion,remaining]);
 const effective:CreativeFormat=format==="video"&&companion?"companion":format;
 const style={"--ad-paper":data.colours.paper,"--ad-ink":data.colours.ink,"--ad-accent":data.colours.accent,"--ad-on-accent":data.colours.onAccent} as CSSProperties;
 const compact=effective==="thumbnail"||effective==="companion";
 return <div className={`ad-unit ad-unit--${effective} ${preview?"ad-unit--preview":""}`} style={style} role="group" aria-label={`${data.brand} ${effective} ad`}>
  <div className="ad-disclosure"><span>{effective==="native"?"Sponsored · Ad":"Ad"}</span>{format==="video"&&!companion&&<span role="timer" aria-label={`Skip in ${remaining} seconds`}>Ad · Skip in {remaining}</span>}</div>
  <div className="ad-brand"><span className={`ad-mark ad-mark--${data.mark}`} aria-hidden><span>{data.initials}</span></span><span>{data.brand}</span></div>
  <div className="ad-art" aria-hidden><span className="ad-art-orbit"/><span className="ad-art-icon"><Icon size={compact?28:49} strokeWidth={1.6}/></span><span className="ad-art-spark">✦</span></div>
  <div className="ad-copy"><p className="ad-headline">{data.headline}</p><p className="ad-subline">{data.subline}</p>{data.matched.length>0&&<span className="ad-matched">Matched: {data.matched.join(" · ")}</span>}</div>
  <div className="ad-footer"><button type="button" className="ad-cta" onClick={onClick ?? (() => setWhyOpen(true))} disabled={clicked} aria-label={`${data.brand}: ${data.cta}${preview?" (comparison preview)":""}`}>{clicked?"Click recorded":data.cta}<ArrowUpRight size={12} aria-hidden/></button><button type="button" className="ad-why" aria-expanded={whyOpen} onClick={()=>setWhyOpen(!whyOpen)}><Info size={12} aria-hidden/><span>Why this ad won</span></button></div>
  {whyOpen&&<div className="ad-explanation" role="status">{data.why}{preview&&<span> · Comparison preview; clicks are not logged.</span>}</div>}
 </div>;
}
