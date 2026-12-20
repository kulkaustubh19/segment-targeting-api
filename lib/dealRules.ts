export type Rules = { avoid: string[]; maxRisk: number; avoidMoods: string[]; blockedRisk?: string[] };
export const industries = ["Sports streaming", "Grocery", "Tea", "Merchandise", "News", "Airline", "Children's books", "Energy drink", "Alcohol", "Outdoor optics", "Electronics store", "Marketplace"] as const;
export const avoidOptions = ["alcohol", "violence", "accident", "crash", "injury", "sensitive_health", "children", "aviation_incident", "disaster", "medical_claims", "driving", "food_poisoning", "negative_tone", "family", "tragedy"];
export const topicOptions = ["sports", "cricket", "football", "food", "recipes", "family", "learning", "travel", "science", "astronomy", "technology", "news", "merchandise", "general"];
export const momentOptions = ["rainy_evening", "match_night", "snow_day", "meal_time", "live_match", "celebration", "festival", "weekend_cooking", "trip_planning", "family_outing", "hot_day"];
export const moodOptions = ["positive", "neutral", "negative", "tragic"];
export const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, "_");
export const splitKeywords = (text: string) => [...new Set(text.split(",").map(word => word.trim().toLowerCase()).filter(Boolean))].slice(0, 20);
export function industryCeiling(industry: string) { return industry === "Alcohol" ? 0.15 : industry === "Children's books" ? 0.2 : industry === "Energy drink" ? 0.25 : industry === "News" || industry === "Marketplace" ? 0.45 : 0.3; }
export function safetyCeiling(industry: string, safety: string) { return Math.min(industryCeiling(industry), safety === "Strict" ? 0.15 : 0.3); }
export function parseRules(text: string, ceiling: number): Rules {
  const lower = text.toLowerCase();
  const mappings: [RegExp, string][] = [[/alcohol|beer|wine|drinking/, "alcohol"], [/violen|attack|war|weapon/, "violence"], [/accident/, "accident"], [/crash/, "crash"], [/injur/, "injury"], [/health|diabet|disease|medical|cancer/, "sensitive_health"], [/kid|child|minor/, "children"], [/disaster/, "disaster"], [/driving|driver/, "driving"], [/food poison/, "food_poisoning"]];
  return { avoid: mappings.filter(([pattern]) => pattern.test(lower)).map(([, tag]) => tag), maxRisk: Math.min(ceiling, /strict|very safe|zero risk/.test(lower) ? 0.1 : ceiling), avoidMoods: moodOptions.filter(mood => new RegExp(mood).test(lower) || mood === "negative" && /sad|traged|celebrat.*injur/.test(lower)) };
}
export function validateRules(value: unknown, ceiling: number): Rules | null {
  if (!value || typeof value !== "object") return null;
  const r = value as Record<string, unknown>;
  if (!Array.isArray(r.avoid) || !r.avoid.every(x => typeof x === "string" && x.length > 0 && x.length <= 100 && /^[a-z0-9_]+$/.test(x)) || !Array.isArray(r.avoidMoods) || !r.avoidMoods.every(x => typeof x === "string" && moodOptions.includes(x)) || typeof r.maxRisk !== "number" || !Number.isFinite(r.maxRisk) || r.maxRisk < 0 || r.maxRisk > 1) return null;
  if(r.blockedRisk!==undefined&&(!Array.isArray(r.blockedRisk)||!r.blockedRisk.every(x=>["Safe","Sensitive","Unsafe"].includes(String(x)))))return null;
  return { blockedRisk: (r.blockedRisk??[]) as string[], avoid: [...new Set(r.avoid)] as string[], maxRisk: Math.min(ceiling, r.maxRisk), avoidMoods: [...new Set(r.avoidMoods)] as string[] };
}

export type RuleDraft={notFor:string[];blockedTones:string[];blockedRisk:string[];reason:string};
export function validateRuleDraft(value:unknown):RuleDraft|null {
 if(!value||typeof value!=="object"||Array.isArray(value))return null;
 const v=value as Record<string,unknown>;
 if(Object.keys(v).length!==4||!Array.isArray(v.notFor)||!v.notFor.every(x=>typeof x==="string"&&avoidOptions.includes(x))||!Array.isArray(v.blockedTones)||!v.blockedTones.every(x=>typeof x==="string"&&moodOptions.includes(x))||!Array.isArray(v.blockedRisk)||!v.blockedRisk.every(x=>["Safe","Sensitive","Unsafe"].includes(String(x)))||typeof v.reason!=="string"||v.reason.length>400)return null;
 return {notFor:[...new Set(v.notFor)] as string[],blockedTones:[...new Set(v.blockedTones)] as string[],blockedRisk:[...new Set(v.blockedRisk)] as string[],reason:v.reason};
}
export function fallbackRuleDraft(description:string):RuleDraft {
 const rules=parseRules(description,1);
 return {notFor:rules.avoid,blockedTones:/negative news/i.test(description)?["negative","tragic"]:rules.avoidMoods,blockedRisk:[],reason:"Keyword mapping; buyer approval required."};
}
