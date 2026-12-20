import "server-only";
export class InputError extends Error { constructor(message: string,public status=400) {super(message);} }
export async function boundedJson(request: Request, deadline: number): Promise<Record<string,unknown>> {
 if (!request.headers.get("content-type")?.includes("application/json")) throw new InputError("Please send JSON.",415);
 if (Number(request.headers.get("content-length"))>3*1024*1024) throw new InputError("Keep the request under 3 MB.",413);
 const reader=request.body?.getReader(); if(!reader) throw new InputError("Please add content to analyse.");
 let size=0;const chunks:Uint8Array[]=[];
 try { while(true) {
   const remaining=deadline-Date.now();if(remaining<=0)throw new InputError("Request took too long. Please retry.",408);
   let timer:ReturnType<typeof setTimeout>|undefined;
   const part=await Promise.race([reader.read(),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new InputError("Request took too long. Please retry.",408)),remaining);})]).finally(()=>clearTimeout(timer));
   if(part.done)break;size+=part.value.byteLength;if(size>3*1024*1024)throw new InputError("Keep the request under 3 MB.",413);chunks.push(part.value);
 } } finally {void reader.cancel().catch(()=>{});}
 try { const value=JSON.parse(Buffer.concat(chunks).toString("utf8"));if(!value||typeof value!=="object"||Array.isArray(value))throw new Error();return value; }catch{throw new InputError("That JSON could not be read.");}
}
export function textInput(value: unknown,label: string,required=false): string {
 if(value===undefined&&!required)return "";
 if(typeof value!=="string"||value.length>3000||required&&!value.trim())throw new InputError(label+" must be 1–3,000 characters.");
 return value.trim();
}
// Shared process-local quota across both Gemini endpoints. Forwarded IP headers
// must be overwritten by the deployment proxy; production uses a shared limiter.
const globalState=globalThis as typeof globalThis & {contextRateLimits?:Map<string,{count:number;reset:number}>};
const limits=globalState.contextRateLimits??=new Map();
export function limitGemini(request:Request) {
 const now=Date.now();for(const [key,value] of limits)if(value.reset<=now)limits.delete(key);
 const ip=(request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()||request.headers.get("x-real-ip")||"local").slice(0,100);
 const entry=limits.get(ip)??{count:0,reset:now+3600000};
 if(entry.count>=20||!limits.has(ip)&&limits.size>=10000)throw new InputError("AI limit reached (20 requests/hour). Please try again later.",429);
 entry.count++;limits.set(ip,entry);
}
export function errorResponse(error:unknown) {
 const status=error instanceof InputError?error.status:503;
 return Response.json({error:error instanceof InputError?error.message:"Service unavailable. Please retry; your previous result is safe."},{status,headers:{"Cache-Control":"no-store",...(status===429?{"Retry-After":"3600"}:{})}});
}
