
export const analyticsSuggestions = [
  { id: "freshcart-moment-led", title: "Shift FreshCart deal to Moment-led", impact: "Expected CTR +12%", result: "Applied · active FreshCart deals set to Moment-led" },
  { id: "rainy-cricket", title: "Move budget to rainy-cricket moment", impact: "CTR +12% · CPA −8%", result: "Applied · rainy-cricket deal emphasis updated" },
  { id: "commute-morning", title: "Pause commute-morning", impact: "CPA −6% · waste −10%", result: "Applied · commute-morning excluded" },
  { id: "positive-recovery", title: "Allow positive recovery stories", impact: "Eligible reach +9%", result: "Applied · positive recovery allowed within locked policy" },
] as const;
export function turnaround(queuedAt: number, end: number) {
  const seconds = Math.max(0, Math.floor((end - queuedAt) / 1000));
  return seconds < 60 ? `${seconds} sec` : `${Math.floor(seconds / 60)} min ${seconds % 60} sec`;
}
