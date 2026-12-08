"use client";

import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { ContactShadows, OrbitControls, RoundedBox, Center, useGLTF } from "@react-three/drei";
import type { OrbitControls as Controls } from "three-stdlib";
import * as THREE from "three";
import type { Product, StoreData } from "@/types";
import { Garment } from "./Garment";
import {cartState} from "./cartState";
import {ShowroomPickup} from "./ShowroomPickup";
import {useShop} from "@/state/useShop";
import { TrolleyRig } from "./TrolleyRig";
import { counterApproach, counterPosition, displayPosition, roomEnd } from "./navigation";
import { shelfImageUrl } from "./textures";

export type CameraView = "room" | "overview";
const HOME = new THREE.Vector3(10, 7.6, 13);
const TARGET = new THREE.Vector3(0, 1, -1);

class AssetBoundary extends Component<{children: ReactNode; fallback: ReactNode}, {failed: boolean}> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

/** Own and dispose each texture. Failed imagery never suspends the entire shop. */
function useImage(url?: string) {
  const [map, setMap] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    if (!url) return;
    let active = true;
    const texture = new THREE.TextureLoader().load(shelfImageUrl(url, 768), () => {
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      if (active) setMap(texture);
    }, undefined, () => {});
    return () => { active = false; texture.dispose(); };
  }, [url]);
  return map;
}

function BottleInk({url,tumbler=false}: {url?: string;tumbler?:boolean}) {
  const [map,setMap]=useState<THREE.CanvasTexture|null>(null);
  useEffect(()=>{
    if(!url)return;
    let active=true;let texture:THREE.CanvasTexture|undefined;
    const image=new Image();image.crossOrigin="anonymous";
    image.onload=()=>{
      if(!active)return;
      const canvas=document.createElement("canvas");canvas.width=256;canvas.height=768;
      const ctx=canvas.getContext("2d")!;
      const crop=tumbler?[.37,.28,.105,.38]:[.415,.585,.115,.305];
      ctx.drawImage(image,image.width*crop[0],image.height*crop[1],image.width*crop[2],image.height*crop[3],0,0,256,768);
      const pixels=ctx.getImageData(0,0,256,768);
      for(let i=0;i<pixels.data.length;i+=4){
        const r=pixels.data[i],g=pixels.data[i+1],b=pixels.data[i+2];
        const ink=tumbler?Math.max(0,Math.min(255,(r-65)*5)):Math.max(0,Math.min(255,(r-75)*3,(r-g-12)*15,(g-b-7)*15));
        pixels.data[i]=tumbler?212:188;pixels.data[i+1]=tumbler?207:151;pixels.data[i+2]=tumbler?198:105;pixels.data[i+3]=ink;
      }
      ctx.putImageData(pixels,0,0);
      texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=16;texture.generateMipmaps=false;texture.minFilter=THREE.LinearFilter;setMap(texture);
    };
    image.src=shelfImageUrl(url,1100);
    return()=>{active=false;image.onload=null;texture?.dispose();};
  },[url,tumbler]);
  const geometry=useMemo(()=>{
    if(tumbler){
      const g=new THREE.CylinderGeometry(.275,.275,.31,32,1,true,-.30,.60);
      g.translate(0,.105,0);return g;
    }
    const radius=tumbler?.25:.19;
    const g=new THREE.PlaneGeometry(.115,.38,12,32),p=g.getAttribute("position");
    for(let i=0;i<p.count;i++){const x=p.getX(i);p.setZ(i,Math.sqrt(radius*radius-x*x)+(tumbler?.024:.003));}
    g.translate(0,-.12,0);g.computeVertexNormals();return g;
  },[tumbler]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);
  return map?<mesh geometry={geometry}><meshBasicMaterial map={map} transparent alphaTest={.04} depthWrite={false}/></mesh>:null;
}

function Word({text, position, size = 1, color = "#23382d"}: {text: string; position: [number, number, number]; size?: number; color?: string}) {
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas"); canvas.width = 2048; canvas.height = 256;
    const context = canvas.getContext("2d")!;
    context.fillStyle = color; context.textAlign = "center"; context.textBaseline = "middle";
    context.font = "600 150px Helvetica, Arial, sans-serif";
    context.fillText(text, 1024, 136, 1950);
    const map = new THREE.CanvasTexture(canvas); map.colorSpace = THREE.SRGBColorSpace;
    return map;
  }, [text, color]);
  useEffect(() => () => texture.dispose(), [texture]);
  return <mesh position={position}><planeGeometry args={[size * 8, size]} /><meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} /></mesh>;
}

function WallLogo({url, position}: {url: string; position: [number, number, number]}) {
  const map = useImage(url);
  const ratio = map?.image ? (map.image as HTMLImageElement).width / (map.image as HTMLImageElement).height : 3.26;
  return map?<mesh position={position}><planeGeometry args={[3.9,3.9/ratio]}/><meshBasicMaterial map={map} transparent alphaTest={.03} depthWrite={false} toneMapped={false}/></mesh>:null;
}

function Model({url}: {url: string}) {
  const {scene} = useGLTF(url);
  const object = useMemo(() => {
    const clone = scene.clone(true);
    const box = new THREE.Box3().setFromObject(clone);
    const size = box.getSize(new THREE.Vector3());
    clone.scale.setScalar(1.5 / Math.max(size.x, size.y, size.z, 0.01));
    clone.traverse(o => { o.castShadow = true; o.receiveShadow = true; });
    return clone;
  }, [scene]);
  return <Center top><primitive object={object} /></Center>;
}
const bottleProfile=[[-.0,-.375],[.15,-.375],[.19,-.35],[.19,-.18],[.18,-.06],[.18,.08],[.165,.19],[.145,.24],[.15,.31]].map(([radius,height])=>new THREE.Vector2(radius,height));
const tumblerProfile=[[0,-.33],[.17,-.33],[.18,-.30],[.18,-.19],[.21,-.14],[.25,-.09],[.25,.27]].map(([radius,height])=>new THREE.Vector2(radius,height));

export function ProductObject({product}: {product: Product}) {
  if(product.modelUrl) return <AssetBoundary fallback={<ProductObject product={{...product,modelUrl:undefined}}/>}><Suspense fallback={null}><Model url={product.modelUrl}/></Suspense></AssetBoundary>;
  if(product.form === "hanging" || (!product.form && /\b(?:shirt|tee|streetwear)\b/i.test(product.title))) return <Garment product={product}/>;
  if(product.form==="bottle") return <group>
    <mesh castShadow receiveShadow><latheGeometry args={[bottleProfile,48]}/><meshPhysicalMaterial color="#252626" metalness={.12} roughness={.43} clearcoat={.35} clearcoatRoughness={.24}/></mesh>
    <BottleInk url={product.image}/>
    <mesh position={[0,.355,0]} castShadow><cylinderGeometry args={[.15,.15,.13,48]}/><meshStandardMaterial color="#101213" roughness={.48}/></mesh>
    {[-1,1].map(side=><mesh key={side} position={[side*.115,.49,0]} rotation={[0,0,side*.20]} castShadow><cylinderGeometry args={[.026,.026,.20,16]}/><meshStandardMaterial color="#101213" roughness={.48}/></mesh>)}
    <mesh position={[0,.585,0]} castShadow><boxGeometry args={[.27,.05,.07]}/><meshStandardMaterial color="#101213" roughness={.48}/></mesh>
  </group>;
  const cylindrical=["bottle","jar","can","tin"].includes(product.form??"");
  const tumbler=product.form==="jar"&&/tumbler/i.test(product.title);
  if(tumbler) return <group>
    <mesh castShadow receiveShadow><latheGeometry args={[tumblerProfile,48]}/><meshPhysicalMaterial color="#282a2a" metalness={.12} roughness={.5} clearcoat={.2}/></mesh>
    <BottleInk url={product.image} tumbler/>
    <mesh position={[0,.29,0]}><cylinderGeometry args={[.255,.255,.055,48]}/><meshStandardMaterial color="#aeb0ad" metalness={.72} roughness={.27}/></mesh>
    <mesh position={[0,.345,0]}><cylinderGeometry args={[.255,.255,.075,48]}/><meshPhysicalMaterial color="#d9dedb" transparent opacity={.18} metalness={.1} roughness={.12} depthWrite={false}/></mesh>
    <mesh position={[0,.405,0]}><cylinderGeometry args={[.10,.10,.07,32]}/><meshStandardMaterial color="#17191a" roughness={.44}/></mesh>
    {[.17,-.15].map(y=><mesh key={y} position={[.34,y,0]} castShadow><boxGeometry args={[.28,.06,.10]}/><meshStandardMaterial color="#202223" roughness={.52}/></mesh>)}
    <mesh position={[.49,.01,0]} castShadow><boxGeometry args={[.07,.36,.10]}/><meshStandardMaterial color="#202223" roughness={.52}/></mesh>
  </group>;
  return <group>
    <mesh castShadow><cylinderGeometry args={tumbler?[.25,.20,.66,48]:cylindrical?[.20,.20,.75,48]:[.32,.32,.55,4]}/><meshStandardMaterial color={cylindrical?"#17191a":product.labelColor??"#9eaa91"} metalness={cylindrical?.38:0} roughness={.42}/></mesh>
    {cylindrical&&<mesh position={[0,tumbler?.36:.405,0]}><cylinderGeometry args={tumbler?[.27,.27,.065,48]:[.16,.16,.07,40]}/><meshStandardMaterial color="#2b3230" metalness={.25} roughness={.42}/></mesh>}
    {tumbler&&<mesh position={[.31,.04,0]} castShadow><torusGeometry args={[.23,.045,10,36]}/><meshStandardMaterial color="#17191a" metalness={.38} roughness={.42}/></mesh>}
  </group>;
}
function Exhibit({product, index, onSelect}: {product: Product; index: number; onSelect: (p: Product) => void}) {
  const {x,z}=displayPosition(index);
  const hanger=useMemo(()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-.62,2.29,-.06),new THREE.Vector3(-.34,2.40,-.06),new THREE.Vector3(0,2.53,-.06),new THREE.Vector3(.34,2.40,-.06),new THREE.Vector3(.62,2.29,-.06)],false,'catmullrom',.05),40,.017,8,false),[]);
  useEffect(()=>()=>hanger.dispose(),[hanger]);
  const [hovered, setHovered] = useState(false);
  const hanging=product.form === "hanging" || (!product.form && /\b(?:shirt|tee|streetwear)\b/i.test(product.title));
  const picked=useShop(s=>s.picked[product.id]??0);
  return <group position={[x, 0, z]} rotation={[0,x<0?.18:-.18,0]} onClick={e => { e.stopPropagation(); if (e.delta < 6) onSelect(product); }} onPointerOver={e => { e.stopPropagation(); setHovered(true); }} onPointerOut={() => setHovered(false)}>
    <RoundedBox args={[2.45, 0.36, 1.75]} position={[0, .18, 0]} radius={.06} smoothness={3} castShadow receiveShadow><meshStandardMaterial color={hovered ? "#b3c6b0" : "#c5d0c4"} roughness={.75}/></RoundedBox>
    <group position={[0,hanging?1.7:product.form==="bottle"?1.11:1.02,0]} scale={hanging?1.5:2}><ProductObject product={product}/></group>
    {hanging&&<group>
      <mesh geometry={hanger} castShadow><meshStandardMaterial color="#514c40" roughness={.7}/></mesh>
      {[0,1,2].filter(i=>i<Math.max(0,3-picked)).map(i=><RoundedBox key={`fold-${i}`} args={[.53,.06,.38]} position={[.77,.40+i*.063,-.27]} radius={.025} smoothness={2} castShadow><meshStandardMaterial color={product.labelColor??"#9aab97"} roughness={1}/></RoundedBox>)}
      {[-1.12,1.12].map(x=><mesh key={x} position={[x,1.5,-.13]} castShadow><cylinderGeometry args={[.025,.025,2.4,16]}/><meshStandardMaterial color="#768b78" metalness={.6} roughness={.3}/></mesh>)}
      <mesh position={[0,2.7,-.13]} rotation={[0,0,Math.PI/2]} castShadow><cylinderGeometry args={[.026,.026,2.24,16]}/><meshStandardMaterial color="#768b78" metalness={.6} roughness={.3}/></mesh>
      <mesh position={[0,2.58,-.07]}><torusGeometry args={[.07,.009,8,24,Math.PI*1.7]}/><meshStandardMaterial color="#738570" metalness={.6}/></mesh>
    </group>}
    <Word text={product.title} position={[0,.235,.882]} size={.255}/>
    <Word text={new Intl.NumberFormat("en", {style:"currency", currency:product.currency}).format(product.price)} position={[0,.09,.882]} size={.14} color="#40574a"/>
  </group>;
}

function Counter({count,onApproach}: {count:number;onApproach:()=>void}) {
 const pose=counterPosition(count),approach=counterApproach(count);
 const setAtCounter=useShop(s=>s.setAtCounter),near=useRef(false);
 useEffect(()=>()=>setAtCounter(false),[setAtCounter]);
 useFrame(()=>{
  const close=Math.hypot(cartState.position.x-approach.x,cartState.position.z-approach.z)<2.45;
  if(close!==near.current){near.current=close;setAtCounter(close);}
 });
 return <group position={[pose.x,0,pose.z]} onClick={e=>{e.stopPropagation();onApproach();}}>
  <RoundedBox args={[4.25,1.08,1.18]} position={[0,.56,0]} radius={.08} smoothness={3} castShadow receiveShadow><meshStandardMaterial color="#516b59" roughness={.78}/></RoundedBox>
  <RoundedBox args={[4.5,.11,1.42]} position={[0,1.13,.04]} radius={.035} smoothness={2} castShadow><meshStandardMaterial color="#dce5d8" roughness={.65}/></RoundedBox>
  <mesh position={[0,.65,.601]}><planeGeometry args={[3.1,.42]}/><meshBasicMaterial color="#dce5d8"/></mesh>
  <Word text="CHECKOUT" position={[0,.65,.611]} size={.39} color="#263d30"/>
 </group>;
}

function Architecture({store,count}: {store: StoreData;count:number}) {
  const end=roomEnd(count)-1.2, entrance=22, length=entrance-end, center=(entrance+end)/2;
  return <group>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.04,-2]} receiveShadow><planeGeometry args={[200,200]} /><meshStandardMaterial color="#849782" roughness={.93} /></mesh>
    <RoundedBox args={[22,.3,length]} position={[0,-.16,center]} radius={.1} receiveShadow><meshStandardMaterial color="#b4c0b1" roughness={.65} /></RoundedBox>
    <mesh position={[0,2.6,end]} receiveShadow><boxGeometry args={[22,5.5,.25]} /><meshStandardMaterial color="#d6dfd2" roughness={.9} /></mesh>
    <mesh position={[-10.9,2.6,center]} receiveShadow><boxGeometry args={[.25,5.5,length]} /><meshStandardMaterial color="#c4d1c2" roughness={.95} /></mesh>
    {store.branding?.logo?<WallLogo url={store.branding.logo} position={[0,3.25,end+.18]}/>:<Word text={store.name} position={[0,3.25,end+.18]} size={.65}/>}
    {Array.from({length:9}, (_,i) => <group key={i} position={[-10.2+i*2.55,0,0]}>
      <mesh position={[0,5.3,end+4.5]} castShadow><boxGeometry args={[.12,.22,9]} /><meshStandardMaterial color="#60745f" roughness={.7} /></mesh>
      <mesh position={[0,5.14,end+4.5]}><boxGeometry args={[.035,.025,8]} /><meshBasicMaterial color="#e9f4df" /></mesh>
    </group>)}
    {[-9.7,9.7].map(x => <group key={x} position={[x,0,5.8]}>
      <mesh position={[0,.45,0]} castShadow><cylinderGeometry args={[.52,.38,.9,32]} /><meshStandardMaterial color="#536b56" roughness={.8} /></mesh>
      <mesh position={[0,1.25,0]} castShadow><cylinderGeometry args={[.055,.085,1.5,10]} /><meshStandardMaterial color="#5d6247" /></mesh>
      {Array.from({length:7},(_,i) => <mesh key={i} position={[Math.cos(i*2.4)*.38,1.5+i*.16,Math.sin(i*2.4)*.34]} rotation={[.2,i,.4]} scale={[.48,.7,.26]} castShadow><sphereGeometry args={[1,12,10]} /><meshStandardMaterial color={i%2 ? "#4f6e44" : "#69865d"} roughness={1} /></mesh>)}
    </group>)}
  </group>;
}


export function Showroom({store,products,onSelect,selectedId,view,reset,checkoutTrip=0,blocked=false,onFailure}: {store:StoreData; products:Product[]; onSelect:(p:Product)=>void; selectedId?:string; view:CameraView; reset:number; checkoutTrip?:number; blocked?:boolean; onFailure:()=>void}) {
  const [destination,setDestination]=useState<THREE.Vector3|null>(null);
  const selectedIndex=products.findIndex(p=>p.id===selectedId);
  const focus=useMemo(()=>selectedIndex<0?null:displayPosition(selectedIndex),[selectedIndex]);
  const end=roomEnd(products.length);
  useEffect(()=>{if(checkoutTrip>0)setDestination(new THREE.Vector3(0,0,counterApproach(products.length).z));},[checkoutTrip,products.length]);
  return <Canvas shadows dpr={[1,1.5]} camera={{position:[0,3.75,12.5], fov:50, near:.1, far:220}} gl={{antialias:true,powerPreference:"high-performance"}} onCreated={({gl})=>{gl.domElement.addEventListener("webglcontextlost",onFailure,{once:true});}}>
    <color attach="background" args={["#849782"]} />
    <fog attach="fog" args={["#849782",45,115]} />
    <ambientLight intensity={.7} />
    <hemisphereLight args={["#ffffff","#71816b",1.4]} />
    <directionalLight castShadow position={[7,16,7]} intensity={3.1} color="#fff9ed" shadow-mapSize={[2048,2048]} shadow-camera-left={-17} shadow-camera-right={17} shadow-camera-top={17} shadow-camera-bottom={-17} shadow-normalBias={.035} />
    <Architecture store={store} count={products.length} />
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.002,(10+end)/2]} onClick={e=>{if(!blocked&&e.delta<6)setDestination(e.point.clone());}}><planeGeometry args={[21.5,10-end]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    {products.map((p,i)=><Exhibit key={p.id} product={p} index={i} onSelect={onSelect} />)}
    <Counter count={products.length} onApproach={()=>setDestination(new THREE.Vector3(0,0,counterApproach(products.length).z))}/>
    <ShowroomPickup/>
    <ContactShadows position={[0,.01,-5]} scale={34} resolution={512} opacity={.22} blur={2} far={4} frames={1} />
    <TrolleyRig view={view} reset={reset} destination={destination} focus={focus} blocked={blocked} count={products.length}/>
  </Canvas>;
}
