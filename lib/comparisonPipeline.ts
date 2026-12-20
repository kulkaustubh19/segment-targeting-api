import { fitFormula, enhancedFormula } from "./inventory";
import { auditDemoFits } from "./demoBidding";
import { buildPipeline, type PipelinePlan, type PipelineSettings, type PipelineStep } from "./pipeline";

export const comparisonStages = ["Ad request", "Cache lookup", "Context", "Content type", "Moment", "Pre-bid: labels + blocked categories", "Ranking", "Activation", "Bid filter", "SSP auction (programmatic buyers)", "Ad shown"];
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
    fast.push({ id: "fast-fit", fallbacks: enhanced.decision.card.attributes?.fallbacks ?? [], path: "fast", name: "Fit score", position: 6, status: "done", ms: 0, received: { eligibleBidders: enhanced.decision.suitability.filter(item => item.allowed).map(item => item.brandName) }, did: fitFormula + " " + enhancedFormula, passed: enhanced.decision.suitability.filter(item => item.allowed).map(item => ({ bidder: item.brandName, fit: item.fit })), arrow: "ranked demand" });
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
 if (run.enhanced.integrationBadge) return run.enhanced.integrationBadge;
 const badge=run.enhanced.decision.resultBadge;
 if (badge==="Safety rule applied") return "Tragedy labels exclude unsuitable buyers; verified news replaces the energy-drink ad.";
 if (badge==="Industry rule applied") return "Kids audience excludes beer and energy-drink ads.";
 if (badge==="Hindi creative") return "Hindi celebration labels select a Hindi jersey creative.";
 if (badge==="Safe page recovered") return "Meaning-based safety recognises astronomy; the keyword block lost this safe page.";
 if (badge.startsWith("Quick estimate")) return "A quick URL/headline estimate serves now; the full read runs in the background.";
 if (badge==="Intent + moment matched") return "Cook-at-home intent and rainy-evening context select ingredients over beer.";
 return "Live-match and moment labels change bids and the winning creative.";
}
export function stageDifference(run:ComparisonRun,column:number):string|null {
 if(run.enhanced.decision.baselineInfo)return null;
 if(column===2)return "rich labels vs broad category";
 if(column===4&&run.enhanced.decision.card.moments.length)return "moment labels";
 if(column===5&&["Safety rule applied","Industry rule applied","Safe page recovered"].includes(run.enhanced.decision.resultBadge))return "meaning-based safety";
 if(column===9&&run.enhanced.winner.brandId!==run.baseline.winner.brandId)return "label-adjusted bid wins";
 return null;
}
