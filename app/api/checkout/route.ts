import {NextRequest} from "next/server";
import {billingReady,stripe} from "@/server/billing";
import {cleanDomain} from "@/server/shopify";
export async function POST(request:NextRequest){
 if(!billingReady())return Response.json({error:"Paid setup is not open yet. Your free preview is ready to explore; no payment has been taken."},{status:503});
 const origin=new URL(process.env.NEXT_PUBLIC_SITE_URL!).origin;
 if(request.headers.get("origin")!==origin)return Response.json({error:"Open checkout from the Aisle website."},{status:403});
 try{
  const raw=await request.text();if(raw.length>2048)return Response.json({error:"Request too large."},{status:413});
  const data=JSON.parse(raw);if(data.owned!==true)return Response.json({error:"Store permission is required."},{status:422});
  const domain=cleanDomain(data.domain);
  const form=new URLSearchParams({mode:"payment","line_items[0][price]":process.env.STRIPE_SETUP_PRICE_ID!,"line_items[0][quantity]":"1",success_url:`${origin}/order?session_id={CHECKOUT_SESSION_ID}`,cancel_url:`${origin}/build`,"metadata[domain]":domain,"metadata[service]":"assisted-launch","payment_intent_data[metadata][domain]":domain,"payment_intent_data[metadata][service]":"assisted-launch",customer_creation:"always"});
  const session=await stripe("checkout/sessions",form);
  return Response.json({url:session.url});
 }catch{return Response.json({error:"Checkout could not be opened. Check the store address and try again."},{status:422});}
}
