import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";
import { InputError } from "./guards";
function publicIP(ip:string) {
 const family=isIP(ip);
 if(family===4) {
   const [a,b,c]=ip.split(".").map(Number);
   return !(a===0||a===10||a===127||a>=224||a===169&&b===254||a===172&&b>=16&&b<=31||a===192&&(b===168||b===0||b===2)||a===100&&b>=64&&b<=127||a===198&&(b===18||b===19||b===51&&c===100)||a===203&&b===0&&c===113);
 }
 // Only global unicast IPv6. Deny transition, mapped and special-purpose blocks.
 if(family===6) return /^[23]/i.test(ip) && !/^2001:|^2002:|^3fff:/i.test(ip);
 return false;
}
function checkedURL(raw:string) {
 let url:URL;try{url=new URL(raw);}catch{throw new InputError("Enter a complete public http or https link.");}
 const host=url.hostname.replace(/^\[|\]$/g,"").toLowerCase();
 if(!["http:","https:"].includes(url.protocol)||url.username||url.password||url.port&&url.port!==(url.protocol==="https:"?"443":"80")||host==="localhost"||!host.includes(".")&&!isIP(host)||/\.(localhost|local|internal|lan|home|test|invalid|example)$/.test(host)||isIP(host)&&!publicIP(host))throw new InputError("Use a public website on its standard http/https port.");
 url.hash="";return url;
}
async function addresses(host:string,deadline:number) {
 let timer:ReturnType<typeof setTimeout>|undefined;
 try {
   const result=isIP(host)?[{address:host,family:isIP(host)}]:await Promise.race([lookup(host,{all:true,verbatim:true}),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error("DNS timeout")),Math.max(1,deadline-Date.now()));})]);
   if(!result.length||result.some(item=>!publicIP(item.address)))throw new InputError("That link resolves to a private or internal address.");
   return result[0];
 }finally{clearTimeout(timer);}
}
async function fetchOnce(url:URL,deadline:number) {
 const host=url.hostname.replace(/^\[|\]$/g,"");const address=await addresses(host,deadline);
 if(Date.now()>=deadline)throw new Error("Fetch timeout");
 return new Promise<{status:number;location?:string;html:string}>((resolve,reject)=>{
   const send=url.protocol==="https:"?httpsRequest:httpRequest;
   const req=send({protocol:url.protocol,hostname:address.address,port:url.protocol==="https:"?443:80,path:url.pathname+url.search,method:"GET",agent:false,...(url.protocol==="https:"?{servername:isIP(host)?undefined:host}:{}),headers:{Host:url.host,"User-Agent":"Mozilla/5.0 (compatible; ContextualMomentsPreview/1.0)",Accept:"text/html,application/xhtml+xml","Accept-Encoding":"identity"}},res=>{
     const status=res.statusCode??500;
     if([301,302,303,307,308].includes(status)){res.destroy();resolve({status,location:res.headers.location,html:""});return;}
     if(!/text\/html|application\/xhtml\+xml/i.test(String(res.headers["content-type"]))||res.headers["content-encoding"]&&!/^identity$/i.test(res.headers["content-encoding"])||Number(res.headers["content-length"])>1024*1024){res.destroy();reject(new Error("Unsupported or oversized page"));return;}
     let bytes=0;const chunks:Buffer[]=[];
     res.on("data",(chunk:Buffer)=>{bytes+=chunk.length;if(bytes>1024*1024){res.destroy();reject(new Error("Page exceeds 1 MB"));}else chunks.push(chunk);});
     res.on("end",()=>resolve({status,html:Buffer.concat(chunks).toString("utf8")}));res.on("error",reject);
   });
   const timer=setTimeout(()=>req.destroy(new Error("Page fetch timed out")),Math.max(1,deadline-Date.now()));req.on("close",()=>clearTimeout(timer));req.on("error",reject);req.end();
 });
}
function plain(html:string) {return html.replace(/<[^>]*>/g," ").replace(/&nbsp;/gi," ").replace(/&amp;/gi,"&").replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'").replace(/&lt;/gi,"<").replace(/&gt;/gi,">").replace(/\s+/g," ").trim();}
function meta(html:string,key:string) {
 for(const tag of html.match(/<meta\b[^>]*>/gi)??[]) {
   const attrs:Record<string,string>={};for(const match of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))attrs[match[1].toLowerCase()]=match[2]??match[3]??match[4];
   if((attrs.property??attrs.name)?.toLowerCase()===key)return plain(attrs.content??"").slice(0,300);
 }return "";
}
export async function fetchPage(raw:string,deadline:number) {
 let url=checkedURL(raw);const original=url.href;
 const fetchDeadline=Math.min(deadline,Date.now()+5000);let ogTitle="",pageLanguage:string|undefined;
 try {
  for(let redirects=0;redirects<=2;redirects++) {
   const response=await fetchOnce(url,fetchDeadline);
   if([301,302,303,307,308].includes(response.status)) {if(redirects===2||!response.location)throw new Error("Too many redirects");url=checkedURL(new URL(response.location,url).href);continue;}
   const html=response.html;pageLanguage=html.match(/<html\b[^>]*\blang=["']([a-zA-Z-]{2,20})["']/i)?.[1];ogTitle=meta(html,"og:title");
   const withoutNoise=html.replace(/<(script|style|nav|noscript|header|footer)\b[^>]*>[\s\S]*?<\/\1\s*>/gi," ");
   const main=withoutNoise.match(/<(?:main|article)\b[^>]*>([\s\S]*?)<\/(?:main|article)>/i)?.[1]??withoutNoise;
   const paragraphs=(main.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi)??[]).map(plain).filter(p=>p.length>25).join(" ");
   const blocked=response.status<200||response.status>=300||/"isAccessibleForFree"\s*:\s*(?:false|"false")/i.test(html)||/captcha|access denied|enable javascript|subscribe to (?:read|continue)|sign in to continue/i.test(plain(main))||paragraphs.length<80;
   if(blocked)return {pageLanguage,url:original,title:ogTitle||new URL(original).hostname,text:[new URL(original).hostname,new URL(original).pathname.replace(/[-_/]/g," "),ogTitle].join(" ").slice(0,3000),fetchStatus:"blocked" as const};
   const title=ogTitle||plain(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]??"");
   const h1=plain(main.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]??"");
   return {url:original,title:title||new URL(original).hostname,text:[title,meta(html,"og:description"),h1,paragraphs].filter(Boolean).join("\n").slice(0,3000),fetchStatus:"fetched" as const};
  }
 }catch(error){if(error instanceof InputError)throw error;}
 return {url:original,title:ogTitle||new URL(original).hostname,text:[new URL(original).hostname,new URL(original).pathname.replace(/[-_/]/g," "),ogTitle].join(" ").slice(0,3000),fetchStatus:"blocked" as const};
}
