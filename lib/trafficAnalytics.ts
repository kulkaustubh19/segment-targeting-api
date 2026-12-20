import { buildComparison } from "./comparisonPipeline";
import { testScenarios, initialSimulatorInputs, resolveContent, contentCard } from "./simulatorData";
import { runDecision } from "./decision";
import type { PipelineSettings } from "./pipeline";
import type { MetricBucket, Mode } from "./data";

export const trafficScenarioIds = ["cricket-live", "pakora-recipe", "stadium-collapse", "hindi-victory", "meteor-shower", "kids-cricket", "new-phone"];
export const trafficScenarios = trafficScenarioIds.map(id => testScenarios.find(item => item.id === id)!);
export type Assumptions = { mix: number[]; moment: number; tone: number; topic: number; generic: number; conversion: number; readCost: number; daily: number; correct: number };
export const defaultAssumptions: Assumptions = { mix: Array(7).fill(100/7), moment: 3, tone: 1.8, topic: 1.2, generic: 0.6, conversion: 4, readCost: 0.00024, daily: 100000000, correct: 188 };
export type TrafficRow = { key: string; mode: Mode; brandId: string | null; dealId?: string; label: string; requests: number; impressions: number; clicks: number; spend: number; incidents: number; recovered: number; baselineBlocks: number; blockedIds: string[]; blockedDealIds: string[]; source: string };
export function summarize(rows: TrafficRow[], conversion: number) {
  const sum = (key: "requests"|"impressions"|"clicks"|"spend"|"incidents"|"recovered"|"baselineBlocks") => rows.reduce((n,row) => n+row[key],0);
  const requests=sum("requests"), impressions=sum("impressions"), clicks=sum("clicks"), spend=sum("spend"), conversions=clicks*conversion/100;
  return { requests, impressions, clicks, spend, conversions, ctr: impressions ? clicks/impressions*100 : 0, cpa: conversions ? spend/conversions : null, ecpm: requests ? spend*1000/requests : 0, fill: requests ? impressions/requests*100 : 0, incidents:sum("incidents"), recovered:sum("recovered"), baselineBlocks:sum("baselineBlocks") };
}
export function trafficReport(settings: Omit<PipelineSettings,"inputs"|"mode">, assumptions: Assumptions, buckets: MetricBucket[], now: number) {
  const rows: TrafficRow[]=[];
  let hits=0, full=0, coverage=0, fallback=0, lookupMs=0, lowQuality=0, timeouts=0;
  const languages=new Set<string>(), sampledPages=new Set<string>(), readPages=new Set<string>(), excludedPages=new Set<string>();
  trafficScenarios.forEach((scenario) => {
    const requests=100000*0.15/trafficScenarios.length;
    const inputs={...initialSimulatorInputs,...scenario};
    const run=buildComparison({...settings, inputs, mode:"enhanced"},now);
    const plan=run.enhanced;
    const content=resolveContent(inputs);
    if(requests>0) sampledPages.add(content.url);
    if(requests>0 && plan.fastEntry.qualityScore<0.4) excludedPages.add(content.url);
    if(requests>0 && plan.writtenEntry?.source==="deep_path") readPages.add(content.url);
    if(requests>0) languages.add(plan.fastEntry.card.language ?? "en");
    hits+=Number(plan.cacheHit)*requests;
    full+=Number(plan.cacheHit && plan.fastEntry.source!=="quick_guess")*requests;
    coverage+=Number(plan.fastEntry.source!=="quick_guess" && !plan.decision.baselineInfo)*requests;
    fallback+=Number(Boolean(plan.integrationBadge))*requests;
    lookupMs+=(plan.steps.find(step=>step.id==="fast-1")?.ms ?? 0)*requests;
    lowQuality+=Number(plan.fastEntry.qualityScore<0.4)*requests;
    timeouts+=Number(plan.fastMs>100)*requests;
    const truth=runDecision({ now, inputs, entry:{...plan.fastEntry,card:{...contentCard(content),confidence:1},qualityScore:content.qualityScore??1},deals:settings.deals,brands:settings.brands,publisherControls:settings.publisherControls,integrationToggles:settings.integrationToggles,mode:"enhanced" });
    const baselineBlock=Boolean(run.baseline.decision.baselineInfo?.blockedKeyword);
    (["baseline","enhanced"] as const).forEach(mode=>{
      const current=mode==="baseline"?run.baseline:run.enhanced;
      const decision=current.decision, winner=current.winner, card=decision.loggedCard;
      const safe=winner.brandId ? truth.suitability.some(item=>item.brandId===winner.brandId && (!winner.dealId || item.dealId===winner.dealId) && item.allowed) : !content.safetyTags.includes("accident");
      const winningFit=decision.suitability.find(item=>item.brandId===winner.brandId && (!winner.dealId || item.dealId===winner.dealId))?.fit;
      const quality=winner.brandId && winningFit?.momentBoost ? assumptions.moment : winner.brandId && winningFit?.topicMatch && card.sentiment ? assumptions.tone : winner.brandId && card.topics.length ? assumptions.topic : assumptions.generic;
      const impressions=winner.monetised?requests:0;
      const groups=mode==="baseline"?"Topic":card.moments.length?"Topic + Tone + Content type + Moment":"Topic + Tone + Content type";
      rows.push({key:scenario.id+mode,mode,brandId:winner.brandId,dealId:winner.dealId,label:groups+": "+[...card.topics,card.sentiment,card.contentType,...card.moments].filter(Boolean).join(" · "),requests,impressions,clicks:impressions*quality/100,spend:impressions*winner.finalBid/1000,incidents:!safe?impressions:0,recovered:mode==="enhanced" && baselineBlock && safe?impressions:0,baselineBlocks:baselineBlock?requests:0,blockedDealIds:decision.suitability.filter(item=>!item.allowed).map(item=>item.dealId),blockedIds:[...new Set(decision.suitability.filter(item=>!item.allowed && !decision.suitability.some(other=>other.brandId===item.brandId && other.allowed)).map(item=>item.brandId))],source:"simulated traffic mix"});
    });
  });
  const recoveredRevenue=rows.filter(row=>row.mode==="enhanced" && row.key==="meteor-showerenhanced").reduce((total,row)=>total+row.spend,0);
  for (const mode of ["baseline","enhanced"] as const) rows.push({key:"unchanged-"+mode,mode,brandId:null,label:"Unchanged traffic",requests:85000,impressions:85000,clicks:85000*assumptions.generic/100,spend:85000*1.20/1000,incidents:0,recovered:0,baselineBlocks:0,blockedIds:[],blockedDealIds:[],source:"simulated traffic mix"});
  buckets.filter(bucket => bucket.scenarioId && trafficScenarioIds.includes(bucket.scenarioId)).forEach(bucket=>rows.push({key:bucket.key,mode:bucket.mode,brandId:bucket.brandId,dealId:bucket.dealId,label:"Live: "+[...bucket.topics,bucket.tone,bucket.contentType,...bucket.moments].join(" · "),requests:bucket.impressions,impressions:bucket.monetised===false?0:bucket.impressions,clicks:bucket.monetised===false?0:bucket.clicks,spend:bucket.spend,incidents:bucket.safetyIncidents,recovered:bucket.spotsRecovered,baselineBlocks:bucket.spotsRecovered,blockedIds:[],blockedDealIds:[],source:"Live Simulator events"}));
  const grouped = new Map<string, TrafficRow>();
  rows.forEach(row => {
    const key=JSON.stringify([row.mode,row.brandId,row.dealId,row.label,row.source,row.blockedIds,row.blockedDealIds]);
    const previous=grouped.get(key);
    if (!previous) grouped.set(key,{...row,key});
    else { previous.requests+=row.requests; previous.impressions+=row.impressions; previous.clicks+=row.clicks; previous.spend+=row.spend; previous.incidents+=row.incidents; previous.recovered+=row.recovered; previous.baselineBlocks+=row.baselineBlocks; }
  });
  const combined=[...grouped.values()];
  const baseline=summarize(rows.filter(row=>row.mode==="baseline" && row.source==="simulated traffic mix"),assumptions.conversion),enhanced=summarize(rows.filter(row=>row.mode==="enhanced" && row.source==="simulated traffic mix"),assumptions.conversion);
  return {recoveredRevenue,rows:combined,baseline,enhanced,hits,full,coverage,reads:readPages.size,uniquePages:sampledPages.size,excludedPages:excludedPages.size,fallback,lookupMs,lowQuality,timeouts,languages:[...languages],cohortRequests:15000};
}
