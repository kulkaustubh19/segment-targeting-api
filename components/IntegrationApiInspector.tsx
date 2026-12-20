"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import type { ApiCall } from "@/lib/api";
import type { PipelineStep } from "@/lib/pipeline";
import ApiConsole from "./ApiConsole";

export default function IntegrationApiInspector({ children, title, calls = [], step, content, dialogLabel, openOnHover = true }: { children: ReactNode; title: string; calls?: ApiCall[]; step?: PipelineStep; content?: ReactNode; dialogLabel?: string; openOnHover?: boolean }) {
  const [position, setPosition] = useState<{ left: number; top: number; width: number; height: number } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const id = useId();
  function cancelClose() { if (closeTimer.current) clearTimeout(closeTimer.current); }
  function show() {
    cancelClose();
    const bounds = trigger.current?.getBoundingClientRect();
    if (!bounds) return;
    const width = Math.min(560, window.innerWidth - 24);
    const below = window.innerHeight - bounds.bottom - 20;
    const useBelow = below >= 240 || below >= bounds.top - 20;
    const height = Math.min(520, Math.max(140, useBelow ? below : bounds.top - 20));
    setPosition({ left: Math.max(12, Math.min(bounds.left, window.innerWidth - width - 12)), top: useBelow ? bounds.bottom + 8 : Math.max(12, bounds.top - height - 8), width, height });
  }
  function scheduleClose() {
    cancelClose();
    closeTimer.current = setTimeout(() => {
      if (!trigger.current?.contains(document.activeElement) && !panel.current?.contains(document.activeElement)) setPosition(null);
    }, 200);
  }
  function dismiss() { cancelClose(); trigger.current?.focus(); setPosition(null); }
  useEffect(() => () => { if (closeTimer.current) clearTimeout(closeTimer.current); }, []);
  useEffect(() => {
    if (!position) return;
    const hide = () => setPosition(null);
    const scroll = (event: Event) => { if (!(event.target instanceof Node) || !panel.current?.contains(event.target)) hide(); };
    window.addEventListener("resize", hide);
    window.addEventListener("scroll", scroll, true);
    return () => { window.removeEventListener("resize", hide); window.removeEventListener("scroll", scroll, true); };
  }, [position]);
  return <div className="min-w-0" onBlur={event => { const next = event.relatedTarget; if (!event.currentTarget.contains(next) && !panel.current?.contains(next)) setPosition(null); }} onKeyDown={event => { if (event.key === "Escape") { event.stopPropagation(); dismiss(); } }}>
    <button ref={trigger} type="button" className="block w-full rounded-lg text-left" aria-label={`Inspect ${title}`} aria-haspopup="dialog" aria-expanded={Boolean(position)} aria-controls={position ? id : undefined} onMouseEnter={openOnHover ? show : undefined} onMouseLeave={openOnHover ? scheduleClose : undefined} onFocus={event => { if (openOnHover && event.currentTarget.matches(":focus-visible")) show(); }} onClick={show}>{children}</button>
    {position && createPortal(<div ref={panel} id={id} role="dialog" aria-label={dialogLabel ?? `${title} API details`} onMouseEnter={openOnHover ? cancelClose : undefined} onMouseLeave={openOnHover ? scheduleClose : undefined} className="fixed z-50 overflow-y-auto rounded-xl bg-slate-900 text-slate-100 shadow-xl" style={{ left: position.left, top: position.top, width: position.width, maxHeight: position.height }}><div className="flex items-center justify-between gap-3 px-5 pt-4"><h3 className="text-xs font-semibold">{title}</h3><button type="button" aria-label="Close API details" onClick={dismiss} className="rounded p-1 hover:bg-slate-700"><X size={15} aria-hidden /></button></div>{content ? <div className="mt-3 bg-white text-slate-900">{content}</div> : calls.length > 0 ? <ApiConsole calls={calls} /> : <div className="space-y-3 p-5 text-xs text-slate-300"><p>{step ? "Local processing · no API call" : "Press Play to inspect this component."}</p>{step && <><p>{step.did}</p>{[["Received", step.received], ["Passed on", step.passed]].map(([label, value]) => <details open key={String(label)} className="rounded-lg border border-slate-700 p-3"><summary className="cursor-pointer font-semibold">{String(label)}</summary><pre className="mt-2 max-h-52 overflow-auto whitespace-pre-wrap break-all font-mono text-[10px]">{JSON.stringify(value, null, 2)}</pre></details>)}</>}</div>}</div>, document.body)}
  </div>;
}
