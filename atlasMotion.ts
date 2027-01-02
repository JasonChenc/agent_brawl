import {isSelf} from "./selfSkills";
import {accentFrame} from "./combatAccents";
import {bodyMoves,phases,shapes,areas} from "./attacks";
import {modifiers,volleyTargets} from "./supports";
import {variantImage,loadVariant,standingBounds,fitPose} from "./playerAtlas";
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
  {
    const pose=u<.999 ? dashPose(f,a.j,u) : render(14,true,"full",0,f);
    if(!f.evolutionArt||variantIndex(f,a.j)<0)return pose;
    const strip=variantImage(f,a.j);
    if(!strip){void loadVariant(f,a.j);return pose;}
    const phase=Math.floor(u*4);
    const key=[f.atlas,"trail",variantIndex(f,a.j),phase,f.fxFlip,skillTile(f,a.j,u)].join(":");
    if(cache.has(key))return cache.get(key)!;
    const frame=document.createElement("canvas");
    frame.width=frame.height=480;
    const ctx=frame.getContext("2d")!;
    ctx.drawImage(strip,phase*320,0,320,320,0,40,400,400);
    ctx.drawImage(pose,0,0);
    if(cache.size>=96)cache.delete(cache.keys().next().value);
    cache.set(key,frame);
    return frame;
  }
  const n = s.outro
    ? (s.won ? 24 : 28) + Math.min(3, Math.floor(s.outro / 5))
    : s.reaction ||
      (a
        ? a.j === 3
          ? 8 + Math.floor(8 * u)
          : isSelf(a.kind??f?.skills?.[a.j]?.delivery)
            ? (u<.8?16:0)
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
  if(f.evolutionArt && img && variantIndex(f,slot)>=0){
    if(f.fxFlip & (1<<slot))c.scale(-1,1);
    playerTile(c,img,tile,0,0,size,f);
    const strip=variantImage(f,slot);
    if(strip){
      c.globalAlpha*=.68*Math.min(1,t*8);
      c.drawImage(strip,Math.min(3,Math.floor(t*4))*320,0,320,320,-size/2,-size/2,size,size);
    }else void loadVariant(f,slot);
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
  const width=kind==="spin"||kind==="field"?span:Math.min(span,240);
  return {width,height:width};
}
// The same local coordinate system is used by studio, skill cards and combat.
export function drawSkill(c:CanvasRenderingContext2D,f:any,slot:number,t:number,
  sx:number,sy:number,tx:number,ty:number,size:number,reach?:number,depth=.72,calm=false) {
  const kind=f.skills[slot].delivery;
  if(t<0 || t>=1 || kind==="dash")return;
  const dx=tx-sx,dy=ty-sy,dist=Math.hypot(dx,dy);
  const mod=modifiers(f.supports?.[slot]);
  const fx=(p,x,y,w=size)=>atlasEffect(c,slot,p,x,y,w*mod.area,f);
  if(kind==="beam"&&mod.key==="fork"){
    for(const angle of [-.28,0,.28]){
      c.save();c.translate(sx,sy);c.rotate(Math.atan2(dy,dx)+angle);
      c.scale(1,.22);fx(t,(reach??dist)/2,0,reach??dist);c.restore();
    }
    return;
  }
  if(kind==="bolt"&&mod.spread){
    const mx=sx+dx/2,my=sy+dy/2;
    for(const [index,q] of volleyTargets(sx,sy,tx,ty).entries()){
      if(index!==1 && t<=.5)continue;
      const r=Math.max(0,2*t-1);
      c.save();
      c.translate(sx+dx*t+(q.x-tx)*r,sy+dy*t+(q.y-ty)*r);
      c.rotate(Math.atan2(q.y-my,q.x-mx));
      if(index!==1)c.globalAlpha*=Math.min(1,r*6);
      const tail=Math.min(size*.72,dist*(index===1?t:t-.5));
      if (!calm && tail>10) accentFrame(c,"trail",t,-tail*.48,0,tail,skillColor(f.skills[slot],f.color));
      fx(t,0,0,index===1?size:size*.72);
      c.restore();
    }
    return;
  }
  c.save();
  if(["pulse","spin","ring","counter"].includes(kind)){
    const u=kind==="spin"?t*3%1:t;
    c.translate(sx,sy);
    if(kind!=="counter")c.scale(1,depth);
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
      if (!calm && ["bolt","burst","homing","returner"].includes(kind) && dist>0) {
        const tail=Math.min(size*.92,dist*p);
        if (tail>10) accentFrame(c,"trail",u,-tail*.48,0,tail,skillColor(f.skills[slot],f.color));
      }
      fx(u,0,0,kind==="burst"?size*.58:size);
    }
  }
  c.restore();
}

// Both renderers pass unprojected arena coordinates. Collision outlines are never artwork.
export function paintSkillZones(c:CanvasRenderingContext2D,f:any,slot:number,kind:string,
  zones:any[],u:number,flight:boolean,heading=0,depth=.72,calm=false) {
  for(const z of zones){
    if(["slash","retreat"].includes(kind)&&z!==zones[1])continue;
    if(kind==="cross" && hasAtlas(f) && !useSkillFx(f,slot)){
      if(z===zones[0])atlasEffect(c,slot,u,(z.x+z.ex)/2,(z.y+z.ey)*depth/2,236,f);
      continue;
    }
    c.save();
    c.translate(z.x,z.y*depth);
    if(z.ex!=null){
      const dx=z.ex-z.x,dy=(z.ey-z.y)*depth,length=Math.hypot(dx,dy);
      c.rotate(Math.atan2(dy,dx));
      if(kind==="wall")c.rotate(-Math.PI/2);
      if(kind==="wall")atlasEffect(c,slot,u,0,length/2,length,f);
      else{
        c.scale(1,["slash","retreat","clone"].includes(kind)?1:Math.min(1,z.r*2/Math.max(1,length)));
        atlasEffect(c,slot,u,length/2,0,length,f);
      }
    }else{
      if(flight){
        c.translate(0,-32);
        c.rotate(heading);
        if (!calm && (kind==="homing" || kind==="returner")) {
          const tail=Math.min(80,z.r*2);
          accentFrame(c,"trail",u,-tail*.48,0,tail,skillColor(f.skills[slot],f.color));
        }
      }else c.scale(1,depth);
      const diameter=effectSize(kind,z.r*2,144).width;
      // Keep hollow rings on their actual damage band.
      if(z.inner)c.globalAlpha*=.55;
      atlasEffect(c,slot,u,0,0,z.inner?z.r*2:diameter,f);
    }
    c.restore();
  }
}

export function previewCycle(f:any,slot:number){
  const kind=f.skills[slot].delivery;
  const mod=modifiers(f.supports?.[slot]);
  const times=phases(kind,mod.key,mod.speed,260)??shapes[kind]?.times;
  return times ? Math.max(1600,(times.at(-1)+5)*1000/20) : 1600;
}
export function previewPeak(f:any,slot:number){
  const kind=f.skills[slot].delivery;
  const mod=modifiers(f.supports?.[slot]);
  const times=phases(kind,mod.key,mod.speed,260)??shapes[kind]?.times;
  if(!times||["wall","wave","returner","burst","homing"].includes(kind)||mod.key==="retrace")return .48;
  return (times.at(-1)+2)/(times.at(-1)+5);
}
// Combat only. Mark the next impact with fixed edge ticks, never a rotating timer.
export function rainTarget(c:CanvasRenderingContext2D, shot:any, age:number, depth:number, color:string, calm:boolean) {
  const times = shot.times ?? shapes.rain.times;
  const n = times.findIndex((tick:number)=>tick>age);
  if (n<0 || age<0 || times[n]-age>6) return;
  c.save();
  c.scale(1,depth);
  c.shadowBlur = 0;
  for (const zone of areas(shot,n,{x:shot.fromX,y:shot.fromY})) {
    c.beginPath();
    for (let i=0;i<4;i++) {
      const angle=i*Math.PI/2;
      const start=angle-.22;
      c.moveTo(zone.x+zone.r*Math.cos(start),zone.y+zone.r*Math.sin(start));
      c.arc(zone.x,zone.y,zone.r,start,angle+.22);
    }
    c.globalAlpha *= calm ? .8 : .55+.4*(1-(times[n]-age)/6);
    c.strokeStyle = "#110e29";
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = 3;
    c.stroke();
  }
  c.restore();
}

let auraLayer: HTMLCanvasElement | undefined;
export function selfAura(c:CanvasRenderingContext2D,f:any,slot:number,t:number,x:number,y:number,size:number,calm:boolean,sustain=false){
  const kind=f.skills[slot].delivery;
  const healing=["mend","purify","lifeline"].includes(kind);
  const guard=["fortify","barrier","mirror","sanctuary"].includes(kind);
  const color=healing?"#74ffbb":guard?"#8ddaff":["stealth","store","morph"].includes(kind)?"#c39aff":"#ffbc55";
  c.save();
  c.translate(x,y);
  const u=calm?.48:t;
  if(hasAtlas(f)&&!useSkillFx(f,slot)){
    // Hold the bloom during a buff without repeating the cast or its impact.
    const pulse=calm?0:Math.sin(2*Math.PI*u);
    c.globalAlpha*=sustain?.33+.07*pulse:Math.min(.87,u*8);
    // Mask only the effect layer. Generated sheets can have opaque centers.
    if(!auraLayer){
      auraLayer=document.createElement("canvas");
      auraLayer.width=auraLayer.height=384;
    }
    const layer=auraLayer.getContext("2d")!;
    layer.clearRect(0,0,384,384);
    atlasEffect(layer,slot,sustain?.52:u,192,192,384,f);
    layer.save();
    layer.globalCompositeOperation="destination-out";
    layer.translate(192,155);
    layer.scale(1,1.42);
    const mask=layer.createRadialGradient(0,0,32,0,0,151);
    mask.addColorStop(0,"rgba(0,0,0,.91)");
    mask.addColorStop(.56,"rgba(0,0,0,.68)");
    mask.addColorStop(1,"rgba(0,0,0,0)");
    layer.fillStyle=mask;
    layer.fillRect(-192,-192,384,384);
    layer.restore();
    const w=size*(sustain?1.03+.04*pulse:1.15);
    c.drawImage(auraLayer,-w/2,-w/2,w,w);
    c.restore();
    return;
  }
  c.scale(size/100,size/100);
  c.globalAlpha*=sustain?.55:Math.min(1,t*8,(1-t)*6);
  c.fillStyle=c.strokeStyle=c.shadowColor=color;
  c.shadowBlur=calm?0:5;
  if(guard){
    c.lineWidth=1.8;
    c.beginPath();
    c.moveTo(0,-41);c.lineTo(33,-30);c.lineTo(30,14);c.lineTo(0,42);c.lineTo(-30,14);c.lineTo(-33,-30);c.closePath();
    c.stroke();
  }
  for(let i=0;i<8;i++){
    const v=(u+i*.37)%1;
    const dx=(i%2?1:-1)*(20+10*Math.sin(i*3.1+v*3));
    const dy=38-78*v;
    c.fillRect(dx-1,dy-3,2,healing?7:4);
    if(healing)c.fillRect(dx-3,dy-1,6,2);
    else if(!guard){
      c.beginPath();c.moveTo(dx,dy);c.lineTo(dx-5,dy+9);c.lineTo(dx+5,dy+9);c.fill();
    }
  }
  c.restore();
}
export function skillPreview(c:CanvasRenderingContext2D,f:any,slot:number,t:number,width:number,height:number,calm=false) {
  const kind=f.skills[slot].delivery;
  const centered=isSelf(kind)||["pulse","spin","ring","counter"].includes(kind);
  const dash=kind==="dash"||bodyMoves.includes(kind);
  const mod=modifiers(f.supports?.[slot]);
  const spinRadius=kind==="spin" ? Math.round(mod.reach*mod.area*(shapes[kind].reach+30*(f.skills[slot].range??0))) : 0;
  const centerScale=Math.min(height/Math.max(240, (47+spinRadius*.72)/.59),width/Math.max(260,spinRadius*2));
  const size=centered&&shapes[kind]?160*centerScale:Math.min(height*1.42,width*.62);
  const start=centered ? width*.5 : size*.38;
  const times=phases(kind,mod.key,mod.speed,260)??shapes[kind]?.times;
  if(!times)t*=mod.speed;
  const end=start+(width-size*.38-start)*(mod.reach>1?1:.9);
  const landing=kind==="retreat"?start*.48:end;
  const travel=t*(times?times.at(-1)+5:1)/(times?.[0]??1);
  const x=start+(landing-start)*(dash?(kind==="blink"?Number(travel>.3):dashTravel(travel)):kind==="swap"&&t>.8?1:0);
  const y=height*(centered&&times?.length ? .41 : .48);
  const body=hasAtlas(f)?atlasPose({action:t<1?{j:slot,t:0,end:1,kind}:null,time:t,
    moving:false,outro:0,won:false,reaction:0},f):null;
  c.save();
  c.imageSmoothingEnabled=true;
  c.imageSmoothingQuality="high";
  if (!body) {c.restore();return;}
  // Size from the neutral pose so attack frames never change the camera scale.
  const rest=standingBounds(render(0,true,"body",0,f));
  const pose=fitPose(rest,Math.min(width*.54,size*.75),Math.min(height*.78,size*.56),size*1.24);
  const footY=Math.min(height*.91,y+pose.size*rest.height*.5);
  const lift=kind==="leap"?height*.19*Math.sin(Math.PI*Math.min(1,travel)):0;
  c.fillStyle="#090b20a0";
  c.beginPath();
  c.ellipse(x+pose.axis,footY,pose.size*.12,pose.size*.022,0,0,Math.PI*2);
  c.fill();
  c.drawImage(body,x+pose.left,footY+pose.top-lift,pose.size,pose.size);
  if(isSelf(kind)){
    selfAura(c,f,slot,Math.min(1,t),x,footY-pose.size*rest.height*.5,pose.size*rest.height*1.25,calm);
    c.restore();return;
  }
  if(times && !["homing","returner","burst"].includes(kind)){
    const age=t*(times.at(-1)+5);
    const duration=times.at(-1);
    const u=Math.min(1,age/duration);
    const flight=["wave","wall"].includes(kind)||mod.key==="retrace";
    const distance=end-start;
    let scale=centered?centerScale:distance/260;
    let targetY=y;
    if (kind==="rain") {
      let bottom=0;
      const target={kind,x:260,y:0,fromX:0,fromY:0,areaScale:mod.area};
      for (let n=0;n<times.length;n++) {
        for (const z of areas(target,n,{x:0,y:0})) {
          bottom=Math.max(bottom,(z.y+z.r)*.72);
          scale=Math.min(scale,(width-start-3)/(z.x+z.r),(y-3)/(.72*(Math.abs(z.y)+z.r)));
        }
      }
      targetY=Math.min(height*.67,height-3-bottom*scale);
    }
    const position=mod.key==="retrace"?1-Math.abs(u*2-1):u;
    const reach=shapes[kind]?.reach ? Math.round(mod.reach*(["spin","ring"].includes(kind)?mod.area:1)*(shapes[kind].reach+30*(f.skills[slot].range??0))) : 260;
    const shot={kind,fromX:0,fromY:0,x:260,y:0,reach,areaScale:mod.area,
      px:position*260,py:0,times,evolution:mod.key,landing:{x:(landing-start)/scale,y:0}};
    c.save();c.translate(start,centered?y+scale*47:Math.max(y,targetY));c.scale(scale,scale);
    if(kind==="lob"&&u<1)atlasEffect(c,slot,u,260*u,-90*Math.sin(Math.PI*u),75,f);
    for(let n=0;n<times.length;n++){
      const progress=flight?(age%6)/6:(age-times[n])/5;
      if(flight&&(n>0||age>duration)||progress<0||progress>=1)continue;
      const zones=areas(shot,n,{x:0,y:0});
      paintSkillZones(c,f,slot,kind,zones,progress,flight,mod.key==="retrace"&&u>.5?Math.PI:0,.72,calm);
    }
    c.restore();
  }else if(!dash)drawSkill(c,f,slot,t,start,y,end,y,Math.min(size*.73,height*.72),undefined,.72,calm);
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
