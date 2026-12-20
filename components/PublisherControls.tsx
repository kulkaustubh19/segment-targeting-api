"use client";

import type { PublisherControls as Controls } from "@/lib/data";

export default function PublisherControls({ controls, disabled, onChange }: { controls: Controls; disabled: boolean; onChange: (changes: Partial<Controls>) => void }) {
  const applied = !controls.shareHealth || !controls.shareMoment || !controls.allowMomentDeals;
  return <section className="card lg:col-span-2" aria-label="Publisher controls"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-sm font-bold">Publisher controls</h2>{applied && <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-900">Publisher control applied</span>}</div><div className="mt-4 grid gap-3 sm:grid-cols-3">{([{ key: "shareHealth", label: "Share health labels" }, { key: "shareMoment", label: "Share moment labels" }, { key: "allowMomentDeals", label: "Allow moment deals" }] as const).map(({ key, label }) => <label key={key} className="flex items-center gap-2 text-xs font-medium text-slate-700"><input type="checkbox" role="switch" checked={controls[key]} disabled={disabled} onChange={event => onChange({ [key]: event.target.checked })} className="size-4 accent-indigo-700" />{label}</label>)}</div></section>;
}
