"use client";

import { Layers3, Radio, ChartNoAxesCombined, SlidersHorizontal } from "lucide-react";
import type { KeyboardEvent } from "react";

export const tabs = [
  { id: "simulation", label: "Live Simulator", icon: Radio },
  { id: "deals", label: "Deal Setup", icon: SlidersHorizontal },
  { id: "analytics", label: "Analytics", icon: ChartNoAxesCombined },
] as const;
export type TabId = typeof tabs[number]["id"];

export default function Header({ activeTab, onTabChange }: { activeTab: TabId; onTabChange: (tab: TabId) => void }) {
  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>) {
    const current = tabs.findIndex(tab => tab.id === activeTab);
    let next = current;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (current + 1) % tabs.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (current - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    const tab = tabs[next];
    onTabChange(tab.id);
    document.getElementById(`tab-${tab.id}`)?.focus();
  }
  return <header className="fixed inset-y-0 left-0 z-30 w-16 border-r border-slate-200 bg-white md:w-56" aria-label="Main navigation">
    <div className="flex h-full flex-col px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col items-center gap-3 md:items-start">
        <div className="grid size-10 place-items-center rounded-[10px] bg-[#4338CA] text-white"><Layers3 size={22} strokeWidth={1.8} /></div>
        <h1 className="sr-only text-base font-bold leading-snug tracking-tight md:not-sr-only">Contextual Moments Layer</h1>
        <span className="hidden rounded-lg bg-slate-100 px-2 py-1.5 text-[10px] font-medium leading-relaxed text-slate-600 md:block">internal prototype · simulated data</span>
      </div>
      <div role="tablist" aria-label="Prototype sections" aria-orientation="vertical" className="mt-8 flex flex-col gap-2">
        {tabs.map(({ id, label, icon: Icon }) => <button key={id} id={`tab-${id}`} type="button" role="tab" title={label} aria-label={label} aria-selected={activeTab === id} aria-controls={`panel-${id}`} tabIndex={activeTab === id ? 0 : -1} onKeyDown={navigateTabs} onClick={() => onTabChange(id)} className={`flex min-h-11 items-center justify-center gap-2 rounded-lg px-2 py-3 text-xs transition-colors md:justify-start md:px-3 ${activeTab === id ? "bg-[#EEF2FF] font-bold text-[#3730A3]" : "font-medium text-slate-600 hover:bg-slate-100"}`}><Icon aria-hidden size={17} className="shrink-0" /><span className="hidden md:inline">{label}</span></button>)}
      </div>
    </div>
  </header>;
}
