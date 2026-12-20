"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import {
  initialBrands, initialDeals, initialIntegrationToggles, initialPublisherControls, tagCombinationKey,
  type Brand, type CacheEntry, type Deal, type ChangeLogEntry, type ContextCard,
  type DeepPathJob, type IntegrationToggles, type LabelCorrection, type MetricBucket, type ImpressionAttribution, type SuggestionReview, type Mode, type PublisherControls,
} from "./data";
import { analyticsSuggestions } from "./analytics";
import { prepareDeal, type DealDraft } from "./deals";
import type { ApiCall } from "./api";
import { initialContextCache, initialSimulatorInputs, type SimulatorInputs } from "./simulatorData";

type Store = {
  simulatorInputs: SimulatorInputs;
  setSimulatorInputs: (inputs: SimulatorInputs) => void;
  invalidateCache: (url: string) => void;
  brands: Brand[];
  deals: Deal[];
  cache: Record<string, CacheEntry>;
  deepPathQueue: DeepPathJob[];
  metrics: Record<string, MetricBucket>;
  labelCorrectionQueue: LabelCorrection[];
  changeLog: ChangeLogEntry[];
  suggestionReviews: Record<string, SuggestionReview>;
  reviewSuggestion: (brandId: string, id: string, status: "approved" | "rejected", dealId?: string) => boolean;
  publisherControls: PublisherControls;
  mode: Mode;
  integrationToggles: IntegrationToggles;
  apiHistory: ApiCall[];
  lastApiCall: ApiCall | null;
  updateBrand: (id: string, changes: Partial<Omit<Brand, "id">>) => void;
  createDeal: (draft: DealDraft) => Deal | null;
  deleteDeal: (id: string) => void;
  updateDeal: (id: string, changes: Partial<Omit<Deal, "id" | "brandId">>) => void;
  putCache: (entry: CacheEntry) => void;
  clearCache: () => void;
  enqueueDeepPath: (url: string, reason: DeepPathJob["reason"]) => void;
  completeDeepPath: (id: string, entry: CacheEntry) => void;
  queueLabelCorrection: (correction: Pick<LabelCorrection, "url" | "field" | "proposedLabels" | "reason" | "currentLabel" | "contextSnapshot">) => void;
  resolveLabelCorrection: (id: string, status: "approved" | "rejected") => boolean;
  addChange: (action: string, target: string, result?: string) => void;
  updatePublisherControls: (changes: Partial<PublisherControls>) => void;
  setMode: (mode: Mode) => void;
  resetFailureModes: () => void;
  updateIntegrationToggles: (changes: Partial<IntegrationToggles>) => void;
  logImpression: (id: string, mode: Mode, card: ContextCard, attribution?: ImpressionAttribution) => void;
  logClick: (impressionId: string) => void;
  recordApiCall: (call: ApiCall) => void;
};
type MeasurementState = { metrics: Record<string, MetricBucket>; impressions: Record<string, { key: string; clicked: boolean }> };
const ContextStore = createContext<Store | null>(null);

export function ContextProvider({ children }: { children: ReactNode }) {
  const [simulatorInputs, setSimulatorInputs] = useState<SimulatorInputs>(initialSimulatorInputs);
  const [brands, setBrands] = useState<Brand[]>(initialBrands);
  const [deals, setDeals] = useState<Deal[]>(initialDeals);
  const [cache, setCache] = useState<Record<string, CacheEntry>>(() => initialContextCache());
  const [deepPathQueue, setDeepPathQueue] = useState<DeepPathJob[]>([]);
  const [labelCorrectionQueue, setLabelCorrectionQueue] = useState<LabelCorrection[]>([]);
  const [suggestionReviews, setSuggestionReviews] = useState<Record<string, SuggestionReview>>({});
  const [changeLog, setChangeLog] = useState<ChangeLogEntry[]>([]);
  const [publisherControls, setPublisherControls] = useState<PublisherControls>(initialPublisherControls);
  const [mode, setModeState] = useState<Mode>("enhanced");
  const [integrationToggles, setIntegrationToggles] = useState<IntegrationToggles>(initialIntegrationToggles);
  const [apiHistory, setApiHistory] = useState<ApiCall[]>([]);
  const [measurement, setMeasurement] = useState<MeasurementState>({ metrics: {}, impressions: {} });

  const addChange = useCallback((action: string, target: string, result = "Recorded") => {
    const entry = { id: crypto.randomUUID(), timestamp: Date.now(), action, target, result };
    setChangeLog(previous => [entry, ...previous]);
  }, []);
  const recordApiCall = useCallback((call: ApiCall) => setApiHistory(previous => [call, ...previous].slice(0, 6)), []);
  const putCache = useCallback((entry: CacheEntry) => setCache(previous => ({ ...previous, [entry.card.url]: entry })), []);
  const invalidateCache = useCallback((url: string) => setCache(previous => {
    const next = { ...previous };
    delete next[url];
    return next;
  }), []);
  const clearCache = useCallback(() => { setCache({}); addChange("Cache cleared", "context cache"); }, [addChange]);

  function reviewSuggestion(brandId: string, id: string, status: "approved" | "rejected", dealId?: string) {
    const suggestion = analyticsSuggestions.find(item => item.id === id);
    const brand = brands.find(item => item.id === brandId);
    const key = (dealId ?? brandId) + ":" + id;
    if (dealId && !deals.some(deal => deal.id === dealId && deal.brandId === brandId)) return false;
    if (!suggestion || !brand || suggestionReviews[key]) return false;
    if (id === "freshcart-moment-led") {
      if (brandId !== "freshcart") return false;
      if (status === "approved") {
        if (!deals.some(deal => deal.brandId === brandId && (!dealId || deal.id === dealId) && deal.curated && deal.enabled && deal.rulesApproved)) return false;
        setDeals(previous => previous.map(deal => deal.brandId === brandId && deal.curated && deal.enabled && deal.rulesApproved ? { ...deal, emphasis: "Moment-led" } : deal));
      }
    }
    if (status === "approved" && id !== "freshcart-moment-led") {
      setDeals(previous => previous.map(deal => deal.brandId !== brandId || dealId && deal.id !== dealId ? deal : id === "rainy-cricket" ? { ...deal, emphasis: "Moment-led" } : id === "commute-morning" ? { ...deal, excludeKeywords: [...new Set([...deal.excludeKeywords, "commute morning", "morning commute"])] } : { ...deal, avoidMoods: deal.avoidMoods.filter(mood => mood !== "positive"), avoid: deal.avoid.filter(tag => tag !== "injury") }));
    }
    const result = status === "approved" ? suggestion.result + " · " + suggestion.impact : "Rejected · no buyer action queued";
    setSuggestionReviews(previous => ({ ...previous, [key]: { brandId, suggestionId: id, status, reviewedAt: Date.now(), result } }));
    addChange("AI suggestion " + status, (dealId ?? brand.name) + " · " + suggestion.title, result);
    return true;
  }
  function updateBrand(id: string, changes: Partial<Omit<Brand, "id">>) {
    if (!brands.some(brand => brand.id === id)) return;
    setBrands(previous => previous.map(brand => brand.id === id ? { ...brand, ...changes } : brand));
    addChange("Brand updated", id);
  }
  function createDeal(draft: DealDraft) {
    const prepared = prepareDeal(draft, brands, deals);
    if (!prepared) return null;
    setBrands(previous => previous.some(brand => brand.id === prepared.brand.id) ? previous : [...previous, prepared.brand]);
    setDeals(previous => [...previous, prepared.deal]);
    addChange("Deal created", prepared.deal.id);
    return prepared.deal;
  }
  function deleteDeal(id: string) {
    if (!deals.some(deal => deal.id === id && deal.curated)) return;
    setDeals(previous => previous.filter(deal => deal.id !== id));
    addChange("Deal deleted", id, "Removed from future auctions");
  }
  function updateDeal(id: string, changes: Partial<Omit<Deal, "id" | "brandId">>) {
    if (!deals.some(deal => deal.id === id)) return;
    setDeals(previous => previous.map(deal => deal.id === id ? { ...deal, ...changes } : deal));
    addChange("Deal updated", id);
  }
  const enqueueDeepPath = useCallback((url: string, reason: DeepPathJob["reason"]) => {
    const job: DeepPathJob = { id: crypto.randomUUID(), url, reason, queuedAt: Date.now(), status: "pending" };
    setDeepPathQueue(previous => previous.some(item => item.url === url && item.status === "pending") ? previous : [...previous, job]);
  }, []);
  function completeDeepPath(id: string, entry: CacheEntry) {
    if (!deepPathQueue.some(job => job.id === id && job.status === "pending" && job.url === entry.card.url)) return;
    putCache(entry);
    setDeepPathQueue(previous => previous.map(job => job.id === id ? { ...job, status: "completed" } : job));
    addChange("Deep path completed", entry.card.url);
  }
  function queueLabelCorrection(correction: Pick<LabelCorrection, "url" | "field" | "proposedLabels" | "reason" | "currentLabel" | "contextSnapshot">) {
    const item: LabelCorrection = { ...correction, id: crypto.randomUUID(), queuedAt: Date.now(), status: "pending" };
    setLabelCorrectionQueue(previous => [...previous, item]);
    addChange("Correction queued", correction.url);
  }
  function resolveLabelCorrection(id: string, status: "approved" | "rejected") {
    const correction = labelCorrectionQueue.find(item => item.id === id && item.status === "pending");
    if (!correction || (status === "approved" && !cache[correction.url] && !correction.contextSnapshot)) return false;
    if (status === "approved") setCache(previous => {
      const entry = previous[correction.url] ?? (correction.contextSnapshot ? { card: correction.contextSnapshot, cachedAt: Date.now(), ttl: 7 * 86400000, qualityScore: 0.4, source: "quick_guess" as const } : undefined);
      if (!entry) return previous;
      return { ...previous, [correction.url]: { ...entry, card: { ...entry.card, [correction.field]: [...correction.proposedLabels] }, source: "editor", cachedAt: Date.now() } };
    });
    setLabelCorrectionQueue(previous => previous.map(item => item.id === id ? { ...item, status, resolvedAt: Date.now() } : item));
    addChange(`Correction ${status}`, correction.url, status === "approved" ? "Applied to context cache" : "Rejected · cache unchanged");
    return true;
  }
  function updatePublisherControls(changes: Partial<PublisherControls>) {
    setPublisherControls(previous => ({ ...previous, ...changes }));
    addChange("Publisher controls updated", "publisher");
  }
  function setMode(next: Mode) { setModeState(next); addChange("Mode changed", next); }
  const resetFailureModes = useCallback(() => setIntegrationToggles(previous => ({ ...previous, contextSlow: false, killSwitch: false, weatherFeedDown: false, hidePageText: false, noWeatherData: false })), []);
  function updateIntegrationToggles(changes: Partial<IntegrationToggles>) {
    setIntegrationToggles(previous => ({ ...previous, ...changes }));
    addChange("Integration toggles updated", Object.keys(changes).join(", "));
  }
  function logImpression(id: string, servedMode: Mode, card: ContextCard, attribution?: ImpressionAttribution) {
    const brandId = attribution?.brandId ?? null;
    const key = JSON.stringify([attribution?.scenarioId ?? "custom", brandId, attribution?.dealId ?? null, tagCombinationKey(servedMode, card)]);
    setMeasurement(previous => {
      if (previous.impressions[id]) return previous;
      const bucket = previous.metrics[key] ?? { key, scenarioId: attribution?.scenarioId, brandId, dealId: attribution?.dealId, monetised: attribution?.monetised ?? false, mode: servedMode, tone: card.sentiment ?? "withheld", spend: 0, safetyIncidents: 0, spotsRecovered: 0, topics: [...card.topics], moments: [...card.moments], riskTier: card.riskTier ?? "withheld", contentType: card.contentType ?? "withheld", notFor: [...(card.notFor ?? [])], impressions: 0, clicks: 0 };
      return { impressions: { ...previous.impressions, [id]: { key, clicked: false } }, metrics: { ...previous.metrics, [key]: { ...bucket, impressions: bucket.impressions + 1, spend: bucket.spend + (attribution?.monetised ? Math.max(0, attribution.cpm) / 1000 : 0), safetyIncidents: bucket.safetyIncidents + Number(attribution?.safetyIncident ?? false), spotsRecovered: bucket.spotsRecovered + Number(attribution?.spotRecovered ?? false) } } };
    });
  }
  function logClick(impressionId: string) {
    setMeasurement(previous => {
      const event = previous.impressions[impressionId];
      if (!event || event.clicked) return previous;
      const bucket = previous.metrics[event.key];
      return { impressions: { ...previous.impressions, [impressionId]: { ...event, clicked: true } }, metrics: { ...previous.metrics, [event.key]: { ...bucket, clicks: bucket.clicks + 1 } } };
    });
  }

  return <ContextStore.Provider value={{ simulatorInputs, setSimulatorInputs, invalidateCache, brands, deals, cache, deepPathQueue, metrics: measurement.metrics, labelCorrectionQueue, changeLog, suggestionReviews, reviewSuggestion, publisherControls, mode, integrationToggles, apiHistory, lastApiCall: apiHistory[0] ?? null, updateBrand, createDeal, deleteDeal, updateDeal, putCache, clearCache, enqueueDeepPath, completeDeepPath, queueLabelCorrection, resolveLabelCorrection, addChange, updatePublisherControls, setMode, resetFailureModes, updateIntegrationToggles, logImpression, logClick, recordApiCall }}>{children}</ContextStore.Provider>;
}

export function useContextStore() {
  const store = useContext(ContextStore);
  if (!store) throw new Error("useContextStore requires ContextProvider");
  return store;
}
