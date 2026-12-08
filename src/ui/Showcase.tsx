"use client";
import dynamic from "next/dynamic";
import {useEffect,useState} from "react";
import type {StoreData} from "@/types";
import {prepareResizeObserver} from "@/three/resizeObserver";
const Showroom=dynamic(()=>import("@/three/Showroom").then(m=>m.Showroom),{ssr:false});
/** Shown only when WebGL is unavailable, never as a loading state. */
export const SHOWROOM_STILL="/marketing/hero-showroom.webp";
export function Showcase({store}:{store:StoreData}){
  const [ready,setReady]=useState(false),[failed,setFailed]=useState(false);
  useEffect(()=>{let alive=true;prepareResizeObserver().then(()=>{if(alive)setReady(true);});return()=>{alive=false;};},[]);
  // The room is server-rendered as bare ground, not as a picture of itself: a
  // still here paints on every single load and reads as a flash of another site.
  if(failed)return <div className="showcase"><img src={SHOWROOM_STILL} alt="The Aisle showroom, with products on open display"/></div>;
  if(!ready)return <div className="showcase showcase-waiting"/>;
  return <div className="showcase"><Showroom store={store} products={store.collections.flatMap(c=>c.products).slice(0,9)} onSelect={()=>window.location.assign(`/s/${store.handle}`)} view="room" reset={0} onFailure={()=>setFailed(true)}/></div>;
}
