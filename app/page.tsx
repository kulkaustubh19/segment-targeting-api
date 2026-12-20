"use client";

import { useState } from "react";
import Header, { tabs, type TabId } from "@/components/Header";
import LiveSimulator from "@/components/LiveSimulator";
import DealSetup from "@/components/DealSetup";
import Analytics from "@/components/Analytics";

export default function Home() {
  const [activeTab, setActiveTab] = useState<TabId>("simulation");
  return <>
    <Header activeTab={activeTab} onTabChange={setActiveTab} />
    <div className="pl-16 md:pl-56"><main className="mx-auto min-w-0 max-w-[1400px] px-4 py-5 sm:px-8 sm:py-6">
      {tabs.map(({ id }) => <div key={id} id={`panel-${id}`} className="min-w-0 w-full" role="tabpanel" aria-labelledby={`tab-${id}`} tabIndex={id === activeTab ? 0 : -1} hidden={id !== activeTab}>
        {id === activeTab && (id === "simulation" ? <LiveSimulator /> : id === "deals" ? <DealSetup /> : <Analytics />)}
      </div>)}
    </main></div>
  </>;
}
