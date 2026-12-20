import type { AuctionBid } from "./decision";
import type { ContextCard } from "./data";
export type CreativeFormat = "display" | "video" | "native" | "companion" | "thumbnail";
export type CreativeIcon = "food" | "basket" | "energy" | "shirt" | "news" | "book" | "plane" | "snack" | "brew" | "health" | "pages";
export type CreativeData = {
 brand: string; initials: string; mark: "circle" | "diamond" | "rounded" | "shield";
 format: CreativeFormat; headline: string; subline: string; cta: string;
 colours: { ink: string; paper: string; accent: string; onAccent: string }; icon: CreativeIcon;
 matched: string[]; why: string;
};
type BrandDesign = Omit<CreativeData,"format"|"matched"|"why">;
export const brandDesigns: Record<string,BrandDesign> = {
 quickbite:{brand:"QuickBite",initials:"QB",mark:"rounded",headline:"Food you love, delivered fast",subline:"Your favourite flavours. One happy doorstep.",cta:"Find your next bite",colours:{ink:"#5B2118",paper:"#FFF4E8",accent:"#B93815",onAccent:"#FFFFFF"},icon:"food"},
 freshcart:{brand:"FreshCart",initials:"FC",mark:"circle",headline:"Fresh picks. Straight to your door.",subline:"Everyday groceries, delivered in 10 minutes.",cta:"Fill your basket",colours:{ink:"#123D2D",paper:"#EDF8E8",accent:"#226344",onAccent:"#FFFFFF"},icon:"basket"},
 powerup:{brand:"PowerUp",initials:"PU",mark:"diamond",headline:"Power your game day",subline:"Bring a little more energy to the moment.",cta:"Discover the charge",colours:{ink:"#F4FFD8",paper:"#17281E",accent:"#D5F46B",onAccent:"#17281E"},icon:"energy"},
 fanstore:{brand:"FanStore",initials:"FS",mark:"shield",headline:"Wear your team. Own the moment.",subline:"Match-day colours for everyday fans.",cta:"Shop the collection",colours:{ink:"#173B77",paper:"#EDF3FF",accent:"#254EAF",onAccent:"#FFFFFF"},icon:"shirt"},
 dailybrief:{brand:"DailyBrief",initials:"DB",mark:"rounded",headline:"Stay informed. Calm, verified news.",subline:"A little clarity in a noisy world.",cta:"Read your daily brief",colours:{ink:"#263642",paper:"#F3F0E9",accent:"#344B5C",onAccent:"#FFFFFF"},icon:"news"},
 littlereaders:{brand:"LittleReaders",initials:"LR",mark:"circle",headline:"Fun stories that build reading skills",subline:"Small stories. Big discoveries. Made for little minds.",cta:"Explore the library",colours:{ink:"#492B76",paper:"#F3EEFF",accent:"#68409B",onAccent:"#FFFFFF"},icon:"book"},
 flyhigh:{brand:"FlyHigh",initials:"FH",mark:"diamond",headline:"Your next chapter starts in the sky",subline:"A fresh destination. A story worth taking.",cta:"Find your getaway",colours:{ink:"#123D59",paper:"#EAF7FF",accent:"#176086",onAccent:"#FFFFFF"},icon:"plane"},
 snackbox:{brand:"SnackBox",initials:"SB",mark:"rounded",headline:"Little bites. Big happy moments.",subline:"Playful snack breaks, made to share.",cta:"Open a little joy",colours:{ink:"#633018",paper:"#FFF4D6",accent:"#A44116",onAccent:"#FFFFFF"},icon:"snack"},
 brewhouse:{brand:"BrewHouse",initials:"BH",mark:"shield",headline:"An unhurried evening, thoughtfully brewed",subline:"For adults of legal drinking age. Enjoy responsibly.",cta:"Explore the brews",colours:{ink:"#F9ECCF",paper:"#322D24",accent:"#E3C487",onAccent:"#322D24"},icon:"brew"},
 careplus:{brand:"CarePlus",initials:"CP",mark:"circle",headline:"Small steps towards feeling better",subline:"A little support for your everyday wellbeing.",cta:"Explore your routine",colours:{ink:"#164B49",paper:"#EAF8F5",accent:"#1C6861",onAccent:"#FFFFFF"},icon:"health"},
};
const house:BrandDesign={brand:"OpenPages",initials:"OP",mark:"rounded",headline:"A little more worth reading",subline:"Discover your next useful story.",cta:"Explore more",colours:{ink:"#334155",paper:"#F1F5F9",accent:"#475569",onAccent:"#FFFFFF"},icon:"pages"};
export function creativeFor(winner:AuctionBid,labels:ContextCard,format:CreativeFormat):CreativeData {
 const design=winner.brandId?brandDesigns[winner.brandId]:undefined;
 const data:CreativeData={...(design??house),format,matched:[],why:winner.why};
 const moments=labels.moments,topics=labels.topics.map(topic=>topic.toLowerCase());
 const rain=moments.includes("rainy_evening"),live=moments.some(tag=>["live_match","match_night"].includes(tag));
 if(winner.brandId==="quickbite"&&rain&&live){data.headline="Rain + match = hot pakoras in 20 min";data.subline="Keep your eyes on the score. We'll handle the snacks.";data.matched=["rain","live match"];}
 else if(winner.brandId==="quickbite"&&moments.includes("snow_day")&&live){data.headline="Snow + game day = delivery in 30 min";data.subline="Stay warm. Your game-day favourites are on their way.";data.matched=["snow","live match"];}
 else if(winner.brandId==="freshcart"&&rain&&(labels.contentType==="recipe"||topics.includes("recipes"))){data.headline="Missing ingredients? Delivered in 10 min";data.subline="A rainy-day recipe shouldn't need a grocery run.";data.matched=["recipe","rain"];}
 else if(winner.brandId==="powerup"&&moments.includes("celebration")){data.headline="Celebrate the win. Power up.";data.subline="Make a little noise for a moment worth remembering.";data.matched=["celebration"];}
 else if(winner.brandId==="fanstore"&&moments.includes("world_cup_win")){data.headline="Champions' jersey — order now";data.subline="Wear the colours. Keep the winning feeling.";data.matched=["World Cup win"];}
 else if(winner.brandId==="dailybrief"&&(labels.sentiment==="negative"||labels.contentType==="news")){data.matched=["serious news"];}
 else if(winner.brandId==="littlereaders"&&(labels.contentType==="cartoon"||topics.includes("family"))){data.matched=["kids content"];}
 else if(winner.brandId==="careplus"&&labels.sentiment==="negative"){data.headline="Recovery, one day at a time";data.subline="Make room for small, supportive routines.";data.matched=["supportive tone"];}
 if(!design){data.brand=winner.monetised?"BrightSide":"OpenPages";data.initials=winner.monetised?"BS":"OP";data.headline=winner.copy||house.headline;}
 if (winner.creativeVariant) { data.headline=winner.creativeVariant.headline; data.subline=winner.creativeVariant.subline; data.matched=winner.creativeVariant.matched; if (winner.creativeVariant.cta) data.cta=winner.creativeVariant.cta; }
 return data;
}
