"use client";

import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import type { Product, ProductVariant, StoreData } from "@/types";
import { cartCount, cartSubtotal, checkoutUrl, formatMoney, lineKey, useShop } from "@/state/useShop";
import { prepareResizeObserver } from "@/three/resizeObserver";
import { shelfImageUrl } from "@/three/textures";
import {queueShowroomPick} from "@/three/cartState";
import { TrolleyPad } from "./TrolleyPad";
import type { CameraView } from "@/three/Showroom";


const Showroom=dynamic(()=>import("@/three/Showroom").then(m=>m.Showroom),{ssr:false,loading:()=> <div className="scene-loading" role="status">Opening the showroom…</div>});
class SceneBoundary extends Component<{children:ReactNode; onFailure:()=>void}, {failed:boolean}> {
  state={failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(){this.props.onFailure();}
  render(){return this.state.failed ? null : this.props.children;}
}

function Icon({kind}:{kind:"bag"|"search"|"room"|"overview"|"close"}) {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {kind==="bag" ? <><path d="M5 8h14l1 13H4L5 8Z"/><path d="M9 9V6a3 3 0 0 1 6 0v3"/></> : kind==="search" ? <><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></> : kind==="close" ? <path d="m6 6 12 12M18 6 6 18"/> : kind==="room" ? <><path d="m3 7 9-4 9 4v13H3V7ZM12 3v17M3 7l9 4 9-4"/></> : <><path d="m3 9 9-5 9 5-9 5-9-5Zm0 5 9 5 9-5"/></>}
  </svg>;
}

export function StoreExperience({store,autoEnter=false,embedded=false}:{store:StoreData; autoEnter?:boolean; embedded?:boolean}) {
  const [ready,setReady]=useState(false);
  const [failed,setFailed]=useState(false);
  const [query,setQuery]=useState("");
  const [catalogue,setCatalogue]=useState(false);
  const [view,setView]=useState<CameraView>("room");
  const [reset,setReset]=useState(0);
  const [checkoutTrip,setCheckoutTrip]=useState(0);
  const [help,setHelp]=useState(false);
  const [notice,setNotice]=useState("");
  const selected=useShop(s=>s.selected), select=useShop(s=>s.select);
  const cart=useShop(s=>s.cart), cartOpen=useShop(s=>s.cartOpen), setCartOpen=useShop(s=>s.setCartOpen);
  const atCounter=useShop(s=>s.atCounter),picked=useShop(s=>s.picked),recordPickup=useShop(s=>s.recordPickup);
  const products=useMemo(()=>Array.from(new Map(store.collections.flatMap(c=>c.products).map(p=>[p.id,p])).values()),[store]);
  const filtered=products.filter(p=>p.title.toLowerCase().includes(query.toLowerCase()));
  const visible=products;
  const dialog=useRef<HTMLDialogElement>(null);
  const lastFocus=useRef<HTMLElement|null>(null);
  useEffect(()=>{
    useShop.setState({cart:[],selected:null,focusPose:null,cartOpen:false,hovered:null,hasMoved:false,hasLooked:false,atCounter:false,picked:{}});
    let alive=true;
    prepareResizeObserver().then(()=>{if(alive)setReady(true);}).catch(()=>{if(alive)setFailed(true);});
    return ()=>{alive=false; useShop.setState({cart:[],selected:null,cartOpen:false});};
  },[store.domain]);
  useEffect(()=>{
    const el=dialog.current;
    if(selected||cartOpen){lastFocus.current=document.activeElement as HTMLElement; if(el&&!el.open)el.show();}
    else if(el?.open){el.close();lastFocus.current?.focus();}
  },[selected,cartOpen]);
  useEffect(()=>{const escape=(e:KeyboardEvent)=>{if(e.key==="Escape"){select(null);setCartOpen(false);}};window.addEventListener("keydown",escape);return()=>window.removeEventListener("keydown",escape);},[select,setCartOpen]);
  useEffect(()=>{if(!notice)return; const id=setTimeout(()=>setNotice(""),3000);return()=>clearTimeout(id);},[notice]);
  const openProduct=(p:Product)=>{setCatalogue(false);setCartOpen(false);select(p);};
  const close=()=>{select(null);setCartOpen(false);};
  const goToCounter=()=>{close();setCatalogue(false);setCheckoutTrip(n=>n+1);};
  const addFromDisplay=(product:Product,qty:number)=>{
    const index=products.findIndex(p=>p.id===product.id);
    if(index>=0&&!failed){queueShowroomPick(product,index,qty,picked[product.id]??0);recordPickup(product,qty);}
    setNotice("Picked up for your trolley");select(null);
  };
  const failure=()=>{setFailed(true);setCatalogue(true);};
  return <main className={`experience ${selected||cartOpen ? "has-panel" : ""} ${embedded ? "experience-embedded" : ""}`}>
    <div className="showroom-scene" aria-label="Interactive 3D showroom">
      {ready&&!failed&&<SceneBoundary onFailure={failure}><Showroom store={store} products={visible} onSelect={openProduct} selectedId={selected?.id} view={view} reset={reset} checkoutTrip={checkoutTrip} blocked={!!selected||cartOpen||catalogue} onFailure={failure}/></SceneBoundary>}
      {!ready&&!failed&&<div className="scene-loading" role="status">Opening the showroom…</div>}
    </div>
    <div className="room-hud">
      <Link href="/" aria-label="Leave showroom" className="room-brand">{store.name}</Link>
      <button aria-label={`Shopping bag, ${cartCount(cart)} items`} className="room-bag" onClick={()=>{setCatalogue(false);select(null);setCartOpen(true);}}><Icon kind="bag"/><span>{cartCount(cart)}</span></button>
    </div>
    {!catalogue&&!failed&&!selected&&!cartOpen&&<TrolleyPad/>}
    {!selected&&!cartOpen&&<div className="room-actions">
      <button onClick={()=>{setView("room");setCatalogue(false);setReset(n=>n+1);}} disabled={failed} aria-label="Return to entrance">Entrance</button>
      <button onClick={()=>setHelp(!help)} aria-expanded={help}>Controls</button>
    </div>}
    {selected&&<button className="return-to-floor" onClick={close}>← Back to showroom</button>}
    {!selected&&!cartOpen&&!help&&!failed&&!atCounter&&<p className="room-hint">Click a product to look closer · Take your trolley to the counter at the far end</p>}
    {atCounter&&!selected&&!cartOpen&&!catalogue&&!failed&&<div className="counter-conversation" role="status"><p>Hi, would you like to check out?</p>{cart.length?store.demo?<button className="counter-checkout" onClick={()=>setCartOpen(true)}>Preview checkout</button>:<a className="counter-checkout" href={checkoutUrl(store.domain,cart)}>Check out</a>:<span>Your trolley is empty. Take another look around.</span>}</div>}
    {help&&!selected&&!cartOpen&&<div className="room-instructions"><p>Drag to look around. Scroll or pinch to move closer. Use arrow keys or the direction pad to push your trolley.</p><p>Click a product to inspect it in the room. Escape returns you to where you were. Pick an item, then take your trolley to the counter at the far end.</p><button onClick={()=>{setHelp(false);setCatalogue(true);}}>Accessible product list</button><button onClick={()=>setHelp(false)}>Got it</button></div>}
    {catalogue&&<section className="catalogue-panel" aria-label="Product catalogue">
      <div className="catalogue-top"><h2>Find your thing.</h2><button onClick={()=>setCatalogue(false)} disabled={failed}>Back to room</button></div>
      {failed&&<p role="status">3D is unavailable on this device. You can shop the complete catalogue below.</p>}
      <label className="search-field"><Icon kind="search"/><input aria-label="Search products" placeholder="Search the collection" value={query} onChange={e=>setQuery(e.target.value)}/></label>
      <div className="product-grid">{filtered.map(p=><button className="catalogue-product" key={p.id} onClick={()=>openProduct(p)}>{p.image?<img src={shelfImageUrl(p.image,500)} alt={p.title} loading="lazy"/>:<div className="no-photo">Photo unavailable</div>}<strong>{p.title}</strong><span>{formatMoney(p.price,p.currency)} {p.available===false&&" · Sold out"}</span></button>)}</div>
      {!filtered.length&&<p>No products match. Try another name or collection.</p>}
    </section>}
    {notice&&<div className="shop-toast" role="status">{notice}</div>}
    <dialog ref={dialog} className="shop-dialog" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===e.currentTarget)close();}} aria-label={selected?selected.title:"Shopping bag"}>
      <div className="dialog-heading"><span>{selected?"A closer look":"Your shopping bag"}</span><button onClick={close} aria-label="Close panel"><Icon kind="close"/></button></div>
      {selected?<ProductDetails key={selected.id} product={selected} onAdd={qty=>addFromDisplay(selected,qty)}/>:<Basket store={store} onClose={close} onGoCounter={goToCounter} directCheckout={failed||catalogue||atCounter}/>}
    </dialog>
  </main>;
}

function ProductDetails({product,onAdd}:{product:Product;onAdd:(qty:number)=>void}) {
  const variants=product.variants??[];
  const [variant,setVariant]=useState<ProductVariant|undefined>(variants.find(v=>v.available)??variants[0]);
  const [qty,setQty]=useState(1);
  const add=useShop(s=>s.add);
  const available=product.available!==false&&(!variants.length||variant?.available===true);
  return <div className="product-detail">
    <div className="product-visual original-product-photo">{product.image?<img className="detail-photo" src={shelfImageUrl(product.image,1100)} alt={product.title}/>:<p>Product photo unavailable.</p>}</div>
    <div className="detail-copy"><span>{product.collection}</span><h2>{product.title}</h2><strong className="product-price">{formatMoney(variant?.price??product.price,product.currency)}</strong>
      {(variants.length>1||(variants.length===1&&variants[0].title!=="Default Title"))&&<label className="variant-label">Option<select value={variant?.id} onChange={e=>setVariant(variants.find(v=>v.id===e.target.value))}>{variants.map(v=><option value={v.id} key={v.id} disabled={!v.available}>{v.title}{!v.available?" · Sold out":""}</option>)}</select></label>}
      <details className="product-description"><summary>Product details</summary><p>{product.description}</p></details>
      <div className="add-row"><label>Qty<select aria-label="Quantity" value={qty} onChange={e=>setQty(Number(e.target.value))}>{Array.from({length:10},(_,i)=><option key={i} value={i+1}>{i+1}</option>)}</select></label><button className="solid-button" disabled={!available} onClick={()=>{add(product,qty,variant);onAdd(qty);}}>{available?"Pick up item":"Sold out"}</button></div>
      <p className="fineprint">{product.modelUrl?"3D asset provided for this product.":`Original product photo. The showroom ${product.form==="hanging"?"garment":"object"} is a visual approximation.`}</p>
    </div>
  </div>;
}

function Basket({store,onClose,onGoCounter,directCheckout}:{store:StoreData;onClose:()=>void;onGoCounter:()=>void;directCheckout:boolean}) {
  const cart=useShop(s=>s.cart), setQty=useShop(s=>s.setQty);
  const [demo,setDemo]=useState(false);
  return <div className="basket-content">{!cart.length?<><h2>A little room for discovery.</h2><p>Your bag is empty.</p><button className="solid-button" onClick={onClose}>Keep exploring</button></>:<>
    <ul className="bag-lines">{cart.map(line=><li key={lineKey(line)}>{line.product.image&&<img src={shelfImageUrl(line.product.image,160)} alt=""/>}<div><strong>{line.product.title}</strong><span>{line.variant?.title}</span><label>Quantity <select aria-label={`Quantity for ${line.product.title}`} value={line.qty} onChange={e=>setQty(lineKey(line),Number(e.target.value))}>{Array.from({length:Math.max(10,line.qty)+1},(_,i)=><option key={i} value={i}>{i===0?"Remove":i}</option>)}</select></label></div><strong>{formatMoney((line.variant?.price??line.product.price)*line.qty,line.product.currency)}</strong></li>)}</ul>
    <div className="basket-total"><span>Subtotal</span><strong>{formatMoney(cartSubtotal(cart),cart[0].product.currency)}</strong></div>
    {directCheckout?store.demo?<button className="solid-button" onClick={()=>setDemo(true)}>Preview checkout</button>:<a className="solid-button" href={checkoutUrl(store.domain,cart)}>Check out</a>:<button className="solid-button" onClick={onGoCounter}>Take trolley to counter</button>}
    {demo&&<p role="status">This sample store cannot take payment. A connected store sends these selected variants to its Shopify checkout.</p>}
    <p className="fineprint">Shipping, taxes, final price and stock are confirmed by Shopify.</p>
  </>}</div>;
}
