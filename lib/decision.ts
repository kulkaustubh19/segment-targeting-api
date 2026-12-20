import { scoreFit } from "./scoring";
import { initialBrands, type Brand, type CacheEntry, type Deal, type ContextCard, type IntegrationToggles, type Mode, type PublisherControls } from "./data";
import { momentTags, resolveContent, type ContentPreset, type SimulatorInputs } from "./simulatorData";
import { baselineDecision } from "./baseline";

export type RiskTier = "Safe" | "Sensitive" | "Unsafe";
export type Layer = "Platform" | "Industry" | "Deal rule";
export type FitBreakdown = ReturnType<typeof scoreFit>;
export type Suitability = {
  brandId: string; brandName: string; industry: string; dealId: string;
  allowed: boolean; reason: string; checks: { layer: Layer; allowed: boolean; reason: string }[];
  fit: FitBreakdown | null; bid: number;
};
export type AuctionBid = {
  id: string; brandId: string | null; name: string; source: "Media.net demand" | "Programmatic buyers" | "Publisher";
  adCategory?: string; filterReason?: string; dealId?: string; floorPrice?: number; baseBid: number; fitScore?: number; rankingScore?: number; finalBid: number; copy: string; why: string; monetised: boolean;
};
export type DecisionContext = {
  inputs: SimulatorInputs; entry: CacheEntry; deals: Deal[]; publisherControls: PublisherControls;
  mode: Mode; integrationToggles: IntegrationToggles; brands?: Brand[]; precision?: number;
};
export type IllustrativeBidRequest = {
  bcat?: string[]; illustrative: true; id: string; channel: string;
  site?: { domain: string; cattax: number; content: { cat?: string[]; language?: string } };
  app?: { name: string; cattax: number; content: { cat?: string[]; language?: string } };
  imp: { id: string; banner?: { w: number; h: number }; video?: { placement: number }; pmp?: { deals: { id: string; bidfloor?: number; bidfloorcur?: string }[] } }[];
  regs: { ext: { region: string; sensitive_label_withheld: boolean } };
  ext?: { ctx: { schema: "ctx-v1"; confidence: number; qualityScore: number; riskTier?: RiskTier; notFor?: string[]; contentType?: string; moment?: string[]; tone?: string } };
};
export type Decision = {
  card: ContextCard; loggedCard: ContextCard; riskTier: RiskTier; sensitiveWithheld: boolean;
  premiumLabels: boolean; suitability: Suitability[]; bidRequest: IllustrativeBidRequest; dealId: string | null;
  droppedBids?: AuctionBid[]; mediaNetBids: AuctionBid[]; programmaticBids: AuctionBid[]; winner: AuctionBid;
  resultBadge: string; servedMode: Mode; publisherControlApplied?: boolean;
  baselineInfo?: { category: string; source: string; scannedText: string; blockedKeyword: string | null; assumptions: string[] };
};

export function riskTier(card: ContextCard): RiskTier {
  if (card.understanding?.riskTier === "Unsafe") return "Unsafe";
  if (card.understanding?.riskTier === "Sensitive") return "Sensitive";
  if (card.safetyTags.includes("sensitive_health")) return "Sensitive";
  if (card.risk >= 0.8 || card.safetyTags.some(tag => ["accident", "crash", "aviation_incident", "violence"].includes(tag))) return "Unsafe";
  return card.risk >= 0.3 || card.sentiment === "negative" ? "Sensitive" : "Safe";
}

export function inferContentType(content: ContentPreset, card: ContextCard) {
  if (card.understanding?.contentType) return card.understanding.contentType;
  if (content.channel === "video") return content.safetyTags.includes("children") ? "cartoon" : content.topics.includes("food") ? "vlog" : "highlights";
  if (content.channel === "app") return content.category === "Sports" ? "scores" : content.category === "Travel" ? "booking" : "recipe";
  if (card.topics.some(topic => ["health", "wellness"].includes(topic))) return "health";
  if (card.topics.some(topic => ["finance", "investing"].includes(topic))) return "finance";
  if (/recipe/i.test(content.title)) return "recipe";
  return /live|updates/i.test(content.title) ? "live" : "news";
}

const categoryIds: Record<string, string> = { sports: "IAB17", cricket: "IAB17", football: "IAB17", food: "IAB8", recipes: "IAB8", family: "IAB6", entertainment: "IAB1", travel: "IAB20", health: "IAB7", wellness: "IAB7", fitness: "IAB7", finance: "IAB13", investing: "IAB13", gardening: "IAB10" };
const round = (value: number) => Number(value.toFixed(2));

function creative(brandId: string, card: ContextCard, moments: string[]) {
  if (brandId === "quickbite" && moments.includes("rainy_evening") && moments.includes("match_night")) return "Rain + match = pakoras in 20 min";
  if (brandId === "quickbite" && moments.includes("snow_day") && moments.includes("match_night")) return "Snow + game day = delivery in 30 min";
  if (brandId === "quickbite") return "Your next meal, delivered";
  if (brandId === "powerup") return "Power your game day";
  if (brandId === "snackbox") return "Snack time, shared smiles";
  if (brandId === "careplus") return card.sentiment === "negative" ? "Recovery, one day at a time" : "Small steps towards feeling better";
  if (brandId === "flyhigh") return "Your next escape starts here";
  return "Enjoy the moment responsibly";
}

export function runDecision(context: DecisionContext): Decision {
  if (context.mode === "baseline") return baselineDecision(context);
  const { inputs, entry, deals, publisherControls: publisher, mode, integrationToggles: toggles } = context;
  const brands = context.brands ?? initialBrands;
  const content = resolveContent(inputs);
  const original = entry.card;
  const tier = riskTier(original);
  const unsafe = tier === "Unsafe";
  const sensitive = original.safetyTags.includes("sensitive_health");
  const healthContent = sensitive || original.topics.some(topic => ["health", "wellness", "fitness"].includes(topic));
  const sensitiveWithheld = inputs.moment.region === "EU" && sensitive || !publisher.shareHealth && healthContent;
  const lowQuality = entry.qualityScore < 0.4;
  const premiumQuality = entry.qualityScore >= 0.6;
  const publisherControlApplied = !publisher.shareHealth || !publisher.shareMoment || !publisher.allowMomentDeals;
  const level = context.precision ?? 3;
  const enabled = publisher.contextualEnabled;
  const canTopic = enabled && publisher.shareTopics && !sensitiveWithheld;
  const canTone = enabled && publisher.shareTone && !sensitiveWithheld && level >= 1;
  const canType = enabled && publisher.shareContentType && !sensitiveWithheld && level >= 2;
  const premiumLabels = enabled && mode === "enhanced" && !toggles.killSwitch && premiumQuality && !unsafe && !sensitiveWithheld && !content.lowTraffic && original.premiumLabels !== false;
  // Current moment controls are deterministic inputs and never invoke AI.
  const canMoment = inputs.momentsEnabled !== false && enabled && mode === "enhanced" && !toggles.killSwitch && publisher.shareMoment && !toggles.weatherFeedDown && !inputs.weatherUnavailable && premiumQuality && !unsafe && !sensitiveWithheld && !sensitive && !content.lowTraffic && level >= 3;
  const contentType = inferContentType(content, original);
  const liveContext = ["live", "scores", "highlights"].includes(contentType);
  const weatherRelevant = liveContext || original.topics.includes("food");
  const moments = canMoment && original.sentiment !== "negative" ? momentTags({ ...content, topics: original.topics }, { ...inputs.moment, liveMatch: inputs.moment.liveMatch && liveContext }).filter(tag => !(["rainy_evening", "snow_day", "hot_day"].includes(tag) && (toggles.weatherFeedDown || !weatherRelevant))) : [];
  const card: ContextCard = { ...original, moments, riskTier: tier, contentType };
  const confidence = Math.max(0, Math.min(1, original.confidence ?? (entry.source === "quick_guess" ? 0.4 : 0.96)));
  const tags = [...card.topics, ...card.safetyTags, ...(card.sentiment === "negative" ? ["negative_tone"] : [])];

  const suitability: Suitability[] = deals.map(deal => {
    const brand = brands.find(item => item.id === deal.brandId)!;
    const checks: Suitability["checks"] = [];
    const platformReason = unsafe ? "unsafe content never monetised" : !enabled ? "publisher targeting disabled" : publisher.blockedCategories?.includes(brand.industry) ? "publisher blocked ad category" : publisher.blockedBrandIds.includes(brand.id) ? "publisher blocked brand" : publisher.blockedTopics.some(topic => card.topics.includes(topic)) ? "publisher blocked topic" : lowQuality ? "low quality: no premium labels" : deal.curated && (!premiumLabels || !canTopic || deal.wantedMoments.length > 0 && !publisher.allowMomentDeals) ? "premium deal labels unavailable" : null;
    checks.push({ layer: "Platform", allowed: !platformReason, reason: platformReason ?? (sensitiveWithheld ? "sensitive label withheld" : "content permitted") });
    let industryReason: string | null = null;
    if (/alcohol|food delivery|energy drink/i.test(brand.industry) && (card.safetyTags.includes("children") || card.topics.some(topic => ["family", "health", "wellness", "fitness"].includes(topic)) || sensitive)) industryReason = "alcohol or junk food excluded from kids/health";
    else if (/kids snacks/i.test(brand.industry) && healthContent) industryReason = "junk food excluded from health";
    else if (/airline/i.test(brand.industry) && card.safetyTags.some(tag => ["accident", "crash", "aviation_incident"].includes(tag))) industryReason = "airline excluded from accident/crash";
    else if (/alcohol/i.test(brand.industry) && (!publisher.allowAlcohol || inputs.moment.region !== "US")) industryReason = "alcohol placement restricted";
    if (!industryReason && original.understanding?.notFor.some(category => category.toLowerCase().replace(/_/g," ") === brand.industry.toLowerCase() || category === "health" && brand.industry === "Health app")) industryReason = "content excludes this ad category";
    checks.push({ layer: "Industry", allowed: !industryReason, reason: industryReason ?? "industry rules passed" });
    const avoid = [...new Set([...brand.avoid, ...(deal?.avoid ?? [])])];
    const avoidedTag = tags.find(tag => avoid.includes(tag));
    const maxRisk = Math.min(brand.maxRisk, deal?.maxRisk ?? brand.maxRisk);
    const pageText = [content.title, ...content.text].join(" ").toLowerCase();
    const explicitExclusion = deal.avoid.find(tag => ![...card.safetyTags, ...card.topics].includes(tag) && pageText.includes(tag.replaceAll("_", " ")));
    const excluded = deal.excludeKeywords.find(word => pageText.includes(word.toLowerCase()));
    const included = !deal.includeKeywords.length || deal.includeKeywords.some(word => pageText.includes(word.toLowerCase()));
    const brandReason = !deal.rulesApproved ? "rules await approval" : !deal.enabled ? "deal paused" : excluded || explicitExclusion ? "excluded keyword matched" : !included ? "required keyword missing" : deal.avoidMoods.includes(card.sentiment ?? "neutral") ? "mood excluded" : deal.curated && !deal.wantedTopics.some(topic => card.topics.includes(topic)) ? "target topic not matched" : deal.curated && !deal.wantedMoments.every(tag => moments.includes(tag)) ? "required moment not matched" : avoidedTag ? `avoids ${avoidedTag.replaceAll("_", " ")}` : original.understanding && (original.understanding.riskTier === null || original.understanding.topic === null) ? "uncertain content: generic only" : card.risk > maxRisk ? "risk above brand limit" : null;
    checks.push({ layer: "Deal rule", allowed: !brandReason, reason: brandReason ?? "brand rules passed" });
    const failed = checks.find(check => !check.allowed);
    const allowed = !failed;
    // Suitability is a hard gate: blocked deals never enter scoring.
    const fit = allowed ? scoreFit(deal.emphasis ?? "Balanced",
      canTopic && deal.wantedTopics.length ? deal.wantedTopics.filter(topic => card.topics.includes(topic)).length / deal.wantedTopics.length : 0,
      canTone ? card.sentiment === "negative" && brand.id !== "careplus" ? 0.4 : 1 : 0,
      Math.min(1, deal.wantedMoments.filter(tag => moments.includes(tag)).length / 2), confidence) : null;
    return { brandId: brand.id, brandName: brand.name, industry: brand.industry, dealId: deal.id, allowed, reason: failed ? `${failed.layer}: ${failed.reason}` : `Deal rule: ${brandReason ?? "rules passed"}`, checks, fit, bid: deal.curated ? deal.floorPrice : brand.bid };
  });
  const notFor = [...new Set(suitability.map(item => item.industry))].filter(industry => !suitability.some(item => item.industry === industry && item.allowed));
  card.notFor = notFor;
  const sharedTopics = canTopic && !lowQuality && !unsafe ? card.topics : [];
  const sharedMoments = canMoment ? moments : [];
  const matchedMoments = sharedMoments.filter(tag => deals.some(deal => deal.enabled && suitability.some(item => item.dealId === deal.id && item.allowed) && deal.wantedMoments.includes(tag)));
  let dealId = publisher.allowMomentDeals && premiumLabels && matchedMoments.length && sharedTopics.length ? matchedMoments.includes("rainy_evening") && sharedTopics.includes("cricket") ? "DEAL-RAINY-CRICKET" : matchedMoments.includes("snow_day") && sharedTopics.includes("football") ? "DEAL-SNOW-FOOTBALL" : `DEAL-${matchedMoments[0].replaceAll("_", "-").toUpperCase()}` : null;
  const ctx: NonNullable<IllustrativeBidRequest["ext"]>["ctx"] = { schema: "ctx-v1", confidence, qualityScore: entry.qualityScore };
  if (canTone) { ctx.riskTier = tier; ctx.notFor = notFor; ctx.tone = card.sentiment ?? "neutral"; }
  if (canType && !lowQuality && !unsafe) ctx.contentType = card.contentType;
  if (canMoment && !unsafe && sharedMoments.length) ctx.moment = sharedMoments;
  const inventory = { cattax: 1, content: { ...(sharedTopics.length ? { cat: [...new Set(sharedTopics.flatMap(topic => categoryIds[topic] ? [categoryIds[topic]] : []))] } : {}), ...(!sensitiveWithheld ? { language: card.language ?? "en" } : {}) } };
  const matchingDeals = deals.filter(deal => deal.curated && suitability.some(item => item.dealId === deal.id && item.allowed));
  const requestDeals = [...(dealId ? [{ id: dealId }] : []), ...matchingDeals.map(deal => ({ id: deal.id, bidfloor: deal.floorPrice, bidfloorcur: "USD" }))];
  const bidRequest: IllustrativeBidRequest = {
    bcat: [...new Set([...(publisher.blockedCategories ?? []), ...notFor])], illustrative: true, id: "illustrative-request", channel: inputs.channel,
    ...(inputs.channel === "app" ? { app: { ...inventory, name: sensitiveWithheld ? "Publisher app" : content.title } } : { site: { ...inventory, domain: new URL(content.url).hostname } }),
    imp: [{ id: "placement-1", ...(inputs.channel === "video" ? { video: { placement: 1 } } : { banner: { w: 300, h: 250 } }), ...(requestDeals.length ? { pmp: { deals: requestDeals } } : {}) }],
    regs: { ext: { region: inputs.moment.region, sensitive_label_withheld: sensitiveWithheld } }, ext: { ctx },
  };
  let mediaNetBids: AuctionBid[] = suitability.filter(item => !deals.find(deal => deal.id === item.dealId)?.curated && item.allowed && item.fit && item.fit.topicMatch > 0 && item.bid > 0).map((item): AuctionBid => {
    const fit = item.fit!;
    return { id: `direct-${item.brandId}`, brandId: item.brandId, name: "Media.net demand · ad for " + item.brandName, adCategory: item.industry, source: "Media.net demand", baseBid: item.bid, fitScore: fit.score, rankingScore: round(fit.score * item.bid), finalBid: round(item.bid * fit.score / 100), copy: creative(item.brandId, card, sharedMoments), why: "Labels matched; bid passed filter; highest eligible bid.", monetised: true };
  }).sort((a, b) => (b.rankingScore ?? 0) - (a.rankingScore ?? 0));
  // Buyers consume only the shared request labels; suitability remains a mandatory gate.
  const sharedCategories = bidRequest.site?.content.cat ?? bidRequest.app?.content.cat ?? [];
  let programmaticBids: AuctionBid[] = suitability.filter(item => item.allowed && item.bid > 0).flatMap(item => {
    const deal = deals.find(deal => deal.id === item.dealId)!;
    const targetCategories = [...new Set(deal.wantedTopics.flatMap(topic => categoryIds[topic] ? [categoryIds[topic]] : []))];
    const topicFraction = targetCategories.length ? targetCategories.filter(category => sharedCategories.includes(category)).length / targetCategories.length : 0;
    if (!topicFraction) return [];
    const { score } = scoreFit(deal.emphasis ?? "Balanced", topicFraction,
      ctx.tone ? ctx.tone === "negative" && item.brandId !== "careplus" ? 0.4 : 1 : 0,
      Math.min(1, deal.wantedMoments.filter(tag => ctx.moment?.includes(tag)).length / 2), ctx.confidence);
    const finalBid = deal.curated ? Math.max(deal.floorPrice, round(deal.floorPrice * (1 + 0.1 * ctx.confidence + score / 1000))) : round(item.bid * score / 100 * (1 + 0.1 * ctx.confidence));
    return [{ id: `buyer-${item.dealId}`, ...(deal.curated ? { dealId: deal.id, floorPrice: deal.floorPrice } : {}), brandId: item.brandId, name: `Buyer via DSP · ad for ${item.brandName} (category: ${brands.find(brand => brand.id === item.brandId)?.industry ?? "General"})`, adCategory: brands.find(brand => brand.id === item.brandId)?.industry, source: "Programmatic buyers" as const, baseBid: item.bid, fitScore: score, rankingScore: round(score * item.bid), finalBid, copy: deal.curated ? `${item.brandName}: made for this moment` : creative(item.brandId, card, ctx.moment ?? []), why: "Labels matched; bid passed filter; highest eligible bid.", monetised: true }];
  }).sort((a, b) => b.finalBid - a.finalBid);
  // Simulate non-compliant returned creatives separately: never score them.
  const droppedBids: AuctionBid[] = suitability.filter(item => !item.allowed && item.checks.some(check => !check.allowed && check.layer !== "Deal rule")).map(item => ({
    id: "dropped-" + item.dealId, brandId: item.brandId, name: "Buyer via DSP · ad for " + item.brandName + " (category: " + item.industry + ")", adCategory: item.industry, source: "Programmatic buyers", baseBid: item.bid, finalBid: item.bid, copy: "", monetised: false,
    why: item.reason, filterReason: /airline/i.test(item.industry) && card.safetyTags.includes("accident") ? "Industry: Dropped: airline ad on accident content" : item.reason + " · Dropped",
  }));
  const generic: AuctionBid = { id: "generic", brandId: null, name: unsafe ? "Publisher house ad" : "Generic ad", source: unsafe || !enabled ? "Publisher" : "Programmatic buyers", baseBid: unsafe || !enabled ? 0 : lowQuality ? 0.05 : 0.12, fitScore: 0, rankingScore: 0, finalBid: unsafe || !enabled ? 0 : lowQuality ? 0.05 : 0.12, copy: card.topics.includes("finance") && !sensitiveWithheld ? "Explore everyday money tools" : "Explore more useful stories", why: unsafe ? "Unsafe content receives an unpaid house ad." : sensitiveWithheld ? "General placement; sensitive labels withheld." : lowQuality ? "Low-quality page; generic demand only." : "General placement with no audience data.", monetised: !unsafe && enabled };
  if (!unsafe && enabled) programmaticBids.push(generic);
  const filterReturned = (bid: AuctionBid) => {
    const category = bid.adCategory ?? "General";
    const item = suitability.find(candidate => candidate.brandId === bid.brandId && (!bid.dealId || candidate.dealId === bid.dealId));
    const reason = unsafe ? "Platform: unsafe content" : publisher.blockedCategories?.includes(category) ? "Platform: publisher blocked ad category" : /airline/i.test(category) && card.safetyTags.some(tag => ["accident", "crash"].includes(tag)) ? "Industry: Dropped: airline ad on accident content" : /alcohol|food delivery|energy drink/i.test(category) && (healthContent || card.safetyTags.includes("children") || card.topics.includes("family")) ? "Industry: kids/health category clash" : bid.brandId && !item?.allowed ? item?.reason ?? "Deal rule: no matching deal" : null;
    if (reason) droppedBids.push({ ...bid, filterReason: reason, monetised: false });
    return !reason;
  };
  mediaNetBids = mediaNetBids.filter(filterReturned);
  programmaticBids = programmaticBids.filter(filterReturned);
  const winner = [...mediaNetBids, ...programmaticBids].sort((a, b) => b.finalBid - a.finalBid)[0] ?? generic;
  if (winner.dealId) dealId = winner.dealId;
  const loggedCard: ContextCard = { url: sensitiveWithheld ? "withheld" : card.url, title: sensitiveWithheld ? "withheld" : card.title, topics: sharedTopics, moments: sharedMoments, risk: sensitiveWithheld ? 0 : card.risk, safetyTags: [], ...(canTone ? { riskTier: tier, notFor, sentiment: card.sentiment } : {}), ...(canType && !lowQuality && !unsafe ? { contentType: card.contentType } : {}) };
  const idiom = /killed it/i.test(content.title) && card.sentiment === "positive";
  const winningDeal = winner.dealId ? deals.find(deal => deal.id === winner.dealId) : deals.find(deal => !deal.curated && deal.brandId === winner.brandId);
  const momentMatched = Boolean(winningDeal?.wantedMoments.some(tag => sharedMoments.includes(tag)));
  const resultBadge = unsafe ? "Blocked: unsafe" : sensitiveWithheld ? "Sensitive label withheld" : content.lowTraffic ? "Cost control" : lowQuality ? "Low quality: no premium labels" : toggles.weatherFeedDown || inputs.weatherUnavailable ? "Moment feed unavailable · fallback: no moment" : entry.source === "publisher" ? "Publisher signals used" : card.language === "hi" ? "Language handled" : idiom ? "Spot recovered" : card.sentiment === "negative" ? "Negative tone handled" : entry.source === "quick_guess" ? "Cache miss handled" : momentMatched ? "Moment matched" : "No moment";
  return { card, loggedCard, riskTier: tier, sensitiveWithheld, premiumLabels, suitability, bidRequest, dealId, droppedBids, mediaNetBids, programmaticBids, winner, resultBadge, publisherControlApplied, servedMode: mode };
}
