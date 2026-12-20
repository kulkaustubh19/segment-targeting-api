import "server-only";
import { GoogleGenAI, type Part } from "@google/genai";
export async function generateJson<T>(prompt:string,validate:(value:unknown)=>T|null,fallback:()=>T,deadline:number,frames:string[]=[]) {
 const primary=process.env.GEMINI_MODEL||"gemini-3.5-flash-lite",secondary=process.env.GEMINI_FALLBACK_MODEL||"gemini-3.1-flash-lite";
 const key=process.env.GEMINI_API_KEY;
 if(key)for(const [index,model] of [primary,secondary].entries()) {
   const remaining=deadline-Date.now()-80;if(remaining<150)break;
   const timeout=index===0?Math.max(100,Math.floor(remaining/2)):remaining;
   const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);
   try {
     const ai=new GoogleGenAI({apiKey:key,httpOptions:{retryOptions:{attempts:1}}});
     const parts:Part[]=[{text:prompt},...frames.map(data=>({inlineData:{mimeType:"image/jpeg",data}}))];
     const response=await Promise.race([ai.models.generateContent({model,contents:[{role:"user",parts}],config:{responseMimeType:"application/json",abortSignal:controller.signal,httpOptions:{timeout,retryOptions:{attempts:1}}}}),new Promise<never>((_,reject)=>controller.signal.addEventListener("abort",()=>reject(new Error("Timed out")),{once:true}))]);
     const parsed=validate(JSON.parse(response.text??""));if(!parsed)throw new Error("Invalid model result");
     return {data:parsed,source:"gemini" as const,model,fallbackModel:index===1};
   }catch{/* All provider, timeout, JSON and validation failures try the next model. */}
   finally{clearTimeout(timer);controller.abort();}
 }
 return {data:fallback(),source:"simulated" as const,model:null,fallbackModel:false};
}
