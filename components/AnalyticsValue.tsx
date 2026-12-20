import type { ReactNode } from "react";


export default function AnalyticsValue({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`inline-flex flex-wrap items-center gap-1.5 ${className}`}><span className="tabular-nums">{children}</span></span>;
}
