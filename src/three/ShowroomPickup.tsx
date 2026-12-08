"use client";

import {useEffect, useRef} from "react";
import {useFrame} from "@react-three/fiber";
import {RoundedBox} from "@react-three/drei";
import * as THREE from "three";
import {cartState, pickQueue} from "./cartState";
import type {PendingPick} from "./cartState";

const MAX_PICKUPS=4;
type Flight=PendingPick&{time:number;duration:number;vessel:boolean};
const end=new THREE.Vector3(),control=new THREE.Vector3(),point=new THREE.Vector3();

/** A stocked object leaves its own display and drops into the moving trolley. */
export function ShowroomPickup(){
 const groups=useRef<(THREE.Group|null)[]>([]);
 const flights=useRef<(Flight|null)[]>(Array(MAX_PICKUPS).fill(null));
 const reduced=useRef(false);
 useEffect(()=>{reduced.current=matchMedia("(prefers-reduced-motion: reduce)").matches;return()=>{pickQueue.length=0;};},[]);
 useFrame((_,raw)=>{
  const dt=Math.min(raw,.05);
  while(pickQueue.length){
   const slot=flights.current.findIndex(f=>f===null);
   if(slot<0)break;
   const item=pickQueue.shift()!;
   const vessel=item.product.form==="bottle"||item.product.form==="can"||item.product.form==="jar";
   flights.current[slot]={...item,time:-slot*.17,duration:reduced.current ? .45 : 1.35,vessel};
   const group=groups.current[slot];
   if(group){
    group.visible=true;
    group.getObjectByName("folded")!.visible=!vessel;
    group.getObjectByName("vessel")!.visible=vessel;
    group.traverse(child=>{if(child instanceof THREE.Mesh){const material=child.material as THREE.MeshStandardMaterial;material.color.set(item.product.labelColor??"#829780");}});
   }
  }
  flights.current.forEach((flight,i)=>{
   const group=groups.current[i];if(!flight||!group)return;
   flight.time+=dt;
   if(flight.time<0){group.visible=false;return;}
   const t=Math.min(flight.time/flight.duration,1);
   if(t>=1){group.visible=false;flights.current[i]=null;return;}
   end.set((i%2?1:-1)*.12,.63+Math.floor(i/2)*.09,(i%3-1)*.17);
   end.applyAxisAngle(THREE.Object3D.DEFAULT_UP,cartState.heading).add(cartState.position);
   control.copy(flight.from).lerp(end,.5);control.y=Math.max(flight.from.y,end.y)+1.55;
   point.copy(flight.from).multiplyScalar((1-t)*(1-t)).addScaledVector(control,2*(1-t)*t).addScaledVector(end,t*t);
   group.position.copy(point);
   group.rotation.set(t*1.4,t*Math.PI*1.1,t*.65);
   const scale=THREE.MathUtils.lerp(1,.58,t)*(1+.13*Math.sin(Math.PI*t));
   group.scale.setScalar(scale);
  });
 });
 return <group>{Array.from({length:MAX_PICKUPS},(_,i)=><group key={i} ref={g=>{groups.current[i]=g;}} visible={false}>
  <RoundedBox name="folded" args={[.53,.065,.38]} radius={.025} smoothness={2} castShadow><meshStandardMaterial roughness={.93}/></RoundedBox>
  <mesh name="vessel" castShadow><cylinderGeometry args={[.16,.16,.45,20]}/><meshStandardMaterial metalness={.18} roughness={.5}/></mesh>
 </group>)}</group>;
}
