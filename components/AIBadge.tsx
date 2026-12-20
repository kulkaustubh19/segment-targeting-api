"use client";
import IntegrationApiInspector from "./IntegrationApiInspector";
export default function AIBadge({source,model,fallbackModel=false}:{source:"gemini"|"simulated";model:string|null;fallbackModel?:boolean}) {
 return <IntegrationApiInspector title={source==="gemini"?"Live AI (Gemini)":"Simulated"} dialogLabel="AI source" content={<div className="space-y-2 p-4 text-xs"><p>Model: {model??"Local keyword + mood rules"}{fallbackModel?" · fallback model":""}</p><p>{source==="gemini"?"One AI read returns all content signals.":"No live AI result; conservative local classification."}</p></div>}><span className={"inline-flex rounded-full px-2 py-1 text-[10px] font-semibold "+(source==="gemini"?"bg-indigo-50 text-indigo-800":"bg-slate-100 text-slate-700")}>{source==="gemini"?"Live AI (Gemini)":"Simulated"}</span></IntegrationApiInspector>;
}
