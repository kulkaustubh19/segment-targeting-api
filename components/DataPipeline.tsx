"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ArrowRight, CheckCircle2, Circle } from "lucide-react";
import { comparisonStages, stageDifference, type ComparisonRun } from "@/lib/comparisonPipeline";
import type { PipelineStep } from "@/lib/pipeline";
import type { AuctionBid } from "@/lib/decision";
import IntegrationApiInspector from "./IntegrationApiInspector";
import AdCreative from "./AdCreative";
import { creativeFor } from "@/lib/creatives";
import type { ContextCard } from "@/lib/data";
import { fitFormula, enhancedFormula, baselineFormula } from "@/lib/inventory";
import SimulatedTag from "./SimulatedTag";

const deepNames = ["Queued", "Cost gate", "Fetch content", "Language detect", "AI understanding", "Quality check", "Card written to cache"];
const rowStyle = { gridTemplateColumns: "repeat(11, 156px) 180px", gap: 24 };
function StepDetails({ steps, missing, signals }: { steps: PipelineStep[]; missing?: string; signals?: ReactNode }) {
  return <div className="space-y-3 p-4 text-slate-700">{signals}{steps.some(step => ["fast-fit", "fast-7"].includes(step.id)) && <div className="space-y-2 rounded-lg bg-indigo-50 p-3 text-[11px]">{[fitFormula, enhancedFormula, baselineFormula].map(text => <p key={text}>{text}</p>)}</div>}{steps.some(step => step.id === "fast-1") && <p className="text-xs font-semibold text-indigo-800">Context lookup budget 10 ms; on timeout → baseline</p>}{Boolean(steps.flatMap(step => step.fallbacks ?? []).length) && <details><summary className="cursor-pointer text-xs font-semibold">Fallbacks used</summary><ul className="mt-2 space-y-1 text-[10px]">{[...new Set(steps.flatMap(step => step.fallbacks ?? []))].map(text => <li key={text}>{text}</li>)}</ul></details>}<h4 className="text-[10px] font-semibold uppercase">Received</h4><pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-50 p-2 font-mono text-[10px]">{JSON.stringify(steps[0]?.received ?? {}, null, 2)}</pre><h4 className="text-[10px] font-semibold uppercase">Did</h4><p className="text-xs">{missing ?? steps.map(step => step.did).join(" · ")}</p><h4 className="text-[10px] font-semibold uppercase">Passed on</h4><pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-slate-50 p-2 font-mono text-[10px]">{JSON.stringify(steps.at(-1)?.passed ?? {}, null, 2)}</pre></div>;
}
function Thumbnail({ winner, labels, complete }: { winner?: AuctionBid; labels?: ContextCard; complete: boolean }) {
 return complete && winner && labels ? <div aria-label="Winning creative thumbnail"><AdCreative data={creativeFor(winner, labels, "thumbnail")} preview /></div> : <div className="grid min-h-28 place-items-center rounded-lg border border-dashed border-slate-200 bg-white p-3 text-xs text-slate-500">Winning creative</div>;
}

export default function DataPipeline({ run, revealed, playing, contextSignals, readingAI = false }: { readingAI?: boolean; run: ComparisonRun | null; revealed: number; playing: boolean; contextSignals?: ReactNode }) {
  const viewport = useRef<HTMLDivElement>(null);
  const complete = Boolean(run && revealed >= run.frames.length);
  const current = readingAI ? 2 : run && revealed > 0 ? revealed - 1 : -1;
  const deepActive = Boolean(run && !run.enhanced.cacheHit && !run.enhanced.decision.baselineInfo);
  useEffect(() => {
    if (current < 0 || !viewport.current) return;
    const node = viewport.current.querySelector<HTMLElement>(`[data-column="${current}"]`);
    if (!node) return;
    const area = viewport.current;
    const left = node.getBoundingClientRect().left - area.getBoundingClientRect().left + area.scrollLeft;
    if (left < area.scrollLeft || left + node.offsetWidth > area.scrollLeft + area.clientWidth) area.scrollTo({ left: Math.max(0, left - area.clientWidth / 2 + node.offsetWidth / 2), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }, [current]);
  function cell(row: "baseline" | "enhanced", column: number) {
    const frame = run?.frames[column];
    const steps = (row === "baseline" ? frame?.baselineSteps : frame?.enhancedSteps) ?? [];
    const shown = Boolean(run && revealed > column);
    const basicDepth = row === "baseline" || Boolean(run?.enhanced.decision.baselineInfo);
    const absent = basicDepth && column === 4;
    const missing = absent ? "not modelled in this baseline" : undefined;
    const name = row === "enhanced" && column === 2 ? "Understand / AI read" : comparisonStages[column];
    const depth = (basicDepth ? { 2: "Broad category", 3: "Publisher format only", 5: "Keyword blocklist", 6: "category match × bid", 7: "Broad category in bid request", 8: "Basic category check" } : { 2: "Rich context card", 3: "Semantic content type", 5: "Meaning-based tone · risk tier · notFor tags", 6: "Fit score", 7: "Rich labels + moment deal ID", 8: "Returned creative category check" }) as Record<number, string>;
    const differs = run && row === "enhanced" && shown ? stageDifference(run, column) : null;
    const content = <span className={`flex min-h-28 flex-col justify-between gap-3 rounded-lg border p-3 ${absent ? "border-dashed border-slate-300 bg-white text-slate-500" : row === "baseline" ? "border-slate-200 bg-slate-100 text-slate-700" : "border-indigo-200 bg-indigo-50 text-indigo-950"} ${current === column && !complete ? "ring-2 ring-offset-1 " + (row === "baseline" ? "ring-slate-300" : "ring-indigo-400") : ""} ${!shown && !absent ? "opacity-50" : ""}`}><span className="text-xs font-semibold">{name}</span>{depth[column] && <span className="text-[10px] leading-relaxed">{depth[column]}</span>}{missing ? <span className="text-[10px]">{missing}</span> : <span className="flex items-center justify-between text-[10px]">{shown ? <CheckCircle2 size={14} aria-hidden /> : <Circle size={14} aria-hidden />}<span>{shown ? `${steps.reduce((sum, step) => sum + step.ms, 0)} ms` : readingAI && row === "enhanced" && column === 2 ? "Reading…" : "Waiting"}</span></span>}<span className="block text-[10px] font-medium text-indigo-800">Click to view payload</span></span>;
    return <div key={column} className="relative min-w-0" data-column={row === "enhanced" ? column : undefined}>{<IntegrationApiInspector openOnHover={false} title={`${row === "baseline" ? "Basic contextual" : "Context layer"} · ${name}`} dialogLabel={`${row} ${name} details`} content={<StepDetails steps={absent ? [] : steps} missing={missing ?? (!shown ? "Waiting for this stage to run." : undefined)} signals={row === "enhanced" && column === 2 ? contextSignals : undefined} />}>{content}</IntegrationApiInspector>}{column < comparisonStages.length - 1 && <span className="absolute -right-5 top-12 text-slate-400" aria-hidden><ArrowRight size={15} />{playing && current === column + 1 && <span className="pipeline-traveller absolute top-1 size-1.5 rounded-full bg-indigo-500" />}</span>}{differs && <span className="mt-2 block rounded bg-indigo-100 px-2 py-1 text-[10px] font-semibold text-indigo-900">differs · {differs}</span>}</div>;
  }
  return <section className="min-w-0 rounded-xl border border-slate-200 bg-white lg:col-span-2" aria-label="Data pipeline"><div className="flex flex-wrap items-center justify-between gap-3 p-5"><h2 className="text-sm font-bold">Data pipeline</h2><div className="flex flex-wrap gap-3 text-xs"><span>Ad decision time <strong>{run?.enhanced.fastMs ?? 0} ms</strong> <span className="rounded-full bg-indigo-50 px-2 py-1 text-[10px] text-indigo-800">AI not in this path</span></span><span>Background AI time <strong>{run?.enhanced.deepMs ?? 0} ms</strong> <span className="text-slate-600">doesn’t delay the ad</span></span><SimulatedTag/></div><span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-800">AI never runs inside the auction</span></div><div ref={viewport} role="region" aria-label="Aligned pipeline comparison" tabIndex={0} className="overflow-x-auto overscroll-x-contain border-t border-slate-100 p-5"><div className="w-max space-y-5">
    {(["baseline", "enhanced"] as const).map(row => <section key={row} aria-label={row === "baseline" ? "Basic contextual (assumed baseline)" : "With context layer"}><div className={`sticky left-0 mb-3 flex w-fit items-center gap-3 bg-white text-xs font-bold ${row === "baseline" ? "text-slate-600" : "text-indigo-800"}`}><h3>{row === "baseline" ? "Basic contextual (assumed baseline)" : "With context layer"}</h3><span className="font-mono text-[10px] font-normal">{run ? row === "baseline" ? run.baseline.fastMs : run.enhanced.fastMs : 0} ms</span><SimulatedTag />{row === "enhanced" && run?.enhanced.integrationBadge && <span className="text-amber-800">{run.enhanced.integrationBadge}</span>}</div><div className="grid items-start" style={rowStyle}>{comparisonStages.map((_, column) => cell(row, column))}<Thumbnail winner={row === "baseline" ? run?.baseline.winner : run?.enhanced.winner} labels={row === "baseline" ? run?.baseline.decision.loggedCard : run?.enhanced.decision.loggedCard} complete={complete} /></div></section>)}
    <section aria-label="Deep path (background)" className="rounded-xl py-3 outline outline-1 outline-dashed outline-slate-300"><div className="sticky left-0 mb-3 flex w-fit items-center gap-3 bg-white px-3 text-xs font-bold text-slate-600"><h3>Deep path (background)</h3><span className="text-[10px] font-normal">{deepActive ? "Parallel refresh · cache MISS" : run?.enhanced.decision.baselineInfo ? "Layer bypassed" : run?.enhanced.cacheHit ? "Idle · cache HIT" : "Runs on cache MISS"}</span></div><div className="grid items-start" style={rowStyle}>{comparisonStages.map((_, column) => {
      const step = run?.frames[column]?.deepSteps[0];
      const title = deepNames[column - 2];
      if (!title) return <div key={column} />;
      const shown = deepActive && revealed > column && step;
      const content = <span className={`flex min-h-28 flex-col justify-between rounded-lg border border-dashed p-3 ${shown ? "border-amber-300 bg-amber-50 text-amber-900" : "border-slate-200 bg-slate-50 text-slate-500"}`}><span className="text-xs font-semibold">{step?.name ?? title}</span><span className="mt-2 text-[10px]">{shown && step ? `${step.ms} ms` : deepActive ? "Waiting" : "Idle"}</span>{shown && step && step.badge && <span className="mt-1 text-[10px]">{step.badge}</span>}<span className="mt-2 block text-[10px] font-medium text-indigo-800">Click to view payload</span></span>;
      const infoStep: PipelineStep | undefined = shown && step ? step : title === "AI understanding" ? { id: "deep-ai-info", path: "deep", name: "AI understanding", fallbacks: run?.enhanced.decision.card.attributes?.fallbacks ?? [], position: 6, status: "done", ms: 0, received: { model: run?.enhanced.fastEntry.card.understanding?.model ?? null, source: run?.enhanced.fastEntry.card.understanding?.source ?? "simulated" }, did: "One AI read per page returns all signals; in production this runs ahead of time", passed: run?.enhanced.fastEntry.card.understanding ?? { note: "Press Play or analyse your own content" }, arrow: "all signals" } : undefined;
      return <div key={column}>{<IntegrationApiInspector openOnHover={false} title={infoStep?.name ?? title} dialogLabel={`${infoStep?.name ?? title} details`} content={<StepDetails steps={infoStep ? [infoStep] : []} missing={infoStep ? undefined : "No payload yet; this background stage is waiting or idle."} />}>{content}</IntegrationApiInspector>}</div>;
    })}<div /></div></section>
  </div></div></section>;
}
