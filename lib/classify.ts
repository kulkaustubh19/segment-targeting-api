import type { Understanding, GeneratedRules } from "./understanding";
import { parseRules } from "./dealRules";
import { textQuality } from "./quality";
// Conservative deterministic fallback; never represents an image or video read.
export function classify(text: string, channel: string): Understanding {
 const lower=text.toLowerCase(), praise=/killed it|crushed it|जीता|शानदार|brilliant|wins|victory/.test(lower);
 const unsafe=/accident|crash|fans hurt|violence|attack|murder|death|killed(?! it)/.test(lower);
 const health=/diabet|cancer|medical|treatment|disease|मधुमेह/.test(lower), kids=/kids|cartoon|children|toddler/.test(lower);
 const negative=!praise && /injur|loss|lost|ruled out|sad|hurt/.test(lower);
 const topic=/cricket|kohli|bowler|विश्व कप/.test(lower)?"sports > cricket":/football|green bay/.test(lower)?"sports > football":/recipe|food|pakora|cooking|snack/.test(lower)?"food":/travel|flight|hotel|booking/.test(lower)?"travel":health?"health":/finance|invest|market|stock/.test(lower)?"finance":kids?"family":null;
 const notFor=unsafe?["airline","kids snacks","alcohol"]:health||kids?["alcohol","energy drink","food delivery"]:negative?["celebration"]:[];
 return {topic,contentType:channel==="video"?kids?"cartoon":text.trim()?"video":null:channel==="app"?"app":health?"health":/recipe|cooking/.test(lower)?"recipe":/live|score/.test(lower)?"live":topic?"news":null,mood:praise?"positive":negative||unsafe?"negative":"neutral",riskTier:unsafe?"Unsafe":health||negative?"Sensitive":"Safe",notFor,sensitive:health,entities:[],intent:/buy|deal|shop/.test(lower)?"buy":/compare|versus|vs/.test(lower)?"compare":/recipe|guide|learn|how/.test(lower)?"learn":/sports|cricket|football|cartoon|highlights|live/.test(lower)?"entertain":null,audienceAge:kids?"kids":/alcohol|adult|beer/.test(lower)?"adult":topic?"general":null,brandsMentioned:[],occasion:praise?"celebration":null,localRelevance:null,language:/[\u0900-\u097f]/.test(text)?"hi":/[a-z]/i.test(text)?"en":null,qualityScore:Math.round(textQuality(text)*100),summary:text.slice(0,260)||null,confidence:topic?0.45:0.2};
}
export function classifyRules(description: string): GeneratedRules {
 const rules=parseRules(description,0.3);
 return {...rules,maxRisk:/strict|zero|low risk/.test(description.toLowerCase())?"low":/high risk|relaxed/.test(description.toLowerCase())?"high":"medium"};
}
