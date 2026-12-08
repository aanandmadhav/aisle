"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { StoreData } from "@/types";
import { StoreExperience } from "./StoreExperience";

export function StoreBuilder({initialDomain=""}:{initialDomain?:string}) {
  const [input,setInput]=useState(initialDomain), [phase,setPhase]=useState("idle"), [error,setError]=useState("");
  const [store,setStore]=useState<StoreData|null>(null), [entered,setEntered]=useState(false), [seconds,setSeconds]=useState(0);
  const [owned,setOwned]=useState(false),[paying,setPaying]=useState(false);
  const request=useRef<AbortController|null>(null);
  useEffect(()=>()=>request.current?.abort(),[]);
  useEffect(()=>{if(phase!=="building")return; const start=Date.now();const timer=setInterval(()=>setSeconds((Date.now()-start)/1000),100);return()=>clearInterval(timer);},[phase]);
  async function build(e:React.FormEvent){
    e.preventDefault();request.current?.abort();const controller=new AbortController();request.current=controller;
    setPhase("building");setError("");setStore(null);setSeconds(0);
    try{const response=await fetch(`/api/store?domain=${encodeURIComponent(input)}`,{signal:controller.signal});const result=await response.json();if(!response.ok)throw new Error(result.error??"Could not read this catalogue.");setStore(result.store);setPhase("ready");}
    catch(error){if(controller.signal.aborted)return;setError(error instanceof Error?error.message:"Connection interrupted. Try again.");setPhase("error");}
  }
  async function order(){
    if(!store||!owned)return;setPaying(true);setError("");
    try{const response=await fetch("/api/checkout",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({domain:store.domain,owned})});const result=await response.json();if(!response.ok)throw new Error(result.error);window.location.assign(result.url);}
    catch(e){setError(e instanceof Error?e.message:"Checkout unavailable.");setPaying(false);}
  }
  if(entered&&store)return <><StoreExperience store={store} autoEnter/><button className="return-builder" onClick={()=>setEntered(false)}>Return to your build</button></>;
  return <main className="builder-page"><header className="site-nav"><Link className="aisle-mark" href="/">aisle<span>↗</span></Link><Link href="/demos">Explore the demos</Link></header>
    <div className="builder-layout"><div className="builder-intro"><p>Your catalogue. A new dimension.</p><h1>Let’s make<br/>room for you.</h1><p>Start with your Shopify address. Preview a space built around your products, then commission your finished store.</p><Link href="/s/player-one">Explore Player One ↗</Link></div>
    <section className="builder-workspace"><h2>Start with your store</h2><form onSubmit={build}><label htmlFor="shop-domain">Shopify store address</label><input id="shop-domain" required value={input} onChange={e=>setInput(e.target.value)} placeholder="yourstore.com" inputMode="url" autoCapitalize="off" autoCorrect="off" spellCheck={false}/><button className="solid-button" disabled={phase==="building"}>{phase==="building"?"Reading your catalogue…":"Create a free preview"}</button></form>
    <p className="fineprint">Uses public products, prices and variants. Exact inventory quantities require a merchant-authorised Shopify connection.</p>
    {phase==="building"&&<div className="build-status" role="status"><strong>Reading the public storefront</strong><span>{seconds.toFixed(1)} seconds</span><p>Large catalogues can take a little longer. Your preview will appear when the import completes.</p></div>}
    {error&&<p className="form-error" role="alert">{error}</p>}
    {store&&<div className="build-result"><h3>{store.name}</h3><p>{store.collections.reduce((n,c)=>n+c.products.length,0)} products across {store.collections.length} collections</p><button className="solid-button" onClick={()=>setEntered(true)}>Explore your preview</button><div className="commission"><h3>Make it yours.</h3><p>A reviewed layout, brand styling and selected custom 3D assets. Target turnaround: one business day after we confirm scope and receive your assets.</p><p>Price and scope are shown before payment. Custom replicas are reviewed separately; every product is not automatically modelled.</p><label className="ownership"><input type="checkbox" checked={owned} onChange={e=>setOwned(e.target.checked)}/>I own this store or have permission to commission it.</label><button className="solid-button" disabled={!owned||paying} onClick={order}>{paying?"Opening secure checkout…":"View setup checkout"}</button></div></div>}
    </section></div></main>;
}
