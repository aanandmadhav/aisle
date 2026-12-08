import {lookup} from "node:dns/promises";
import https from "node:https";
import {isIP} from "node:net";

export function publicIPv4(address:string):boolean {
 const octets=address.split(".").map(Number);if(octets.length!==4||octets.some(n=>!Number.isInteger(n)||n<0||n>255))return false;
 const [a,b,c]=octets;
 return !(a===0||a===10||a===127||a>=224||(a===100&&b>=64&&b<=127)||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&(b===168||b===0||b===2))||(a===198&&(b===18||b===19||(b===51&&c===100)))||(a===203&&b===0&&c===113));
}
/** Resolve, reject private addresses, then pin the TLS connection to that IP.
 * Each redirect repeats validation. No DNS-rebinding window between check and use.
 */
export async function publicFetch(input:string, maxBytes=5*1024*1024, redirects=0, deadline=Date.now()+12000):Promise<{body:Buffer;type:string;status:number;url:string}> {
 const url=new URL(input);
 if(url.protocol!=="https:"||url.username||url.password||(url.port&&url.port!=="443")||isIP(url.hostname)||!url.hostname.includes(".")||/\.(local|internal|localhost|test|invalid)$/.test(url.hostname))throw new Error("Only public HTTPS hosts are allowed.");
 const addresses=await lookup(url.hostname,{family:4,all:true});
 if(!addresses.length||addresses.some(a=>!publicIPv4(a.address)))throw new Error("Private network addresses are not allowed.");
 const remaining=deadline-Date.now();if(remaining<=0)throw new Error("Storefront timed out.");
 return new Promise((resolve,reject)=>{
  const req=https.request({hostname:addresses[0].address,servername:url.hostname,port:443,path:url.pathname+url.search,method:"GET",agent:false,headers:{Host:url.hostname,Accept:"application/json,text/html,image/*", "User-Agent":"Aisle/2.0 catalogue preview"}},res=>{
   const status=res.statusCode??502;
   if(status>=300&&status<400&&res.headers.location){res.resume();if(redirects>=3){reject(new Error("Too many redirects."));return;}publicFetch(new URL(res.headers.location,url).href,maxBytes,redirects+1,deadline).then(resolve,reject);return;}
   if(Number(res.headers["content-length"]??0)>maxBytes){res.destroy();reject(new Error("Response too large."));return;}
   const chunks:Buffer[]=[];let size=0;
   res.on("data",(chunk:Buffer)=>{size+=chunk.length;if(size>maxBytes){res.destroy();reject(new Error("Response too large."));}else chunks.push(chunk);});
   res.on("end",()=>resolve({body:Buffer.concat(chunks),type:String(res.headers["content-type"]??""),status,url:url.href}));res.on("error",reject);
  });
  const timer=setTimeout(()=>req.destroy(new Error("Storefront timed out.")),remaining);
  req.on("close",()=>clearTimeout(timer));req.on("error",reject);req.end();
 });
}
