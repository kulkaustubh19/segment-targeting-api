import type { CacheEntry } from "./data";
import type { ContentPreset,SimulatorInputs } from "./simulatorData";
import type { UnderstandingResult } from "./understanding";
export function liveInput(result:UnderstandingResult,channel:SimulatorInputs["channel"]="web",originalText?:string,now=Date.now()){
 const topic=(result.topic??"general").toLowerCase();const topics=/cricket|sports/.test(topic)?["sports","cricket"]:/food|recipe/.test(topic)?["food","recipes"]:/science|astronom|meteor/.test(topic)?["science","astronomy"]:/tech|phone|electronic/.test(topic)?["technology"]:/travel/.test(topic)?["travel"]:["general"];
 const tags=[...(result.audienceAge==="kids"?["children"]:[]),...(result.sensitive?["sensitive_health"]:[]),...(result.riskTier==="Unsafe"?["violence"]:[]),...result.notFor.filter(tag=>["accident","tragedy"].includes(tag))];
 const text=originalText??result.summary??"Content unavailable",url=result.url??"https://preview.example/custom-"+now,title=result.title??text.slice(0,120);
 const content:ContentPreset={id:"live",label:"Your web page",channel,url,title,text:[text,"",""],excerpt:text,traffic:"Medium",topics,safetyTags:tags,risk:result.riskTier==="Unsafe"?.95:result.riskTier==="Sensitive"?.5:.02,riskTier:result.riskTier??"Sensitive",contentType:result.contentType??"Unknown",sentiment:result.mood??"neutral",language:result.language??undefined,pageLanguage:result.pageLanguage,confidence:result.confidence,moments:[],understanding:result,qualityScore:result.qualityScore/100,crawlerBlocked:result.fetchStatus==="blocked"};
 const entry:CacheEntry={card:content,cachedAt:now,ttl:result.contentType==="live"?900000:604800000,source:result.source==="gemini"?"deep_path":"quick_guess",qualityScore:result.qualityScore/100};return {content,entry};
}
