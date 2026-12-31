import {museOf,type MuseDefinition} from "./muses";
const sources=new Map<number,HTMLImageElement>();
const cache=new Map<string,HTMLCanvasElement>();
export function atlas(m:MuseDefinition){
 let image=sources.get(m.index);
 if(!image){
  image=new Image();image.src="/muses/"+m.index+"-atlas.png"+(m.index===0?"?v=whale42":"?v=grid41");
  sources.set(m.index,image);
 }
 return image;
}
export function museFrame(f:any,mode=0,tick=0,part="full"){
 const m=museOf(f)!;
 const image=atlas(m),len=[16,12,12,16,16,16,16,16,3][mode];
 const n=Math.floor(Math.max(0,tick))%len;
 const poseFrame=m.index===1 && mode===0 ? 0 : n;
 const index=[0,16,28,40,56,72,88,104,120][mode]+poseFrame;
 const key=m.id+part+index+":"+n;
 if(cache.has(key))return cache.get(key)!;
 const el=document.createElement("canvas");el.width=el.height=192;
 const c=el.getContext("2d")!;
 const paint=()=>{
  c.clearRect(0,0,192,192);
  if(part!=="weapon"&&image.naturalWidth)c.drawImage(image,index%12*192,Math.floor(index/12)*192,192,192,0,0,192,192);
  // The blink source has a different stance. Keep the silhouette anchored.
  if(image.naturalWidth && part!=="weapon" && m.index===1 && mode===0 && n===11){
    c.drawImage(image,11*192+89,66,46,15,99,66,46,15);
  }
  if(part==="body") return;
  if(mode>=6||(m.index===1&&mode===4)||(m.index===2&&mode===2)||[4,9,10].includes(m.index)||(mode>=2&&[6,8].includes(m.index)))return;
  const pose=mode<2?0:Math.min(2,Math.floor(n*3/len));
  const pos=m.index===2?144:158;
  stamp(c,m,pose,pos,125+Math.round(3*Math.sin(n*6.28/len)),m.index===2?62:48);
 };
 if(!image.naturalWidth)image.addEventListener("load",paint,{once:true});
 paint();if(cache.size>=260)cache.delete(cache.keys().next().value!);cache.set(key,el);
 return el;
}
// The last atlas row contains 4 weapon poses, 4 attacks, passive and impact.
export function stamp(c:CanvasRenderingContext2D,m:MuseDefinition,j:number,x:number,y:number,w:number,h=w,angle=0){
 const img=atlas(m);
 if(!img.naturalWidth)return;
 c.save();c.translate(x,y);c.rotate(angle);
 c.drawImage(img,j*192,2112,192,192,-w/2,-h/2,w,h);
 c.restore();
}
export function museFx(c:CanvasRenderingContext2D,m:MuseDefinition,e:any,age:number,Y:(n:number)=>number,origin:DOMPoint){
 const life=Math.max(1,e.end-e.t),v=Math.min(1,age/life),k=m.index;
 // Only attached casts follow the fighter. Projectiles retain their launch point.
 const ox=e.fromX,oy=Y(e.fromY)-36,tx=e.x,ty=Y(e.y)-28;
 const {x:cx,y:cy}=origin;
 const angle=Math.atan2(ty-oy,tx-ox),side=tx>=ox?1:-1;
 const slot=e.j===3?4:5+e.j;
 const mark=(x:number,y:number,w:number,h=w,a=0)=>stamp(c,m,slot,x,y,w,h,a);
 c.save();c.globalAlpha=Math.max(0,1-Math.max(0,age-life)/6);
 if(e.j===3){
   const u=Math.min(1,v*1.25);
   if(k===1||k===4||k===9||k===10){
     c.translate(cx,cy);c.scale(side,1);mark(47,-3,94,88,(u-.5)*1.1);
   }else if(v<1){
     mark(ox+(tx-ox)*u,oy+(ty-oy)*u,57,54,angle);
   }
 }else if(e.kind==="wall"||e.kind==="homing"||e.kind==="returner"||e.kind==="burst"){
   // Projectile positions come from the simulation.
 }else if(k===10){
   if(e.j===1){
     c.translate(cx,cy);c.scale(side,1);
     mark(67+14*v,-4,130+14*Math.sin(Math.PI*v));
     stamp(c,m,3,67+14*v,-4,108);
   }else{
     const toss=e.j===2;
     const u=toss?Math.min(1,v*1.15):v;
     c.translate(ox+(tx-ox)*u,oy+(ty-oy)*u-(toss?145:30)*4*u*(1-u));
     c.scale(side,1);
     if(toss && v<.86)stamp(c,m,v<.18?1:v<.56?2:0,0,0,138,138,(v-.4)*1.6);
     else mark(0,0,toss?206:134);
   }
 }else if(k===0){
   if(e.j===0)mark(cx,cy+34,95);
   if(e.j===2){
     const surface=Y(e.y),rise=Math.max(0,(v-.23)/.77);
     stamp(c,m,5,tx,surface-5,70+78*v,68);
     if(rise>0){
       c.save();c.beginPath();c.rect(tx-98,surface-160,196,166);c.clip();
       mark(tx,surface+74-144*(1-(1-rise)**2),154);
       c.restore();
     }
   }
 }else if(k===1&&e.j===2){
   c.translate(cx,cy);c.scale(side,1);c.rotate(side*Math.atan2(ty-oy,Math.abs(tx-ox))+(v-.5)*.88);
   const w=Math.min(e.reach,Math.hypot(tx-ox,ty-oy)+60)*Math.min(1,4*v);
   if(w>1)mark(w/2,0,w,116);
 }else if(e.kind==="dash"){
   mark(cx,cy,124,88,angle);
 }else if(e.kind==="counter"||e.kind==="pulse"||e.kind==="spin"){
   mark(cx,cy,94+48*v,108);
 }else if(k===2&&e.j===0){
   mark(ox+(tx-ox)*v,oy+(ty-oy)*v,53);
 }else if(k===3&&e.j===0){
   mark(cx,cy,92);mark(tx,ty,92);
 }else if(k===3&&e.j===1){
   c.translate(cx,cy);c.rotate(Math.atan2(ty-cy,tx-cx));const w=Math.hypot(tx-cx,ty-cy)*v;
   if(w>1)mark(w/2,0,w,100);
 }else if(k===6&&e.j===0){
   mark(ox+(tx-ox)*v,oy+(ty-oy)*v,94,92,angle);
 }else if(k===5&&e.j===2){
   const points=e.shadows?.length?e.shadows:[e];
   const pos=points[Math.min(points.length-1,Math.floor(v*points.length))];
   mark(pos.x,Y(pos.y)-30,108,108,v*Math.PI);
 }else if(e.kind==="mine"){
   mark(tx,ty+26,146,80);
 }else if(k===4&&e.j===2){
   mark(tx,ty+16,125*v,98*v);
 }else if(k===8&&e.j===1){
   mark(ox+(tx-ox)*v,oy+(ty-oy)*v,86,86);
 }else{
   mark(tx,ty,80+66*v,80+66*v);
 }
 c.restore();
}
export function museEvent(c:CanvasRenderingContext2D,m:MuseDefinition,e:any,age:number,Y:(n:number)=>number){
 const k=m.index;
 if(e.type==="hit"){
   if(age>=8)return;
   c.save();c.globalAlpha=1-age/8;
   stamp(c,m,9,e.x,Y(e.y)-31,34+age*6);
   c.restore();return;
 }
 if(e.type==="bullet"){
   if(age>5)return;
   const q=age/5;
   stamp(c,m,5+e.j,e.fromX+(e.x-e.fromX)*q,Y(e.fromY+(e.y-e.fromY)*q)-32,k===8?90:52);
   return;
 }
 if(age>=(e.flight?1:5))return;
 for(const z of e.zones){
   const x=(z.x+(z.ex??z.x))/2,y=Y((z.y+(z.ey??z.y))/2);
   c.save();c.translate(x,y-28);
   if(!e.flight)c.globalAlpha=1-age/5;
   if(e.kind==="wall"){
     c.rotate(Math.atan2(Y(z.ey)-Y(z.y),z.ex-z.x)-Math.PI/2);
     stamp(c,m,5+e.j,0,0,142,159);
   }else if(e.kind==="homing"){
     stamp(c,m,0,0,0,56,56,e.t*.25);
   }else if(e.kind==="returner"){
     stamp(c,m,5+e.j,0,k===9?-16*Math.abs(Math.sin(e.t*.45)):0,74);
   }else if(e.kind==="rain"){
     stamp(c,m,7,0,-90+age*19,85,132);
   }
   c.restore();
 }
}
