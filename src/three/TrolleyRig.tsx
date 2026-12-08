"use client";
import {useEffect,useMemo,useRef} from "react";
import {useFrame,useThree} from "@react-three/fiber";
import {OrbitControls} from "@react-three/drei";
import type {OrbitControls as Controls} from "three-stdlib";
import * as THREE from "three";
import {cartFrameGeometry,CART} from "./geometry";
import {held,normaliseKey,releaseAll} from "./controls";
import {moveSafely,route,roomEnd,type Point} from "./navigation";
import {cartState} from "./cartState";
import {useShop} from "@/state/useShop";

export function TrolleyRig({view,reset,destination,blocked,count,focus=null,showTrolley=true}:{view:"room"|"overview";reset:number;destination:THREE.Vector3|null;blocked:boolean;count:number;focus?:Point|null;showTrolley?:boolean}){
 const ref=useRef<Controls>(null),cart=useRef<THREE.Group>(null),wheels=useRef<(THREE.Mesh|null)[]>([]);
 const position=useRef(new THREE.Vector3(0,0,7.5)),velocity=useRef(new THREE.Vector3());
 const path=useRef<Point[]>([]),heading=useRef(0),cameraRequest=useRef(true),reduced=useRef(false);
 const camera=useThree(s=>s.camera),size=useThree(s=>s.size);
 const geometry=useMemo(cartFrameGeometry,[]);
 const saved=useRef<{position:THREE.Vector3;target:THREE.Vector3}|null>(null);
 const transition=useRef<{position:THREE.Vector3;target:THREE.Vector3}|null>(null);
 const inspecting=useRef(false);
 const lines=useShop(s=>s.cart);
 const scratch=useMemo(()=>({forward:new THREE.Vector3(),right:new THREE.Vector3(),desired:new THREE.Vector3(),shift:new THREE.Vector3(),target:new THREE.Vector3(),offset:new THREE.Vector3()}),[]);
 useEffect(()=>{
  const perspective=camera as THREE.PerspectiveCamera;
  const aspect=size.width/Math.max(size.height,1);
  perspective.fov=THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(39))/aspect)),48,100);
  perspective.updateProjectionMatrix();
 },[camera,size,focus]);
 useEffect(()=>{
  const controls=ref.current;if(!controls)return;
  if(focus){
   if(!saved.current)saved.current={position:camera.position.clone(),target:controls.target.clone()};
   inspecting.current=true;path.current=[];cameraRequest.current=false;
   const angle=focus.x<0?.18:-.18;
   const fov=(camera as THREE.PerspectiveCamera).fov*Math.PI/180;
   const distance=Math.max(2.5,1.45/Math.tan(fov/2),1.55/(Math.tan(fov/2)*size.width/Math.max(size.height,1)));
   const target=new THREE.Vector3(focus.x,1.64,focus.z);
   transition.current={target,position:target.clone().add(new THREE.Vector3(Math.sin(angle)*distance,.18,Math.cos(angle)*distance))};
  }else if(saved.current){transition.current=saved.current;saved.current=null;inspecting.current=false;}
 },[focus,camera,size.width,size.height]);
 useEffect(()=>{
  reduced.current=matchMedia("(prefers-reduced-motion: reduce)").matches;
  const down=(e:KeyboardEvent)=>{if(blocked||(e.target as HTMLElement)?.closest("input,select,textarea,button,[contenteditable]"))return;const key=normaliseKey(e.key);if(["w","a","s","d"].includes(key)){held.add(key);e.preventDefault();}};
  const up=(e:KeyboardEvent)=>held.delete(normaliseKey(e.key));
  window.addEventListener("keydown",down);window.addEventListener("keyup",up);window.addEventListener("blur",releaseAll);document.addEventListener("visibilitychange",releaseAll);
  return()=>{window.removeEventListener("keydown",down);window.removeEventListener("keyup",up);window.removeEventListener("blur",releaseAll);document.removeEventListener("visibilitychange",releaseAll);releaseAll();};
 },[blocked]);
 useEffect(()=>{position.current.set(0,0,7.5);velocity.current.set(0,0,0);path.current=[];heading.current=0;cameraRequest.current=true;},[reset,count]);
 useEffect(()=>{cameraRequest.current=true;},[view]);
 useEffect(()=>{if(destination)path.current=route(position.current,destination,count);},[destination,count]);
 useEffect(()=>{if(blocked){releaseAll();velocity.current.set(0,0,0);path.current=[];}},[blocked]);
 useFrame((_,raw)=>{
  const c=ref.current;if(!c)return;const dt=Math.min(raw,.04),p=position.current,s=scratch;
  s.desired.set(0,0,0);
  if(!blocked){
   const x=Number(held.has("d"))-Number(held.has("a")),z=Number(held.has("w"))-Number(held.has("s"));
   if(x||z){path.current=[];s.forward.copy(c.target).sub(camera.position);s.forward.y=0;s.forward.normalize();s.right.set(-s.forward.z,0,s.forward.x);s.desired.copy(s.forward).multiplyScalar(z).addScaledVector(s.right,x).normalize().multiplyScalar(2.6);}
   else if(path.current.length){const next=path.current[0];s.desired.set(next.x-p.x,0,next.z-p.z);const distance=s.desired.length();if(distance<.13)path.current.shift();else s.desired.normalize().multiplyScalar(Math.min(2.6,distance*5));}
  }
  velocity.current.lerp(s.desired,1-Math.exp(-dt*(s.desired.lengthSq()?8:15)));
  const next=moveSafely(p,{x:velocity.current.x*dt,z:velocity.current.z*dt},count);
  s.shift.set(next.x-p.x,0,next.z-p.z);p.set(next.x,0,next.z);
  const speed=s.shift.length()/Math.max(dt,.001);
  if(speed>.02){const target=Math.atan2(-s.shift.x,-s.shift.z);heading.current+=Math.atan2(Math.sin(target-heading.current),Math.cos(target-heading.current))*(1-Math.exp(-dt*12));}
  cartState.position.copy(p);cartState.heading=heading.current;cartState.speed=speed;
  if(cart.current){cart.current.position.copy(p);cart.current.rotation.y=heading.current;}
  wheels.current.forEach(w=>{if(w)w.rotation.x+=speed*dt/CART.wheelRadius;});
  if(transition.current){
   const pose=transition.current,alpha=reduced.current?1:1-Math.exp(-dt*7);
   camera.position.lerp(pose.position,alpha);c.target.lerp(pose.target,alpha);
   if(camera.position.distanceTo(pose.position)<.012&&c.target.distanceTo(pose.target)<.012){camera.position.copy(pose.position);c.target.copy(pose.target);transition.current=null;}
  }else if(inspecting.current){
   // Orbit the actual garment in the room; never relocate the trolley.
  }else if(cameraRequest.current){
   const portrait=size.height>size.width;
   s.target.set(view==="overview"?0:p.x,view==="overview"?0:1.15,view==="overview"?(roomEnd(count)+10)/2:p.z);
   s.offset.set(view==="overview"?13:0,view==="overview"?21:2.6,view==="overview"?15:portrait?6.8:5);
   const alpha=reduced.current?1:1-Math.exp(-dt*6);
   camera.position.lerp(s.offset.add(s.target),alpha);c.target.lerp(s.target,alpha);
   if(camera.position.distanceTo(s.offset)<.025)cameraRequest.current=false;
  }else if(view==="room"){
   // Translate camera and target equally: walking does not alter orbit or zoom.
   s.target.set(p.x,1.15,p.z);s.shift.copy(s.target).sub(c.target).multiplyScalar(1-Math.exp(-dt*12));
   camera.position.add(s.shift);c.target.add(s.shift);
  }
  // Room shell collision. Displays are below this shoulder camera, so it does
  // not bounce between shelf-side clamp solutions while turning.
  camera.position.x=THREE.MathUtils.clamp(camera.position.x,-10.3,19);
  camera.position.z=THREE.MathUtils.clamp(camera.position.z,roomEnd(count)-.4,20);
  c.update();
 });
 return <>
  <OrbitControls ref={ref} makeDefault enabled={!blocked||!!focus} enablePan={false} enableDamping dampingFactor={.1} minDistance={focus?1.65:3.2} maxDistance={focus?8:65} minPolarAngle={.2} maxPolarAngle={1.3} onStart={()=>{cameraRequest.current=false;transition.current=null;}}/>
  {showTrolley&&<group ref={cart} scale={1.22}>
   <mesh geometry={geometry} castShadow><meshStandardMaterial color="#aab6ac" metalness={.7} roughness={.27}/></mesh>
   <mesh position={[0,CART.handleY,.45]}><boxGeometry args={[.5,.055,.07]}/><meshStandardMaterial color="#344a37" roughness={.7}/></mesh>
   {[-1,1].flatMap((x,i)=>[-1,1].map((z,j)=><group key={`${i}-${j}`} position={[x*.24,.06,z*.3]} rotation={[0,0,Math.PI/2]}><mesh ref={m=>{wheels.current[i*2+j]=m;}} castShadow><cylinderGeometry args={[.06,.06,.04,18]}/><meshStandardMaterial color="#252c25" roughness={.8}/></mesh></group>))}
   {lines.slice(0,6).map((line,i)=><mesh key={line.product.id+line.variant?.id} position={[(i%2-.5)*.2,.48+Math.floor(i/2)*.08,0]} castShadow><boxGeometry args={[.19,.075,.32]}/><meshStandardMaterial color={line.product.labelColor??"#9baf92"} roughness={1}/></mesh>)}
  </group>}
 </>;
}
