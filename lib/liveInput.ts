import type { CacheEntry } from "./data";
import type { ContentPreset, SimulatorInputs } from "./simulatorData";
import type { UnderstandingResult } from "./understanding";
export function liveInput(result:UnderstandingResult,channel:SimulatorInputs["channel"],originalText?:string,now=Date.now()) {
 const words=(result.topic??"general").toLowerCase();
 const topics=[...new Set([...( /sports|cricket|football/.test(words)?["sports"]:[]),...( /cricket/.test(words)?["cricket"]:[]),...( /football/.test(words)?["football"]:[]),...( /food|recipe|cooking/.test(words)?["food","recipes"]:[]),...( /health|medical|diabet/.test(words)?["health"]:[]),...( /travel|airline|flight/.test(words)?["travel"]:[]),...( /financ|invest/.test(words)?["finance","investing"]:[]),...( /family|kids|cartoon/.test(words)||result.audienceAge==="kids"?["family"]:[]),...( /gaming/.test(words)?["gaming"]:[]),...( /entertain/.test(words)?["entertainment"]:[])])];
 if(!topics.length)topics.push(words.replace(/\s+/g,"_").slice(0,80));
 const safetyTags=[...(result.sensitive?["sensitive_health"]:[]),...(result.audienceAge==="kids"?["children"]:[]),...(result.riskTier==="Unsafe"?["accident"]:[]),...(result.qualityScore<40?["low_quality"]:[])];
 const risk=result.riskTier==="Unsafe"?0.95:result.sensitive?0.8:result.riskTier==="Sensitive"?0.3:result.riskTier===null?0.5:0.03;
 const url=result.url??"https://preview.example/live/"+now;
 const title=(result.title??result.summary??"Your content").slice(0,150);
 const summary=originalText || result.summary ||"Content could not be confidently understood.";
 const content:ContentPreset={id:"live",label:"Your content",channel,url,title,category:channel === "app" ? result.topic ?? "Unknown" : undefined,screenName:channel === "app" ? title : undefined,contentSignal:channel === "app" ? result.topic ?? undefined : undefined,text:[summary,"", ""],excerpt:summary,traffic:"Medium",topics,safetyTags,risk,sentiment:result.mood??"neutral",pageLanguage:result.pageLanguage,language:result.language??undefined,moments:[],crawlerBlocked:result.fetchStatus==="blocked",understanding:result,qualityScore:result.qualityScore/100};
 const entry:CacheEntry={card:{url,title,topics,moments:[],safetyTags,risk,sentiment:content.sentiment,language:content.language,confidence:result.confidence,premiumLabels:result.confidence>=0.6 && result.qualityScore>=60 && result.fetchStatus!=="blocked",understanding:result},cachedAt:now,ttl:/live|breaking/.test(result.contentType??"")?900000:7*86400000,source:"deep_path",qualityScore:result.qualityScore/100};
 return {content,entry};
}
