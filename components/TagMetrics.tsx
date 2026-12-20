import { tagStatus, type TagPerformance } from "@/lib/analytics";
import Value from "./AnalyticsValue";

export default function TagMetrics({ rows, averageCtr }: { rows: TagPerformance[]; averageCtr: number }) {
  return <div className="overflow-x-auto" role="region" aria-label="Which tags worked table" tabIndex={0}><table className="w-full min-w-[1080px] text-left text-xs"><caption className="sr-only">Simulated seeded cohort plus brand-attributed Live Simulator events.</caption><thead className="border-y border-slate-200 bg-slate-50 text-slate-600"><tr>{["Tag combination", "Impressions", "Clicks", "CTR", "CPA", "vs average", "Status"].map(label => <th key={label} scope="col" className="px-4 py-3 font-semibold">{label}</th>)}</tr></thead><tbody>{rows.map(row => {
    const ctr = row.impressions ? row.clicks / row.impressions * 100 : 0;
    const delta = averageCtr ? (ctr / averageCtr - 1) * 100 : 0;
    const status = tagStatus(row, averageCtr);
    return <tr key={row.id} className={`border-t border-slate-100 ${row.source === "Live Simulator" ? "bg-indigo-50/40" : ""}`}><td className="max-w-72 px-4 py-3"><p className="font-medium leading-relaxed">{row.label}</p><p className="mt-1 text-[10px] capitalize text-slate-600">{row.source} · {row.mode}{row.smallSample && " · small sample"}</p></td><td className="px-4 py-3"><Value>{row.impressions.toLocaleString()}</Value></td><td className="px-4 py-3"><Value>{row.clicks.toLocaleString()}</Value></td><td className="px-4 py-3"><Value>{ctr.toFixed(2)}%</Value></td><td className="px-4 py-3"><Value>{row.acquisitions ? `$${(row.spend / row.acquisitions).toFixed(2)}` : "—"}</Value></td><td className="px-4 py-3"><Value className={delta >= 0 ? "text-emerald-800" : "text-red-800"}>{delta >= 0 ? "+" : ""}{delta.toFixed(1)}%</Value></td><td className="px-4 py-3"><span className={`whitespace-nowrap rounded-full px-2 py-1 text-[10px] font-semibold ${status === "Scale up" ? "bg-emerald-50 text-emerald-800" : status === "Keep" ? "bg-indigo-50 text-indigo-800" : status === "Reduce" ? "bg-amber-50 text-amber-900" : "bg-red-50 text-red-800"}`}>{status}</span></td></tr>;
  })}</tbody></table></div>;
}
