import type { Brand, CacheEntry, ContextCard, Deal, IntegrationToggles, Mode, PublisherControls } from "./data";
import type { SimulatorInputs, ContentPreset } from "./simulatorData";
import { baselineDecision } from "./baseline";
import { runDemoDecision } from "./demoBidding";
import { scoreFit } from "./scoring";
export type RiskTier="Safe"|"Sensitive"|"Unsafe";
export type Layer="Platform"|"Industry"|"Deal rule";
export type FitBreakdown=ReturnType<typeof scoreFit>;
export type Suitability={brandId:string;brandName:string;industry:string;dealId:string;allowed:boolean;reason:string;checks:{layer:Layer;allowed:boolean;reason:string}[];fit:FitBreakdown|null;bid:number};
export type AuctionBid={id:string;brandId:string|null;name:string;source:"Programmatic buyers"|"Publisher";adCategory?:string;filterReason?:string;dealId?:string;floorPrice?:number;baseBid:number;fitScore?:number;rankingScore?:number;finalBid:number;copy:string;why:string;monetised:boolean;creativeVariant?:{headline:string;subline:string;matched:string[];cta?:string;language?:string}};
export type DecisionContext={inputs:SimulatorInputs;entry:CacheEntry;deals:Deal[];publisherControls:PublisherControls;mode:Mode;integrationToggles:IntegrationToggles;brands?:Brand[];precision?:number;now?:number;liveComparison?:boolean};
export type IllustrativeBidRequest={illustrative:true;id:string;channel:"web";bcat?:string[];site:{domain:string;cattax:number;content:{cat?:string[];language?:string}};imp:{id:string;banner:{w:number;h:number};pmp?:{deals:{id:string;bidfloor?:number;bidfloorcur?:string}[]}}[];regs:{ext:{region:string;sensitive_label_withheld:boolean}};ext?:{ctx:{schema:"ctx-v1";confidence:number;qualityScore:number;riskTier?:RiskTier;notFor?:string[];contentType?:string;moment?:string[];tone?:string;intent?:string;audienceAge?:string;occasion?:string;localRelevance?:string;language?:string}}};
export type Decision={card:ContextCard;loggedCard:ContextCard;riskTier:RiskTier;sensitiveWithheld:boolean;premiumLabels:boolean;suitability:Suitability[];bidRequest:IllustrativeBidRequest;dealId:string|null;droppedBids?:AuctionBid[];mediaNetBids:AuctionBid[];programmaticBids:AuctionBid[];winner:AuctionBid;fallbackLabels?:boolean;savedDemoLabels?:boolean;safetyNote?:string;demoBidding?:{baselineWinnerFit:number;enhancedWinnerFit:number;baselineProtected:boolean};resultBadge:string;servedMode:Mode;publisherControlApplied?:boolean;baselineInfo?:{category:string;source:string;scannedText:string;blockedKeyword:string|null;assumptions:string[]}};
export function riskTier(card:ContextCard):RiskTier{return card.riskTier==="Unsafe"||card.riskTier==="Sensitive"?card.riskTier:card.safetyTags.some(tag=>["violence","unsafe"].includes(tag))?"Unsafe":card.safetyTags.some(tag=>["accident","tragedy","sensitive_health"].includes(tag))||card.risk>=.4?"Sensitive":"Safe";}
export function inferContentType(content:ContentPreset,card:ContextCard){return card.contentType??card.understanding?.contentType??content.contentType??"Unknown";}
export function runDecision(context:DecisionContext):Decision{return context.mode==="baseline"?baselineDecision(context):runDemoDecision(context,baselineDecision);}
