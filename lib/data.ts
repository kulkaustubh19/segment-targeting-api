import { inventoryBrands } from "./inventory";
export type Mode = "baseline" | "enhanced";
export type Brand = {
  id: string;
  name: string;
  industry: string;
  avoid: string[];
  maxRisk: number;
  wantedTopics: string[];
  wantedMoments: string[];
  bid: number;
};

// Risk and quality use a 0–1 scale. All prices are fictional USD CPMs.
export const initialBrands: Brand[] = inventoryBrands;

export type Deal = {
  emphasis: import("./scoring").Emphasis;
  id: string;
  brandId: string;
  name: string;
  enabled: boolean;
  floorPrice: number;
  maxRisk: number;
  wantedTopics: string[];
  wantedMoments: string[];
  avoid: string[];
  avoidMoods: string[];
  blockedRisk?: string[];
  includeKeywords: string[];
  excludeKeywords: string[];
  rulesApproved: boolean;
  curated: boolean;
  safetyLevel: "Strict" | "Moderate";
};
export const initialDeals: Deal[] = initialBrands.map(brand => ({
  id: `DEMAND-${brand.id.toUpperCase()}`, brandId: brand.id, name: `${brand.name} · contextual`, enabled: true,
  emphasis: "Balanced", floorPrice: 0, maxRisk: brand.maxRisk, wantedTopics: [...brand.wantedTopics],
  wantedMoments: [...brand.wantedMoments], avoid: [...brand.avoid],
  avoidMoods: [], includeKeywords: [], excludeKeywords: [], rulesApproved: true, curated: false, safetyLevel: "Moderate",
}));

export type ContextCard = {
  attributes?: import("./attributes").AttributeBundle;
  url: string;
  title: string;
  topics: string[];
  moments: string[];
  safetyTags: string[];
  risk: number;
  understanding?: import("./understanding").UnderstandingResult;
  sentiment?: "positive" | "negative" | "neutral";
  pageLanguage?: string;
  language?: string;
  confidence?: number;
  premiumLabels?: boolean;
  contentType?: string;
  riskTier?: string;
  notFor?: string[];
};
export type CacheEntry = {
  card: ContextCard;
  cachedAt: number;
  ttl: number; // Milliseconds.
  source: "fast_path" | "deep_path" | "editor" | "publisher" | "quick_guess";
  qualityScore: number;
};
export type TestScenario = ContextCard & {
  id: string;
  label: string;
  excerpt: string;
  weatherDependent?: boolean;
  qualityScore?: number;
  publisherSignals?: string[];
  sentiment?: ContextCard["sentiment"];
  language?: string;
  lowTraffic?: boolean;
};


export type IntegrationToggles = { contextSlow: boolean; aiUnavailable: boolean; killSwitch: boolean; weatherFeedDown: boolean; hidePageText: boolean; noWeatherData: boolean };
export const initialIntegrationToggles: IntegrationToggles = { contextSlow: false, aiUnavailable: false, killSwitch: false, weatherFeedDown: false, hidePageText: false, noWeatherData: false };
export type PublisherControls = { contextualEnabled: boolean; allowAlcohol: boolean; blockedBrandIds: string[]; blockedTopics: string[]; blockedCategories?: string[]; shareTopics: boolean; shareTone: boolean; shareContentType: boolean; shareMoment: boolean; shareHealth: boolean; allowMomentDeals: boolean };
export const initialPublisherControls: PublisherControls = { contextualEnabled: true, allowAlcohol: true, blockedBrandIds: [], blockedTopics: [], shareTopics: true, shareTone: true, shareContentType: true, shareMoment: true, shareHealth: true, allowMomentDeals: true };
export type DeepPathJob = { id: string; url: string; reason: "slow_context" | "ai_unavailable" | "cache_miss" | "expired_card"; queuedAt: number; status: "pending" | "completed" };
export type LabelCorrection = { id: string; url: string; field: "topics" | "moments" | "safetyTags"; proposedLabels: string[]; currentLabel?: string; contextSnapshot?: ContextCard; reason: string; queuedAt: number; resolvedAt?: number; status: "pending" | "approved" | "rejected" };
export type ChangeLogEntry = { id: string; timestamp: number; action: string; target: string; result?: string };
export type MetricBucket = { scenarioId?: string; dealId?: string; monetised?: boolean; key: string; brandId: string | null; mode: Mode; topics: string[]; moments: string[]; tone: string; riskTier: string; contentType: string; notFor: string[]; impressions: number; clicks: number; spend: number; safetyIncidents: number; spotsRecovered: number };
export type ImpressionAttribution = { scenarioId?: string; dealId?: string; brandId: string | null; cpm: number; monetised: boolean; safetyIncident: boolean; spotRecovered: boolean };
export type SuggestionReview = { brandId: string; suggestionId: string; status: "approved" | "rejected"; reviewedAt: number; result: string };

export function tagCombinationKey(mode: Mode, card: ContextCard) {
  return JSON.stringify([mode, [...card.topics].sort(), [...card.moments].sort(), card.riskTier ?? "withheld", card.contentType ?? "withheld", card.sentiment ?? "withheld", [...(card.notFor ?? [])].sort()]);
}
