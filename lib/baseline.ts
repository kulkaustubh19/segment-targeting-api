import { buyerInventory, moneyRound } from "./inventory";
import { initialBrands, type CacheEntry, type ContextCard } from "./data";
import { resolveContent } from "./simulatorData";
import type { AuctionBid, Decision, DecisionContext, Suitability } from "./decision";
import type { PipelinePlan, PipelineSettings, PipelineStep } from "./pipeline";
import { mockCall } from "./api";
export const baselineBlocklist=["shooting","killed","attack","blast","dead"];
export function baselineDecision(context:DecisionContext):Decision {
 const content=resolveContent(context.inputs),brands=context.brands??initialBrands,p=context.publisherControls;
 const custom=content.id==="live"||content.id==="custom";
 const scanned=custom?[content.title,...content.text].join(" "):content.title;
 const keyword=baselineBlocklist.find(word=>new RegExp("\\b"+word+"\\b","i").test(scanned))??null;
 const hindi=content.language==="hi"||/[\u0900-\u097f]/.test(content.title),newPage=Boolean(content.isNew);
 const category=custom?(/cricket|sports|football|fitness/i.test(scanned)?"Sports":/food|recipe|grocery|cooking/i.test(scanned)?"Food":/science|astronom|meteor/i.test(scanned)?"Science":/technology|phone|electronic/i.test(scanned)?"Technology":/finance|invest|budget|deficit/i.test(scanned)?"Finance":/news|report|politic/i.test(scanned)?"News":"General"):hindi||newPage?"General":content.topics.includes("sports")?"Sports":content.topics.includes("food")?"Food":content.topics.includes("science")?"Science":content.topics.includes("technology")?"Technology":"General";
 const reason=custom?"Broad category from a simple keyword match; no semantic labels or moments.":hindi?"Could not read Hindi; default fallback.":newPage?"No category yet; default fallback.":"Matched the broad "+category+" category.";
 const suitability:Suitability[]=context.deals.filter(deal=>!deal.curated).map((deal):Suitability=>{const brand=brands.find(b=>b.id===deal.brandId)!;const blocked=!p.contextualEnabled||p.blockedBrandIds.includes(brand.id)||p.blockedCategories?.includes(brand.industry)||p.blockedTopics.some(topic=>content.topics.includes(topic));const allowed=!keyword&&!blocked&&deal.enabled;return {brandId:brand.id,brandName:brand.name,industry:brand.industry,dealId:deal.id,allowed,reason:keyword?"Platform: keyword '"+keyword+"' blocked":blocked?"Platform: publisher restriction":"Deal rule: broad-category match",checks:[{layer:"Platform",allowed,reason:keyword?"shared keyword blocklist":"publisher rules"}],fit:null,bid:brand.bid};});
 const bids:AuctionBid[]=suitability.filter(item=>item.allowed&&buyerInventory.find(b=>b.id===item.brandId)?.broadCategories.includes(category)).map(item=>{const profile=buyerInventory.find(b=>b.id===item.brandId)!;return {id:"basic-"+item.brandId,brandId:item.brandId,name:item.brandName,source:"Programmatic buyers" as const,adCategory:item.industry,baseBid:profile.baseBid,finalBid:moneyRound(profile.baseBid*.8),copy:profile.headline,why:reason,monetised:true};});
 bids.sort((a,b)=>b.finalBid-a.finalBid);
 const house:AuctionBid={id:"basic-blocked",brandId:null,name:"No paid ad",source:"Publisher",baseBid:0,finalBid:0,copy:keyword?"No paid ad: page blocked by keyword '"+keyword+"'":"No paid ad: publisher controls applied",why:keyword?"Shared keyword blocklist matched '"+keyword+"'.":"No eligible broad-category buyer.",monetised:false};
 const winner=bids[0]??house;
 const unsafe=content.safetyTags.includes("tragedy")&&winner.monetised,kids=content.safetyTags.includes("children")&&["powerup","brewhouse"].includes(winner.brandId??"");
 const card:ContextCard={url:content.url,title:content.title,topics:[category],moments:[],safetyTags:[],risk:0};
 return {card,loggedCard:card,riskTier:"Safe",sensitiveWithheld:false,premiumLabels:false,suitability,bidRequest:{illustrative:true,id:"basic-web-request",channel:"web",site:{domain:new URL(content.url).hostname,cattax:1,content:{cat:p.shareTopics?[category]:[]}},imp:[{id:"display",banner:{w:300,h:250}}],regs:{ext:{region:context.inputs.moment.region,sensitive_label_withheld:false}}},dealId:null,mediaNetBids:[],programmaticBids:bids,winner,resultBadge:unsafe?"Unsafe placement":kids?"Unsuitable for kids":keyword?"Keyword blocked":hindi||newPage?"Default fallback":"Broad category only",servedMode:"baseline",baselineInfo:{category,source:hindi||newPage?"default fallback":"broad category",scannedText:scanned,blockedKeyword:keyword,assumptions:["Assumed basic category targeting; simulated inventory."]}};
}
export function buildBaselinePipeline(settings: PipelineSettings, now: number): PipelinePlan {
  const content = resolveContent(settings.inputs);
  const cached = settings.inputs.contentId !== "custom" ? settings.cache[content.url] : undefined;
  const expired = Boolean(cached && now - cached.cachedAt >= cached.ttl);
  const hit = Boolean(cached && !expired && !settings.integrationToggles.contextSlow);
  const entry: CacheEntry = { card: { url: content.url, title: content.title, topics: [], safetyTags: [], moments: [], risk: 0 }, cachedAt: now, ttl: 0, source: hit && cached?.source !== "quick_guess" ? "fast_path" : "quick_guess", qualityScore: 0 };
  const decision = baselineDecision({ ...settings, entry });
  entry.card = decision.card;
  const steps: PipelineStep[] = [];
  function step(id: string, name: string, ms: number, received: unknown, did: string, passed: unknown, arrow: string, options: Partial<PipelineStep> = {}) {
    steps.push({ id, name, path: "fast", position: steps.length, ms, received, did, passed, arrow, status: "done", ...options });
  }
  const info = decision.baselineInfo!;
  step("fast-0", "Ad request", 1, { channel: settings.inputs.channel }, "Read the legacy publisher request", { url: content.url, mode: "baseline" }, "url");
  step("fast-1", "Cache lookup", 1, { url: content.url }, hit ? "Cached page category available" : "Cache miss → domain category only", { hit, expired, category: info.category }, "category", { api: mockCall("GET", "/context/page", { url: content.url, mode: "baseline" }, { hit, category: info.category, source: info.source }, 200, 1) });
  step("fast-2", hit ? "HIT: broad category" : "MISS: domain category", hit ? 3 : 1, { source: info.source }, info.scannedText === new URL(content.url).hostname ? "Domain metadata supplies broad category" : "Read broad category and available snippet", { category: info.category, scannedText: info.scannedText }, "category");
  step("fast-3", "Context card", 1, { category: info.category }, "Kept broad category only", { topics: decision.card.topics }, "category");
  step("fast-type", "Content type", 0, { channel: settings.inputs.channel, category: info.category }, "Used publisher format metadata without a semantic content read", { format: "web page", category: info.category }, "publisher format");
  step("fast-4", "Moment", 0, {}, "not modelled in this baseline", {}, "", { status: "skipped", notInBaseline: true });
  step("fast-5", "Tone & safety", 1, { scannedText: info.scannedText, blocklist: baselineBlocklist }, "Applied one shared keyword blocklist", { brands: decision.suitability }, "allowed brands", { api: mockCall("POST", "/suitability/check", { text: info.scannedText, blocklist: baselineBlocklist, mode: "baseline" }, { brands: decision.suitability }, 200, 1) });
  step("fast-fit", "Ranking", 0, { category: info.category, eligibleBuyers: decision.suitability.filter(brand => brand.allowed).map(brand => brand.brandName) }, "Ranked category match × bid; broad-demand pricing applied in auction", decision.mediaNetBids.map(bid => ({ buyer: bid.name, categoryMatch: 1, bid: bid.baseBid, rankingScore: bid.baseBid })), "ranked demand");
  step("fast-6", "Activation", 1, { category: info.category }, "Attached a broad category only", decision.bidRequest, "bid request");
  step("fast-7", "Auction", 10, decision.bidRequest, "Selected the highest broad-category bid", { bids: [...decision.mediaNetBids, ...decision.programmaticBids], winner: decision.winner }, "winner", { api: mockCall("POST", "/auction", decision.bidRequest, { winner: decision.winner, mode: "baseline" }, 200, 10) });
  step("fast-8", "Ad shown", 4, { winner: decision.winner }, "Prepared a broad-category creative", { copy: decision.winner.copy }, "impression");
  step("fast-9", "Logged", 2, { category: info.category }, "Logged a baseline impression", { mode: "baseline" }, "event", { effect: "log", api: mockCall("POST", "/events/log", { mode: "baseline", topics: decision.loggedCard.topics }, { logged: true }, 200, 2) });
  return { steps, cacheHit: hit, expired, fastEntry: entry, writtenEntry: null, card: decision.card, candidates: decision.suitability.map(brand => ({ brandId: brand.brandId, dealId: brand.dealId, eligible: brand.allowed, reason: brand.reason, bid: brand.bid })), winner: decision.winner, decision, servedMode: "baseline", fastMs: steps.reduce((sum, step) => sum + step.ms, 0), deepMs: 0, queueReason: expired ? "expired_card" : "cache_miss" };
}
