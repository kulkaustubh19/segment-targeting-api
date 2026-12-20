"use client";

import { Flag } from "lucide-react";
import { useState } from "react";
import type { CacheEntry, ContextCard } from "@/lib/data";
import { mockCall } from "@/lib/api";
import { useContextStore } from "@/lib/store";

export default function ContextCardTools({ entry, card, disabled }: { entry: CacheEntry; card: ContextCard; disabled: boolean }) {
  const store = useContextStore();
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState(card.topics[0] ?? "general");
  const [suggested, setSuggested] = useState("");
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const score = Math.round(Math.max(0, Math.min(1, (card.attributes ? card.attributes.qualityScore / 100 : entry.qualityScore))) * 100);
  const pending = store.labelCorrectionQueue.filter(item => item.url === card.url && item.status === "pending");
  return <div className="space-y-3 border-t border-slate-100 pt-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><span className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-semibold ${score < 60 ? "bg-amber-50 text-amber-900" : "bg-emerald-50 text-emerald-800"}`}>Quality score {score}/100</span><button type="button" disabled={disabled} aria-expanded={open} aria-label="Report wrong label" title="Report wrong label" className="grid size-8 place-items-center rounded-lg text-indigo-700 hover:bg-indigo-50" onClick={() => { setOpen(!open); setSubmitted(false); }}><Flag size={15} aria-hidden /></button></div>
    {score < 60 && <p className="text-[11px] text-amber-900">No premium moment labels or deals</p>}
    {open && <form className="space-y-3 rounded-lg bg-slate-50 p-3" onSubmit={event => {
      event.preventDefault();
      const label = suggested.trim().toLowerCase().replaceAll(" ", "_");
      if (!label || !reason.trim() || label === current) return;
      const correction = { url: card.url, contextSnapshot: card, field: "topics" as const, currentLabel: current, proposedLabels: [...new Set([...card.topics.filter(topic => topic !== current), label])], reason: reason.trim() };
      store.queueLabelCorrection(correction);
      store.recordApiCall(mockCall("POST", "/context/label-corrections", correction, { status: "pending", applied: false }, 202, 25));
      setOpen(false); setSubmitted(true); setSuggested(""); setReason("");
    }}><label className="block text-xs font-semibold text-slate-600">Current label<select className="field mt-1" value={current} disabled={disabled} onChange={event => setCurrent(event.target.value)}>{(card.topics.length ? card.topics : ["general"]).map(label => <option key={label}>{label}</option>)}</select></label><label className="block text-xs font-semibold text-slate-600">Suggested label<input className="field mt-1" maxLength={60} required value={suggested} disabled={disabled} onChange={event => setSuggested(event.target.value)} /></label><label className="block text-xs font-semibold text-slate-600">Reason<textarea className="field mt-1" rows={2} maxLength={240} required value={reason} disabled={disabled} onChange={event => setReason(event.target.value)} /></label><div className="flex gap-2"><button type="submit" disabled={disabled || !reason.trim() || !suggested.trim() || suggested.trim().toLowerCase().replaceAll(" ", "_") === current} className="btn-primary btn-compact">Submit report</button><button type="button" onClick={() => setOpen(false)} className="btn-secondary btn-compact">Cancel</button></div></form>}
    {submitted && <p role="status" className="text-xs font-semibold text-emerald-800">Report queued · awaiting review</p>}
    {pending.length > 0 && <details><summary className="cursor-pointer text-[11px] font-semibold text-slate-600">Pending corrections · {pending.length}</summary><ul className="mt-2 space-y-2 text-[11px] text-slate-600">{pending.map(item => <li key={item.id} className="rounded-lg bg-slate-50 p-2"><p className="font-semibold">{item.currentLabel ?? "Topic"} → {item.proposedLabels.join(", ")}</p><p className="mt-1 break-words">{item.reason}</p></li>)}</ul></details>}
  </div>;
}
