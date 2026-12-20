import "server-only";
import { inspect } from "node:util";
import { GoogleGenAI, type Part } from "@google/genai";
export type GeminiErrorCode="missing_key"|"rate_limited"|"timeout"|"model_error"|"parse_error";
function firstObject(text:string):unknown {
 const clean=text.replace(/```(?:json)?/gi,"").trim(),start=clean.indexOf("{");
 if(start<0)throw new SyntaxError("No JSON object in model response");
 let depth=0,quoted=false,escaped=false;
 for(let i=start;i<clean.length;i++) {
  const char=clean[i];
  if(quoted){if(escaped)escaped=false;else if(char==="\\")escaped=true;else if(char==='"')quoted=false;continue;}
  if(char==='"')quoted=true;
  else if(char==="{")depth++;
  else if(char==="}"&&--depth===0)return JSON.parse(clean.slice(start,i+1));
 }
 throw new SyntaxError("Incomplete JSON object in model response");
}
export function geminiErrorCode(error:unknown):GeminiErrorCode {
 if(error instanceof SyntaxError)return "parse_error";
 const value=error as {status?:number;code?:number|string;name?:string;message?:string}|null;
 if(value?.status===429||value?.code===429||/429|RESOURCE_EXHAUSTED|rate.?limit/i.test(value?.message??""))return "rate_limited";
 if(value?.name==="AbortError"||/timeout|timed out|deadline/i.test(value?.message??""))return "timeout";
 return "model_error";
}
export function logGeminiError(error:unknown,model?:string) {
 // Provider errors may include request URLs/headers. Redact credentials before logging.
 const key=process.env.GEMINI_API_KEY;
 let details=inspect(error,{depth:null});
 if(key)details=details.split(key).join("[REDACTED]");
 details=details.replace(/AIza[\w-]+/g,"[REDACTED]").replace(/([?&]key=)[^&\s'"}]+/gi,"$1[REDACTED]");
 console.error("Gemini request failed",{model,error:details});
}
export async function generateJson<T>(prompt:string,validate:(value:unknown)=>T|null,fallback:()=>T,deadline:number,frames:string[]=[]) {
 const key=process.env.GEMINI_API_KEY;
 if(!key)return {data:fallback(),source:"simulated" as const,model:null,fallbackModel:false,error:"missing_key" as GeminiErrorCode};
 let error:GeminiErrorCode="timeout";
 for(const [index,model] of ["gemini-3.5-flash-lite","gemini-3.1-flash-lite"].entries()) {
   // Reserve half the ten-second request budget for the fallback attempt.
   const remaining=Math.max(1,deadline-Date.now()-80);
   const timeout=index===0?Math.max(1,Math.floor(remaining/2)):remaining;
   const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),timeout);
   try {
     const ai=new GoogleGenAI({apiKey:key,httpOptions:{retryOptions:{attempts:1}}});
     const parts:Part[]=[{text:prompt},...frames.map(data=>({inlineData:{mimeType:"image/jpeg",data}}))];
     const response=await Promise.race([ai.models.generateContent({model,contents:[{role:"user",parts}],config:{responseMimeType:"application/json",abortSignal:controller.signal,httpOptions:{timeout,retryOptions:{attempts:1}}}}),new Promise<never>((_,reject)=>controller.signal.addEventListener("abort",()=>reject(new Error("Timed out")),{once:true}))]);
     const parsed=validate(firstObject(response.text??""));if(!parsed)throw new SyntaxError("Invalid model result shape");
     return {data:parsed,source:"gemini" as const,model,fallbackModel:index===1,error:undefined};
   }catch(cause){error=controller.signal.aborted?"timeout":geminiErrorCode(cause);logGeminiError(cause,model);}
   finally{clearTimeout(timer);controller.abort();}
 }
 return {data:fallback(),source:"simulated" as const,model:null,fallbackModel:false,error};
}
