import { inferContentType, riskTier, runDecision, type AuctionBid, type Decision } from "./decision";
import type { Brand, CacheEntry, ContextCard } from "./data";
import type { PipelinePlan, PipelineSettings } from "./pipeline";
import { resolveContent } from "./simulatorData";

export type SignalGroups = {
  topic: { ready: boolean; values: string[]; source: string; evidence: { label: string; value: string }[] };
  tone: { ready: boolean; mood: string; tier: "Safe" | "Sensitive" | "Unsafe"; notFor: string[]; blockedBrandIds: string[]; source: string };
  contentType: { ready: boolean; value: string; source: string };
  moment: { ready: boolean; values: { label: string; value: string }[]; tags: string[]; source: string };
  card: ContextCard | null;
  premiumAllowed: boolean;
  qualityScore: number;
  source: CacheEntry["source"];
};

export function collectSignals(settings: PipelineSettings, brands: Brand[], plan: PipelinePlan | null, revealed: number): SignalGroups {
  const content = resolveContent(settings.inputs);
  const visible = plan?.steps.slice(0, revealed) ?? [];
  const has = (id: string) => visible.some(step => step.id === id && step.status !== "skipped");
  const fetched = has("deep-2");
  const fromCache = plan?.cacheHit && plan.fastEntry.source !== "quick_guess" && has("fast-3");
  const entry = plan?.fastEntry;
  const card = plan?.decision.card ?? null;
  const ready = has("fast-2");
  if (settings.mode === "baseline") return { topic: { ready, values: ready ? card?.topics ?? [] : [], source: plan?.decision.baselineInfo?.source ?? "broad category", evidence: ready ? [{ label: "Scanned metadata", value: plan?.decision.baselineInfo?.scannedText ?? "" }] : [] }, tone: { ready: false, mood: "", tier: "Safe", notFor: [], blockedBrandIds: [], source: "Not in baseline" }, contentType: { ready: false, value: "", source: "Not in baseline" }, moment: { ready: false, values: [], tags: [], source: "Not in baseline" }, card, premiumAllowed: false, qualityScore: 0, source: entry?.source ?? "quick_guess" };
  const qualityScore = card?.attributes ? card.attributes.qualityScore / 100 : entry?.qualityScore ?? 0;
  const initialSource = settings.inputs.channel === "app" ? "from app category" : settings.inputs.channel === "video" ? "from title" : "from headline";
  const source = fromCache && entry?.source === "deep_path" ? "from AI" : (fetched || fromCache) && content.crawlerBlocked ? "from publisher signals" : settings.inputs.channel === "app" && (fetched || fromCache) ? "from app signals" : settings.inputs.channel === "video" && fetched ? "from transcript" : initialSource;

  let evidence: { label: string; value: string }[] = [];
  if (settings.inputs.channel === "video") {
    evidence = [{ label: "Title", value: content.title }];
    if ((fetched || fromCache) && !settings.integrationToggles.noTranscript) evidence.push({ label: "Tags", value: [...content.topics, ...content.safetyTags].join(", ") }, { label: "Transcript", value: content.text.join(" ") });
  } else if (settings.inputs.channel === "app") {
    evidence = [{ label: "App category", value: content.category ?? "Unknown" }, { label: "Screen name", value: content.screenName ?? content.title }];
    if (fetched || fromCache) evidence.push({ label: "App-sent signal", value: content.contentSignal ?? "Unavailable" });
  } else if (content.crawlerBlocked) {
    evidence = [{ label: "URL words", value: content.url.split("/").slice(3).join(" ").replaceAll("-", " ") }, { label: "Headline", value: content.title }];
    if (fetched || fromCache) evidence.push({ label: "Publisher signals", value: content.publisherSignals?.join(", ") ?? "Domain category only" });
  } else {
    evidence = [{ label: "URL words", value: content.url.split("/").slice(3).join(" ").replaceAll("-", " ") }, { label: "Headline", value: content.title }];
    if ((fetched || fromCache) && !settings.integrationToggles.hidePageText) evidence.push({ label: "Text", value: content.text.join(" ") });
  }
  const toneReady = has("fast-3");
  const evaluated = plan?.decision ?? null;
  const tier = card ? riskTier(card) : "Safe";
  const blockedBrandIds = evaluated?.suitability.filter(brand => !brand.allowed && !evaluated.suitability.some(item => item.brandId === brand.brandId && item.allowed)).map(brand => brand.brandId) ?? [];
  const notFor = [...new Set(blockedBrandIds.flatMap(id => { const brand = brands.find(brand => brand.id === id); return brand ? [brand.industry] : []; }))];
  const contentType = card ? inferContentType(content, card) : "news";
  const controls = settings.inputs.moment;
  const tags = evaluated?.card.moments ?? [];

  return {
    topic: { ready, values: ready ? card?.topics ?? [] : [], source: card?.attributes?.provenance.topic.source ?? ((fetched || fromCache) ? source : initialSource), evidence: ready ? evidence : [] },
    tone: { ready: toneReady, mood: card?.sentiment ?? (toneReady ? content.sentiment ?? "neutral" : "pending"), tier, notFor, blockedBrandIds, source: card?.attributes?.provenance.riskTier.source ?? source },
    contentType: { ready: Boolean(fromCache || fetched || has("fast-6")), value: contentType, source: card?.attributes?.provenance.contentType.source ?? source },
    moment: { ready: has("fast-4"), source: card?.attributes?.provenance.weather.source ?? "from moment controls", tags, values: [{ label: "Weather", value: card?.attributes?.provenance.weather.status === "missing" ? "Unavailable" : controls.weather }, { label: "Time", value: controls.time }, { label: "Live match", value: controls.liveMatch ? "On" : "Off" }, { label: "City", value: controls.city }] },
    card,
    premiumAllowed: Boolean(card?.premiumLabels && qualityScore >= 0.6),
    qualityScore,
    source: entry?.source ?? "quick_guess",
  };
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
