import Link from "next/link";
import {stripe} from "@/server/billing";
export const dynamic="force-dynamic";
export default async function Order({searchParams}:{searchParams:Promise<{session_id?:string}>}){
 const {session_id}=await searchParams;let paid=false;let domain="";
 if(session_id&&/^cs_(test_|live_)?[A-Za-z0-9]+$/.test(session_id)){
  try{const session=await stripe(`checkout/sessions/${encodeURIComponent(session_id)}`);paid=session.payment_status==="paid"&&session.status==="complete"&&session.metadata?.service==="assisted-launch";if(paid)domain=session.metadata.domain;}catch{}
 }
 return <main className="builder-page"><header className="site-nav"><Link className="aisle-mark" href="/">aisle↗</Link></header><div className="builder-layout"><div className="builder-intro"><h1>{paid?"Your space\nis next.":"Check your\npayment status."}</h1></div><section className="builder-workspace"><h2>{paid?"Setup payment confirmed":"Payment not confirmed"}</h2><p>{paid?`Your assisted launch for ${domain} has been paid. The team will review the scope and contact you using your checkout email. The one-business-day target starts after scope and assets are confirmed.`:"We could not verify a completed payment. If you just paid, reload this page shortly or check your Stripe receipt before trying again."}</p><Link className="solid-button" href="/build">Return to the builder</Link></section></div></main>;
}
