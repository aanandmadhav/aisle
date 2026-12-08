import type {NextRequest} from "next/server";
import {publicFetch} from "@/server/public-fetch";
export async function GET(request:NextRequest){
 const raw=request.nextUrl.searchParams.get("u");if(!raw)return new Response("Missing URL",{status:400});
 try{
  const result=await publicFetch(raw,8*1024*1024);
  if(result.status!==200||!/^image\/(png|jpeg|webp|avif|gif)(;|$)/i.test(result.type))return new Response("Unsupported image",{status:415});
  return new Response(new Uint8Array(result.body),{headers:{"content-type":result.type,"cache-control":"public, max-age=86400","x-content-type-options":"nosniff"}});
 }catch{return new Response("Image unavailable",{status:422});}
}
