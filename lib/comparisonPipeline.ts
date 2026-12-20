import { auditDemoFits } from "./demoBidding";
import { buildPipeline, type PipelinePlan, type PipelineSettings, type PipelineStep } from "./pipeline";

export const comparisonStages = ["Ad request", "Cache lookup", "Context", "Content type", "Moment", "Pre-bid: labels + blocked categories", "Ranking", "Activation", "Bid filter", "SSP auction (Media.net demand + programmatic bids)", "Ad shown"];
const fastIds = [["fast-0"], ["fast-1"], ["fast-2", "fast-3"], ["fast-type"], ["fast-4"], ["fast-5"], ["fast-fit"], ["fast-6"], ["fast-filter"], ["fast-7"], ["fast-8", "fast-9"]];
export type ComparisonFrame = { column: number; baselineSteps: PipelineStep[]; enhancedSteps: PipelineStep[]; deepSteps: PipelineStep[] };
export type ComparisonRun = { baseline: PipelinePlan; enhanced: PipelinePlan; frames: ComparisonFrame[] };

export function buildComparison(settings: PipelineSettings, now = Date.now()): ComparisonRun {
  if (settings.liveComparison) auditDemoFits(settings, buildPipeline, now);
  // Both paths use the same immutable cache snapshot. Only the served path has effects.
  const baseline = buildPipeline({ ...settings, mode: "baseline", integrationToggles: { ...settings.integrationToggles, contextSlow: false, killSwitch: false } }, now);
  const enhanced = buildPipeline({ ...settings, mode: "enhanced" }, now);
  const fast = enhanced.steps.filter(step => step.path === "fast");
  if (!enhanced.decision.baselineInfo) {
    fast.push({ id: "fast-type", path: "fast", name: "Content type", position: 3, status: "done", ms: 0, received: enhanced.fastEntry.card, did: "Read content type from the context card", passed: { contentType: enhanced.card.contentType }, arrow: "content type" });
    fast.push({ id: "fast-fit", fallbacks: enhanced.decision.card.attributes?.fallbacks ?? [], path: "fast", name: "Fit score", position: 6, status: "done", ms: 0, received: { eligibleBidders: enhanced.decision.suitability.filter(item => item.allowed).map(item => item.brandName) }, did: settings.liveComparison ? "Fit = (0.4 topic + 0.3 tone + 0.3 moment) × confidence; moment requires topic match ≥ 0.5. Buyer bid = base × (1 + 0.6 × fit). Every ad ranks by fit × its adjusted bid. Safety filters first; baseline fit safeguard last." : "Topic 40% · Tone 30% · Moment 30% — starting weights (assumed, tuned from results). Deal emphasis overrides these weights. Suitability filters first; moment ignored: topic doesn't fit when topic match is below 50%.", passed: enhanced.decision.suitability.filter(item => item.allowed).map(item => ({ bidder: item.brandName, fit: item.fit })), arrow: "ranked demand" });
  }
  fast.push({ id: "fast-filter", fallbacks: enhanced.decision.card.attributes?.fallbacks ?? [], path: "fast", name: "Bid filter", position: 7, status: "done", ms: enhanced.decision.baselineInfo ? 0 : 1, received: { returned: [...enhanced.decision.mediaNetBids, ...enhanced.decision.programmaticBids], nonCompliantCreativeTests: enhanced.decision.droppedBids ?? [] }, did: "Checked returned ad categories against Platform / Industry / Deal rule restrictions; dropped clashes before auction", passed: { accepted: [...enhanced.decision.mediaNetBids, ...enhanced.decision.programmaticBids], dropped: enhanced.decision.droppedBids ?? [] }, arrow: "filtered bids" });
  const basicFilter: PipelineStep = { id: "fast-filter", path: "fast", name: "Bid filter", position: 7, status: "done", ms: 0, received: baseline.decision.programmaticBids, did: "Assumed baseline category filter; no meaning-based exclusions", passed: baseline.decision.programmaticBids, arrow: "basic bids" };
  baseline.steps.push(basicFilter);
  const deep = enhanced.steps.filter(step => step.path === "deep");
  const frames = fastIds.map((ids, column) => ({ column, baselineSteps: baseline.steps.filter(step => ids.includes(step.id)), enhancedSteps: fast.filter(step => ids.includes(step.id)), deepSteps: column >= 2 && column < 9 && deep[column - 2] ? [deep[column - 2]] : [] }));
  enhanced.fastMs += enhanced.decision.baselineInfo ? 0 : 1;
  return { baseline, enhanced: { ...enhanced, steps: frames.flatMap(frame => [...frame.enhancedSteps, ...frame.deepSteps]) }, frames };
}

export function comparisonChange(run: ComparisonRun): string {
  const before = run.baseline.decision, after = run.enhanced.decision;
  if (run.enhanced.integrationBadge) return `${run.enhanced.integrationBadge}; both flows use basic context.`;
  if (after.resultBadge === "Blocked: unsafe") return "Unsafe placement prevented.";
  if (before.resultBadge.includes("Spot lost")) return "Positive language understood; ad spot recovered.";
  if (after.sensitiveWithheld) return "Sensitive labels withheld; industry rules applied.";
  if (after.resultBadge.includes("Low quality")) return "Low-quality inventory receives no premium labels.";
  if (after.resultBadge === "Language handled") return "Hindi understood beyond domain metadata.";
  if (before.resultBadge === "Kids suitability missed") return "Kids content excludes alcohol demand.";
  if (!run.baseline.cacheHit) return "Quick context serves now; a background read prepares the next visit.";
  return before.winner.brandId !== after.winner.brandId ? "Context and moment change the winning ad." : "Same winner; the context layer applies richer checks.";
}

export function stageDifference(run: ComparisonRun, column: number): string | null {
  if (run.enhanced.decision.baselineInfo) return null;
  const before = run.baseline.decision, after = run.enhanced.decision;
  if (column === 2 && JSON.stringify(before.card.topics) !== JSON.stringify(after.card.topics)) return "richer labels";
  if (column === 4 && after.card.moments.length) return "moment matched";
  if (column === 5) {
    if (after.resultBadge === "Spot recovered") return "spot recovered";
    if (before.suitability.some(item => item.brandId === "flyhigh" && item.allowed) && after.suitability.some(item => item.brandId === "flyhigh" && !item.allowed)) return "airline blocked here";
    if (JSON.stringify(before.suitability.filter(item => !item.allowed).map(item => item.brandId)) !== JSON.stringify(after.suitability.filter(item => !item.allowed).map(item => item.brandId))) return "bidder rules applied";
  }
  if (column === 9 && (before.winner.brandId !== after.winner.brandId || before.winner.finalBid !== after.winner.finalBid)) return "auction outcome changed";
  return null;
}
