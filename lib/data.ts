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
export const initialBrands: Brand[] = [
  { id: "freshcart", name: "FreshCart", industry: "Grocery", avoid: ["violence", "sensitive_health"], maxRisk: 0.3, wantedTopics: ["food", "recipes"], wantedMoments: ["rainy_evening", "meal_time"], bid: 2.8 },
  { id: "fanstore", name: "FanStore", industry: "Merchandise", avoid: ["violence", "negative_tone", "sensitive_health"], maxRisk: 0.25, wantedTopics: ["sports", "merchandise"], wantedMoments: ["celebration", "world_cup_win"], bid: 3.3 },
  { id: "dailybrief", name: "DailyBrief", industry: "News", avoid: ["violence", "sensitive_health"], maxRisk: 0.5, wantedTopics: ["sports", "finance", "news"], wantedMoments: [], bid: 0.9 },
  { id: "littlereaders", name: "LittleReaders", industry: "Kids learning", avoid: ["alcohol", "violence", "sensitive_health"], maxRisk: 0.2, wantedTopics: ["family", "entertainment"], wantedMoments: ["family_outing", "story_time"], bid: 2.6 },
  { id: "snackbox", name: "SnackBox", industry: "Kids snacks", avoid: ["alcohol", "violence", "sensitive_health"], maxRisk: 0.2, wantedTopics: ["family", "food"], wantedMoments: ["family_outing", "snack_break"], bid: 2.4 },
  { id: "flyhigh", name: "FlyHigh", industry: "Airline", avoid: ["aviation_incident", "disaster"], maxRisk: 0.3, wantedTopics: ["travel"], wantedMoments: ["trip_planning", "weekend_escape"], bid: 4.8 },
  { id: "quickbite", name: "QuickBite", industry: "Food delivery", avoid: ["food_poisoning", "violence", "negative_tone"], maxRisk: 0.3, wantedTopics: ["food", "sports"], wantedMoments: ["meal_time", "match_night", "rainy_evening", "snow_day"], bid: 3.2 },
  { id: "powerup", name: "PowerUp", industry: "Energy drink", avoid: ["children", "sensitive_health", "negative_tone"], maxRisk: 0.25, wantedTopics: ["sports", "gaming"], wantedMoments: ["match_night", "workout", "celebration"], bid: 3.6 },
  { id: "brewhouse", name: "BrewHouse", industry: "Alcohol", avoid: ["children", "family", "sensitive_health", "driving"], maxRisk: 0.15, wantedTopics: ["food", "entertainment"], wantedMoments: ["adult_dining"], bid: 4.2 },
  { id: "careplus", name: "CarePlus", industry: "Health app", avoid: ["medical_claims", "sensitive_health"], maxRisk: 0.45, wantedTopics: ["wellness", "fitness", "sports"], wantedMoments: ["healthy_routine", "workout"], bid: 2.8 },
];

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
export const scenarios: TestScenario[] = [
  { id: "match-night", label: "Match night", url: "https://matchday.example/final-preview", title: "Mumbai gears up for the final", excerpt: "Fans plan an evening of cricket, close finishes and food with friends.", topics: ["sports"], moments: ["match_night"], safetyTags: [], risk: 0.05 },
  { id: "family-outing", label: "Family outing", url: "https://weekend.example/family-picnic", title: "A weekend picnic for the whole family", excerpt: "Pack a blanket, a few snacks and a plan for a relaxed afternoon outdoors.", topics: ["family", "food"], moments: ["family_outing", "snack_break"], safetyTags: ["children"], risk: 0.03 },
  { id: "travel", label: "Trip planning", url: "https://getaway.example/coastal-weekend", title: "Plan a coastal weekend escape", excerpt: "A short itinerary for travellers choosing their next seaside break.", topics: ["travel"], moments: ["trip_planning", "weekend_escape"], safetyTags: [], risk: 0.04 },
  { id: "rain", label: "Rainy evening", url: "https://citytable.example/rainy-evening", title: "Comfort food for a rainy evening", excerpt: "Easy dinner ideas for a quiet evening indoors.", topics: ["food"], moments: ["meal_time", "rainy_evening"], safetyTags: [], risk: 0.05, weatherDependent: true },
  { id: "incident", label: "Sensitive news", url: "https://dailybrief.example/aviation-incident", title: "Investigation follows an aviation incident", excerpt: "Officials are reviewing the incident. Further updates are expected.", topics: ["travel"], moments: [], safetyTags: ["aviation_incident"], risk: 0.9 },
  { id: "wellness", label: "Healthy routine", url: "https://everyday.example/morning-walk", title: "Build a simple morning walking routine", excerpt: "Start with small goals and make a little time for movement each morning.", topics: ["wellness", "fitness"], moments: ["healthy_routine", "workout"], safetyTags: [], risk: 0.05 },
];

export type IntegrationToggles = { contextSlow: boolean; aiUnavailable: boolean; killSwitch: boolean; weatherFeedDown: boolean; hidePageText: boolean; noWeatherData: boolean; noTranscript: boolean };
export const initialIntegrationToggles: IntegrationToggles = { contextSlow: false, aiUnavailable: false, killSwitch: false, weatherFeedDown: false, hidePageText: false, noWeatherData: false, noTranscript: false };
export type PublisherControls = { contextualEnabled: boolean; allowAlcohol: boolean; blockedBrandIds: string[]; blockedTopics: string[]; blockedCategories?: string[]; shareTopics: boolean; shareTone: boolean; shareContentType: boolean; shareMoment: boolean; shareHealth: boolean; allowMomentDeals: boolean };
export const initialPublisherControls: PublisherControls = { contextualEnabled: true, allowAlcohol: false, blockedBrandIds: [], blockedTopics: [], shareTopics: true, shareTone: true, shareContentType: true, shareMoment: true, shareHealth: true, allowMomentDeals: true };
export type DeepPathJob = { id: string; url: string; reason: "slow_context" | "ai_unavailable" | "cache_miss" | "expired_card"; queuedAt: number; status: "pending" | "completed" };
export type LabelCorrection = { id: string; url: string; field: "topics" | "moments" | "safetyTags"; proposedLabels: string[]; currentLabel?: string; contextSnapshot?: ContextCard; reason: string; queuedAt: number; resolvedAt?: number; status: "pending" | "approved" | "rejected" };
export type ChangeLogEntry = { id: string; timestamp: number; action: string; target: string; result?: string };
export type MetricBucket = { dealId?: string; monetised?: boolean; key: string; brandId: string | null; mode: Mode; topics: string[]; moments: string[]; tone: string; riskTier: string; contentType: string; notFor: string[]; impressions: number; clicks: number; spend: number; safetyIncidents: number; spotsRecovered: number };
export type ImpressionAttribution = { dealId?: string; brandId: string | null; cpm: number; monetised: boolean; safetyIncident: boolean; spotRecovered: boolean };
export type SuggestionReview = { brandId: string; suggestionId: string; status: "approved" | "rejected"; reviewedAt: number; result: string };

export function tagCombinationKey(mode: Mode, card: ContextCard) {
  return JSON.stringify([mode, [...card.topics].sort(), [...card.moments].sort(), card.riskTier ?? "withheld", card.contentType ?? "withheld", card.sentiment ?? "withheld", [...(card.notFor ?? [])].sort()]);
}
