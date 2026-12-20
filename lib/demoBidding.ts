import type { AuctionBid, Decision, DecisionContext, FitBreakdown, Suitability } from "./decision";
import type { AttributeBundle, Provenance, SignalKey } from "./attributes";
import { resolveAttributes } from "./attributes";
import { initialBrands, initialDeals, type ContextCard } from "./data";
import { buyerInventory, enhancedBid } from "./inventory";
import { savedCases, savedCard } from "./demoCases";
import { initialSimulatorInputs, resolveContent, testScenarios } from "./simulatorData";
import { savedDemoOutcome,topicMatch,localHour } from "./demoMoments";
import type { PipelinePlan, PipelineSettings } from "./pipeline";
const normalized=(value:string)=>value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"_");
const clamp=(value:number)=>Math.max(0,Math.min(1,value));
function fit(topic:number,tone:number,moment:number,confidence:number):FitBreakdown {
 const gated=topic>=.5?moment:0,score=(.4*topic+.3*tone+.3*gated)*confidence;
 return {topicMatch:40*topic,toneFit:30*tone,momentBoost:30*gated,intentBoost:0,confidence,score:Math.round(score*1e8)/1e6,topicMatchPercent:topic*100,emphasis:"Balanced",weights:{topic:40,tone:30,moment:30},note:topic<.5?"moment ignored: topic doesn't fit":"Topic threshold met"};
}
// Saved match assessments are decomposed into topic/tone/moment; the same
// formula calculates every fit and bid, including custom live-AI content.
function savedAssessment(target:number,confidence:number,allowMoment=true):FitBreakdown {
 const value=clamp(target);
 const topic=Math.min(1,value/.4),tone=clamp((value-.4*topic)/.3),moment=clamp((value-.4*topic-.3*tone)/.3);
 const result=fit(topic,tone,allowMoment?moment:0,1);
 return {...result,confidence,note:"Saved demo fit (assumed); label confidence is shown separately"};
}
function snapshotAttributes(card:ContextCard,intent:string|null):AttributeBundle {
 const provenance={} as Record<SignalKey,Provenance>;
 for(const key of ["topic","tone","riskTier","contentType","audienceAge","weather","occasion","localRelevance","brandsMentioned","language","qualityScore","intent"] as SignalKey[])provenance[key]={status:"fallback",source:"Saved demo labels · simulated",effect:"Stable, reviewed demo input; not a live model prediction"};
 return {intent,audienceAge:card.safetyTags.includes("children")?"kids":"general",brandsMentioned:[],occasion:card.moments.includes("celebration")?"celebration":null,localRelevance:null,language:card.language??"en",qualityScore:96,confidence:card.confidence??1,baseConfidence:card.confidence??1,provenance,completeness:10,fallbacks:["Saved demo labels · simulated"]};
}
export function runDemoDecision(context:DecisionContext,baseline:(ctx:DecisionContext)=>Decision):Decision {
 const content=resolveContent(context.inputs),brands=[...(context.brands??initialBrands),...initialBrands.filter(brand=>!context.brands?.some(item=>item.id===brand.id))].filter((brand,index,list)=>list.findIndex(item=>item.id===brand.id)===index);
 const deals=[...context.deals,...initialDeals.filter(deal=>!context.deals.some(item=>item.id===deal.id))];
 const stored=savedCases.find(item=>item.id===content.id),useSaved=Boolean(stored&&!context.integrationToggles.hidePageText&&context.entry.source!=="editor");
 const resolved=resolveAttributes(context.entry,context.inputs,context.integrationToggles,brands,context.now);
 let card:ContextCard=useSaved?savedCard(stored!):resolved.card;
 if(useSaved){card={...card,attributes:snapshotAttributes(card,stored?.intent??(card.contentType==="recipe"?"cook_at_home":"entertain"))}; if (context.entry.source === "quick_guess") card.attributes!.qualityScore = 50;}
 const attrs=card.attributes!,unsafe=card.riskTier==="Unsafe",sensitive=card.safetyTags.includes("sensitive_health"),withheld=sensitive&&context.inputs.moment.region==="EU"||sensitive&&!context.publisherControls.shareHealth;
 const quality=attrs.qualityScore/100;
 const enabled=context.publisherControls.contextualEnabled;
 const momentOn=context.inputs.momentsEnabled!==false&&context.publisherControls.shareMoment&&!resolved.weatherAbsent;
 const rainy=momentOn&&context.inputs.moment.weather==="Rain"&&context.inputs.moment.time==="Evening"&&context.inputs.moment.city==="Mumbai";
 let moments=momentOn?[...card.moments]:[];
 if(!context.inputs.moment.liveMatch)moments=moments.filter(tag=>tag!=="live_match");
 if(rainy)moments.push("rainy_evening");else moments=moments.filter(tag=>tag!=="rainy_evening");
 if(!useSaved&&momentOn){if(card.contentType === "live" && card.topics.includes("sports") && context.inputs.moment.liveMatch) moments.push("live_match"); if(attrs.intent === "cook_at_home" || card.contentType === "recipe") moments.push("cook_at_home"); if(card.contentType === "launch") moments.push("new_launch"); if(card.topics.includes("astronomy") && /meteor|stars/i.test(content.title)) moments.push("meteor_shower"); if(attrs.occasion) { moments.push(normalized(attrs.occasion)); if (/celebrat|win|victory/.test(attrs.occasion) && /world cup|विश्व कप/i.test(content.title)) moments.push("world_cup_win"); }if(attrs.localRelevance)moments.push("local:"+normalized(attrs.localRelevance));}
 card={...card,moments:[...new Set(moments)]};
 const confidence=useSaved?stored!.confidence:clamp(context.entry.card.understanding?.confidence??context.entry.card.confidence??attrs.confidence);
 attrs.confidence=confidence;card.confidence=confidence;
 const shared:ContextCard={...card,topics:enabled&&context.publisherControls.shareTopics&&!withheld?card.topics:[],moments:enabled&&!withheld?card.moments:[],sentiment:context.publisherControls.shareTone&&!withheld?card.sentiment:undefined,contentType:context.publisherControls.shareContentType&&!withheld?card.contentType:undefined,attributes:{...attrs,brandsMentioned:[]}};
 const saved=useSaved?savedDemoOutcome(stored!.id,context.inputs,momentOn):null;
 const scores=saved?.fits;
 const weather=context.inputs.liveWeather?.weather??context.inputs.moment.weather,hour=localHour(context.inputs);
 const liveTone=useSaved?card.sentiment??"neutral":context.entry.card.understanding?.pageLabels?.tone??card.sentiment??"neutral";
 const weekend=[0,6].includes(new Date(context.inputs.liveWeather?.localTime??context.now??Date.now()).getUTCDay());
 const currentMoments:Record<string,boolean>={rain:momentOn&&weather==="Rain",evening:context.inputs.moment.time==="Evening",live_match:context.inputs.moment.liveMatch,celebration:card.moments.some(tag=>/celebrat|world_cup_win/.test(tag)),clear_night:momentOn&&weather==="Clear"&&hour>19,weekend};
 if(!useSaved&&momentOn&&card.riskTier==="Safe")card.moments=[...new Set([...card.moments,...Object.entries(currentMoments).filter(([,on])=>on).map(([tag])=>tag)])];
 if(!useSaved&&card.riskTier!=="Safe")card.moments=[];
 shared.moments=enabled&&!withheld?card.moments:[];
 const suitability:Suitability[]=deals.map(deal=>{
  const brand=brands.find(b=>b.id===deal.brandId)!;const profile=buyerInventory.find(b=>b.id===brand.id);
  const checks:Suitability["checks"]=[];
  const banned=card.safetyTags.find(tag=>brand.avoid.includes(tag));
  const dealBanned=[...card.safetyTags,...card.topics].find(tag=>deal.avoid.includes(tag));
  const blockedTone=card.safetyTags.includes("tragedy")&&deal.avoidMoods.includes("tragic")?"tragic":deal.avoidMoods.includes(card.sentiment??"neutral")?card.sentiment??"neutral":null;
  const platform=!enabled?"publisher targeting disabled":unsafe?"unsafe content never monetised":context.publisherControls.blockedBrandIds.includes(brand.id)?"publisher blocked bidder":context.publisherControls.blockedCategories?.includes(brand.industry)?"publisher blocked category":context.publisherControls.blockedTopics.some(topic=>card.topics.includes(topic))?"publisher blocked topic":deal.curated&&(quality<.4||deal.wantedMoments.length>0&&!context.publisherControls.allowMomentDeals||withheld)?"premium deal labels unavailable":null;
  checks.push({layer:"Platform",allowed:!platform,reason:platform??"publisher rules passed"});
  const industry=card.safetyTags.includes("children")&&/Energy drink|Alcohol/.test(brand.industry)?"kids audience: industry excluded":/Alcohol/.test(brand.industry)&&!context.publisherControls.allowAlcohol?"publisher excludes alcohol":banned?"notFor: "+banned:null;
  checks.push({layer:"Industry",allowed:!industry,reason:industry??"industry rules passed"});
  const raw=[content.title,...(!context.integrationToggles.hidePageText?content.text:[])].join(" ").toLowerCase();
  const negative=attrs.brandsMentioned.some(mention=>normalized(mention.name)===normalized(brand.name)&&mention.sentiment==="negative");
  const topic=topicMatch(shared.topics,deal.curated?deal.wantedTopics:profile?.topics??brand.wantedTopics);
  const toneBad=profile&&!profile.tones.includes(liveTone==="tragic"?"negative":liveTone);
  const noMatch=useSaved&&!deal.curated?!(scores?.[brand.id]&&shared.topics.length):topic===0;
  const rule=!deal.enabled?"deal paused":!deal.rulesApproved?"rules await approval":negative?"negative mention of this brand":dealBanned?"notFor "+dealBanned:deal.blockedRisk?.includes(card.riskTier??"Sensitive")?"blockedRisk "+(card.riskTier??"Sensitive"):blockedTone?"blockedTones "+blockedTone:toneBad?"blocked tone "+liveTone:noMatch?"no matching topic / demo profile":deal.avoidMoods.includes(card.sentiment??"neutral")?"excluded tone":deal.excludeKeywords.some(word=>raw.includes(word.toLowerCase()))?"excludeKeyword "+deal.excludeKeywords.find(word=>raw.includes(word.toLowerCase())):deal.includeKeywords.length&&!deal.includeKeywords.some(word=>raw.includes(word.toLowerCase()))?"includeKeywords any: "+deal.includeKeywords.join(", "):deal.curated&&!deal.wantedTopics.some(topic=>shared.topics.includes(topic))?"wantedTopics any: "+deal.wantedTopics.join(", "):deal.curated&&deal.wantedMoments.length>0&&!deal.wantedMoments.some(tag=>shared.moments.includes(tag))?"wantedMoments any: "+deal.wantedMoments.join(", "):deal.curated&&card.risk>deal.maxRisk?"risk "+card.risk+" > maxRisk "+deal.maxRisk:null;
  checks.push({layer:"Deal rule",allowed:!rule,reason:rule??"buyer rules passed"});
  const failed=checks.find(check=>!check.allowed);let assessment:FitBreakdown|null=null;
  if(!failed){
   if(useSaved&&!deal.curated){const target=enabled&&shared.topics.length?(scores?.[brand.id]??0):0;assessment=savedAssessment(target,confidence);}
   else {const targets=deal.curated?deal.wantedMoments:profile?.wantedMoments??[];const tone=shared.sentiment&&!toneBad?1:0;const moment=momentOn&&card.riskTier==="Safe"&&targets.length?targets.filter(tag=>currentMoments[tag]??shared.moments.includes(tag)).length/targets.length:0;assessment=fit(topic,tone,moment,confidence);}

   const level=context.precision??3;if(level<3)assessment=fit(assessment.topicMatch/40,level>=1?assessment.toneFit/30:0,0,confidence);
  }
  return {brandId:brand.id,brandName:brand.name,industry:brand.industry,dealId:deal.id,allowed:!failed,reason:failed?failed.layer+": "+failed.reason:"Deal rule: matched buyer profile",checks,fit:assessment,bid:deal.curated?deal.floorPrice:brand.bid};
 });
 const bidders:AuctionBid[]=suitability.filter(item=>item.allowed&&item.fit&&item.fit.topicMatch>0).map(item=>{
  const deal=deals.find(d=>d.id===item.dealId)!,profile=buyerInventory.find(b=>b.id===item.brandId),score=clamp(item.fit!.score/100),cpm=enhancedBid(item.bid,score);
  const labels=[...shared.topics.slice(0,1),shared.contentType,shared.sentiment,...shared.moments].filter(Boolean).join(" + ").replaceAll("_"," ");
  let variant:AuctionBid["creativeVariant"]=item.brandId==="freshcart"?card.contentType==="recipe"?{headline:"Besan, onions and chutney in 10 minutes",subline:"Everything for your rainy-evening pakoras.",matched:["cook at home","recipe","rain","evening"]}:{headline:"Hot snacks for the match, delivered in 20 minutes",subline:"Keep watching. We will handle the snacks.",matched:rainy?["live match","rain","evening"]:["sports"]}:item.brandId==="fanstore"&&card.language==="hi"?{headline:"जीत का जश्न मनाइए – टीम जर्सी पर 30% छूट",subline:"अपनी टीम के रंग पहनिए।",matched:["Hindi","celebration"],language:"hi"}:undefined;
  if(item.brandId==="fanstore"&&card.language==="hi"&&momentOn&&context.inputs.moment.time==="Evening")variant={headline:"आज रात जीत का जश्न मनाइए – टीम जर्सी पर 30% छूट",subline:"अपनी टीम के रंग पहनिए।",matched:["Hindi","celebration","evening"],language:"hi"};
  if(item.brandId==="chaileaf"&&momentOn&&weather==="Rain"&&hour>20)variant={headline:"The perfect cup for a rainy evening",subline:"A warm cup while the rain falls.",matched:["rain","evening"]};
  if(item.brandId==="littlereaders"&&momentOn&&weather==="Rain")variant={headline:"Indoor cricket games for rainy days",subline:"Play and learn indoors together.",matched:["rain","indoor"]};
  const bid:AuctionBid={id:"buyer-"+deal.id,brandId:item.brandId,name:item.brandName,source:"Programmatic buyers",adCategory:item.industry,baseBid:item.bid,finalBid:deal.curated?Math.max(deal.floorPrice,cpm):cpm,fitScore:score,rankingScore:cpm,copy:variant?.headline??profile?.headline??"Discover this curated deal",why:labels+" matched "+item.brandName+"; bid changed from $"+item.bid.toFixed(2)+" to $"+cpm.toFixed(2)+" CPM.",monetised:true,creativeVariant:variant,...(deal.curated?{dealId:deal.id,floorPrice:deal.floorPrice}:{})};
  if(stored?.id==="cricket-live"&&rainy&&item.brandId==="freshcart")bid.why="Live match + rain + evening matched FreshCart. Bid changed from $1.40 to $"+cpm.toFixed(2)+" CPM.";
  if(!useSaved){const f=item.fit!,targets=deal.curated?deal.wantedMoments:profile?.wantedMoments??[];const matches=card.riskTier==="Safe"&&momentOn?targets.filter(tag=>currentMoments[tag]??shared.moments.includes(tag)):[];const fraction=f.topicMatch>=20?f.momentBoost/30:0;bid.why="Topic "+shared.topics.join(" / ")+" ("+(f.topicMatch/40).toFixed(2)+") + tone "+liveTone+" ("+(f.toneFit/30).toFixed(2)+") + moment "+(matches.join(", ").replaceAll("_"," ")||"none")+" ("+fraction.toFixed(2)+") × confidence "+confidence.toFixed(2)+" = fit "+score.toFixed(2)+"; bid $"+item.bid.toFixed(2)+" → $"+bid.finalBid.toFixed(2)+" CPM.";if(card.riskTier!=="Safe")bid.why+=" Moment disabled: "+card.riskTier+" risk.";}
  if(saved?.note)bid.why+=" "+saved.note;
  return bid;
 }).sort((a,b)=>b.finalBid-a.finalBid||(b.fitScore??0)-(a.fitScore??0));
 const house:AuctionBid={id:"no-paid-ad",brandId:null,name:"No paid ad",source:"Publisher",baseBid:0,finalBid:0,fitScore:0,copy:"Explore more useful stories",why:"No buyer passed the page's safety and publisher rules.",monetised:false};
 const winner=bidders[0]??house;
 if(useSaved&&context.liveComparison&&(context.precision??3)===3&&saved?.expected[0]&&winner.brandId!==saved.expected[0].brandId)console.warn("[Demo winner differs from saved table]",{scenario:stored!.id,expected:saved.expected[0],actual:{brandId:winner.brandId,bid:winner.finalBid},curatedDeal:winner.dealId});
 const basic=baseline({...context,brands,deals,mode:"baseline"});const basicFit=suitability.find(item=>item.brandId===basic.winner.brandId&&item.allowed)?.fit?.score??0;
 const baselineFit=basicFit/100,protectedBasic=false;

 const notFor=[...new Set(suitability.filter(item=>!item.allowed).map(item=>item.industry))];
 const dropped=suitability.filter(item=>!item.allowed).map(item=>({id:"dropped-"+item.dealId,brandId:item.brandId,name:item.brandName,source:"Programmatic buyers" as const,baseBid:item.bid,finalBid:0,copy:"",why:item.reason,filterReason:item.reason,monetised:false}));
 const cats:Record<string,string>={sports:"IAB17",cricket:"IAB17",food:"IAB8",recipes:"IAB8",science:"IAB15",astronomy:"IAB15",technology:"IAB19",family:"IAB6",learning:"IAB5"};
 const bidDeals=suitability.filter(item=>item.allowed&&deals.find(d=>d.id===item.dealId)?.curated).map(item=>({id:item.dealId,bidfloor:item.bid,bidfloorcur:"USD"}));
 const bidRequest:Decision["bidRequest"]={illustrative:true,id:"web-context-request",channel:"web",site:{domain:new URL(content.url).hostname,cattax:1,content:{cat:[...new Set(shared.topics.flatMap(topic=>cats[topic]?[cats[topic]]:[]))],...(!withheld?{language:card.language}:{})}},bcat:[...(context.publisherControls.blockedCategories??[]),...notFor],imp:[{id:"display",banner:{w:300,h:250},...(bidDeals.length?{pmp:{deals:bidDeals}}:{})}],regs:{ext:{region:context.inputs.moment.region,sensitive_label_withheld:withheld}},ext:{ctx:{schema:"ctx-v1",confidence,qualityScore:attrs.qualityScore,riskTier:card.riskTier as "Safe"|"Sensitive"|"Unsafe",notFor,contentType:shared.contentType,moment:shared.moments,tone:shared.sentiment,...(!withheld?{intent:attrs.intent??undefined,audienceAge:attrs.audienceAge,occasion:attrs.occasion??undefined,language:card.language}:{})}}};
 const chip=saved?.chip??(!useSaved ? (card.language === "hi" ? "Hindi creative" : shared.moments.length ? "Moment matched" : "Context matched") : !momentOn && ["cricket-live", "pakora-recipe"].includes(stored?.id ?? "") ? "No moment" : stored?.id === "new-phone" && context.entry.source !== "quick_guess" ? "Full context card" : stored?.id==="cricket-live"&&rainy?"Moment matched":stored?.chip??(shared.moments.length?"Moment matched":"Context matched"));
 const safetyNote=saved?.note ? (stored?.id==="stadium-collapse"&&winner.finalBid<basic.winner.finalBid?"Lower CPM than baseline: safety comes before revenue. ":"")+saved.note : undefined;
 return {card,loggedCard:shared,riskTier:card.riskTier as "Safe"|"Sensitive"|"Unsafe",sensitiveWithheld:withheld,premiumLabels:quality>=.4&&context.entry.source!=="quick_guess",suitability,bidRequest,dealId:winner.dealId??null,droppedBids:dropped,mediaNetBids:[],programmaticBids:bidders,winner,resultBadge:protectedBasic?"Basic targeting fallback":chip,servedMode:"enhanced",savedDemoLabels:useSaved,fallbackLabels:!useSaved&&card.understanding?.source!=="gemini",safetyNote,demoBidding:{baselineWinnerFit:baselineFit,enhancedWinnerFit:winner.fitScore??0,baselineProtected:protectedBasic}};
}
export function auditDemoFits(settings:PipelineSettings,build:(s:PipelineSettings,n:number)=>PipelinePlan,now:number){return testScenarios.map(scenario=>{const plan=build({...settings,inputs:{...initialSimulatorInputs,...scenario},mode:"enhanced"},now),fit=plan.decision.demoBidding;const valid=Boolean(plan.decision.baselineInfo)||Boolean(fit&&fit.enhancedWinnerFit+1e-9>=fit.baselineWinnerFit);if(!valid)console.warn("[Web demo fit check]",scenario.id,fit);return {scenario:scenario.id,valid};});}
export { enhancedBid as labelAdjustedBid };
