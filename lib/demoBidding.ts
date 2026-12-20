import type { AuctionBid, Decision, DecisionContext, FitBreakdown } from "./decision";
import type { ContextCard } from "./data";
import { contentCard, contentPresets, initialSimulatorInputs, resolveContent, testScenarios } from "./simulatorData";
import { emphasisWeights, scoreFit, type Emphasis } from "./scoring";
import { creativeFor } from "./creatives";
import type { PipelinePlan, PipelineSettings } from "./pipeline";
export type DemoProfile={topics:string[];contentTypes:string[];tones:string[];momentConditions:string[][];absentMoments?:string[];notFor:string[];baseBid:number;category?:string};
// Fictional buyer-side profiles. These are used only by Live Simulator.
export const demoProfiles:Record<string,DemoProfile>={
 powerup:{topics:["sports","cricket","gaming"],contentTypes:["live","news","scores","highlights"],tones:["positive","neutral"],momentConditions:[["workout"]],notFor:["children","sensitive_health","accident","negative_tone"],baseBid:2.4},
 fanstore:{topics:["sports","cricket","football"],contentTypes:["live","scores","highlights","news"],tones:["positive"],momentConditions:[["live_match"],["world_cup_win"]],absentMoments:["weather:rain"],notFor:["children","sensitive_health","accident","negative_tone"],baseBid:2.2},
 freshcart:{topics:["sports","cricket","food","recipes"],contentTypes:["live","scores","recipe"],tones:["positive","neutral"],momentConditions:[["live_match","weather:rain","time:evening","city:mumbai"],["recipe","weather:rain"]],notFor:["children","sensitive_health","accident","negative_tone"],baseBid:2.1,category:"Food delivery"},
 quickbite:{topics:["food","recipes","sports"],contentTypes:["recipe","live","scores"],tones:["positive","neutral"],momentConditions:[["meal_time"]],notFor:["children","sensitive_health","accident","negative_tone"],baseBid:1.7},
 dailybrief:{topics:["news","sports","finance","general"],contentTypes:["news","finance"],tones:["negative","neutral"],momentConditions:[],notFor:[],baseBid:.9},
 littlereaders:{topics:["family","entertainment"],contentTypes:["cartoon"],tones:["positive","neutral"],momentConditions:[["family_outing"]],notFor:["accident","sensitive_health"],baseBid:2.6},
 flyhigh:{topics:["travel"],contentTypes:["booking","news"],tones:["positive","neutral"],momentConditions:[["trip_planning"]],notFor:["accident","violence","sensitive_health"],baseBid:2.6},
 snackbox:{topics:["family","food"],contentTypes:["recipe","cartoon"],tones:["positive","neutral"],momentConditions:[["snack_break"]],notFor:["children","accident","sensitive_health"],baseBid:1.8},
 brewhouse:{topics:["food","entertainment"],contentTypes:["vlog","recipe"],tones:["positive","neutral"],momentConditions:[["adult_dining"]],notFor:["children","sensitive_health","accident","driving"],baseBid:2},
 careplus:{topics:["wellness","fitness","sports"],contentTypes:["health","news"],tones:["negative","neutral"],momentConditions:[["healthy_routine"]],notFor:["sensitive_health","accident"],baseBid:1.6},
};
const stableIds=new Set(["cricket-live","stadium-accident","kohli","world-cup","diabetes","kids-cartoon","recipe-app"]);
const round=(n:number)=>Number(n.toFixed(4));
const normal=(value:string)=>value.toLowerCase().replace(/[^a-z0-9]+/g,"_");
function isPartial(card:ContextCard){const a=card.understanding;return !a||a.source!=="gemini"||[a.topic,a.contentType,a.mood,a.riskTier,a.audienceAge,a.language].some(value=>value==null);}
export function savedDemoContext(context:DecisionContext):{context:DecisionContext;fallbackLabels:boolean} {
 const content=resolveContent(context.inputs),fallbackLabels=isPartial(context.entry.card);
 const saved=contentPresets.find(preset=>preset.id===content.id);
 if(!stableIds.has(content.id)||!saved||!fallbackLabels||context.entry.source==="editor"||context.entry.source==="quick_guess"||context.integrationToggles.hidePageText||context.inputs.channel === "video" && context.integrationToggles.noTranscript)return {context,fallbackLabels};
 const knownSafety = context.entry.card.understanding;
 if (knownSafety && (knownSafety.riskTier === "Unsafe" || knownSafety.riskTier === "Sensitive" || knownSafety.sensitive || knownSafety.audienceAge === "kids" || knownSafety.notFor.length || knownSafety.brandsMentioned.some(mention => mention.sentiment === "negative"))) return { context, fallbackLabels };
 const card={...contentCard(saved),confidence:saved.crawlerBlocked ? .78 : .96,premiumLabels:context.entry.qualityScore>=.6};
 return {context:{...context,entry:{...context.entry,card}},fallbackLabels:true};
}
export function demoBaseline(context:DecisionContext,basic:Decision):Decision {
 if(basic.baselineInfo?.category!=="Sports"||basic.baselineInfo.blockedKeyword||!context.publisherControls.shareTopics)return basic;
 const item=basic.suitability.find(candidate=>candidate.brandId==="powerup"&&candidate.allowed);
 if(!item)return basic;
 const baseBid=demoProfiles.powerup.baseBid;
 const winner:AuctionBid={id:"basic-powerup-flat",brandId:"powerup",name:"PowerUp",source:"Programmatic buyers",adCategory:"Energy drink",baseBid,finalBid:baseBid,copy:"Power your game day",why:"Broad Sports category matched PowerUp; flat simulated category bid (no tone, type or moment adjustment).",monetised:true};
 return {...basic,winner,mediaNetBids:[],programmaticBids:[winner],resultBadge:"Broad category only"};
}
function score(profile:DemoProfile,labels:ContextCard,confidence:number,emphasis:Emphasis="Balanced"):FitBreakdown {
 const weights=emphasisWeights[emphasis];
 const topics=labels.topics.map(value=>value.toLowerCase());
 const topicMatch=profile.topics.some(value=>topics.includes(value))?1:0;
 const topic=topicMatch;
 const tone=labels.sentiment&&profile.tones.includes(labels.sentiment)?1:0;
 const available=new Set([...labels.moments,...(labels.contentType?[labels.contentType]:[])]);
 const matches=profile.momentConditions.length>0&&profile.momentConditions.some(group=>group.every(label=>available.has(label)))&&!profile.absentMoments?.some(label=>available.has(label));
 // The topic gate is enforced here before applying any moment contribution.
 const moment=topic>=.5&&matches?1:0;
 const normalized=(weights.topic/100*topic+weights.tone/100*tone+weights.moment/100*moment)*Math.max(0,Math.min(1,confidence));
 return {...scoreFit(emphasis,topic,tone,moment,confidence),score:round(normalized*100)};
}
export function labelAdjustedBid(baseBid:number,fitScore:number){return round(baseBid*(1+.6*Math.max(0,Math.min(1,fitScore/100))));}
const labelsForWhy=(profile:DemoProfile,labels:ContextCard)=>[
 ...profile.topics.filter(topic=>labels.topics.includes(topic)).slice(0,1),
 ...(labels.contentType&&profile.contentTypes.includes(labels.contentType)?[labels.contentType]:[]),
 ...(labels.sentiment&&profile.tones.includes(labels.sentiment)?[labels.sentiment]:[]),
 ...labels.moments.filter(label=>profile.momentConditions.some(group=>group.every(required=>[...labels.moments,labels.contentType].includes(required))&&group.includes(label))&&!profile.absentMoments?.some(absent=>labels.moments.includes(absent))),
].map(label=>label.replace(/^(weather|time|city):/,"").replaceAll("_"," "));
export function runDemoDecision(context:DecisionContext,decide:(context:DecisionContext)=>Decision,baseline:(context:DecisionContext)=>Decision):Decision {
 const prepared=savedDemoContext(context),base=decide(prepared.context);
 const decision:Decision={...base,fallbackLabels:prepared.fallbackLabels,droppedBids:[...(base.droppedBids??[])]};
 const ctx=decision.bidRequest.ext?.ctx;
 if(ctx?.moment?.length){ctx.moment=[...new Set([...ctx.moment,"weather:"+context.inputs.moment.weather.toLowerCase(),"time:"+context.inputs.moment.time.toLowerCase(),"city:"+context.inputs.moment.city.toLowerCase(),...(context.inputs.moment.liveMatch&&["live","scores","highlights"].includes(ctx.contentType??"")?["live_match"]:[])])];}
 const shared:ContextCard={...decision.loggedCard,moments:ctx?.moment??[],sentiment:ctx?.tone as ContextCard["sentiment"],contentType:ctx?.contentType};
 const confidence=ctx?.confidence??0;
 const profiles=new Map<string,DemoProfile>();
 decision.suitability=base.suitability.map(item=>{
  const deal=context.deals.find(value=>value.id===item.dealId)!;
  const profile:DemoProfile|undefined=deal.curated?{topics:deal.wantedTopics,contentTypes:[],tones:["positive","neutral","negative"].filter(tone=>!deal.avoidMoods.includes(tone)),momentConditions:deal.wantedMoments.length?[deal.wantedMoments]:[],notFor:deal.avoid,baseBid:deal.floorPrice}:demoProfiles[item.brandId];
  if(!profile)return {...item,fit:null};profiles.set(item.dealId,profile);
  const typeMismatch = shared.contentType && shared.contentType !== "Unknown" && profile.contentTypes.length > 0 && !profile.contentTypes.includes(shared.contentType);
  if (item.allowed && typeMismatch) return { ...item, allowed: false, reason: "Deal rule: buyer content-type profile did not match", checks: item.checks.map(check => check.layer === "Deal rule" ? { ...check, allowed: false, reason: "buyer content-type profile did not match" } : check), fit: null };
  const tags=[...base.card.safetyTags,...(base.card.sentiment==="negative"?["negative_tone"]:[])];
  const category = profile.category ?? item.industry;
  const categoryBlocked = context.publisherControls.blockedCategories?.includes(category) || decision.bidRequest.bcat?.some(value => normal(value) === normal(category)) || base.card.understanding?.notFor.some(value => normal(value) === normal(category));
  const conflict=categoryBlocked ? "blocked ad category " + category : profile.notFor.find(tag=>tags.includes(tag));
  if(!item.allowed||conflict){
   const reason=categoryBlocked?"Platform: blocked ad category "+category:conflict?"Industry: content notFor "+conflict:item.reason;
   if(item.allowed&&conflict)decision.droppedBids!.push({id:"demo-drop-"+item.dealId,brandId:item.brandId,name:item.brandName,source:"Programmatic buyers",adCategory:profile.category??item.industry,baseBid:profile.baseBid,finalBid:0,copy:"",why:reason,filterReason:reason,monetised:false});
   return {...item,allowed:false,reason,checks: conflict ? item.checks.map(check => check.layer === (categoryBlocked ? "Platform" : "Industry") ? {...check,allowed:false,reason:conflict} : check) : item.checks,fit:null};
  }
  const fit=score(profile,shared,confidence,deal.curated?deal.emphasis:"Balanced");
  return {...item,fit,bid:profile.baseBid,industry:profile.category??item.industry};
 });
 const mediaNetBids:AuctionBid[]=[],programmaticBids:AuctionBid[]=[];
 for(const item of decision.suitability){
  if(!item.allowed||!item.fit||item.bid<=0)continue;
  const profile=profiles.get(item.dealId)!,fit=item.fit,deal=context.deals.find(value=>value.id===item.dealId)!;
  if(fit.topicMatch<=0)continue;
  const adjusted=labelAdjustedBid(profile.baseBid,fit.score),matched=[...new Set(labelsForWhy(profile,shared))];
  const why=(matched.length?matched.join(" + "):"Broad category")+" matched "+item.brandName+(adjusted>profile.baseBid?"; bid rose from $":"; bid stayed at $")+profile.baseBid.toFixed(2)+" to $"+adjusted.toFixed(2)+" CPM. Rank = fit × label-adjusted bid.";
  const bid:AuctionBid={id:"demo-buyer-"+item.dealId,brandId:item.brandId,name:"Buyer via DSP · ad for "+item.brandName,adCategory:profile.category??item.industry,source:"Programmatic buyers",baseBid:profile.baseBid,finalBid:Math.max(deal.curated?deal.floorPrice:0,adjusted),fitScore:fit.score,rankingScore:round(fit.score/100*adjusted),copy:"",why,monetised:true,...(deal.curated?{dealId:deal.id,floorPrice:deal.floorPrice}:{})};
  if(item.brandId==="freshcart"&&fit.momentBoost>0&&shared.moments.includes("live_match"))bid.creativeVariant={headline:"Hot snacks for the match",subline:"Rainy Mumbai evenings call for hot pakoras, delivered.",matched:["live match","rain","evening","Mumbai"],cta:"Order hot snacks"};
  else if(item.brandId==="fanstore"&&fit.momentBoost>0&&shared.moments.includes("live_match"))bid.creativeVariant={headline:"Your match. Your colours.",subline:"Match-day favourites for fans who live every ball.",matched:["live match"]};
  bid.copy=creativeFor(bid,shared,"thumbnail").headline;programmaticBids.push(bid);
  if(!deal.curated)mediaNetBids.push({...bid,id:"demo-direct-"+item.dealId,source:"Media.net demand",finalBid:profile.baseBid,rankingScore:round(fit.score/100*profile.baseBid),why:"Direct demand matched "+matched.join(" · ")+"; rank = fit × bid."});
 }
 const order=(a:AuctionBid,b:AuctionBid)=>(b.rankingScore??0)-(a.rankingScore??0)||(b.fitScore??0)-(a.fitScore??0)||b.finalBid-a.finalBid;
 mediaNetBids.sort(order);programmaticBids.sort(order);
 let winner=[...mediaNetBids,...programmaticBids].sort(order)[0]??{...base.winner,fitScore:0,rankingScore:0};
 const basic=baseline({...context,mode:"baseline"});
 const basicItem=decision.suitability.find(item=>item.brandId===basic.winner.brandId&&item.allowed);
 // Ineligible/unsafe baseline ads have no valid fit and are never reinstated.
 const baselineFit=basicItem?.fit?.score??0;
 const baselineProtected=baselineFit>(winner.fitScore??0);
 if(baselineProtected&&basicItem){winner={...basic.winner,id:"demo-baseline-protected",fitScore:baselineFit,rankingScore:round(baselineFit/100*basic.winner.finalBid),why:"Context was not confident enough; used basic targeting.",creativeVariant:{headline:basic.winner.copy,subline:"Basic contextual placement",matched:[]}};programmaticBids.push(winner);programmaticBids.sort(order);}
 decision.mediaNetBids=mediaNetBids;decision.programmaticBids=programmaticBids;decision.winner=winner;decision.loggedCard=shared;decision.card={...decision.card,moments:shared.moments};
 decision.dealId=winner.dealId??null;
 decision.demoBidding={baselineWinnerFit:baselineFit,enhancedWinnerFit:winner.fitScore??0,baselineProtected};
 if(winner.dealId&&!decision.bidRequest.imp[0]?.pmp?.deals.some(deal=>deal.id===winner.dealId)){const imp=decision.bidRequest.imp[0];if(imp)imp.pmp={deals:[...(imp.pmp?.deals??[]),{id:winner.dealId,bidfloor:winner.floorPrice,bidfloorcur:"USD"}]};}
 if(baselineProtected)decision.resultBadge="Basic targeting fallback";
 else if(winner.creativeVariant?.matched.length)decision.resultBadge="Moment matched";
 if(prepared.fallbackLabels&&decision.card.attributes){decision.card.attributes={...decision.card.attributes,fallbacks:[...decision.card.attributes.fallbacks,stableIds.has(resolveContent(context.inputs).id) ? "Saved demo labels · simulated; model missing, unavailable or partial" : "Fallback metadata / keyword labels; model unavailable or partial"]};}
 return decision;
}
// This assertion runs only when the user plays a Live Simulator scenario.
// It does not log events, write cache, contact Gemini, or use a test runner.
export function auditDemoFits(settings:PipelineSettings,build:(settings:PipelineSettings,now:number)=>PipelinePlan,now:number) {
 return ["cricket-rain","accident","idiom","breaking","health-eu","kids","recipe"].map(id=>{
  const scenario=testScenarios.find(value=>value.id===id)!;
  const plan=build({...settings,liveComparison:true,inputs:{...initialSimulatorInputs,...scenario},mode:"enhanced"},now);
  const fit=plan.decision.demoBidding;
  const bypassed=Boolean(plan.decision.baselineInfo);
  const valid=bypassed||Boolean(fit&&Number.isFinite(fit.enhancedWinnerFit)&&Number.isFinite(fit.baselineWinnerFit)&&fit.enhancedWinnerFit+1e-9>=fit.baselineWinnerFit);
  if(!valid)console.warn("[Contextual demo self-check] enhanced fit fell below eligible baseline fit",{scenario:id,...fit});
  return {scenario:id,assertion:valid,...fit};
 });
}
