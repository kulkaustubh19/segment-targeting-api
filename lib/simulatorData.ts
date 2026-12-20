import { textQuality } from "./quality";
import { savedCases, savedCard } from "./demoCases";
import type { CacheEntry, ContextCard, TestScenario } from "./data";
export type Channel="web";
export const cities=["Mumbai","Delhi","Bangalore","Chicago","New York"] as const;
export const weatherOptions=["Rain","Snow","Clear","Hot"] as const;
export const timeOptions=["Morning","Evening","Night"] as const;
export type MomentControls={city:typeof cities[number];weather:typeof weatherOptions[number];time:typeof timeOptions[number];liveMatch:boolean;region:"IN"|"EU"|"US"};
export const defaultMoment:MomentControls={city:"Mumbai",weather:"Clear",time:"Evening",liveMatch:true,region:"IN"};
export type ContentPreset=TestScenario&{channel:Channel;traffic:"High"|"Medium"|"Low"|"Very low";text:[string,string,string];isNew?:boolean;crawlerBlocked?:boolean;category?:string;screenName?:string;contentSignal?:string;publishedMinutesAgo?:number};
export const contentPresets:ContentPreset[]=savedCases.map(item=>({...savedCard(item),id:item.id,label:item.label,excerpt:item.text.join(" "),channel:"web",traffic:"High",text:item.text,isNew:item.isNew,qualityScore:.96,publishedMinutesAgo:item.isNew?2:undefined}));
export type SimulatorInputs={channel:Channel;contentId:string;moment:MomentControls;customText:string;momentsEnabled?:boolean;liveContent?:ContentPreset;liveWeather?:import("./understanding").LiveWeather;useLiveWeather?:boolean;weatherUnavailable?:boolean;manualWeatherAvailable?:boolean};
export const initialSimulatorInputs:SimulatorInputs={channel:"web",contentId:"cricket-live",moment:defaultMoment,customText:"",momentsEnabled:true};
export const testScenarios=savedCases.map(item=>({id:item.id,label:item.label,channel:"web" as const,contentId:item.id,moment:{...defaultMoment,weather:item.id==="pakora-recipe"?"Rain" as const:"Clear" as const,liveMatch:item.id==="cricket-live"}}));
export function resolveContent(inputs:SimulatorInputs):ContentPreset {
 if(inputs.contentId==="live"&&inputs.liveContent)return inputs.liveContent;
 if(inputs.contentId!=="custom")return contentPresets.find(item=>item.id===inputs.contentId)??contentPresets[0];
 const value=inputs.customText.trim(),lower=value.toLowerCase(),topics=/cricket|sports/.test(lower)?["sports"]:/recipe|food|pakora/.test(lower)?["food","recipes"]:/phone|tech/.test(lower)?["technology"]:/meteor|astronom|science/.test(lower)?["science","astronomy"]:["general"];
 const tags=/roof collapse|tragedy|accident|fans injured/.test(lower)?["accident","tragedy"]:/kids|children/.test(lower)?["children"]:[];
 return {id:"custom",label:"Your text",url:"https://preview.example/custom",title:value.split("\n")[0]?.slice(0,150)||"Your page",text:[value,"",""],excerpt:value,channel:"web",traffic:"Medium",isNew:true,topics,safetyTags:tags,risk:tags.includes("tragedy")?.5:.02,moments:[],qualityScore:textQuality(value),sentiment:tags.includes("tragedy")?"negative":"neutral"};
}
export function momentTags(content:ContentPreset,controls:MomentControls):string[]{
 const tags=[...(content.moments??[])];
 if(controls.liveMatch&&content.topics.includes("sports")&&!content.safetyTags.includes("tragedy"))tags.push("live_match");
 if(controls.weather==="Rain"&&controls.time==="Evening")tags.push("rainy_evening");
 if(content.sentiment==="positive"&&/win|जीता/.test(content.title))tags.push("celebration");
 return [...new Set(tags)];
}
export function contentCard(content:ContentPreset):ContextCard{return {url:content.url,title:content.title,topics:[...content.topics],moments:[...content.moments],safetyTags:[...content.safetyTags],risk:content.risk,riskTier:content.riskTier,contentType:content.contentType,sentiment:content.sentiment,language:content.language??"en",pageLanguage:content.pageLanguage,confidence:content.confidence,understanding:content.understanding,premiumLabels:content.premiumLabels};}
export function initialContextCache(now=Date.now()):Record<string,CacheEntry>{return Object.fromEntries(contentPresets.filter(item=>!item.isNew).map(item=>[item.url,{card:contentCard(item),cachedAt:now,ttl:item.contentType==="live"?900000:7*86400000,source:"deep_path",qualityScore:.96} satisfies CacheEntry]));}
