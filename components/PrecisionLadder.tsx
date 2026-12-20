"use client";

import type { ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";
import type { Brand } from "@/lib/data";
import type { PrecisionRow } from "@/lib/signals";
import SimulatedTag from "./SimulatedTag";

export default function PrecisionLadder({ rows, brands, selected, onSelect, children, leadingContent }: { rows: PrecisionRow[]; brands: Brand[]; selected: number | null; onSelect: (row: PrecisionRow) => void; children?: ReactNode; leadingContent?: ReactNode }) {
  return <details className="card lg:col-span-2" aria-label="More context, better ad"><summary className="cursor-pointer text-sm font-bold">More context, better ad</summary>{leadingContent && <div className="mt-5">{leadingContent}</div>}<div className="mt-4 flex items-center justify-between gap-2"><span className="text-[10px] text-slate-600">Select a row to inspect</span><SimulatedTag /></div><div className="mt-3 space-y-2">{rows.map(row => {
    const brand = brands.find(brand => brand.id === row.winner?.brandId) ?? { name: row.winner?.name ?? "House ad" };
    const active = selected === row.id;
    const label = ["Topic", "+ Tone", "+ Content type", "+ Moment"][row.id];
    return <button key={row.id} type="button" aria-pressed={active} aria-label={`Inspect ${label}`} disabled={!row.ready} onClick={() => onSelect(row)} className={`grid w-full grid-cols-2 items-center gap-x-3 gap-y-3 rounded-lg border p-3 text-left sm:grid-cols-[130px_minmax(100px,1fr)_minmax(110px,1fr)_85px_85px_20px] ${row.label === "Not in baseline" ? "border-slate-200 bg-slate-100 text-slate-600" : active ? "border-indigo-300 bg-indigo-50 ring-1 ring-indigo-100" : "border-slate-200 bg-white hover:border-indigo-200"}`}><span><span className="block text-[10px] text-slate-600">Groups used</span><span className="mt-1 block font-mono text-xs font-bold text-indigo-800">{row.groups}</span>{row.fallback && row.ready && <span className="mt-0.5 block text-[10px] text-slate-600">Available: {row.groupsUsed}</span>}</span><span className="text-xs font-semibold text-slate-800">{label}{row.label === "Not in baseline" && <span className="mt-1 block text-[10px] font-normal text-slate-600">Not in baseline</span>}</span><span className="min-w-0"><span className="block text-[10px] text-slate-600">Winning ad</span><span className="mt-1 block text-xs font-semibold text-slate-900">{row.ready ? brand?.name ?? "House ad" : "Awaiting completion"}</span></span><span><span className="block text-[10px] text-slate-600">Reach</span><span className="mt-1 block text-xs font-semibold">{row.ready ? row.reach : "—"}</span></span><span><span className="block text-[10px] text-slate-600">Relevance</span><span className="mt-1 block text-xs font-semibold text-emerald-800">{row.ready ? row.relevance : "—"}</span></span><span className="justify-self-end text-indigo-700">{active ? <Check size={16} aria-hidden /> : <ArrowRight size={15} aria-hidden />}</span></button>;
  })}</div>{children && <div className="mt-6 space-y-5 border-t border-slate-100 pt-5">{children}</div>}</details>;
}
