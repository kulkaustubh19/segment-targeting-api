import "server-only";
import { inspect } from "node:util";
export type GeminiErrorCode="missing_key"|"unauthenticated"|"rate_limited"|"timeout"|"model_error"|"parse_error";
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
 if(value?.status===401||/UNAUTHENTICATED|API_KEY_INVALID|API key not valid|invalid api.?key/i.test(value?.message??""))return "unauthenticated";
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
 const status=error && typeof error==="object" && "status" in error ? error.status : null;
 console.error("Gemini request failed",{model,status,error:details});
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
     const parts=[{text:prompt},...frames.map(data=>({inlineData:{mimeType:"image/jpeg",data}}))];
     const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{
       method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":key},
       body:JSON.stringify({contents:[{role:"user",parts}],generationConfig:{responseMimeType:"application/json"}}),
       signal:controller.signal,cache:"no-store",redirect:"error"
     });
     const body=await response.text();
     if(!response.ok){
       let message=body;
       try{const provider=JSON.parse(body);if(typeof provider.error?.message==="string")message=provider.error.message;}catch{/* Preserve Google's plain-text error. */}
       throw Object.assign(new Error(message||"Google Gemini request failed"),{status:response.status});
     }
     let parsed:T|null;
     try {
       const payload=JSON.parse(body) as {candidates?:{content?:{parts?:{text?:string}[]}}[]};
       const text=payload.candidates?.[0]?.content?.parts?.map(part=>part.text??"").join("")??"";
       parsed=validate(firstObject(text));if(!parsed)throw new SyntaxError("Invalid model result shape");
     }catch(cause){throw Object.assign(cause instanceof SyntaxError?cause:new SyntaxError("Invalid model result"),{status:response.status});}
     return {data:parsed,source:"gemini" as const,model,fallbackModel:index===1,error:undefined};
   }catch(cause){error=controller.signal.aborted?"timeout":geminiErrorCode(cause);logGeminiError(cause,model);}
   finally{clearTimeout(timer);controller.abort();}
 }
 return {data:fallback(),source:"simulated" as const,model:null,fallbackModel:false,error};
}
