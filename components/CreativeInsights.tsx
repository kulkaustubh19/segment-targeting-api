"use client";
import { savedCases } from "@/lib/demoCases";
import type { Assumptions } from "@/lib/trafficAnalytics";
import IntegrationApiInspector from "./IntegrationApiInspector";
import { Info } from "lucide-react";

export default function CreativeInsights({brandId,name,rates}:{brandId:string;name:string;rates:Assumptions}) {
  // Counterfactual creative CTRs are illustrative, not observed auction results.
  const contexts=savedCases.map(page=>{
    const fit=page.fits[brandId]??0;
    const rate=rates.generic+(rates.moment-rates.generic)*fit;
    return {page,fit,rate};
  });
  const eligible=contexts.filter(context=>context.fit>0);
  const best=[...eligible].sort((a,b)=>b.rate-a.rate)[0];
  const average=contexts.reduce((sum,context)=>sum+context.rate,0)/contexts.length;
  const insights:{title:string;text:string}[]=[];
  if(best) insights.push({title:"Best context",text:`${[...best.page.topics,...best.page.moments].join(" · ").replaceAll("_"," ")}: ${average>0?(best.rate/average).toFixed(1):"0.0"}× average CTR (${best.rate.toFixed(2)}%)`});
  else insights.push({title:"Best context",text:"No matching creative in the seven demo scenarios."});
  if(brandId==="freshcart") {
    const match=savedCases.find(page=>page.id==="cricket-live")!;
    const matchFit=match.rainFits?.freshcart??match.fits.freshcart??0;
    const matched=rates.generic+(rates.moment-rates.generic)*matchFit;
    const wrong=rates.generic;
    insights.push({title:"Mismatch",text:`Recipe creative on a live-match + rainy-evening page: ${wrong.toFixed(2)}% CTR vs ${matched.toFixed(2)}% for the match creative. Match creative CTR difference: ${matched-wrong>=0?"+":""}${(matched-wrong).toFixed(2)} percentage points.`});
  }
  if(brandId==="fanstore") {
    const hindi=contexts.find(context=>context.page.id==="hindi-victory")!;
    insights.push({title:"Language",text:`Hindi page: Hindi creative ${hindi.rate.toFixed(2)}% CTR vs English ${rates.topic.toFixed(2)}% (${(hindi.rate-rates.topic).toFixed(2)} percentage points difference).`});
  }
  const actions:Record<string,string>={freshcart:"Keep ingredient and match-snack creatives separate; add evening-rain copy.",fanstore:"Add Hindi creative for celebration pages.",streamplay:"Add live-match creative for evening fixtures.",dailybrief:"Keep calm, verified-news creative for serious stories.",littlereaders:"Add reading-after-play creative for kids cricket.",skygear:"Add a meteor-shower viewing creative.",technest:"Add launch-day copy for newly published phone pages.",powerup:"Add a positive live-cricket creative.",brewhouse:"Use adult-only recipe placements and responsible copy.",chaileaf:"Add rainy-evening cooking copy.",traveljet:"Add a travel-specific creative; exclude accident coverage.",shopmore:"Add product-launch comparison copy."};
  return <section className="card"><div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold">Creative insights · {name}</h3><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-600">simulated · assumed inputs</span></div><span className="inline-flex items-center gap-1 text-xs text-indigo-800">How calculated<IntegrationApiInspector openOnHover={false} title="Creative insights" dialogLabel="Creative insights assumptions" content={<p className="p-4 text-xs">Aggregated by context label only; no user data. Simulated CTR values. Best-context rates interpolate between the assumed generic and moment CTR using saved fit labels across seven pages; the average includes all seven. Mismatch compares recipe copy at the generic CTR with match copy at the rain-match fit-adjusted CTR; English on Hindi pages uses topic CTR. These are hypothetical creative comparisons, not changes to auction bids or winners.</p>}><span className="inline-flex p-1"><Info size={13} aria-hidden/></span></IntegrationApiInspector></span><div className="mt-3 grid gap-3 md:grid-cols-3">{insights.slice(0,3).map(insight=><div key={insight.title} className="rounded-lg border border-slate-200 p-3"><h4 className="text-xs font-bold">{insight.title}</h4><p className="mt-2 text-xs text-slate-600">{insight.text}</p></div>)}</div><p className="mt-4 text-xs"><strong>Suggested action: </strong>{actions[brandId]??"Add a creative for the deal’s strongest matching context."}</p></section>;
}
