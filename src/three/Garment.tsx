"use client";
import {useEffect,useMemo,useState} from "react";
import * as THREE from "three";
import {mergeVertices} from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type {Product} from "@/types";
import {shelfImageUrl} from "./textures";

// Connected front/back cloth panels. The sleeve belongs to the same pattern as
// the body, avoiding intersecting tubes and the old raglan-like shoulder bulges.
function pattern(oversized:boolean,active:boolean){
 const w=oversized?1:active?.78:.87, sleeve=oversized?.76:active?.58:.65;
 const s=new THREE.Shape();s.moveTo(.13,.52);
 s.quadraticCurveTo(.28,.50,.40*w,.455);
 s.quadraticCurveTo(.51,.39,sleeve,.13);
 s.lineTo(sleeve-.11,-.085);s.quadraticCurveTo(.47,-.015,.385*w,.105);
 s.quadraticCurveTo(.365*w,-.25,.40*w,-.64);
 s.quadraticCurveTo(0,-.675,-.40*w,-.64);
 s.quadraticCurveTo(-.365*w,-.25,-.385*w,.105);
 s.quadraticCurveTo(-.47,-.015,-sleeve+.11,-.085);s.lineTo(-sleeve,.13);
 s.quadraticCurveTo(-.51,.39,-.40*w,.455);
 s.quadraticCurveTo(-.28,.50,-.13,.52);
 s.quadraticCurveTo(-.12,.365,0,.355);s.quadraticCurveTo(.12,.365,.13,.52);
 return s;
}
function depth(x:number,y:number){
 const body=1-THREE.MathUtils.smoothstep(Math.abs(x),.30,.48);
 const fall=1-THREE.MathUtils.smoothstep(y,-.6,.45);
 return .065+body*.070+Math.sin(x*35+y*3)*.012*fall+Math.sin(x*19-y*5)*.008*fall;
}
function panel(shape:THREE.Shape,side:number){
 const flat=new THREE.ShapeGeometry(shape,16),points:number[]=[];
 const pos=flat.getAttribute('position'),indices=flat.index!;
 const vertex=(i:number)=>new THREE.Vector2(pos.getX(i),pos.getY(i));
 const tri=(a:THREE.Vector2,b:THREE.Vector2,c:THREE.Vector2,n:number)=>{
  if(n){const ab=a.clone().lerp(b,.5),bc=b.clone().lerp(c,.5),ca=c.clone().lerp(a,.5);tri(a,ab,ca,n-1);tri(ab,b,bc,n-1);tri(ca,bc,c,n-1);tri(ab,bc,ca,n-1);return;}
  for(const p of side>0?[a,b,c]:[c,b,a])points.push(p.x,p.y,side*depth(p.x,p.y));
 };
 for(let i=0;i<indices.count;i+=3)tri(vertex(indices.getX(i)),vertex(indices.getX(i+1)),vertex(indices.getX(i+2)),3);
 flat.dispose();const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));const merged=mergeVertices(g);g.dispose();merged.computeVertexNormals();return merged;
}
function edgeGeometry(shape:THREE.Shape){
 const outline=shape.getPoints(48),positions:number[]=[],indices:number[]=[];
 for(const p of outline)positions.push(p.x,p.y,depth(p.x,p.y),p.x,p.y,-depth(p.x,p.y));
 for(let i=0;i<outline.length-1;i++){
  const a=outline[i],b=outline[i+1];
  // Open hem, neck and cuffs: these are fabric openings, not solid plugs.
  if((a.y<-.60&&b.y<-.60)||(Math.abs(a.x)<.135&&Math.abs(b.x)<.135)||(Math.abs(a.x)>.59&&Math.abs(b.x)>.59))continue;
  const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
type Print={crop:[number,number,number,number];width:number;height:number;x?:number;y:number;mode:'light'|'dark'|'blue'|'solid';threshold?:number;feather?:number};
// Reviewed against the original SKU photos. These are source pixels, not
// invented logos. A photograph cannot establish unseen back artwork or fit.
const prints:Record<string,Print>={
 'grey-streetwear':{crop:[.345,.403,.28,.162],width:.43,height:.37,y:.065,mode:'light',threshold:175},
 'wheat-streetwear-1':{crop:[.41,.375,.13,.038],width:.15,height:.05,y:.27,mode:'dark',threshold:112},
 'wheat-streetwear':{crop:[.445,.408,.228,.09],width:.40,height:.24,y:.13,mode:'blue'},
 'black-streetwear':{crop:[.44,.39,.13,.04],width:.16,height:.055,y:.265,mode:'light',threshold:145},
 'black-regular-fit-copy-1':{crop:[.415,.402,.225,.09],width:.40,height:.24,y:.13,mode:'solid'},
 'light-blue-regular-fit':{crop:[.265,.43,.27,.07],width:.17,height:.058,y:.245,mode:'light',threshold:190},
 'white-regular-fit':{crop:[.59,.375,.075,.085],width:.087,height:.15,x:.20,y:.20,mode:'dark',threshold:130},
 'dark-grey-regular-fit-copy-1':{crop:[.435,.287,.07,.03],width:.10,height:.04,x:.18,y:.23,mode:'dark',threshold:105},
 // Flat product shots provide usable full torso artwork, including all-over prints.
 'black-active-fit-m-copy':{crop:[.331,.24,.338,.614],width:.62,height:.95,y:-.155,mode:'solid',feather:.055},
 'blue-active-fit-copy':{crop:[.341,.39,.318,.45],width:.62,height:.75,y:-.265,mode:'solid',feather:.08},
 'black-active-fit-f-copy':{crop:[.343,.38,.318,.46],width:.62,height:.75,y:-.265,mode:'solid',feather:.07},
 'pink-active-fit-copy':{crop:[.31,.245,.37,.62],width:.62,height:.95,y:-.155,mode:'light',threshold:165},
 // The pink source has lettering at the lower right. Extract the ink instead
 // of projecting its photographed torso as a visible rectangle.
 'blue-heavy-t-shirt':{crop:[.54,.59,.18,.29],width:.23,height:.43,x:.19,y:-.32,mode:'light',threshold:195},
};
const pinkChestLogo:Print={crop:[.45,.30,.09,.05],width:.12,height:.065,y:.265,mode:'light',threshold:195};
const activeChestLogo:Print={crop:[.42,.25,.16,.15],width:.18,height:.15,y:.20,mode:'light',threshold:155};
function Artwork({product,spec}:{product:Product;spec:Print}){
 const [map,setMap]=useState<THREE.CanvasTexture|null>(null);
 useEffect(()=>{
  if(!product.image)return;let active=true;let texture:THREE.CanvasTexture|undefined;
  const image=new Image();image.crossOrigin='anonymous';image.onload=()=>{
   if(!active)return;
   const canvas=document.createElement('canvas');canvas.width=640;canvas.height=Math.max(64,Math.round(640*spec.height/spec.width));
   const ctx=canvas.getContext('2d')!;const [x,y,w,h]=spec.crop;
   ctx.drawImage(image,image.width*x,image.height*y,image.width*w,image.height*h,0,0,canvas.width,canvas.height);
   const data=ctx.getImageData(0,0,canvas.width,canvas.height);
   for(let i=0;i<data.data.length;i+=4){const r=data.data[i],g=data.data[i+1],b=data.data[i+2],v=(r+g+b)/3;
    let alpha=255;
    if(spec.mode==='light'){alpha=(v-(spec.threshold??175))*6;data.data[i]=data.data[i+1]=data.data[i+2]=235;}
    if(spec.mode==='dark'){alpha=((spec.threshold??110)-v)*6;data.data[i]=data.data[i+1]=data.data[i+2]=22;}
    if(spec.mode==='blue'){alpha=(85-r)*8;data.data[i]=30;data.data[i+1]=74;data.data[i+2]=99;}
    if(spec.feather){
     const px=(i/4)%canvas.width,py=Math.floor(i/4/canvas.width);
     const edge=Math.min(px,canvas.width-1-px,py,canvas.height-1-py);
     alpha*=THREE.MathUtils.smoothstep(edge,0,spec.feather*Math.min(canvas.width,canvas.height));
    }
    data.data[i+3]=Math.max(0,Math.min(255,alpha));
   }
   ctx.putImageData(data,0,0);texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=8;setMap(texture);
  };image.src=shelfImageUrl(product.image,1600);
  return()=>{active=false;image.onload=null;texture?.dispose();};
 },[product.image,spec]);
 const geometry=useMemo(()=>{
  const g=new THREE.PlaneGeometry(spec.width,spec.height,48,64),p=g.getAttribute('position');
  // Keep the print clear of the triangulated cloth surface. A tiny offset
  // caused the final letters of Slate's lower line to disappear at some angles.
  for(let i=0;i<p.count;i++){const x=p.getX(i)+(spec.x??0),y=p.getY(i)+spec.y;p.setXYZ(i,x,y,depth(x,y)+.012);}
  g.computeVertexNormals();return g;
 },[spec]);
 useEffect(()=>()=>geometry.dispose(),[geometry]);
 return map?<mesh geometry={geometry} receiveShadow><meshStandardMaterial map={map} transparent alphaTest={.035} roughness={.96} polygonOffset polygonOffsetFactor={-1}/></mesh>:null;
}
function Stitch({points,color,radius=.002}:{points:THREE.Vector3[];color:string;radius?:number}){
 const g=useMemo(()=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),80,radius,6,false),[points,radius]);
 useEffect(()=>()=>g.dispose(),[g]);return <mesh geometry={g}><meshStandardMaterial color={color} roughness={1}/></mesh>;
}
const colors:Record<string,string>={'grey-streetwear':'#706d75','wheat-streetwear':'#7894a0','black-regular-fit-copy-1':'#ac9792','light-blue-regular-fit':'#8aafc1','black-active-fit-f-copy':'#24283e','blue-heavy-t-shirt':'#d78aa0'};
export function Garment({product}:{product:Product}){
 const oversized=/oversized|streetwear/i.test(product.collection+product.title);
 const active=/active fit/i.test(product.title);
 const shape=useMemo(()=>pattern(oversized,active),[oversized,active]);
 const front=useMemo(()=>panel(shape,1),[shape]),back=useMemo(()=>panel(shape,-1),[shape]),edges=useMemo(()=>edgeGeometry(shape),[shape]);
 const color=colors[product.id]??product.labelColor??'#9aab97';
 const seamColor=new THREE.Color(color).multiplyScalar(.86).getStyle();
 const collar=useMemo(()=>Array.from({length:65},(_,i)=>{const t=i/64*Math.PI*2,x=.13*Math.cos(t),y=.51-.15*Math.max(0,Math.sin(t));return new THREE.Vector3(x,y,Math.sin(t)*depth(x,y));}),[]);
 const hem=useMemo(()=>Array.from({length:65},(_,i)=>{const x=(i/64-.5)*(oversized?.79:.686),y=-.627;return new THREE.Vector3(x,y,depth(x,y)+.002);}),[oversized]);
 useEffect(()=>()=>{front.dispose();back.dispose();edges.dispose();},[front,back,edges]);
 const material=<meshPhysicalMaterial color={color} roughness={.96} sheen={.22} sheenColor={color} sheenRoughness={.9} side={THREE.DoubleSide}/>;
 return <group>
  <mesh geometry={front} castShadow receiveShadow>{material}</mesh><mesh geometry={back} castShadow receiveShadow>{material}</mesh><mesh geometry={edges} castShadow>{material}</mesh>
  <Stitch points={collar} color={seamColor} radius={.012}/><Stitch points={hem} color={seamColor}/>
  {(product.id==='black-active-fit-f-copy'||product.id==='blue-heavy-t-shirt')&&[-1,1].map(side=><Stitch key={side} points={[new THREE.Vector3(side*.58,.13,depth(side*.58,.13)+.016),new THREE.Vector3(side*.47,-.085,depth(side*.47,-.085)+.016)]} color="#f1eee9" radius={.022}/>)}
  {prints[product.id]&&<Artwork product={product} spec={prints[product.id]}/>}
  {product.id==='blue-heavy-t-shirt'&&<Artwork product={product} spec={pinkChestLogo}/>}
  {(product.id==='black-active-fit-f-copy'||product.id==='blue-active-fit-copy')&&<Artwork product={product} spec={activeChestLogo}/>}
 </group>;
}
