import { inferContentType,riskTier,runDecision,type AuctionBid,type Decision } from "./decision";
import type { Brand,CacheEntry,ContextCard } from "./data";
import type { PipelinePlan,PipelineSettings } from "./pipeline";
import { resolveContent } from "./simulatorData";
export type SignalGroups={topic:{ready:boolean;values:string[];source:string;evidence:{label:string;value:string}[]};tone:{ready:boolean;mood:string;tier:"Safe"|"Sensitive"|"Unsafe";notFor:string[];blockedBrandIds:string[];source:string};contentType:{ready:boolean;value:string;source:string};moment:{ready:boolean;values:{label:string;value:string}[];tags:string[];source:string};card:ContextCard|null;premiumAllowed:boolean;qualityScore:number;source:CacheEntry["source"]};
export function collectSignals(settings:PipelineSettings,brands:Brand[],plan:PipelinePlan|null,revealed:number):SignalGroups {
 const content=resolveContent(settings.inputs),card=plan?.decision.card??null,visible=plan?.steps.slice(0,revealed)??[],has=(id:string)=>visible.some(step=>step.id===id),ready=has("fast-3"),basic=settings.mode==="baseline",attributes=card?.attributes;
 const blocked=plan?.decision.suitability.filter(item=>!item.allowed)??[];
 return {topic:{ready:has("fast-2"),values:card?.topics??[],source:basic?"Broad category":plan?.decision.savedDemoLabels?"Saved demo labels · simulated":attributes?.provenance.topic.source??"Headline / URL",evidence:[{label:"Headline",value:content.title},...(!settings.integrationToggles.hidePageText&&ready?[{label:"Page text",value:content.text.join(" ")}]:[])]},tone:{ready:ready&&!basic,mood:card?.sentiment??"neutral",tier:card?riskTier(card):"Sensitive",notFor:[...new Set(blocked.map(item=>item.industry))],blockedBrandIds:blocked.map(item=>item.brandId),source:attributes?.provenance.riskTier.source??"Context card"},contentType:{ready:ready&&!basic,value:card?inferContentType(content,card):"Unknown",source:attributes?.provenance.contentType.source??"Context card"},moment:{ready:has("fast-4")&&!basic,tags:card?.moments??[],source:attributes?.provenance.weather.source??"Moment controls",values:[{label:"Weather",value:settings.integrationToggles.noWeatherData?"Unavailable":settings.inputs.moment.weather},{label:"Time",value:settings.inputs.moment.time},{label:"City",value:settings.inputs.moment.city}]},card,premiumAllowed:plan?.decision.premiumLabels??false,qualityScore:attributes?attributes.qualityScore/100:plan?.fastEntry.qualityScore??0,source:plan?.fastEntry.source??"quick_guess"};
}
export type PrecisionRow = {
  id: number;
  groups: string;
  groupsUsed: string;
  label: string;
  winner: AuctionBid | null;
  decision: Decision | null;
  reach: string;
  relevance: string;
  card: ContextCard | null;
  ready: boolean;
  fallback: boolean;
};

export function precisionRows(settings: PipelineSettings, signals: SignalGroups, finished: boolean): PrecisionRow[] {
  const { integrationToggles: toggles } = settings;
  return ["A", "A+B", "A+B+C", "A+B+C+D"].map((groups, index) => {
    const usesTone = index >= 1 && signals.tone.ready;
    const usesType = index >= 2 && signals.contentType.ready && signals.premiumAllowed;
    const usesMoment = index >= 3 && settings.inputs.momentsEnabled !== false && signals.moment.tags.length > 0 && signals.moment.ready && settings.mode === "enhanced" && !toggles.killSwitch && settings.publisherControls.shareMoment;
    const groupsUsed = ["A", ...(usesTone ? ["B"] : []), ...(usesType ? ["C"] : []), ...(usesMoment ? ["D"] : [])].join("+");
    const decision = signals.card ? runDecision({ ...settings, precision: index, entry: { card: signals.card, cachedAt: 0, ttl: 0, source: signals.source, qualityScore: signals.qualityScore } }) : null;
    const card = decision?.loggedCard ?? null;
    const effectiveLevel = usesMoment ? 3 : usesType ? 2 : usesTone ? 1 : 0;
    const fallback = groupsUsed !== groups;
    return { id: index, groups, groupsUsed, label: settings.mode === "baseline" && index > 0 ? "Not in baseline" : ["Topic match", "Tone-aware", "Content fit", "Moment fit"][index], decision, winner: decision?.winner ?? null, reach: ["High", "Medium", "Medium–low", "Low"][effectiveLevel], relevance: ["Low", "Medium", "High", "Very high"][effectiveLevel], card, ready: finished && signals.topic.ready && (settings.mode !== "baseline" || index === 0), fallback };
  });
}
