export function billingReady(){return process.env.AISLE_PAYMENTS_ENABLED==="true"&&!!process.env.STRIPE_SECRET_KEY&&!!process.env.STRIPE_SETUP_PRICE_ID&&!!process.env.NEXT_PUBLIC_SITE_URL;}
export async function stripe(path:string,form?:URLSearchParams){
 const key=process.env.STRIPE_SECRET_KEY;if(!key)throw new Error("Payments are not configured.");
 const response=await fetch(`https://api.stripe.com/v1/${path}`,{method:form?"POST":"GET",headers:{Authorization:`Bearer ${key}`,...(form?{"Content-Type":"application/x-www-form-urlencoded"}:{})},body:form,cache:"no-store",signal:AbortSignal.timeout(15000)});
 const data=await response.json();if(!response.ok)throw new Error("Secure checkout is temporarily unavailable.");return data;
}
