import type { MetricBucket } from "./data";

export const analyticsSuggestions = [
  { id: "quickbite-moment-led", title: "Shift QuickBite deal to Moment-led", impact: "Expected CTR +12%", result: "Applied · active QuickBite deals set to Moment-led" },
  { id: "rainy-cricket", title: "Move budget to rainy-cricket moment", impact: "CTR +12% · CPA −8%", result: "Applied · rainy-cricket deal emphasis updated" },
  { id: "commute-morning", title: "Pause commute-morning", impact: "CPA −6% · waste −10%", result: "Applied · commute-morning excluded" },
  { id: "positive-recovery", title: "Allow positive recovery stories", impact: "Eligible reach +9%", result: "Applied · positive recovery allowed within locked policy" },
] as const;
export type TagPerformance = { id: string; label: string; source: "Seeded cohort" | "Live Simulator"; mode: string; impressions: number; clicks: number; spend: number; acquisitions: number; smallSample: boolean };
const percent = (clicks: number, impressions: number) => impressions ? clicks / impressions * 100 : 0;
export function brandPerformance(brandId: string, buckets: MetricBucket[]) {
  const factor = 1 + (brandId.length % 3) * 0.05;
  const rows: TagPerformance[] = [
    { id: "rain", label: "A+B+C+D: Cricket · positive · live · rain", impressions: 12000, clicks: 264, spend: 48 * factor, acquisitions: 12 },
    { id: "clear", label: "A+B+C: Cricket · positive · live", impressions: 8000, clicks: 128, spend: 36 * factor, acquisitions: 6 },
    { id: "commute", label: "A+D: Sports · commute · morning", impressions: 6000, clicks: 48, spend: 42 * factor, acquisitions: 2 },
    { id: "broad", label: "A: Broad sports", impressions: 2000, clicks: 6, spend: 24 * factor, acquisitions: 1 },
  ].map(row => ({ ...row, source: "Seeded cohort", mode: "enhanced", smallSample: false }));
  const live = buckets.filter(bucket => bucket.brandId === brandId);
  rows.push(...live.map(bucket => {
    const has = (value: string) => value !== "withheld" && Boolean(value);
    const groups = ["A", ...(has(bucket.tone) ? ["B"] : []), ...(has(bucket.contentType) ? ["C"] : []), ...(bucket.moments.length ? ["D"] : [])].join("+");
    return { id: bucket.key, label: `${groups}: ${[bucket.topics.join(" / ") || "Labels withheld", ...(has(bucket.tone) ? [bucket.tone] : []), ...(has(bucket.contentType) ? [bucket.contentType] : []), ...bucket.moments].join(" · ").replaceAll("_", " ")}`, mode: bucket.mode, source: "Live Simulator" as const, impressions: bucket.impressions, clicks: bucket.clicks, spend: bucket.spend, acquisitions: 0, smallSample: bucket.impressions < 1000 };
  }));
  const totals = rows.reduce((sum, row) => ({ impressions: sum.impressions + row.impressions, clicks: sum.clicks + row.clicks, spend: sum.spend + row.spend, acquisitions: sum.acquisitions + row.acquisitions }), { impressions: 0, clicks: 0, spend: 0, acquisitions: 0 });
  return { rows, totals, ctr: percent(totals.clicks, totals.impressions), cpa: totals.acquisitions ? totals.spend / totals.acquisitions : null, liveImpressions: live.reduce((sum, row) => sum + row.impressions, 0), liveClicks: live.reduce((sum, row) => sum + row.clicks, 0), safetyIncidents: live.reduce((sum, row) => sum + row.safetyIncidents, 0), spotsRecovered: live.reduce((sum, row) => sum + row.spotsRecovered, 0) };
}
export function tagStatus(row: TagPerformance, averageCtr: number) {
  const ctr = percent(row.clicks, row.impressions);
  const ratio = averageCtr ? ctr / averageCtr : 1;
  return row.smallSample ? "Keep" : ratio >= 1.15 ? "Scale up" : ratio >= 0.85 ? "Keep" : ratio >= 0.35 ? "Reduce" : "Pause";
}
export function turnaround(queuedAt: number, end: number) {
  const seconds = Math.max(0, Math.floor((end - queuedAt) / 1000));
  return seconds < 60 ? `${seconds} sec` : `${Math.floor(seconds / 60)} min ${seconds % 60} sec`;
}
