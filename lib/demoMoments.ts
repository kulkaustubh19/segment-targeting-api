import { buyerInventory,enhancedBid } from "./inventory";
import { savedCases } from "./demoCases";
import type { SimulatorInputs } from "./simulatorData";
export function localHour(inputs:SimulatorInputs) {
 const hour=inputs.liveWeather?.localTime.match(/T(\d{2}):(\d{2})/);
 return hour?Number(hour[1])+Number(hour[2])/60:inputs.moment.time==="Morning"?9:inputs.moment.time==="Evening"?20.5:22;
}
export function savedDemoOutcome(id:string,inputs:SimulatorInputs,momentOn:boolean) {
 const page=savedCases.find(item=>item.id===id)!;
 const weather=inputs.liveWeather?.weather??inputs.moment.weather,hour=localHour(inputs),evening=inputs.moment.time==="Evening",rain=momentOn&&weather==="Rain";
 let fits={...page.fits},chip=page.chip,note="";
 if(id==="cricket-live"&&rain&&evening&&inputs.moment.city==="Mumbai"&&inputs.moment.liveMatch){fits={...page.rainFits};chip="Moment matched";}
 if(id==="pakora-recipe"&&rain&&hour>20){fits.chaileaf=.95;fits.brewhouse=.4;}
 if(id==="hindi-victory"&&momentOn&&evening){fits.fanstore=1;chip="Hindi evening celebration";}
 if(id==="meteor-shower"&&momentOn){if(weather==="Clear"&&hour>19){fits.skygear=1;chip="Clear night";}else if(weather!=="Clear"){fits.skygear=.7;note="Cloudy: viewing unlikely, lower moment score";}}
 if(id==="kids-cricket"&&rain){fits.littlereaders=1;chip="Rain matched";}
 if(id==="stadium-collapse"||id==="new-phone")note="Moment not used: not relevant to this page"+(id==="stadium-collapse"?" · safety-sensitive":"");
 // These are assumed demo fits, independent of the displayed label-confidence estimate.
 const expected=Object.entries(fits).map(([brandId,fit])=>({brandId,fit,bid:enhancedBid(buyerInventory.find(b=>b.id===brandId)?.baseBid??0,fit)})).sort((a,b)=>b.bid-a.bid);
 return {fits,chip,note,expected};
}
export function topicMatch(topics:string[],targets:string[]) {
 const normal=(s:string)=>s.toLowerCase().trim().replace(/[_-]/g," ");
 const expanded=topics.flatMap(topic=>topic.split(/\s*>\s*|\s*\/\s*/)).map(normal),wanted=targets.map(normal);
 if(expanded.some(topic=>wanted.includes(topic)))return 1;
 const related=[["food","grocery","recipes","cooking"],["sports","fitness","cricket","football"],["technology","electronics","phones"],["family","kids","learning"],["science","astronomy","outdoors"],["news","finance","politics"]];
 return related.some(group=>expanded.some(topic=>group.includes(topic))&&wanted.some(topic=>group.includes(topic))) ? 0.5 : 0;
}
