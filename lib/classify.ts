import type { Understanding,GeneratedRules } from "./understanding";
import { parseRules } from "./dealRules";
import { textQuality } from "./quality";
export function classify(text:string,_channel:string):Understanding {
 const s=text.toLowerCase(),astronomy=/shooting stars|meteor|astronom/.test(s),tragedy=/roof collapse|tragedy|accident|injures fans/.test(s),violence=/shooting|attack|killed|blast|dead/.test(s.replace(/shooting stars?|killed it/g,"meteor")),kids=/kids|children/.test(s),positive=/जीता|wins|celebrat/.test(s),recipe=/recipe|pakora|besan/.test(s),tech=/phone|tech|electronics/.test(s);
 const topic=astronomy?"science > astronomy":recipe?"food > recipes":tech?"technology":/cricket|sports|विश्व कप/.test(s)?"sports > cricket":null;
 return {topic,contentType:recipe?"recipe":tech?"launch":astronomy?"guide":kids?"kids":/live/.test(s)?"live":"news",mood:tragedy||violence?"negative":positive?"positive":"neutral",riskTier:violence?"Unsafe":tragedy?"Sensitive":"Safe",notFor:tragedy?["accident","tragedy"]:kids?["energy drink","alcohol"]:[],sensitive:false,entities:[],intent:recipe?"learn":/pre.book|buy/.test(s)?"buy":astronomy?"learn":"entertain",audienceAge:kids?"kids":"general",brandsMentioned:[],occasion:positive?"celebration":tech?"new_launch":null,localRelevance:null,language:/[\u0900-\u097f]/.test(text)?"hi":"en",qualityScore:Math.round(textQuality(text)*100),summary:text.slice(0,350)||null,confidence:topic ? 0.7 : 0.4};
}
export function classifyRules(description:string):GeneratedRules {const rules=parseRules(description,.7);return {...rules,maxRisk:/strict|low risk/.test(description.toLowerCase())?"low":/high risk/.test(description.toLowerCase())?"high":"medium"};}
