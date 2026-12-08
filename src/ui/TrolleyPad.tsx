"use client";
import {useEffect} from "react";
import {press,release,releaseAll} from "@/three/controls";
export function TrolleyPad(){
 useEffect(()=>{window.addEventListener("pointerup",releaseAll);window.addEventListener("pointercancel",releaseAll);return()=>{window.removeEventListener("pointerup",releaseAll);window.removeEventListener("pointercancel",releaseAll);releaseAll();};},[]);
 return <div className="trolley-pad" aria-label="Trolley controls">{[["w","↑","Drive forward"],["a","←","Drive left"],["s","↓","Drive backward"],["d","→","Drive right"]].map(([key,glyph,label])=><button key={key} className={`drive-${key}`} aria-label={label} onPointerDown={e=>{e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);press(key);}} onPointerUp={()=>release(key)} onPointerCancel={()=>release(key)} onLostPointerCapture={()=>release(key)} onKeyDown={e=>{if(e.key===" "||e.key==="Enter"){e.preventDefault();press(key);}}} onKeyUp={()=>release(key)} onBlur={()=>release(key)}>{glyph}</button>)}</div>;
}
