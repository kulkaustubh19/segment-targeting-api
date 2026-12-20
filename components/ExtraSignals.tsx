"use client";
import type { ContextCard } from "@/lib/data";
import type { Provenance, SignalKey } from "@/lib/attributes";
import IntegrationApiInspector from "./IntegrationApiInspector";
const icons={ai:"✓ AI",fallback:"~ fallback",default:"○ default",missing:"✕ missing"};
export function SignalSource({label,signal}:{label:string;signal?:Provenance}) {
 if(!signal)return null;
 return <IntegrationApiInspector title={label+" · how it's used"} dialogLabel={label+" source and effect"} content={<div className="space-y-2 p-3 text-xs"><p className="font-semibold">{icons[signal.status]}</p><p>{signal.source} → {signal.effect}</p></div>}><span className="inline-flex rounded-md bg-white/80 px-2 py-1 text-[10px] text-slate-700">{icons[signal.status]}</span></IntegrationApiInspector>;
}
export default function ExtraSignals({card}:{card:ContextCard}) {
 const a=card.attributes;if(!a)return null;
 const chips:{key:SignalKey;label:string;value:string;colour?:string}[]=[
  {key:"intent",label:"Intent",value:a.intent??"None"},
  {key:"audienceAge",label:"Audience age",value:a.audienceAge},
  ...a.brandsMentioned.map(brand=>({key:"brandsMentioned" as const,label:"Brand mentioned",value:brand.name+" · "+brand.sentiment,colour:brand.sentiment==="negative"?"bg-red-50 text-red-800":brand.sentiment==="positive"?"bg-emerald-50 text-emerald-800":"bg-slate-100 text-slate-700"})),
  ...(!a.brandsMentioned.length?[{key:"brandsMentioned" as const,label:"Brands mentioned",value:"None"}]:[]),
  {key:"occasion",label:"Occasion",value:a.occasion??"None"},
  {key:"localRelevance",label:"Local relevance",value:a.localRelevance??"None"},
  {key:"language",label:"Language",value:a.language},
  {key:"qualityScore",label:"Quality",value:Math.round(a.qualityScore)+"/100"},
 ];
 return <section className="mt-4 border-t border-slate-100 pt-3" aria-label="More signals"><div className="mb-2 flex flex-wrap justify-between gap-2 text-[11px]"><h4 className="font-semibold">More signals</h4><span>Data completeness: {a.completeness}/10</span></div><div className="flex flex-wrap gap-2">{chips.map((chip,index)=>{const p=a.provenance[chip.key];return <IntegrationApiInspector key={chip.key+index} title={chip.label+" · how it's used"} dialogLabel={chip.label+" how it's used"} content={<div className="space-y-2 p-3 text-xs"><p className="font-semibold">{icons[p.status]}</p><p>{p.source} → {p.effect}</p></div>}><span className={`inline-flex max-w-full flex-wrap gap-1 rounded-md px-2 py-1 text-[10px] ${chip.colour??"bg-slate-100 text-slate-700"}`}><span>{icons[p.status]}</span><strong>{chip.label}:</strong><span>{chip.value}</span></span></IntegrationApiInspector>;})}<IntegrationApiInspector title="Confidence · how it's used" dialogLabel="Confidence calculation" content={<div className="space-y-2 p-3 text-xs">{card.understanding?.labelsSource ? <p>Confidence {a.confidence.toFixed(2)} comes from the selected, validated context card. It directly scales the auction fit score.</p> : a.provenance.topic.source.includes("Saved demo") ? <p>Saved, simulated confidence: {a.confidence.toFixed(2)}. Reviewed demo assessments are fixed for recording stability.</p> : <p>Base confidence {a.baseConfidence.toFixed(2)} − 0.1 per fallback − 0.2 per default/missing (all input signals), clamped to 0–1.</p>}<p>Confidence multiplies the whole fit score; no signal is filled merely to increase a score.</p><p>Adjusted: {a.confidence.toFixed(2)}</p></div>}><span className="inline-flex rounded-md bg-indigo-50 px-2 py-1 text-[10px] text-indigo-800">{a.fallbacks.length ? "~ fallback · " : "✓ AI · "}Confidence {Math.round(a.confidence*100)}%</span></IntegrationApiInspector></div></section>;
}
