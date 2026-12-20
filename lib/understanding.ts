export type Understanding = {
  topic: string | null; contentType: string | null; mood: "positive" | "neutral" | "negative" | null;
  riskTier: "Safe" | "Sensitive" | "Unsafe" | null; notFor: string[]; sensitive: boolean | null;
  entities: string[]; intent: "learn" | "compare" | "buy" | "entertain" | null;
  audienceAge: "kids" | "general" | "adult" | null;
  brandsMentioned: { name: string; sentiment: "positive" | "neutral" | "negative" }[];
  occasion: string | null; localRelevance: string | null; language: string | null;
  qualityScore: number; summary: string | null; confidence: number;
};
export type UnderstandingResult = Understanding & { pageLabels?: import("./pageRead").PageLabels; labelsSource?: "live_ai" | "saved_demo" | "quick_estimate"; fetchStatus: "fetched" | "blocked" | "not_applicable"; source: "gemini" | "simulated"; model: string | null; fallbackModel: boolean; pageLanguage?: string; title?: string; url?: string };
export type LiveWeather = { source?: "live" | "last_known"; weather: "Rain" | "Snow" | "Clear" | "Hot"; tempC: number; localTime: string; timeOfDay: "Morning" | "Evening" | "Night"; updatedAt: string };
const nullableString = (v: unknown) => v === null || typeof v === "string" && v.length <= 3000;
const strings = (v: unknown): v is string[] => Array.isArray(v) && v.length <= 30 && v.every(s => typeof s === "string" && s.length <= 200);
const oneOf = (v: unknown, values: string[]) => v === null || typeof v === "string" && values.includes(v);
export function validateUnderstanding(value: unknown): Understanding | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (!["topic","contentType","occasion","localRelevance","language","summary"].every(key => nullableString(v[key])) || !oneOf(v.mood,["positive","neutral","negative"]) || !oneOf(v.riskTier,["Safe","Sensitive","Unsafe"]) || !oneOf(v.intent,["learn","compare","buy","entertain"]) || !oneOf(v.audienceAge,["kids","general","adult"]) || !(v.sensitive === null || typeof v.sensitive === "boolean") || !strings(v.notFor) || !strings(v.entities) || !Array.isArray(v.brandsMentioned) || v.brandsMentioned.length > 30 || !v.brandsMentioned.every(b => b && typeof b === "object" && typeof b.name === "string" && b.name.length <= 200 && ["positive","neutral","negative"].includes(b.sentiment)) || typeof v.qualityScore !== "number" || !Number.isFinite(v.qualityScore) || v.qualityScore < 0 || v.qualityScore > 100 || typeof v.confidence !== "number" || !Number.isFinite(v.confidence) || v.confidence < 0 || v.confidence > 1) return null;
  const keys = ["topic","contentType","mood","riskTier","notFor","sensitive","entities","intent","audienceAge","brandsMentioned","occasion","localRelevance","language","qualityScore","summary","confidence"] as const;
  return Object.fromEntries(keys.map(key => [key,v[key]])) as Understanding;
}
export type GeneratedRules = { avoid: string[]; maxRisk: "low" | "medium" | "high"; avoidMoods: string[] };
export function validateGeneratedRules(value: unknown): GeneratedRules | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string,unknown>;
  if (!strings(v.avoid) || !v.avoid.every(s => s.trim().length > 0 && s.length <= 100 && /^[a-z0-9_ ]+$/i.test(s)) || !strings(v.avoidMoods) || !v.avoidMoods.every(m => ["positive","neutral","negative"].includes(m)) || !["low","medium","high"].includes(String(v.maxRisk))) return null;
  return { avoid:[...new Set(v.avoid.map(s=>s.trim().toLowerCase().replace(/\s+/g,"_")))],maxRisk:v.maxRisk as GeneratedRules["maxRisk"],avoidMoods:[...new Set(v.avoidMoods)] };
}
