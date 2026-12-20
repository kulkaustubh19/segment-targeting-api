import type { Brand, CacheEntry, ContextCard, IntegrationToggles } from "./data";
import { resolveContent, type SimulatorInputs } from "./simulatorData";
import { textQuality } from "./quality";
export type SignalStatus="ai"|"fallback"|"default"|"missing";
export type SignalKey="topic"|"tone"|"riskTier"|"contentType"|"audienceAge"|"weather"|"occasion"|"localRelevance"|"brandsMentioned"|"language"|"qualityScore"|"intent";
export type Provenance={status:SignalStatus;source:string;effect:string};
export type AttributeBundle={intent:string|null;audienceAge:"kids"|"general"|"adult";brandsMentioned:{name:string;sentiment:"positive"|"neutral"|"negative"}[];occasion:string|null;localRelevance:string|null;language:string;qualityScore:number;confidence:number;baseConfidence:number;provenance:Record<SignalKey,Provenance>;completeness:number;fallbacks:string[]};
export function resolveAttributes(entry:CacheEntry,inputs:SimulatorInputs,toggles:IntegrationToggles,brands:Brand[],now=Date.now()){
 const content=resolveContent(inputs),a=entry.card.understanding,hidden=toggles.hidePageText,ai=a?.source==="gemini"&&!hidden;
 const words=(content.title+" "+new URL(content.url).pathname).toLowerCase();
 const topics=ai&&a.topic?entry.card.topics:/cricket|sports|विश्व कप/.test(words)?["sports","cricket"]:/pakora|recipe|food/.test(words)?["food","recipes"]:/meteor|astronom|stars/.test(words)?["science","astronomy"]:/phone|tech/.test(words)?["technology"]:entry.card.topics.length?entry.card.topics:["general"];
 const tragic=/roof collapse|accident|tragedy|injures fans/.test(words),kids=a?.audienceAge==="kids"||/kids|children/.test(words);
 const tier=ai&&a.riskTier?a.riskTier:tragic?"Sensitive":"Sensitive";
 const mood=ai&&a.mood?a.mood:tragic?"negative":/जीता|wins|celebrat/.test(words)?"positive":"neutral";
 const p={} as Record<SignalKey,Provenance>;
 const set=(key:SignalKey,value:unknown,effect:string)=>{p[key]={status:ai&&value!=null?"ai":value!=null?"fallback":"missing",source:ai&&value!=null?"Gemini content read":hidden?"Headline / URL only":"Headline / URL metadata",effect};};
 set("topic",topics,"Topic contribution to fit");set("tone",ai?a.mood:mood,"Tone compatibility");set("riskTier",ai?a.riskTier:null,"Cautious safety; explicit notFor rules apply");set("contentType",ai?a.contentType:entry.card.contentType,"Content profile");set("audienceAge",ai?a.audienceAge:kids?"kids":null,"Children's industry rules");
 const fresh=inputs.liveWeather&&now-Date.parse(inputs.liveWeather.updatedAt)<3600000;
 const weatherAbsent=toggles.noWeatherData||toggles.weatherFeedDown||!fresh&&inputs.manualWeatherAvailable===false;
 p.weather={status:weatherAbsent?"missing":"fallback",source:weatherAbsent?"No weather data":fresh?"Live / last known weather":"Manual moment controls",effect:weatherAbsent?"No weather moment":"Weather moment conditions"};
 const mentions=ai?a.brandsMentioned:brands.filter(brand=>words.includes(brand.name.toLowerCase())).map(brand=>({name:brand.name,sentiment:tragic?"negative" as const:"neutral" as const}));
 const language=ai?a.language??content.pageLanguage??"Unknown":content.pageLanguage??content.language??"Unknown";
 set("brandsMentioned",mentions,"Negative advertiser mention blocks that advertiser; internal only");set("occasion",ai?a.occasion:null,"Occasion moment");set("localRelevance",ai?a.localRelevance:null,"Local moment");set("language",language==="Unknown"?null:language,"Creative language");
 const quality=ai?a.qualityScore:entry.source==="quick_guess"?50:Math.round(textQuality(hidden?content.title:content.text.join(" "))*100);set("qualityScore",quality,"Below 40: no premium deals");set("intent",ai?a.intent:null,"Cook-at-home and shopping intent");
 const penalty=Object.values(p).reduce((n,s)=>n+(s.status==="fallback"?.1:s.status==="missing"||s.status==="default"?.2:0),0),baseConfidence=entry.card.attributes?.baseConfidence??a?.confidence??entry.card.confidence??.7,confidence=a?.labelsSource ? a.confidence : Math.max(0,baseConfidence-penalty);
 const attrs:AttributeBundle={intent:a?.pageLabels?.intent??(ai?a.intent:null),audienceAge:kids?"kids":a?.audienceAge??"general",brandsMentioned:mentions,occasion:ai?a.occasion:null,localRelevance:ai?a.localRelevance:null,language,qualityScore:quality,confidence,baseConfidence,provenance:p,completeness:Object.entries(p).filter(([key,s])=>!["intent","localRelevance"].includes(key)&&s.status!=="missing").length,fallbacks:Object.entries(p).filter(([,s])=>s.status!=="ai").map(([key,s])=>key+": "+s.source+" → "+s.effect)};
 const card:ContextCard={...entry.card,topics,sentiment:mood,riskTier:tier,risk:tier==="Unsafe"?.95:tier==="Sensitive"?.5:.02,safetyTags:[...new Set([...entry.card.safetyTags,...(tragic?["accident","tragedy"]:[]),...(kids?["children"]:[])])],contentType:ai?a.contentType??"Unknown":entry.card.contentType??"Unknown",language,confidence,attributes:attrs};
 return {card,attributes:attrs,qualityScore:quality/100,weatherAbsent,normalise:(value:string)=>value.toLowerCase().replace(/\s+/g,"_")};
}
