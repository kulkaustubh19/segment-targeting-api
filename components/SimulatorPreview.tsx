"use client";

import { Monitor, Play, Smartphone, Video } from "lucide-react";
import type { ReactNode } from "react";
import type { ContentPreset } from "@/lib/simulatorData";
import AIBadge from "./AIBadge";
import SimulatedTag from "./SimulatedTag";

export default function SimulatorPreview({ content, ad, baseline = false }: { content: ContentPreset; ad?: ReactNode; baseline?: boolean }) {
  const Icon = content.channel === "video" ? Video : content.channel === "app" ? Smartphone : Monitor;
  return <section aria-label="Content preview" className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
    <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3"><Icon size={15} className="shrink-0 text-slate-600" aria-hidden /><span className="min-w-0 truncate font-mono text-[10px] text-slate-600">{content.url}</span></div>
    <div className="p-5">{content.understanding && <div className="mb-3 flex flex-wrap gap-2"><AIBadge source={content.understanding.source} model={content.understanding.model} fallbackModel={content.understanding.fallbackModel}/>{content.understanding.fetchStatus !== "not_applicable" && <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-700">{content.understanding.fetchStatus === "fetched" ? "Fetched page" : "Fetch blocked → headline/domain only"}</span>}</div>}
      <div className="flex flex-wrap gap-1.5">{!baseline && <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-medium capitalize text-slate-600">{content.sentiment ?? "neutral"}</span>}{content.isNew && <span className="rounded-full bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-700">New page</span>}{content.language === "hi" && <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] text-slate-600">Hindi</span>}{content.crawlerBlocked && <span className="rounded-full bg-amber-50 px-2 py-1 text-[10px] font-semibold text-amber-800">Paywalled · crawler blocked</span>}{!baseline && content.safetyTags.map(tag => <span key={tag} className="rounded-full bg-red-50 px-2 py-1 text-[10px] font-semibold text-red-700">{tag.replaceAll("_", " ")}</span>)}</div>
      <h3 className="mt-3 text-xl font-bold leading-snug" lang={content.language ?? "und"}>{content.title}</h3>
      {content.channel === "video" && <div className="ad-video-placement mt-4 aspect-video rounded-lg bg-slate-900 text-slate-100"><div className="grid justify-items-center gap-2"><Play size={28} aria-hidden /><span className="text-xs">{content.understanding ? "Four-frame clip preview" : "Video preview · simulated"}</span></div>{ad}</div>}
      {content.channel === "app" && <dl className="mt-4 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"><div className="flex flex-wrap justify-between gap-1"><dt className="text-slate-600">Category</dt><dd className="font-semibold">{content.category}</dd></div><div className="flex flex-wrap justify-between gap-1"><dt className="text-slate-600">Screen name</dt><dd className="font-semibold">{content.screenName}</dd></div><div><dt className="mb-1 text-slate-600">App-sent content signal</dt><dd className="font-mono text-[11px] text-indigo-800">{content.contentSignal}</dd></div></dl>}
      {content.channel === "video" && <p className="mt-3 text-xs font-semibold text-slate-600">Short transcript</p>}
      <div lang={content.language ?? "und"} className="mt-3 space-y-1 text-sm leading-relaxed text-slate-600">{content.text.filter(Boolean).map((line, index) => <p key={index} className="whitespace-pre-wrap break-words">{line}</p>)}</div>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px] text-slate-600"><span>Traffic · {content.traffic.toLowerCase()}</span><SimulatedTag /></div>
      {content.channel === "video" && <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Video tags">{[...content.topics, ...content.safetyTags].map(tag => <span key={tag} className="rounded-md bg-indigo-50 px-2 py-1 text-[10px] font-medium text-indigo-800">{tag}</span>)}</div>}
      {content.publisherSignals && <div className="mt-3 rounded-lg bg-amber-50 p-3 text-xs text-amber-900"><span className="font-semibold">Publisher signals</span><div className="mt-1 font-mono">{content.publisherSignals.join(" · ")}</div></div>}
      {content.channel !== "video" ? <div className={content.channel === "app" ? "ad-native-placement" : "mt-5"}>{ad ?? <div className="mt-5 grid min-h-28 place-items-center rounded-lg border border-dashed border-slate-300 bg-slate-50/50 text-xs text-slate-500">Ad slot</div>}</div> : !ad ? <div className="mt-3 text-xs text-slate-500">Ad slot · pre-roll</div> : null}
    </div>
  </section>;
}
