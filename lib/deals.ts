import { emphasisWeights, type Emphasis } from "./scoring";
import type { Brand, Deal } from "./data";
import { industries, topicOptions, momentOptions, safetyCeiling, validateRules, type Rules } from "./dealRules";

export type DealDraft = Rules & { emphasis: Emphasis; buyer: string; industry: string; wantedTopics: string[]; wantedMoments: string[]; safetyLevel: "Strict" | "Moderate"; floorPrice: number; includeKeywords: string[]; excludeKeywords: string[]; rulesApproved: boolean };
export function prepareDeal(draft: DealDraft, brands: Brand[], deals: Deal[]): { brand: Brand; deal: Deal } | null {
  if (!Object.prototype.hasOwnProperty.call(emphasisWeights, draft.emphasis) || !draft.rulesApproved || !draft.buyer.trim() || draft.buyer.length > 80 || !industries.some(value => value === draft.industry) || !["Strict", "Moderate"].includes(draft.safetyLevel) || !Number.isFinite(draft.floorPrice) || draft.floorPrice < 0.01 || draft.floorPrice > 1000 || !draft.wantedTopics.length) return null;
  if (!draft.wantedTopics.every(topic => topicOptions.includes(topic)) || !draft.wantedMoments.every(moment => momentOptions.includes(moment)) || [...draft.includeKeywords, ...draft.excludeKeywords].some(word => !word.trim() || word.length > 240)) return null;
  const existing = brands.find(brand => brand.name.toLowerCase() === draft.buyer.trim().toLowerCase());
  if (existing && existing.industry !== draft.industry) return null;
  const rules = validateRules(draft, Math.min(existing?.maxRisk ?? 1, safetyCeiling(draft.industry, draft.safetyLevel)));
  if (!rules) return null;
  const slug = draft.buyer.trim().toUpperCase().replace(/[^A-Z0-9]+/g, "-").replace(/^-|-$/g, "") || "BUYER";
  const stem = `DEAL-${slug}-SAFE`;
  let id = stem, suffix = 2;
  while (deals.some(deal => deal.id === id)) id = `${stem}-${suffix++}`;
  const brandStem = `buyer_${slug.toLowerCase()}`;
  let brandId = brandStem, brandSuffix = 2;
  while (!existing && brands.some(brand => brand.id === brandId)) brandId = `${brandStem}_${brandSuffix++}`;
  const brand: Brand = existing ?? { id: brandId, name: draft.buyer.trim(), industry: draft.industry, avoid: [], maxRisk: safetyCeiling(draft.industry, "Moderate"), wantedTopics: [], wantedMoments: [], bid: draft.floorPrice };
  const deal: Deal = { emphasis: draft.emphasis, id, brandId: brand.id, name: `${brand.name} · curated`, enabled: true, curated: true, rulesApproved: true, safetyLevel: draft.safetyLevel, floorPrice: draft.floorPrice, wantedTopics: [...draft.wantedTopics], wantedMoments: [...draft.wantedMoments], avoid: rules.avoid, avoidMoods: rules.avoidMoods, blockedRisk: rules.blockedRisk, maxRisk: rules.maxRisk, includeKeywords: [...draft.includeKeywords], excludeKeywords: [...draft.excludeKeywords] };
  return { brand, deal };
}
