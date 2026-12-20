"use client";

import { useState } from "react";
import { Terminal, ChevronRight } from "lucide-react";
import { useContextStore } from "@/lib/store";
import type { ApiCall } from "@/lib/api";
import SimulatedTag from "./SimulatedTag";

const methodColors = { GET: "#6EE7B7", POST: "#FCD34D", DELETE: "#FCA5A5", PUT: "#93C5FD", PATCH: "#C4B5FD" };

function JsonBlock({ label, value, compact = false }: { label: string; value: unknown; compact?: boolean }) {
  return <details open={!compact} className="group rounded-lg border border-slate-700">
    <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-[11px] font-semibold tracking-wider text-slate-300"><ChevronRight size={13} className="group-open:rotate-90" />{label}</summary>
    <pre className="overflow-auto whitespace-pre-wrap break-all rounded-b-lg bg-[#1E293B] p-3 font-mono text-[11px] leading-relaxed text-slate-200">{JSON.stringify(value, null, 2) ?? "null"}</pre>
  </details>;
}

export default function ApiConsole({ compact = false, calls }: { compact?: boolean; calls?: ApiCall[] }) {
  const { lastApiCall: storedCall, apiHistory: storedHistory } = useContextStore();
  const apiHistory = calls ?? storedHistory;
  const lastApiCall = calls ? calls[0] ?? null : storedCall;
  const [selected, setSelected] = useState<{ call: ApiCall; latest: ApiCall | null } | null>(null);
  const call = selected && selected.latest === lastApiCall && apiHistory.includes(selected.call) ? selected.call : lastApiCall;

  return <aside aria-label="API Console" className="api-console min-w-0 self-start rounded-xl bg-[#0F172A] p-5 text-slate-100 shadow-sm">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-base font-semibold"><Terminal size={19} className="text-indigo-300" aria-hidden /> API Console</h2><SimulatedTag dark /></div>
    {call ? <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 font-mono text-xs" aria-live="polite"><span className="font-bold" style={{ color: methodColors[call.method] }}>{call.method}</span><span className="min-w-0 break-all">{call.endpoint}</span></div>
      <div className="flex flex-wrap gap-2 text-xs"><span className={`rounded-full px-2.5 py-1 ${call.status < 400 ? "bg-emerald-950 text-emerald-300" : "bg-red-950 text-red-300"}`}>{call.status}</span><span className="rounded-full bg-slate-800 px-2.5 py-1 text-slate-300">{call.latencyMs} ms</span>{call !== lastApiCall && <button className="text-indigo-300" onClick={() => setSelected(null)}>Latest</button>}</div>
      <JsonBlock label="REQUEST" value={call.request} compact={compact} /><JsonBlock label="RESPONSE" value={call.response} compact={compact} />
    </div> : <div className="rounded-lg border border-dashed border-slate-700 p-4 text-center text-xs text-slate-400">Awaiting first API call</div>}
    <div className="mt-6 border-t border-slate-700 pt-4"><h3 className="mb-3 text-xs font-semibold text-slate-300">Previous calls</h3>
      {apiHistory.length > 1 ? <ul className="space-y-2">{apiHistory.slice(1, 6).map((entry, index) => <li key={index}><button type="button" aria-pressed={call === entry} title={`${entry.method} ${entry.endpoint} · ${entry.status}`} onClick={() => setSelected({ call: entry, latest: lastApiCall })} className="flex min-h-9 w-full items-center gap-2 rounded-md bg-slate-800 p-2 text-left font-mono text-[10px] hover:bg-slate-700"><span style={{ color: methodColors[entry.method] }}>{entry.method}</span><span className="min-w-0 flex-1 truncate">{entry.endpoint}</span><span>{entry.status}</span></button></li>)}</ul> : <p className="text-xs text-slate-500">No previous calls</p>}
    </div>
  </aside>;
}
