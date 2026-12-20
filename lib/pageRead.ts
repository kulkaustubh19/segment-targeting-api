import { savedCases } from "./demoCases";
import { classify } from "./classify";
import type { UnderstandingResult } from "./understanding";
export type PageLabels={topic:string|null;subtopics:string[];content_type:string|null;tone:"positive"|"neutral"|"negative"|"tragic";risk:"Safe"|"Sensitive"|"Unsafe";notFor:string[];intent:string|null;audience_age:"kids"|"general"|"adult";language:string|null;brands_mentioned:{name:string;sentiment:"positive"|"neutral"|"negative"}[];quality_score:number;confidence:number;reason:string};
export type PageReadSource="gemini"|"saved_demo"|"quick_estimate";
export type PageReadResult={labels:PageLabels;raw:PageLabels;source:PageReadSource;model:string|null;fallbackModel:boolean;latencyMs:number;cachedAt:number;ttlMs:number;cached?:boolean;demoId?:string;headline:string;url:string;fetchStatus?:UnderstandingResult["fetchStatus"];excerpt?:string;pageLanguage?:string};
const list=(value:unknown):value is string[]=>Array.isArray(value)&&value.length<=30&&value.every(item=>typeof item==="string"&&item.length<=150);
export function validatePageLabels(value:unknown):PageLabels|null {
 if(!value||typeof value!=="object"||Array.isArray(value))return null;const v=value as Record<string,unknown>;
 const keys=["topic","subtopics","content_type","tone","risk","notFor","intent","audience_age","language","brands_mentioned","quality_score","confidence","reason"];
 if(Object.keys(v).length!==keys.length||Object.keys(v).some(key=>!keys.includes(key)))return null;
 if(!["topic","content_type","intent","language"].every(key=>v[key]===null||typeof v[key]==="string"&&(v[key] as string).length<=150)||!list(v.subtopics)||!list(v.notFor)||!["positive","neutral","negative","tragic"].includes(String(v.tone))||!["Safe","Sensitive","Unsafe"].includes(String(v.risk))||!["kids","general","adult"].includes(String(v.audience_age))||typeof v.quality_score!=="number"||!Number.isFinite(v.quality_score)||v.quality_score<0||v.quality_score>1||typeof v.confidence!=="number"||!Number.isFinite(v.confidence)||v.confidence<0||v.confidence>1||typeof v.reason!=="string"||!v.reason.trim()||v.reason.length>400||/[\r\n]/.test(v.reason)||!Array.isArray(v.brands_mentioned)||v.brands_mentioned.length>30||!v.brands_mentioned.every(brand=>brand&&typeof brand.name==="string"&&brand.name.length<=150&&["positive","neutral","negative"].includes(brand.sentiment)))return null;
 return Object.fromEntries(keys.map(key=>[key,v[key]])) as PageLabels;
}
export function pageReadFallback(demoId:string|undefined,headline:string):PageLabels {
 const saved=savedCases.find(item=>item.id===demoId);
 if(saved)return {topic:saved.topics[0],subtopics:saved.topics.slice(1),content_type:saved.type,tone:saved.tags.includes("tragedy")?"tragic":saved.mood,risk:saved.tier,notFor:[...saved.tags],intent:saved.intent??null,audience_age:saved.tags.includes("children")?"kids":"general",language:saved.language,brands_mentioned:[],quality_score:saved.isNew ? .5 : .96,confidence:saved.confidence,reason:"Reviewed, simulated labels for this demo page; no live AI result was available."};
 // Deliberately ignore the pasted body on fallback: this is a headline/URL-style
 // quick estimate, never a claimed full page read.
 const result=classify(headline,"web"),parts=(result.topic??"general").split(/\s*>\s*/);
 return {topic:parts[0],subtopics:parts.slice(1),content_type:result.contentType,tone:result.notFor.includes("tragedy")?"tragic":result.mood??"neutral",risk:result.riskTier === "Unsafe" ? "Unsafe" : "Sensitive",notFor:result.notFor,intent:result.intent,audience_age:result.audienceAge??"general",language:result.language,brands_mentioned:[],quality_score:.5,confidence:.5,reason:"Headline-only quick estimate; the full page was not read by AI."};
}
export function fallbackReadResult(demoId:string|undefined,headline:string,latencyMs=0):PageReadResult {
 const saved=savedCases.find(item=>item.id===demoId),labels=pageReadFallback(demoId,headline);
 return {labels,raw:labels,source:saved?"saved_demo":"quick_estimate",model:null,fallbackModel:false,latencyMs,cachedAt:Date.now(),ttlMs:labels.content_type==="live"||saved?.isNew?900000:604800000,demoId:saved?.id,headline:saved?.title??headline,url:saved?.url??"https://preview.example/"+(headline.toLowerCase().replace(/[^a-z0-9]+/g,"-").slice(0,80)||"pasted-page")};
}
export function readResultToUnderstanding(result:PageReadResult):UnderstandingResult {
 const l=result.labels;
 return {pageLabels:l,topic:[l.topic,...l.subtopics].filter(Boolean).join(" > ")||null,contentType:l.content_type,mood:l.tone==="tragic"?"negative":l.tone,riskTier:l.risk,notFor:[...new Set([...l.notFor,...(l.tone === "tragic" ? ["tragedy", ...(/collapse|accident/i.test(result.headline)?["accident"]:[])] : [])])],sensitive:l.notFor.includes("sensitive_health"),entities:[],intent:["learn","compare","buy","entertain"].includes(l.intent??"")?l.intent as "learn"|"compare"|"buy"|"entertain":["cook_at_home","cook at home"].includes(l.intent??"")?"learn":null,audienceAge:l.audience_age,brandsMentioned:l.brands_mentioned,occasion:l.tone==="positive"&&/celebrat|win|जीता/i.test(result.headline)?"celebration":null,localRelevance:null,language:l.language,qualityScore:l.quality_score*100,summary:l.reason,confidence:l.confidence,fetchStatus:result.fetchStatus??"not_applicable",pageLanguage:result.pageLanguage,source:result.source==="gemini"?"gemini":"simulated",model:result.model,fallbackModel:result.fallbackModel,title:result.headline,url:result.url,labelsSource:result.source==="gemini"?"live_ai":result.source};
}
