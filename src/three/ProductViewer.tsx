"use client";
import {Canvas} from "@react-three/fiber";
import {OrbitControls,ContactShadows} from "@react-three/drei";
import type {Product} from "@/types";
import {ProductObject} from "./Showroom";
export function ProductViewer({product}:{product:Product}){
 return <div className="product-viewer" aria-label="Drag to rotate the 3D product"><Canvas shadows dpr={[1,1.5]} camera={{position:[.1,.15,2.7],fov:42}}><color attach="background" args={["#d3ddcc"]}/><ambientLight intensity={.8}/><hemisphereLight args={["#ffffff","#859277",1.3]}/><directionalLight position={[3,5,4]} intensity={2.8} castShadow shadow-mapSize={[1024,1024]}/><directionalLight position={[-3,2,-3]} intensity={1.2}/><ProductObject product={product}/><ContactShadows position={[0,-.7,0]} scale={4} opacity={.22} blur={2.5}/><OrbitControls enablePan={false} minDistance={1.5} maxDistance={4.5} enableDamping minPolarAngle={.3} maxPolarAngle={Math.PI-.3}/></Canvas><span>Drag to rotate · scroll to inspect</span></div>;
}
