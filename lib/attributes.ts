import type { Brand, CacheEntry, ContextCard, IntegrationToggles } from "./data";
import { resolveContent, type SimulatorInputs } from "./simulatorData";
import { textQuality } from "./quality";
export type SignalStatus="ai"|"fallback"|"default"|"missing";
export type SignalKey="topic"|"tone"|"riskTier"|"contentType"|"audienceAge"|"weather"|"occasion"|"localRelevance"|"brandsMentioned"|"language"|"qualityScore"|"intent";
export type Provenance={status:SignalStatus;source:string;effect:string};
export type AttributeBundle={intent:"learn"|"compare"|"buy"|"entertain"|null;audienceAge:"kids"|"general"|"adult";brandsMentioned:{name:string;sentiment:"positive"|"neutral"|"negative"}[];occasion:string|null;localRelevance:string|null;language:string;qualityScore:number;confidence:number;baseConfidence:number;provenance:Record<SignalKey,Provenance>;completeness:number;fallbacks:string[]};
const counted:SignalKey[]=["topic","tone","riskTier","contentType","audienceAge","weather","occasion","brandsMentioned","language","qualityScore"];
const norm=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"_").replace(/^_|_$/g,"");
export function resolveAttributes(entry:CacheEntry,inputs:SimulatorInputs,toggles:IntegrationToggles,brands:Brand[],now=Date.now()) {
 const content=resolveContent(inputs),original=entry.card,ai=original.understanding;
 const suppressed=Boolean(toggles.hidePageText||inputs.channel==="video"&&toggles.noTranscript);
 const fixture=!ai&&entry.source!=="quick_guess"&&!suppressed;
 const live=ai?.source==="gemini"&&!suppressed;
 const trusted=live||fixture,headline=content.title,url=content.url.toLowerCase(),lower=headline.toLowerCase();
 const evidence=inputs.channel==="app"?content.contentSignal||content.category||headline:inputs.channel === "video" ? [headline, ...(!content.understanding ? content.topics : [])].join(" ") : headline;
 const p={} as Record<SignalKey,Provenance>;
 const put=(key:SignalKey,status:SignalStatus,source:string,effect:string)=>{p[key]={status,source,effect};};
 const source=fixture?"AI fixture · simulated":inputs.channel==="video"?"AI frames + transcript":inputs.channel==="app"?"AI screen signal":"AI content read";
 let topics=trusted&&(live?ai?.topic!==null:true)?[...original.topics]:[];
 if(topics.length)put("topic","ai",source,"Topic match contributes to fit");
 else {
  const words=(evidence+" "+new URL(content.url).pathname).toLowerCase();
  topics=/cricket|kohli|bowler|stadium|विश्व कप/.test(words)?["sports","cricket"]:/football/.test(words)?["sports","football"]:/recipe|food|pakora|cooking/.test(words)?["food","recipes"]:/diabet|health/.test(words)?["health"]:/financ|invest|market/.test(words)?["finance"]:/travel|flight/.test(words)?["travel"]:/kids|cartoon|family/.test(words)?["family"]:[];
  if(topics.length)put("topic","fallback",inputs.channel==="app"?"App screen signal → app category":inputs.channel==="video"?"Video title/tags (transcript unavailable)":"Headline / URL words","Broad relevance only; confidence reduced");
  else {const host=new URL(url).hostname;topics=/cricket|sport|score/.test(host)?["sports"]:/kitchen|recipe/.test(host)?["food"]:/health/.test(host)?["health"]:/market|financ/.test(host)?["finance"]:[];if(topics.length)put("topic","fallback","Domain category","Broad relevance only");else{topics=["general"];put("topic","default","General","No topic boost");}}
 }
 const praise=/killed it|brilliant|wins|victory|जीता|celebrat/.test(lower),negative=/accident|crash|injur|hurt|recall|boycott|terrible|scam/.test(lower);
 const mood=trusted&&(fixture||ai?.mood)?original.sentiment??"neutral":praise?"positive":negative?"negative":"neutral";
 put("tone",trusted&&(fixture||ai?.mood)?"ai":praise||negative?"fallback":"default",trusted&&(fixture||ai?.mood)?source:praise||negative?"Headline meaning/tone":"Neutral","Missing tone gives no positive fit boost");
 const headlineHazard=/accident|crash|hurt|violence|death/.test(lower),health=(trusted&&original.safetyTags.includes("sensitive_health"))||/diabet|cancer|medical|treatment|मधुमेह/.test(lower);
 let tier:"Safe"|"Sensitive"|"Unsafe";
 if(trusted&&(fixture||ai?.riskTier)){tier=ai?.riskTier??(original.risk>=.8&&!health?"Unsafe":health||original.risk>=.3?"Sensitive":"Safe");put("riskTier","ai",source,"Hard safety filter before scoring");}
 else if(suppressed){tier="Sensitive";put("riskTier","default","Body hidden / transcript absent → cautious Sensitive","Risk-averse bidders excluded; headline hazards still block categories");}
 else if(headlineHazard||health||negative||praise){tier=headlineHazard?"Unsafe":health||negative?"Sensitive":"Safe";put("riskTier","fallback","Headline keyword + idiom check","Hard category exclusions retained");}
 else {tier="Sensitive";put("riskTier","default","No reliable safety evidence → Sensitive","Risk-averse bidders excluded");}
 const typeAI=live?ai?.contentType:fixture?(inputs.channel==="video"?original.safetyTags.includes("children")?"cartoon":topics.includes("food")?"vlog":"highlights":inputs.channel==="app"?content.category==="Sports"?"scores":content.category==="Travel"?"booking":"recipe":health?"health":/recipe/.test(lower)?"recipe":/live|updates/.test(lower)?"live":"news"):null;
 const type=typeAI||(/recipe/.test(url)?"recipe":/live|score/.test(url)?"live":/health|diabet/.test(url)?"health":/cartoon/.test(url)?"cartoon":"Unknown");put("contentType",typeAI?"ai":type!=="Unknown"?"fallback":"default",typeAI?source:type!=="Unknown"?"URL pattern":"Unknown","Missing content type adds no relevance");
 const categoryKids=/kids|children|cartoon|family/i.test((content.category??"")+" "+(inputs.channel==="video"?content.topics.join(" ")+" "+headline:""));
 const ageAI=live?ai?.audienceAge:fixture?original.safetyTags.includes("children")?"kids":"general":null;
 const age=ageAI??(categoryKids?"kids":"general");put("audienceAge",ageAI?"ai":categoryKids?"fallback":"default",ageAI?source:categoryKids?"Site/app/video category":"General (not age-verified)","Kids rules apply; uncertain age excludes kids-only advertisers");
 const liveFresh=inputs.liveWeather&&Number.isFinite(Date.parse(inputs.liveWeather.updatedAt))&&now-Date.parse(inputs.liveWeather.updatedAt)>=-60000&&now-Date.parse(inputs.liveWeather.updatedAt)<3600000;
 const manualAvailable = inputs.manualWeatherAvailable !== false;
 const weatherAbsent=Boolean(toggles.noWeatherData||toggles.weatherFeedDown||!liveFresh&&!manualAvailable);
 if(weatherAbsent)put("weather","missing","No weather data","No moment boost or moment deal");
 else put("weather","fallback",inputs.useLiveWeather&&liveFresh?inputs.liveWeather?.source === "last_known" ? "Last known weather (<1 h)" : "Live weather feed":"Manual moment controls","Weather combined only with compatible content");
 const date=new Date(now),calendar=date.getUTCMonth()===11&&date.getUTCDate()===25?"christmas":date.getUTCMonth()===0&&date.getUTCDate()===1?"new_year":null;
 const occasionAI=fixture?(praise?"celebration":null):live?ai?.occasion??null:null;
 const occasion=occasionAI??calendar;
 put("occasion",occasionAI?"ai":calendar?"fallback":fixture?"ai":"missing",occasionAI?source:calendar?"Date calendar (UTC)":fixture?source:"No occasion evidence",occasion?"Adds an occasion moment label":"No occasion boost");
 const local=live?ai?.localRelevance??null:null;put("localRelevance",fixture||local?"ai":"missing",fixture||local?source:"No explicit local evidence",local?"Adds a local moment label":"No local boost");
 const aiMentions = live ? ai?.brandsMentioned ?? [] : [];
 const headlineMentions=brands.filter(brand=>lower.includes(brand.name.toLowerCase())).map(brand=>({name:brand.name,sentiment:(negative?"negative":"neutral") as "negative"|"neutral"}));
 const mentions = aiMentions.length ? aiMentions : headlineMentions;
 put("brandsMentioned",aiMentions.length?"ai":headlineMentions.length?"fallback":trusted?"ai":"missing",aiMentions.length?source:headlineMentions.length?"Headline brand name match":trusted?source:"No brand evidence","Negative mention drops only the named advertiser; never shared");
 const pageLanguage=content.pageLanguage ?? (!content.understanding ? content.language : undefined);
 const languageAI = live ? ai?.language : fixture ? original.language : undefined;
 const language=languageAI??pageLanguage??"Unknown";put("language",languageAI?"ai":language!=="Unknown"?"fallback":"missing",languageAI?source:language!=="Unknown"?"Page lang tag":"Unknown","Passed as content language; no invented language boost");
 const guessed = entry.source === "quick_guess" && !trusted;
 const checkedText=suppressed || guessed?headline:inputs.channel==="video"&&toggles.noTranscript?headline:content.text.join(" ");
 const quality=trusted?(ai?.qualityScore??entry.qualityScore*100):guessed&&!suppressed?50:checkedText.trim()?Math.round(textQuality(checkedText)*100):50;
 put("qualityScore",trusted?"ai":guessed&&!suppressed?"default":checkedText.trim()?"fallback":"default",trusted?source:guessed&&!suppressed?"Medium (page not read yet)":checkedText.trim()?"Simple text length/repetition checks":"Medium","Below 40: no premium labels; default quality: no premium deals");
 const intent=trusted?(ai?.intent??(fixture?topics.includes("food")||health?"learn":topics.includes("finance")?"compare":"entertain":null)):null;put("intent",trusted&&intent?"ai":"missing",trusted&&intent?source:"No explicit intent","Compare/buy adds 10 fit points for commerce bidders only");
 const fallbacks=Object.entries(p).filter(([,value])=>value.status!=="ai").map(([key,value])=>key+": "+value.source+" → "+value.effect);
 const penalty=Object.values(p).reduce((n,signal)=>n+(signal.status==="fallback"?.1:signal.status==="ai"?0:.2),0);
 const baseConfidence=original.attributes?.baseConfidence ?? original.confidence ?? .96;
 const confidence=Math.max(0,Math.min(1,baseConfidence-penalty));
 const attributes:AttributeBundle={intent,audienceAge:age,brandsMentioned:mentions,occasion,localRelevance:local,language,qualityScore:quality,confidence,baseConfidence,provenance:p,completeness:counted.filter(key=>p[key].status==="ai"||p[key].status==="fallback").length,fallbacks};
 const safetyTags=[...new Set([...(trusted?original.safetyTags:[]),...(headlineHazard?["accident"]:[]),...(health?["sensitive_health"]:[]),...(age==="kids"?["children"]:[])])];
 const card:ContextCard={...original,topics,sentiment:mood,riskTier:tier,risk:tier==="Unsafe"?.95:health?.8:tier==="Sensitive"?.4:.03,safetyTags,contentType:type,language,confidence,attributes};
 if(suppressed)card.understanding=undefined;
 return {card,attributes,qualityScore:quality/100,weatherAbsent,normalise:norm};
}
