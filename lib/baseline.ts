import { demoBaseline } from "./demoBidding";
import { creativeFor } from "./creatives";
import { initialBrands, type CacheEntry, type ContextCard } from "./data";
import { resolveContent } from "./simulatorData";
import type { AuctionBid, Decision, DecisionContext, IllustrativeBidRequest, Suitability } from "./decision";
import type { PipelinePlan, PipelineSettings, PipelineStep } from "./pipeline";
import { mockCall } from "./api";

export const baselineBlocklist = ["crash", "killed", "injury", "accident", "death"];
const categories: Record<string, string> = { sports: "Sports", cricket: "Sports", football: "Sports", food: "Food", recipes: "Food", health: "Health", wellness: "Health", fitness: "Health", finance: "Finance", investing: "Finance", entertainment: "Entertainment", family: "Entertainment", travel: "Travel" };
const ids: Record<string, string> = { Sports: "IAB17", Food: "IAB8", Health: "IAB7", Finance: "IAB13", Entertainment: "IAB1", Travel: "IAB20" };

// Explicit legacy-feed fixtures. They model missing signals, not an actual platform.
const legacyMetadata: Record<string, { category?: string; snippet?: string; genericOnly?: boolean; assumption?: string }> = {
  "stadium-accident": { category: "Travel", snippet: "Stadium visitor guide and fan travel", assumption: "Legacy feed sends a Travel category and a visitor-guide snippet; incident text is missing." },
  "recipe-app": { genericOnly: true, assumption: "Assumed basic app inventory has generic Food demand only." },
  "football-us": { genericOnly: true, assumption: "The legacy US Sports pool contains generic demand only." },
};

export function baselineMetadata(context: Pick<DecisionContext, "inputs" | "entry">) {
  const content = resolveContent(context.inputs);
  const legacy = legacyMetadata[content.id];
  const domainOnly = content.isNew || context.entry.source === "quick_guess" || content.language === "hi" || /[\u0900-\u097f]/.test(content.title) || content.crawlerBlocked;
  const host = content.url.includes("://") ? new URL(content.url).hostname : "publisher";
  const domainCategory = /cricket|khel|scoreboard|sundayfield/.test(host) ? "Sports" : /kitchen|recipe|citytable|dealsdump/.test(host) ? "Food" : /health|everyday/.test(host) ? "Health" : /market|money/.test(host) ? "Finance" : /travel|trip|dailybrief/.test(host) ? "Travel" : "Entertainment";
  const category = domainOnly ? domainCategory : legacy?.category ?? content.topics.map(topic => categories[topic]).find(Boolean) ?? "Entertainment";
  const scannedText = domainOnly ? host : legacy?.snippet ?? content.title;
  const blockedKeyword = baselineBlocklist.find(word => new RegExp(`\\b${word}\\b`, "i").test(scannedText)) ?? null;
  return { category, source: domainOnly ? "domain category only" : legacy?.snippet ? "legacy publisher metadata" : context.inputs.channel === "web" ? "headline + broad category" : "publisher title + category", scannedText, blockedKeyword, genericOnly: domainOnly || legacy?.genericOnly === true, domainOnly, assumptions: ["Assumed legacy contextual workflow.", ...(legacy?.assumption ? [legacy.assumption] : []), ...(domainOnly ? ["Unclassified, non-English and paywalled inventory uses domain-only generic demand."] : [])] };
}

export function baselineDecision(context: DecisionContext): Decision {
  const decision = basicDecision(context);
  return context.liveComparison ? demoBaseline(context, decision) : decision;
}
function basicDecision(context: DecisionContext): Decision {
  const { inputs, deals, publisherControls: publisher } = context;
  const brands = context.brands ?? initialBrands;
  const content = resolveContent(inputs);
  const metadata = baselineMetadata(context);
  const sharing = publisher.contextualEnabled && publisher.shareTopics && (publisher.shareHealth || metadata.category !== "Health");
  const card: ContextCard = { url: content.url, title: content.title, topics: [metadata.category], moments: [], safetyTags: [], risk: 0 };
  const suitability: Suitability[] = deals.filter(deal => !deal.curated).map(deal => {
    const brand = brands.find(item => item.id === deal.brandId)!;
    const publisherBlocked = !publisher.contextualEnabled || publisher.blockedBrandIds.includes(brand.id) || publisher.blockedTopics.some(topic => (categories[topic] ?? topic).toLowerCase() === metadata.category.toLowerCase());
    const reason = metadata.blockedKeyword ? `Platform: keyword '${metadata.blockedKeyword}' blocked` : publisherBlocked ? "Platform: publisher restriction" : !deal?.enabled ? "Deal rule: deal paused" : "Platform: shared keyword check passed";
    const allowed = !metadata.blockedKeyword && !publisherBlocked && Boolean(deal?.enabled);
    return { brandId: brand.id, brandName: brand.name, industry: brand.industry, dealId: deal?.id ?? "", allowed, reason, checks: [{ layer: "Platform", allowed, reason: reason.replace(/^[^:]+: /, "") }], fit: null, bid: brand.bid };
  });
  const bids: AuctionBid[] = metadata.genericOnly || !sharing ? [] : suitability.filter(item => item.allowed && item.bid > 0).flatMap(item => {
    const deal = deals.find(deal => deal.id === item.dealId)!;
    if (!deal.wantedTopics.some(topic => categories[topic] === metadata.category)) return [];
    const copies: Record<string, string> = { powerup: "Power your game day", flyhigh: "Book your next getaway", brewhouse: "Discover BrewHouse", quickbite: "Food delivered to your door", snackbox: "Make room for snack time", careplus: "Explore everyday wellbeing" };
    return [{ id: `baseline-${item.brandId}`, brandId: item.brandId, name: item.brandName, source: "Media.net demand" as const, baseBid: item.bid, finalBid: Number((item.bid * 0.65).toFixed(2)), copy: copies[item.brandId] ?? item.brandName, why: `Matched the broad ${metadata.category} category only.`, monetised: true }];
  }).sort((a, b) => b.finalBid - a.finalBid);
  const generic: AuctionBid = { id: "baseline-generic", brandId: null, name: metadata.blockedKeyword ? "Publisher house ad" : "Generic ad", source: metadata.blockedKeyword || !publisher.contextualEnabled ? "Publisher" : "Programmatic buyers", baseBid: metadata.blockedKeyword || !publisher.contextualEnabled ? 0 : metadata.domainOnly ? 0.06 : 0.15, finalBid: metadata.blockedKeyword || !publisher.contextualEnabled ? 0 : metadata.domainOnly ? 0.06 : 0.15, copy: metadata.blockedKeyword ? "Explore more useful stories" : metadata.category === "Sports" ? "Catch up on the latest sports" : metadata.category === "Food" ? "Explore everyday food ideas" : "Explore more useful stories", why: metadata.blockedKeyword ? `The shared keyword blocklist matched '${metadata.blockedKeyword}'.` : `Generic ${metadata.category.toLowerCase()} placement from ${metadata.source}.`, monetised: !metadata.blockedKeyword && publisher.contextualEnabled };
  const mediaNetBids = bids;
  const programmaticBids = generic.monetised ? [generic] : [];
  const winner = [...bids, ...programmaticBids].sort((a, b) => b.finalBid - a.finalBid)[0] ?? generic;
  for (const bid of [...mediaNetBids, ...programmaticBids, winner]) bid.copy = creativeFor(bid, card, "thumbnail").headline;
  const inventory = { cattax: 1, content: { ...(sharing ? { cat: ids[metadata.category] ? [ids[metadata.category]] : [] } : {}) } };
  const bidRequest: IllustrativeBidRequest = { illustrative: true, id: "illustrative-baseline-request", channel: inputs.channel, ...(inputs.channel === "app" ? { app: { name: "Publisher app", ...inventory } } : { site: { domain: new URL(content.url).hostname, ...inventory } }), imp: [{ id: "placement-1", ...(inputs.channel === "video" ? { video: { placement: 1 } } : { banner: { w: 300, h: 250 } }) }], regs: { ext: { region: inputs.moment.region, sensitive_label_withheld: false } } };
  const unsafePlacement = content.safetyTags.some(tag => ["accident", "crash", "violence"].includes(tag)) && winner.monetised;
  const spotLost = metadata.blockedKeyword === "killed" && content.sentiment === "positive";
  const missedKids = content.safetyTags.includes("children") && suitability.some(brand => brand.brandId === "brewhouse" && brand.allowed);
  const resultBadge = unsafePlacement ? "Unsafe placement" : spotLost ? "Spot lost: keyword block" : metadata.blockedKeyword ? "Keyword blocked" : missedKids ? "Kids suitability missed" : metadata.domainOnly ? "Domain fallback" : "Broad category only";
  return { card, loggedCard: { ...card, topics: sharing ? card.topics : [], safetyTags: [] }, riskTier: "Safe", sensitiveWithheld: false, premiumLabels: false, suitability, bidRequest, dealId: null, mediaNetBids, programmaticBids, winner, resultBadge, servedMode: "baseline", publisherControlApplied: !publisher.shareHealth || !publisher.shareMoment || !publisher.allowMomentDeals, baselineInfo: metadata };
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
  step("fast-type", "Content type", 0, { channel: settings.inputs.channel, category: info.category }, "Used publisher format metadata without a semantic content read", { format: settings.inputs.channel === "web" ? "web page" : settings.inputs.channel === "video" ? "video" : "app screen", category: info.category }, "publisher format");
  step("fast-4", "Moment", 0, {}, "not modelled in this baseline", {}, "", { status: "skipped", notInBaseline: true });
  step("fast-5", "Tone & safety", 1, { scannedText: info.scannedText, blocklist: baselineBlocklist }, "Applied one shared keyword blocklist", { brands: decision.suitability }, "allowed brands", { api: mockCall("POST", "/suitability/check", { text: info.scannedText, blocklist: baselineBlocklist, mode: "baseline" }, { brands: decision.suitability }, 200, 1) });
  step("fast-fit", "Ranking", 0, { category: info.category, eligibleBuyers: decision.suitability.filter(brand => brand.allowed).map(brand => brand.brandName) }, "Ranked category match × bid; broad-demand pricing applied in auction", decision.mediaNetBids.map(bid => ({ buyer: bid.name, categoryMatch: 1, bid: bid.baseBid, rankingScore: bid.baseBid })), "ranked demand");
  step("fast-6", "Activation", 1, { category: info.category }, "Attached a broad category only", decision.bidRequest, "bid request");
  step("fast-7", "Auction", 10, decision.bidRequest, "Selected the highest broad-category bid", { bids: [...decision.mediaNetBids, ...decision.programmaticBids], winner: decision.winner }, "winner", { api: mockCall("POST", "/auction", decision.bidRequest, { winner: decision.winner, mode: "baseline" }, 200, 10) });
  step("fast-8", "Ad shown", 4, { winner: decision.winner }, "Prepared a broad-category creative", { copy: decision.winner.copy }, "impression");
  step("fast-9", "Logged", 2, { category: info.category }, "Logged a baseline impression", { mode: "baseline" }, "event", { effect: "log", api: mockCall("POST", "/events/log", { mode: "baseline", topics: decision.loggedCard.topics }, { logged: true }, 200, 2) });
  return { steps, cacheHit: hit, expired, fastEntry: entry, writtenEntry: null, card: decision.card, candidates: decision.suitability.map(brand => ({ brandId: brand.brandId, dealId: brand.dealId, eligible: brand.allowed, reason: brand.reason, bid: brand.bid })), winner: decision.winner, decision, servedMode: "baseline", fastMs: steps.reduce((sum, step) => sum + step.ms, 0), deepMs: 0, queueReason: expired ? "expired_card" : "cache_miss" };
}
