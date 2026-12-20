import type { SignalGroups } from "@/lib/signals";
import ExtraSignals, { SignalSource } from "./ExtraSignals";
import SimulatedTag from "./SimulatedTag";

const groups = [
  { key: "topic", letter: "A", label: "Topic", color: "border-indigo-200 bg-indigo-50", ink: "text-indigo-800", badge: "bg-indigo-100 text-indigo-800" },
  { key: "tone", letter: "B", label: "Tone & risk", color: "border-amber-200 bg-amber-50", ink: "text-amber-900", badge: "bg-amber-100 text-amber-900" },
  { key: "contentType", letter: "C", label: "Content type", color: "border-violet-200 bg-violet-50", ink: "text-violet-800", badge: "bg-violet-100 text-violet-800" },
  { key: "moment", letter: "D", label: "Moment", color: "border-emerald-200 bg-emerald-50", ink: "text-emerald-800", badge: "bg-emerald-100 text-emerald-800" },
] as const;

export default function SignalsCollected({ signals, baseline = false, momentsEnabled = true, embedded = false }: { signals: SignalGroups; baseline?: boolean; momentsEnabled?: boolean; embedded?: boolean }) {
  return <section className={embedded ? "min-w-0 p-3" : "card lg:col-span-2"} aria-label={embedded ? "Context signal groups" : "Signals collected"}>{!embedded && <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-bold">Signals collected</h2><SimulatedTag /></div>}<div className={embedded ? "grid gap-3 sm:grid-cols-2" : "grid gap-3 sm:grid-cols-2 xl:grid-cols-4"}>{groups.map(group => {
    const signal = signals[group.key];
    const absent = baseline && group.key !== "topic" || !momentsEnabled && group.key === "moment";
    return <section key={group.key} className={`min-w-0 rounded-xl border p-4 ${absent ? "border-slate-200 bg-slate-100" : group.color}`} aria-label={`${group.letter} ${group.label}`} aria-live="polite"><div className="flex items-center gap-2"><span className={`grid size-6 place-items-center rounded-md font-mono text-xs font-bold ${group.badge}`}>{group.letter}</span><h3 className={`text-xs font-bold ${group.ink}`}>{group.label}</h3>{signal.ready && !baseline && <SignalSource label={group.label} signal={signals.card?.attributes?.provenance[group.key === "tone" ? "riskTier" : group.key === "moment" ? "weather" : group.key]} />}</div><p className="mt-2 text-[10px] text-slate-600">{absent ? baseline ? "Not in baseline" : "Moment controls off" : signal.ready ? signal.source : "Awaiting pipeline"}</p>{!signal.ready || absent ? <p className="mt-4 text-xs text-slate-600">{absent ? "—" : "Pending"}</p> : <div className="flow-step mt-3 text-xs text-slate-700">
      {group.key === "topic" && <><div className="mb-3 flex flex-wrap gap-1.5">{signals.topic.values.map(topic => <span key={topic} className="rounded-md bg-white px-2 py-1 font-mono text-[10px] text-indigo-800">{topic}</span>)}</div><dl className="space-y-2">{signals.topic.evidence.map(item => <div key={item.label}><dt className="text-[10px] font-semibold text-slate-600">{item.label}</dt><dd className="mt-0.5 break-words text-[11px] leading-relaxed">{item.value}</dd></div>)}</dl></>}
      {group.key === "tone" && <><dl className="space-y-2"><div className="flex flex-wrap justify-between gap-1"><dt>Mood</dt><dd className="font-semibold capitalize">{signals.tone.mood}</dd></div><div className="flex flex-wrap justify-between gap-1"><dt>Tier</dt><dd className={`rounded-full px-2 py-0.5 font-semibold ${signals.tone.tier === "Unsafe" ? "bg-red-100 text-red-800" : signals.tone.tier === "Sensitive" ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-800"}`}>{signals.tone.tier}</dd></div></dl><h4 className="mt-3 font-mono text-[10px] font-semibold">notFor[]</h4><div className="mt-1.5 flex flex-wrap gap-1">{signals.tone.notFor.length ? signals.tone.notFor.map(industry => <span key={industry} className="rounded-md bg-white px-2 py-1 text-[10px] text-red-800">{industry}</span>) : <span className="text-[11px]">None</span>}</div></>}
      {group.key === "contentType" && <span className="inline-flex rounded-md bg-white px-2.5 py-1.5 font-mono text-xs text-violet-800">{signals.contentType.value}</span>}
      {group.key === "moment" && <dl className="space-y-2">{signals.moment.values.map(item => <div key={item.label} className="flex flex-wrap justify-between gap-1"><dt className="text-slate-600">{item.label}</dt><dd className="font-semibold">{item.value}</dd></div>)}</dl>}
    </div>}</section>;
  })}</div>{!baseline && signals.card && signals.topic.ready && <ExtraSignals card={signals.card}/>}</section>;
}
