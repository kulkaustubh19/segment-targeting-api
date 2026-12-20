import { textQuality } from "./quality";
import { mockCall, type ApiCall, type DecisionCandidate } from "./api";
import { buildBaselinePipeline } from "./baseline";
import type { Brand, CacheEntry, Deal, ContextCard, IntegrationToggles, Mode, PublisherControls } from "./data";
import { runDecision, type AuctionBid, type Decision } from "./decision";
import { contentCard, resolveContent, type SimulatorInputs } from "./simulatorData";

export type PipelineStep = {
  id: string;
  path: "fast" | "deep";
  name: string;
  position: number;
  status: "done" | "warning" | "skipped";
  ms: number;
  received: unknown;
  did: string;
  passed: unknown;
  arrow: string;
  badge?: string;
  fallbacks?: string[];
  notInBaseline?: boolean;
  api?: ApiCall;
  effect?: "queue" | "cache" | "log";
};
export type PipelinePlan = {
  integrationBadge?: string;
  steps: PipelineStep[];
  cacheHit: boolean;
  expired: boolean;
  fastEntry: CacheEntry;
  writtenEntry: CacheEntry | null;
  card: ContextCard;
  candidates: DecisionCandidate[];
  winner: AuctionBid;
  decision: Decision;
  servedMode: Mode;
  fastMs: number;
  deepMs: number;
  queueReason: "cache_miss" | "expired_card";
};
export type PipelineSettings = {
  liveComparison?: boolean;
  inputs: SimulatorInputs;
  cache: Record<string, CacheEntry>;
  deals: Deal[];
  publisherControls: PublisherControls;
  mode: Mode;
  integrationToggles: IntegrationToggles;
  brands?: Brand[];
};

function ageText(ms: number) {
  if (ms < 60000) return "just now";
  if (ms < 3600000) return `${Math.floor(ms / 60000)} min ago`;
  if (ms < 86400000) return `${Math.floor(ms / 3600000)} h ago`;
  return `${Math.floor(ms / 86400000)} d ago`;
}
function remainingText(ms: number) {
  if (ms < 60000) return "under 1 min";
  if (ms < 3600000) return `${Math.ceil(ms / 60000)} min`;
  if (ms < 86400000) return `${Math.ceil(ms / 3600000)} h`;
  return `${Math.ceil(ms / 86400000)} d`;
}
export function quickGuess(inputs: SimulatorInputs): ContextCard {
  const content = resolveContent(inputs);
  const headline = `${content.url} ${content.title}`.toLowerCase();
  const topics = /cricket|kohli|bowler|stadium|world-cup|विश्व कप/.test(headline) ? ["sports", "cricket"] : /football|green.bay/.test(headline) ? ["sports", "football"] : /pakora|recipe|food|snack/.test(headline) ? ["food"] : /flight|travel|booking/.test(headline) ? ["travel"] : /diabetes|health/.test(headline) ? ["health"] : /market|finance/.test(headline) ? ["finance"] : /cartoon|kids/.test(headline) ? ["family"] : ["general"];
  const safetyTags = /accident|hurt|crash/.test(headline) ? ["accident"] : /diabetes|cancer/.test(headline) ? ["sensitive_health"] : /kids|cartoon/.test(headline) ? ["children"] : /injury/.test(headline) ? ["injury"] : [];
  const risk = safetyTags.some(tag => tag === "accident" || tag === "sensitive_health") ? 0.95 : safetyTags.includes("injury") ? 0.4 : 0.1;
  const sentiment = safetyTags.some(tag => ["accident", "injury"].includes(tag)) ? "negative" : /wins|killed it|जीता/.test(headline) ? "positive" : "neutral";
  return { url: content.url, title: content.title, topics, safetyTags, risk, sentiment, moments: [], confidence: 0.4, premiumLabels: false };
}

export function buildPipeline(settings: PipelineSettings, now = Date.now()): PipelinePlan {
  if (settings.mode === "baseline" || settings.integrationToggles.killSwitch || settings.integrationToggles.contextSlow) {
    const baseline = buildBaselinePipeline({ ...settings, mode: "baseline", integrationToggles: { ...settings.integrationToggles, contextSlow: false } }, now);
    if (settings.mode === "baseline") return baseline;
    const killed = settings.integrationToggles.killSwitch;
    const badge = killed ? "Kill switch on" : "Fallback: baseline · auction never blocked";
    if (killed) return { ...baseline, integrationBadge: badge };
    const lookup = baseline.steps.find(step => step.id === "fast-1")!;
    Object.assign(lookup, killed ? { name: "Context bypassed", ms: 0, status: "skipped", did: "Kill switch bypassed the new layer", api: undefined, badge } : { name: "Context timeout", ms: 10, status: "warning", did: "Lookup exceeded 10 ms; continued with baseline", badge, api: mockCall("GET", "/context/page", { url: resolveContent(settings.inputs).url, timeoutMs: 10, simulatedDelayMs: 15 }, { timeout: true, fallback: "baseline", auctionBlocked: false }, 504, 10) });
    return { ...baseline, integrationBadge: badge, fastMs: baseline.steps.reduce((sum, step) => sum + step.ms, 0) };
  }
  const { inputs, cache, deals, publisherControls: publisher, mode, integrationToggles: toggles } = settings;
  const content = resolveContent(inputs);
  const cached = inputs.contentId === "custom" ? undefined : cache[content.url];
  const expired = Boolean(cached && now - cached.cachedAt >= cached.ttl);
  const cacheHit = Boolean(cached && !expired && !toggles.contextSlow);
  const lowTraffic = content.lowTraffic === true;
  const live = content.isNew && content.traffic === "High" || content.topics.includes("sports") && inputs.moment.liveMatch;
  const priority = lowTraffic ? "Priority: low / skipped by cost gate" : content.traffic === "High" && content.isNew ? "Priority: high (read within seconds)" : "Priority: normal";
  const ttl = lowTraffic || !live ? 7 * 86400000 : 15 * 60000;
  const guess = quickGuess(inputs);
  const fastEntry: CacheEntry = cacheHit ? cached! : { card: guess, cachedAt: now, ttl, source: "quick_guess", qualityScore: inputs.contentId === "custom" ? Math.min(0.4, textQuality(inputs.customText)) : 0.4 };
  const decision = runDecision({ liveComparison: settings.liveComparison, now, inputs, entry: fastEntry, deals, publisherControls: publisher, mode, integrationToggles: toggles, brands: settings.brands });
  const { card, servedMode, winner } = decision;
  const momentsEnabled = card.moments.length > 0;
  const weatherMissing = card.attributes?.provenance.weather.status === "missing";
  const candidates: DecisionCandidate[] = decision.suitability.map(item => ({ dealId: item.dealId, brandId: item.brandId, eligible: item.allowed, reason: item.reason, bid: item.bid }));
  const allowed = candidates.filter(candidate => candidate.eligible);
  const request = { url: content.url, headline: content.title, channel: inputs.channel, region: inputs.moment.region, mode, userDataUsed: false };
  const fast: PipelineStep[] = [];
  function fastStep(name: string, ms: number, received: unknown, did: string, passed: unknown, arrow: string, options: Partial<PipelineStep> = {}) {
    fast.push({ fallbacks: decision.card.attributes?.fallbacks ?? [], id: `fast-${fast.length}`, path: "fast", name, position: fast.length, ms, status: "done", received, did, passed, arrow, ...options });
  }
  fastStep("Ad request", 1, { channel: inputs.channel, region: inputs.moment.region }, "Built an anonymous publisher request", request, "url");
  fastStep("Cache lookup", toggles.contextSlow ? 3 : 1, { url: content.url }, cacheHit ? `HIT · cached ${ageText(now - cached!.cachedAt)} · refresh in ${remainingText(cached!.ttl - (now - cached!.cachedAt))}; Context lookup budget 10 ms; on timeout → baseline` : toggles.contextSlow ? "Cache timeout → quick guess" : expired ? "Expired card → refresh queued; Context lookup budget 10 ms; on timeout → baseline" : "Cache MISS → quick guess; Context lookup budget 10 ms; on timeout → baseline", { hit: cacheHit, expired, url: content.url }, "cache status", { status: cacheHit ? "done" : "warning", api: mockCall("GET", "/context/page", { url: content.url, channel: inputs.channel }, { hit: cacheHit, expired, source: fastEntry.source }, toggles.contextSlow ? 504 : 200, toggles.contextSlow ? 3 : 1) });
  fastStep(cacheHit ? fastEntry.source === "quick_guess" ? "HIT: quick guess" : "HIT: full card" : "MISS: quick guess", cacheHit ? 3 : 1, { url: content.url, headline: content.title }, cacheHit ? `Cached ${ageText(now - fastEntry.cachedAt)} · refresh in ${remainingText(fastEntry.ttl - (now - fastEntry.cachedAt))}` : "Guessed category from URL + headline", fastEntry.card, "card", { status: fastEntry.source === "quick_guess" ? "warning" : "done", badge: fastEntry.source === "quick_guess" ? "low confidence" : undefined });
  fastStep("Context card", 1, fastEntry.card, "Selected the auction-time card and resolved attribute fallbacks", { ...decision.card, qualityScore: decision.card.attributes?.qualityScore ?? fastEntry.qualityScore * 100, source: fastEntry.source }, "card");
  fastStep("Moment", 2, { card: fastEntry.card, controls: inputs.moment }, inputs.momentsEnabled === false ? "Moment controls off → no moment" : weatherMissing ? "Moment feed unavailable → no moment" : momentsEnabled ? "Combined page and current moment controls" : "Premium moments off → topic fallback", { card, city: inputs.moment.city, region: inputs.moment.region, feedFreshness: weatherMissing ? "Feed unavailable; no moment inferred" : inputs.liveWeather ? "Live · updated " + Math.max(0, Math.floor((now - Date.parse(inputs.liveWeather.updatedAt)) / 60000)) + " min ago" : "updated 3 min ago · simulated" }, "moment", { badge: weatherMissing ? "Moment feed unavailable · fallback: no moment" : undefined, status: weatherMissing ? "warning" : "done", api: mockCall("GET", "/context/moment", { ...inputs.moment, liveWeather: inputs.liveWeather }, { moments: card.moments, enabled: momentsEnabled, weatherAvailable: !weatherMissing, feedFreshness: inputs.liveWeather?.updatedAt ?? "updated 3 min ago · simulated" }, 200, 2) });
  fastStep("Pre-bid: labels + blocked categories", 2, { card, publisher, region: inputs.moment.region }, "Shared context labels, notFor and bcat; non-matching buyers skip bidding", { labels: decision.bidRequest, bidders: decision.suitability, sensitiveLabelWithheld: decision.sensitiveWithheld, premiumLabels: decision.premiumLabels }, "eligible bidders", { status: allowed.length ? "done" : "warning", api: mockCall("POST", "/suitability/check", { region: inputs.moment.region, source: fastEntry.source }, { bidders: decision.suitability, sensitiveLabelWithheld: decision.sensitiveWithheld }, 200, 2) });
  const bidRequest = decision.bidRequest;
  fastStep("Activation", 1, { allowedBrands: allowed.map(candidate => candidate.brandId), publisherControls: publisher }, "Built illustrative request; omitted restricted labels", bidRequest, "bid request");
  fastStep("SSP auction (Media.net demand + programmatic bids)", 12, bidRequest, decision.baselineInfo ? "Compared category-based bids" : settings.liveComparison ? "Every valid ad ranked by fit × label-adjusted bid; programmatic bid = base × (1 + 0.6 × fit)" : "Media.net demand ranked by fit score × bid · Programmatic buyers bid using the labels", { mediaNetDemand: decision.mediaNetBids, programmaticBuyers: decision.programmaticBids, winner }, "winner", { api: mockCall("POST", "/auction", bidRequest, { mediaNetDemand: decision.mediaNetBids, programmaticBuyers: decision.programmaticBids, winner }, 200, 12) });
  fastStep("Ad shown", 4, { winner, channel: inputs.channel }, "Rendered winning creative and its explanation", { brandId: winner.brandId, copy: winner.copy, why: winner.why, monetised: winner.monetised }, "impression");
  fastStep("Logged", 2, { winner: winner.id, tags: decision.loggedCard, mode: servedMode }, "Recorded impression against the shared tag combination", { event: "impression", brandId: winner.brandId, userDataUsed: false }, "event", { effect: "log", api: mockCall("POST", "/events/log", { channel: inputs.channel, topics: decision.loggedCard.topics, moments: decision.loggedCard.moments, riskTier: decision.loggedCard.riskTier, contentType: decision.loggedCard.contentType, mode: servedMode }, { logged: true, paidImpression: winner.monetised }, 200, 2) });

  const deep: PipelineStep[] = [];
  let writtenEntry: CacheEntry | null = null;
  if (!cacheHit) {
    const fetchBlocked = content.crawlerBlocked || inputs.channel === "app";
    const sentSignals = content.publisherSignals ?? (inputs.channel === "app" && content.contentSignal ? content.topics : []);
    const fetchSource = fetchBlocked ? sentSignals.length ? "publisher" : "domain category" : inputs.channel === "video" ? "video transcript" : "page text";
    const fetched = { source: fetchSource, text: fetchBlocked || toggles.hidePageText || inputs.channel === "video" && toggles.noTranscript ? null : content.text.join(" "), signals: fetchBlocked ? sentSignals : undefined };
    const noAI = lowTraffic || toggles.aiUnavailable || toggles.hidePageText || inputs.channel === "video" && toggles.noTranscript;
    const language = /[\u0900-\u097f]/.test(toggles.hidePageText || inputs.channel === "video" && toggles.noTranscript ? content.title : content.text.join(" ")) ? "hi" : "en";
    const qualityScore = Math.min(content.qualityScore ?? 1, noAI ? 0.4 : fetchBlocked ? sentSignals.length ? 0.78 : 0.5 : textQuality(content.text.join(" ")));
    const full = contentCard(content);
    if (fetchBlocked) { full.topics = sentSignals.length ? [...sentSignals] : [...guess.topics]; full.risk = Math.max(full.risk, 0.2); }
    const classifier = fetchBlocked && sentSignals.length ? { ...guess, topics: [...sentSignals], confidence: 0.4, premiumLabels: false } : guess;
    const understood: ContextCard = noAI ? classifier : { ...full, language: content.understanding?.language ?? language, confidence: content.understanding?.confidence ?? (fetchBlocked ? 0.78 : 0.96), premiumLabels: qualityScore >= 0.6 };
    const checked = { ...understood, moments: [], premiumLabels: !noAI && qualityScore >= 0.6 };
    writtenEntry = { card: checked, cachedAt: now, ttl, source: noAI ? "quick_guess" : fetchBlocked ? "publisher" : "deep_path", qualityScore };
    function deepStep(name: string, ms: number, received: unknown, did: string, passed: unknown, arrow: string, options: Partial<PipelineStep> = {}) {
      deep.push({ fallbacks: decision.card.attributes?.fallbacks ?? [], id: `deep-${deep.length}`, path: "deep", name, position: deep.length + 2, ms, status: "done", received, did, passed, arrow, ...options });
    }
    deepStep("Queued", 1, { url: content.url, hit: false, expired }, "Enqueued a background context refresh · " + priority, { priority, url: content.url, traffic: content.traffic, reason: expired ? "expired_card" : "cache_miss" }, "job", { effect: "queue", api: mockCall("POST", "/context/queue", { url: content.url, channel: inputs.channel, priority }, { priority, queued: true, reason: expired ? "expired_card" : "cache_miss" }, 202, 1) });
    deepStep("Cost gate", 1, { traffic: content.traffic }, lowTraffic ? "Low traffic → retain quick guess" : "Traffic permits a deeper read", { deepAI: !lowTraffic, traffic: content.traffic, ttlMs: ttl }, "budget", { badge: lowTraffic ? "Cost control: deep read skipped" : undefined, status: lowTraffic ? "warning" : "done" });
    deepStep("Fetch content", lowTraffic ? 0 : toggles.contextSlow ? 150 : 25, { url: content.url, channel: inputs.channel }, lowTraffic ? "Skipped for low-traffic page" : fetchBlocked ? sentSignals.length ? "Fetch blocked → used publisher/app signals" : "Fetch blocked → used domain category" : `Read ${fetchSource}`, lowTraffic ? { skipped: true } : fetched, "content", { status: lowTraffic ? "skipped" : fetchBlocked ? "warning" : "done", badge: fetchBlocked && !lowTraffic ? "Publisher signals used" : undefined });
    deepStep("Language detect", lowTraffic ? 0 : 2, lowTraffic ? { skipped: true } : fetched, lowTraffic ? "Skipped with deep read" : `Detected ${language === "hi" ? "Hindi" : "English"}`, { language, translate: false }, "language", { status: lowTraffic ? "skipped" : "done", badge: language === "hi" && !lowTraffic ? "Language: Hindi" : undefined });
    deepStep(toggles.aiUnavailable && !lowTraffic ? "Simple classifier" : "AI understanding", lowTraffic ? 0 : toggles.aiUnavailable ? 5 : 800, { ...fetched, language, aiAvailable: !toggles.aiUnavailable }, lowTraffic ? "Skipped by cost gate" : toggles.aiUnavailable ? "AI unavailable → simple keyword classifier" : language === "hi" ? "Understood Hindi directly; no translation" : "One AI read per page returns all signals; in production this runs ahead of time", noAI ? { classifier: "simple", simulated: true, card: classifier } : { card: understood }, "labels", { status: noAI ? lowTraffic ? "skipped" : "warning" : "done", badge: toggles.aiUnavailable && !lowTraffic ? "Simulated" : undefined });
    deepStep("Quality check", noAI ? 0 : 3, { card: understood, text: lowTraffic ? undefined : fetched, traffic: content.traffic }, noAI ? "Retained low-confidence labels" : qualityScore < 0.6 ? "Low quality → no premium labels" : "Quality passed → premium labels allowed", { qualityScore, premiumLabels: checked.premiumLabels, card: checked }, "quality card", { status: qualityScore < 0.6 || noAI ? "warning" : "done" });
    deepStep("Card written to cache", writtenEntry ? 2 : 0, { card: checked, qualityScore, traffic: content.traffic }, writtenEntry ? `Cached ${writtenEntry.source === "quick_guess" ? "quick guess" : "full card"} · TTL ${ttl === 900000 ? "15 min" : "7 days"}` : "Write deferred until AI recovers", writtenEntry ? { ttlMs: ttl, source: writtenEntry.source, qualityScore, nextVisitor: writtenEntry.source === "quick_guess" ? "quick guess" : "full card" } : { queued: true, cached: false }, "cache", { effect: writtenEntry ? "cache" : undefined, status: writtenEntry ? "done" : "warning", badge: writtenEntry ? `TTL: ${ttl === 900000 ? "15 min" : "7 days"}` : "AI unavailable" });
  }
  // Reveal paths interleaved; the auction always uses its original fast-path card.
  const steps = cacheHit ? fast : [fast[0], fast[1], fast[2], deep[0], fast[3], deep[1], fast[4], deep[2], fast[5], deep[3], fast[6], deep[4], fast[7], fast[8], fast[9], deep[5], deep[6]];
  return { steps, cacheHit, expired, fastEntry, writtenEntry, card, candidates, winner, decision, servedMode, fastMs: fast.reduce((sum, step) => sum + step.ms, 0), deepMs: deep.reduce((sum, step) => sum + step.ms, 0), queueReason: expired ? "expired_card" : "cache_miss" };
}
