export type Point={x:number;z:number};
export const ROOM={minX:-10,maxX:10,minZ:-20,maxZ:10};
export const roomEnd=(count:number)=>Math.min(-20,4-Math.floor(Math.max(0,count-1)/2)*5.2-4);
export const displayPosition=(index:number):Point=>({x:index%2===0?-5:5,z:4-Math.floor(index/2)*5.2});
export const counterPosition=(count:number):Point=>({x:0,z:roomEnd(count)+1.05});
export const counterApproach=(count:number):Point=>({x:0,z:roomEnd(count)+3.25});
export function walkable(p:Point,count:number,radius=.48){
 if(p.x<ROOM.minX+radius||p.x>ROOM.maxX-radius||p.z<roomEnd(count)+radius||p.z>ROOM.maxZ-radius)return false;
 const till=counterPosition(count);
 if(Math.abs(p.x-till.x)<2.25+radius&&Math.abs(p.z-till.z)<.65+radius)return false;
 for(let i=0;i<count;i++){const d=displayPosition(i);if(Math.abs(p.x-d.x)<1.38+radius&&Math.abs(p.z-d.z)<1.03+radius)return false;}
 return true;
}
/** Axis-separated swept movement gives walls a sliding response without tunnelling. */
export function moveSafely(from:Point,delta:Point,count:number):Point{
 const out={...from};const steps=Math.max(1,Math.ceil(Math.hypot(delta.x,delta.z)/.15));
 for(let i=0;i<steps;i++){
  const x={x:out.x+delta.x/steps,z:out.z};if(walkable(x,count))out.x=x.x;
  const z={x:out.x,z:out.z+delta.z/steps};if(walkable(z,count))out.z=z.z;
 }return out;
}
/** Bounded grid path, with no diagonal corner cutting. Used only on floor taps. */
export function route(from:Point,to:Point,count:number):Point[]{
 const minZ=roomEnd(count);
 const size=.5,width=41,height=Math.ceil((ROOM.maxZ-minZ)/size)+1;
 const point=(id:number)=>({x:ROOM.minX+(id%width)*size,z:minZ+Math.floor(id/width)*size});
 const id=(p:Point)=>Math.round((p.z-minZ)/size)*width+Math.round((p.x-ROOM.minX)/size);
 const allowed=(n:number)=>n>=0&&n<width*height&&walkable(point(n),count,.6);
 const closest=(p:Point)=>{let best=-1,distance=Infinity;for(let i=0;i<width*height;i++)if(allowed(i)){const q=point(i),d=(q.x-p.x)**2+(q.z-p.z)**2;if(d<distance){distance=d;best=i;}}return best;};
 const start=closest(from),end=closest(to);if(start<0||end<0)return[];
 const open=[start],parents=new Map<number,number>(),visited=new Set([start]);let cursor=0;
 while(cursor<open.length){const current=open[cursor++];if(current===end){const path:Point[]=[];let n=end;while(n!==start){path.unshift(point(n));n=parents.get(n)!;}return path;}
  const p=point(current);for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
   const q={x:p.x+dx*size,z:p.z+dz*size};const next=id(q);
   if(!allowed(next)||visited.has(next)||!walkable(q,count,.6))continue;
   if(dx&&dz&&(!walkable({x:q.x,z:p.z},count,.6)||!walkable({x:p.x,z:q.z},count,.6)))continue;
   visited.add(next);parents.set(next,current);open.push(next);
  }
 }return[];
}
