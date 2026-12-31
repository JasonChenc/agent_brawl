import {variantImage,loadVariant} from "./playerAtlas";
import {variantIndex} from "./variantForms";
import {skillColor} from "./engine";
import type {CombatClip} from "./combatFeedback";
import {feedback} from "./combatFeedback";
import { playerImage, playerTile, playerPose } from "./playerAtlas";
export { preloadAtlases } from "./playerAtlas";
export function hasAtlas(f: any) {
  return !!playerImage(f);
}
// Timeline keys map to the first 18 cells. The weapon is baked into each pose.
const poses = [0,1,6,7,8,9,3,2,0,12,12,13,14,14,15,0,5,12,14,15,4,2,3,0,16,16,16,16,17,17,17,17,10,11];
const cache = new Map<string, HTMLCanvasElement>();
function render(n: number, wide: boolean, part: string, dy = 0, f?: any) {
  const key = [
    f?.atlas,
    JSON.stringify(f?.calibration),
    n,
    wide,
    part,
    dy,
  ].join(":");
  const saved = cache.get(key);
  if (saved) return saved;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = wide ? 480 : 512;
  const c = canvas.getContext("2d")!;
  const scale = wide ? 3 : 4.4;
  c.scale(scale, scale);
  c.translate(canvas.width / (2 * scale) - 78, (wide ? 130 : 108) - 139 + dy);
  if (playerImage(f)) playerPose(c, playerImage(f), poses[n], part, f);
  if (cache.size >= 96) cache.delete(cache.keys().next().value);
  cache.set(key, canvas);
  return canvas;
}
export function atlasSprite(
  pose: number,
  part: string,
  motion?: { blink?: boolean; rise: number },
  f?: any,
) {
  return render(
    motion?.blink ? 1 : ([0, 2, 4, 9, 12][pose] ?? 0),
    false,
    part,
    motion?.rise ?? 0,
    f,
  );
}
// New sheets declare which rows contain the actor. Old sheets mix complete
// fighters and light-only effects; compare solid ink with the running pose once.
const inkCache = new WeakMap<HTMLImageElement,Map<number,number>>();
function ink(img: HTMLImageElement, tile: number) {
  let values=inkCache.get(img);
  if(!values) inkCache.set(img,values=new Map());
  if(values.has(tile))return values.get(tile)!;
  const sample=document.createElement("canvas");
  sample.width=sample.height=64;
  const c=sample.getContext("2d")!;
  playerTile(c,img,tile,32,32,64);
  const data=c.getImageData(0,0,64,64).data;
  let count=0;
  for(let i=0;i<data.length;i+=4)
    if(data[i+3]>180 && Math.max(data[i],data[i+1],data[i+2])<95)count++;
  values.set(tile,count);
  return count;
}
export function rowStart(f:any,slot:number){
  return 18+slot*6+(slot===0 && f.atlasProjectile ? 2 : 0);
}
export function skillTile(f:any,slot:number,t:number){
  const first=rowStart(f,slot), count=24+slot*6-first;
  return first+Math.min(count-1,Math.floor(Math.max(0,t)*count));
}
export function useSkillFx(f:any,slot:number){
  if(variantIndex(f,slot)>=0)return false;
  const k=f.skills[slot].delivery;
  return !!(f.fxAuto & (1<<slot)) || (f.atlasForms ? f.atlasForms[slot]!==k :
    !["bolt","dash","blast","fan","beam","pulse"].includes(k));
}
function actorTile(f:any,slot:number,tile:number){
  if(f.atlasDash!==undefined)return !!(f.atlasDash & (1<<slot));
  const img=playerImage(f);
  return !!img && ink(img,tile)>=Math.max(90,ink(img,6)*.22);
}
export function dashTravel(t:number) {
  const u=Math.max(0,Math.min(1,(t-.12)/.71));
  return u*u*(3-2*u);
}
function dashPose(f:any,slot:number,t:number) {
  const tile=skillTile(f,slot,t);
  if(useSkillFx(f,slot)||!actorTile(f,slot,tile))
    return render(t<.15?9:t<.62?5:t<.87?11:14,true,"full",0,f);
  const flip=f.fxFlip & (1<<slot);
  const key=f.atlas+":dash:"+tile+":"+flip;
  const saved=cache.get(key);
  if(saved)return saved;
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=480;
  const c=canvas.getContext("2d")!;
  // Keep the moving torso above the same ground anchor as the normal sprite.
  if(flip){c.translate(480,0);c.scale(-1,1);}
  playerTile(c,playerImage(f),tile,240,260,430,f);
  if(cache.size>=96)cache.delete(cache.keys().next().value);
  cache.set(key,canvas);
  return canvas;
}
export function atlasPose(
  s: {
    action: any;
    outro: number;
    won: boolean;
    time: number;
    reaction: number;
    moving: boolean;
  },
  f?: any,
) {
  const a = s.action;
  const u = a
    ? Math.min(0.999, Math.max(0, (s.time - a.t) / Math.max(1, a.end - a.t)))
    : 0;
  if(!s.outro && !s.reaction && a && (a.kind??f.skills?.[a.j]?.delivery)==="dash")
    return u<.999 ? dashPose(f,a.j,u) : render(14,true,"full",0,f);
  const n = s.outro
    ? (s.won ? 24 : 28) + Math.min(3, Math.floor(s.outro / 5))
    : s.reaction ||
      (a
        ? a.j === 3
          ? 8 + Math.floor(8 * u)
          : 16 + Math.floor(4 * u)
        : s.moving
          ? [2,3,4,5,32,33][Math.floor(s.time / 4) % 6]
          : s.time % 72 > 67
            ? 1
            : 0);
  return render(n, true, s.outro ? "body" : "full", 0, f);
}
const variants: Record<string,CombatClip> = {
  bolt:"arrow", burst:"bullet", thrust:"spark", combo:"slash", blast:"blast",
  pulse:"vortex", spin:"slash", homing:"orb", returner:"returner", mine:"mine",
  counter:"counter", link:"spark", beam:"beam", sweep:"beam", wall:"wall",
  cross:"beam", rain:"rain", field:"burn", ring:"halo", swap:"vortex"
};
export function atlasEffect(
  c: CanvasRenderingContext2D,
  slot: number,
  t: number,
  x: number,
  y: number,
  size: number,
  f?: any,
) {
  if(slot===3){
    if(f.basicMode==="close" || f.basicMode==="reach")return;
    const img=playerImage(f);
    if(img && f.atlasProjectile){
      playerTile(c,img,18+Math.floor(t*6)%2,x,y,size*.5,f);
      return;
    }
    const name=f.weaponName??"";
    const kind=/弓|弩|bow/i.test(name)?"arrow":/炮|枪|铳|gun/i.test(name)?"bullet":"orb";
    const w=size*.65;
    feedback(c,kind,t,x-w/2,y-w/3,w,w*2/3);
    return;
  }
  if(f.skills[slot]?.delivery==="dash")return;
  const tile=skillTile(f,slot,t);
  c.save();
  c.globalAlpha *= Math.min(1, (1 - t) * 5);
  const img=playerImage(f);
  c.translate(x,y);
  if(variantIndex(f,slot)>=0){
    const strip=variantImage(f,slot);
    if(strip){
      if(f.fxFlip & (1<<slot))c.scale(-1,1);
      c.drawImage(strip,Math.min(3,Math.floor(t*4))*320,0,320,320,-size/2,-size/2,size,size);
    }else{
      void loadVariant(f,slot);
      if(img&&!(f.atlasDash & (1<<slot)))playerTile(c,img,tile,0,0,size,f);
    }
  }else if(img && !useSkillFx(f,slot) && !(f.atlasDash & (1<<slot))){
    if(f.fxFlip & (1<<slot))c.scale(-1,1);
    playerTile(c,img,tile,0,0,size,f);
  }else{
    c.scale(size/100,size/100);
    const kind=f.skills[slot].delivery;
    // Dash rows contain the fighter. Never duplicate the body on a target.
    const source=img && !(f.atlasDash & (1<<slot)) && !(f.fxAuto & (1<<slot))
      && f.atlasForms?.[slot]!=="dash" ? img : undefined;
    const original=(width:number)=>{
      if(!source)return;
      c.save();
      if(f.fxFlip & (1<<slot))c.scale(-1,1);
      playerTile(c,source,tile,0,0,width,f);
      c.restore();
    };
    if(kind==="fan"){
      for(const angle of [-.48,-.24,0,.24,.48]){
        c.save();
        c.translate(-46,0);
        c.rotate(angle);
        c.translate(25+49*t,0);
        if(source)original(38);
        else feedback(c,"arrow",t,0,0,42,26);
        c.restore();
      }
    }else if(kind==="blast"){
      original(36+64*Math.sin(Math.PI*t));
      if(t>.16)feedback(c,"blast",(t-.16)/.84,0,0,112);
    }else{
      if(kind==="spin")c.rotate(t*Math.PI*2);
      if(kind==="ring"){
        if(source)for(let n=0;n<8;n++){
          c.save();c.rotate((n/4+t)*Math.PI);c.translate(39,0);original(21);c.restore();
        }
      }else original(kind==="cross"?38:62);
      feedback(c,variants[kind]??"orb",t,0,0,100,kind==="cross"?36:100);
    }
  }
  c.restore();
}
// Battle actor canvas is 160 units. Keep solid artwork separate from hit geometry.
export function effectSize(kind:string, span:number, size:number) {
  if(kind==="fan"){
    const width=Math.min(span,size*1.5);
    return {width,height:Math.min(width*.96,size)};
  }
  if(kind==="beam")return {width:span,height:Math.min(span,size,72)};
  const width=Math.min(span,240);
  return {width,height:width};
}
// The same local coordinate system is used by studio, skill cards and combat.
export function drawSkill(c:CanvasRenderingContext2D,f:any,slot:number,t:number,
  sx:number,sy:number,tx:number,ty:number,size:number,reach?:number) {
  const kind=f.skills[slot].delivery;
  if(t<0 || t>=1 || kind==="dash")return;
  const dx=tx-sx,dy=ty-sy,dist=Math.hypot(dx,dy);
  const fx=(p,x,y,w=size)=>atlasEffect(c,slot,p,x,y,w,f);
  c.save();
  if(["pulse","spin","ring","counter"].includes(kind)){
    const u=kind==="spin"?t*3%1:t;
    c.translate(sx,sy);
    if(kind!=="counter")c.scale(1,.72);
    fx(u,0,0,reach?effectSize(kind,reach*2,size).width:size*1.35);
  }else if(["blast","cross","field","mine","rain"].includes(kind)){
    const ground=["field","mine"].includes(kind);
    if(kind==="cross" && (!playerImage(f)||useSkillFx(f,slot))){
      c.translate(tx,ty);
      fx(t,0,0);
      c.rotate(Math.PI/2);fx(t,0,0);
    }else if(kind==="rain"){
      const n=Math.floor(t*4);
      fx(t*4%1,tx+[0,-1,1,0][n]*size*.27,ty+[-1,1,1,0][n]*size*.14);
    }else if(kind==="field" && !f.variantArt){
      for(const offset of [-.32,0,.32])fx(t,tx+size*offset,ty,size*.8);
    }else fx(t,tx,ty,ground?size*1.2:size);
  }else if(kind==="swap"){
    fx(t,sx,sy,size*.7);fx(t,tx,ty,size*.7);
  }else{
    c.translate(sx,sy);
    c.rotate(Math.atan2(dy,dx));
    if(["beam","link","sweep","fan","thrust","combo"].includes(kind)){
      const span=reach||dist;
      const {width:length,height}=kind==="fan"||kind==="beam"
        ? effectSize(kind,span,size) : {width:span,height:Math.min(size,span)};
      if(kind==="fan")c.translate((span-length)*t,0);
      if(kind==="sweep")c.rotate((t-.5)*.88);
      if(kind==="combo")c.rotate((Math.floor(t*3)-1)*.26);
      c.scale(1,height/Math.max(1,length));
      fx(kind==="combo"?t*3%1:t,length/2,0,length);
    }else{
      const u=kind==="burst"?t*3%1:t;
      const p=kind==="returner"?1-Math.abs(2*t-1):u;
      c.translate(dist*p,kind==="homing"?-size*.25*Math.sin(Math.PI*t):0);
      if(kind==="returner" && t>.5)c.scale(-1,1);
      fx(u,0,0,kind==="burst"?size*.58:size);
    }
  }
  c.restore();
}

export function skillPreview(c:CanvasRenderingContext2D,f:any,slot:number,t:number,width:number,height:number) {
  const kind=f.skills[slot].delivery;
  const centered=["pulse","spin","ring","counter"].includes(kind);
  const dash=kind==="dash";
  const size=Math.min(height*1.14,width*.66);
  const start=centered ? width*.5 : size*.46;
  const end=width-size*.46;
  const x=start+(end-start)*(dash?dashTravel(t):kind==="swap"&&t>.8?1:0);
  const y=height*.48;
  const body=hasAtlas(f)?atlasPose({action:t<1?{j:slot,t:0,end:1,kind}:null,time:t,
    moving:false,outro:0,won:false,reaction:0},f):null;
  c.save();
  c.imageSmoothingEnabled=true;
  if(body)c.drawImage(body,x-size/2,y-size*.52,size,size);
  else {c.fillStyle=skillColor(f.skills[slot],f.color);c.beginPath();c.arc(x,y,size*.09,0,7);c.fill();}
  if(!dash)drawSkill(c,f,slot,t,start,y,end,y,size*.73);
  c.restore();
}
export function drawAtlasWeapon(
  c: CanvasRenderingContext2D,
  t: number,
  f?: any,
) {
  const img=playerImage(f);
  if(img)playerTile(c,img,[0,12,13,14,15,0][Math.min(5,Math.floor(t*6))],0,0,158,f);
}
