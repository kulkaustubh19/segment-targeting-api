"use client";

import { useEffect, useState } from "react";
import { analyticsSuggestions, turnaround } from "@/lib/analytics";
import { mockCall } from "@/lib/api";
import { useContextStore } from "@/lib/store";
import How from "./MetricInfo";
import Value from "./AnalyticsValue";

export function Suggestions({ brandId, dealId }: { brandId: string; dealId?: string }) {
  const store = useContextStore();
  return <section className="card" aria-label="AI suggestions — approval needed"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold">AI suggestions — approval needed</h3><span className="text-[10px] text-slate-600">simulated · assumed inputs</span></div><p className="mt-1 text-[11px] text-slate-600">Deal changes · human approval required</p><div className="mt-4 flex gap-3 overflow-x-auto pb-2">{analyticsSuggestions.filter(item => item.id !== "quickbite-moment-led" || brandId === "quickbite").map(item => {
    const missingDeal = item.id === "quickbite-moment-led" && !store.deals.some(deal => deal.brandId === "quickbite" && (!dealId || deal.id === dealId) && deal.curated && deal.enabled && deal.rulesApproved);
    const review = store.suggestionReviews[`${dealId ?? brandId}:${item.id}`];
    function act(status: "approved" | "rejected") {
      if (!store.reviewSuggestion(brandId, item.id, status, dealId)) return;
      store.recordApiCall(mockCall("POST", `/analytics/suggestions/${item.id}/${status === "approved" ? "approve" : "reject"}`, { brandId, dealId, humanDecision: status }, { status, result: status === "approved" ? item.result + " · " + item.impact : "Rejected · no buyer action queued" }, 200, 35));
    }
    return <article key={item.id} className="w-72 shrink-0 rounded-lg border border-slate-200 p-4"><h4 className="text-xs font-bold">{item.title}</h4><div className="mt-2 text-xs text-indigo-800"><How formula="Expected impact is an assumed planning input, not a measured forecast" inputs={item.impact} source="assumed input">{item.impact}</How></div>{missingDeal && !review && <p className="mt-2 text-xs text-slate-600">Create an active QuickBite deal first.</p>}{review ? <p className={`mt-3 text-[11px] font-semibold ${review.status === "approved" ? "text-emerald-800" : "text-slate-600"}`}>{review.result}</p> : <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn-primary btn-compact" disabled={missingDeal} aria-label={`Approve: ${item.title}`} onClick={() => act("approved")}>Approve</button><button type="button" className="btn-secondary btn-compact" aria-label={`Reject: ${item.title}`} onClick={() => act("rejected")}>Reject</button></div>}</article>;
  })}</div></section>;
}

export function LabelCorrections() {
  const store = useContextStore();
  const [now, setNow] = useState(Date.now);
  const [error, setError] = useState("");
  useEffect(() => { const timer = window.setInterval(() => setNow(Date.now()), 1000); return () => window.clearInterval(timer); }, []);
  return <section className="card" aria-label="Label corrections"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-sm font-bold">Label corrections</h3><span className="text-[10px] text-slate-600">simulated · assumed inputs</span><How formula="Count of pending label corrections" inputs={`pending=${store.labelCorrectionQueue.filter(item => item.status === "pending").length}; queue=${store.labelCorrectionQueue.length}`}>{store.labelCorrectionQueue.filter(item => item.status === "pending").length} pending</How></div>{error && <p role="alert" className="mt-3 text-xs text-red-800">{error}</p>}{!store.labelCorrectionQueue.length ? <p className="mt-4 text-xs text-slate-600">No reports. Use “Report wrong label”.</p> : <ul className="mt-4 space-y-3">{store.labelCorrectionQueue.map(item => {
    const possible = Boolean(store.cache[item.url] || item.contextSnapshot);
    function act(status: "approved" | "rejected") {
      setError("");
      if (!store.resolveLabelCorrection(item.id, status)) { setError("Context unavailable. Replay the page."); return; }
      store.recordApiCall(mockCall("POST", `/context/label-corrections/${item.id}/${status === "approved" ? "approve" : "reject"}`, { humanDecision: status }, { status, result: status === "approved" ? "Applied to context cache" : "Cache unchanged", turnaroundMs: Math.max(0, Date.now() - item.queuedAt) }, 200, 25));
    }
    return <li key={item.id} className="rounded-lg border border-slate-200 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="break-words text-xs font-bold">{item.currentLabel ?? item.field} → {item.proposedLabels.join(", ")}</p><span className={`rounded-full px-2 py-1 text-[10px] font-semibold capitalize ${item.status === "approved" ? "bg-emerald-50 text-emerald-800" : item.status === "rejected" ? "bg-slate-100 text-slate-600" : "bg-amber-50 text-amber-900"}`}>{item.status}</span></div><p className="mt-2 break-all text-[10px] text-slate-600">{item.url}</p><p className="mt-2 text-xs text-slate-600">{item.reason}</p><p className="mt-3 text-[11px] text-slate-600">{item.status === "pending" ? "Waiting" : "Turnaround"} · <How formula="resolvedAt (or now while pending) − queuedAt" inputs={`queued=${item.queuedAt}; end=${item.resolvedAt ?? now}; milliseconds=${Math.max(0, (item.resolvedAt ?? now) - item.queuedAt)}`}>{turnaround(item.queuedAt, item.resolvedAt ?? now)}</How></p>{item.status === "pending" && <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="btn-primary btn-compact" disabled={!possible} aria-label={`Approve correction: ${item.currentLabel ?? item.field}`} onClick={() => act("approved")}>Approve</button><button type="button" className="btn-secondary btn-compact" aria-label={`Reject correction: ${item.currentLabel ?? item.field}`} onClick={() => act("rejected")}>Reject</button></div>}</li>;
  })}</ul>}</section>;
}

export function AnalyticsChangeLog() {
  const { changeLog } = useContextStore();
  return <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white" aria-label="Change log"><div className="flex flex-wrap items-center justify-between gap-2 p-5"><h3 className="text-sm font-bold">Change log</h3><span className="text-[10px] text-slate-600">simulated · assumed inputs</span></div>{!changeLog.length ? <p className="px-5 pb-5 text-xs text-slate-600">No decisions yet</p> : <div className="max-h-80 overflow-auto" tabIndex={0}><table className="w-full min-w-[600px] text-left text-xs"><thead className="sticky top-0 bg-slate-50 text-slate-600"><tr>{["Time", "Who", "What changed", "Target", "Expected impact / result"].map(label => <th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{changeLog.map(entry => <tr key={entry.id} className="border-t border-slate-100"><td className="whitespace-nowrap px-4 py-3"><Value>{new Date(entry.timestamp).toLocaleTimeString("en-GB")}</Value></td><td className="px-4 py-3">You</td><td className="px-4 py-3 font-medium">{entry.action}</td><td className="max-w-56 break-words px-4 py-3 text-slate-600">{entry.target}</td><td className="px-4 py-3 text-slate-600">{entry.result ?? "Recorded"}</td></tr>)}</tbody></table></div>}</section>;
}
