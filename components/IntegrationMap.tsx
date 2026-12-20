"use client";

import type { ReactNode } from "react";
import { ArrowRight, ChevronDown, CornerDownLeft } from "lucide-react";
import type { IntegrationToggles } from "@/lib/data";
import type { PipelinePlan, PipelineStep } from "@/lib/pipeline";
import SimulatedTag from "./SimulatedTag";
import IntegrationApiInspector from "./IntegrationApiInspector";

const controls = [
  { key: "hidePageText", label: "Hide page text (headline only)" },
  { key: "noWeatherData", label: "No weather data" },
  { key: "contextSlow", label: "Context service slow (>10 ms)" },
  { key: "killSwitch", label: "Kill switch: context off" },
] as const;

export default function IntegrationMap({ plan, revealed, playing, finished, baseline, toggles, onToggle, children, activeStep }: {
  plan: PipelinePlan | null; revealed: number; playing: boolean; finished: boolean; baseline: boolean;
  children?: ReactNode; activeStep?: PipelineStep;
  toggles: IntegrationToggles; onToggle: (key: keyof IntegrationToggles, value: boolean) => void;
}) {
  const current = finished ? undefined : activeStep ?? plan?.steps[revealed - 1];
  const active = current?.path === "deep" ? "deep" : ({ "fast-0": "request", "fast-1": "context", "fast-2": "context", "fast-3": "context", "fast-4": "moment", "fast-5": "suitability", "fast-6": "enricher", "fast-7": "auction", "fast-8": "serving", "fast-9": "logging", "fast-type": "context", "fast-filter": "suitability", "fast-fit": "demand" } as Record<string, string>)[current?.id ?? ""];
  const visible = plan?.steps.slice(0, revealed) ?? [];
  const componentSteps: Record<string, string[]> = { request: ["fast-0"], context: ["fast-1", "fast-2", "fast-3", "fast-type"], moment: ["fast-4"], suitability: ["fast-5", "fast-filter"], demand: ["fast-fit", "fast-6"], enricher: ["fast-6"], auction: ["fast-7"], serving: ["fast-8"], logging: ["fast-9"], signals: ["deep-2"] };
  function node(id: string, title: string, detail?: string, existing = false) {
    const publisherInput = id === "signals" && current?.id === "deep-2" && (current.passed as { source?: string })?.source === "publisher";
    const highlighted = (active === id || id === "demand" && current?.id === "fast-5" || publisherInput) && !current?.notInBaseline && !(baseline && ["moment", "suitability", "enricher", "deep"].includes(id));
    const steps = visible.filter(step => id === "deep" ? step.path === "deep" : componentSteps[id]?.includes(step.id));
    const calls = steps.flatMap(step => step.api ? [step.api] : []).reverse();
    return <IntegrationApiInspector openOnHover={false} title={title} calls={calls} step={steps.at(-1)}><span aria-current={highlighted ? "step" : undefined} className={`block min-w-0 rounded-lg border p-3 ${highlighted ? "border-indigo-600 bg-indigo-100 ring-2 ring-indigo-300" : existing || baseline ? "border-slate-200 bg-slate-100" : "border-indigo-200 bg-indigo-50"}`}><span className={`block text-xs font-semibold ${existing || baseline ? "text-slate-700" : "text-indigo-900"}`}>{title}</span>{detail && <span className="mt-1 block text-[10px] leading-relaxed text-slate-600">{detail}</span>}<span className="mt-2 block text-[10px] font-medium text-indigo-800">Click to view payload</span>{highlighted && <span className="mt-2 inline-block text-[10px] font-bold text-indigo-800">{playing ? "Running" : "Current step"}</span>}</span></IntegrationApiInspector>;
  }
  const badge = plan?.integrationBadge ?? (toggles.killSwitch ? "Kill switch on" : toggles.contextSlow ? "Fallback: baseline · auction never blocked" : null);
  return <details className="min-w-0 rounded-xl border border-slate-200 bg-white lg:col-span-2">
    <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 p-5 text-sm font-bold"><span className="flex items-center gap-2">Integration map<ChevronDown size={15} aria-hidden /></span><span className="flex items-center gap-3 text-[10px] font-medium"><span className="text-slate-600">Grey · existing</span><span className="text-indigo-800">Indigo · new</span></span></summary>
    <div className="space-y-4 border-t border-slate-100 p-5">
      <p className="text-[10px] text-slate-600">Click a block to view its payload</p>
      {badge && <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">{badge}</p>}
      <div className="grid gap-3 sm:grid-cols-2">
        {node("signals", "Publisher signals input", "Unfetchable content → Context Service")}
        {node("moment", "Moment Service", "Weather · time · live events per city · refresh every 3 min → Suitability Engine")}
      </div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 p-3" role="region" aria-label="Ad server integration flow" tabIndex={0}>
        <div className="flex w-max items-center gap-2">
          {[
            ["request", "Ad request handler", "", true],
            ["context", "Context Service", "Cache lookup + quick guess", false],
            ["suitability", "Suitability Engine", "Labels + blocked categories → bid filter", false],
            ["demand", "Demand selection", "", true],
            ["enricher", "Bid Request Enricher", "Publisher controls → programmatic buyers", false],
            ["auction", "SSP auction", "Programmatic buyers", true],
            ["serving", "Creative serving", "", true],
            ["logging", "Logging", "", true],
          ].map(([id, title, detail, existing], index) => <div key={String(id)} className="flex items-center gap-2"><div className="w-40">{node(String(id), String(title), String(detail), Boolean(existing))}</div>{index < 7 && <ArrowRight size={15} aria-hidden className="shrink-0 text-slate-500" />}</div>)}
        </div>
      </div>
      <div className="grid gap-3 md:grid-cols-2">
        <section className="space-y-2 rounded-lg border border-dashed border-indigo-200 p-3"><h3 className="text-[10px] font-semibold text-indigo-900">Background · outside the auction</h3>{node("deep", "Deep Path workers + AI", "Context MISS → Cost gate → Fetch / publisher signals → AI → Quality check → Context cache")}{toggles.aiUnavailable && <p className="text-[10px] text-amber-900">AI unavailable → simple classifier <span className="ml-1 rounded bg-amber-50 px-1.5 py-0.5 font-semibold">Simulated</span></p>}</section>
        <section className="space-y-2 rounded-lg border border-dashed border-indigo-200 p-3"><h3 className="flex items-center gap-1 text-[10px] font-semibold text-indigo-900"><CornerDownLeft size={12} aria-hidden />Feedback loop</h3>{node("logging", "Logging → Analytics → Context cache", "Tag-level impressions and clicks inform future context corrections")}</section>
      </div>
      <section className="rounded-lg border border-slate-200 bg-slate-50 p-3" aria-label="Integration contract"><div className="flex items-center justify-between gap-2"><h3 className="text-xs font-bold">Integration contract</h3><SimulatedTag /></div><dl className="mt-3 grid grid-cols-2 gap-3 text-[11px] sm:grid-cols-4">{[["Lookup timeout", "10 ms"], ["Schema", "ctx-v1"], ["On failure", "Continue with baseline"], ["Kill switch", "Available"]].map(([label, value]) => <div key={label}><dt className="text-slate-600">{label}</dt><dd className="mt-1 font-semibold">{value}</dd></div>)}</dl></section>
      {children}
      <details className="rounded-lg border border-slate-200 p-3"><summary className="cursor-pointer text-xs font-semibold text-slate-600">Test failure modes</summary><fieldset className="mt-4 grid gap-3 sm:grid-cols-2"><legend className="sr-only">Integration failure tests</legend>{controls.map(({ key, label }) => <label key={key} className="flex items-start gap-2 text-xs font-medium text-slate-700"><input type="checkbox" role="switch" checked={toggles[key]} disabled={playing} onChange={event => onToggle(key, event.target.checked)} className="mt-0.5 size-4 shrink-0 accent-indigo-700" />{label}</label>)}</fieldset></details>
    </div>
  </details>;
}
