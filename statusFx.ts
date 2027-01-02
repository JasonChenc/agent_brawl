import {feedback} from "./combatFeedback";
import {atlases} from "./sharedArt";
// Bitmap masks are shared between the HUD and the battlefield.
export const icons: Record<string, [string, number[]]> = {
  poison: ["#adff62", [124, 254, 511, 307, 307, 495, 254, 84, 84]],
  bleed: ["#ff668e", [16, 16, 56, 124, 254, 222, 206, 126, 60]],
  burn: ["#ffa43a", [8, 24, 88, 220, 478, 495, 455, 198, 108]],
  shield: ["#6deeff", [16, 254, 511, 495, 238, 238, 124, 56, 16]],
  pierce: ["#ffb56a", [254, 239, 206, 156, 230, 108, 40, 16, 0]],
  silence: ["#dba1ff", [124, 198, 391, 398, 412, 440, 496, 198, 124]],
  disarm: ["#ff9079", [3, 7, 14, 156, 88, 48, 104, 196, 256]],
  root: ["#94ed93", [273, 186, 124, 56, 511, 56, 124, 146, 273]],
  slow: ["#7aeaff", [16, 186, 84, 56, 511, 56, 84, 186, 16]],
  mark: ["#ffde73", [16, 56, 108, 198, 403, 198, 108, 56, 16]],
  cleanse: ["#acfff7", [16, 16, 56, 124, 511, 124, 56, 16, 16]],
  heal: ["#68ffb5", [56, 56, 56, 511, 511, 511, 56, 56, 56]],
  stun: ["#ffdb67", [16, 56, 56, 511, 254, 124, 238, 198, 130]],
  stagger: ["#ffab68", [12, 24, 48, 96, 254, 12, 24, 48, 32]],
  guard: ["#96caff", [511, 387, 387, 443, 214, 198, 108, 56, 16]],
  weaken: ["#dea1ff", [387, 198, 108, 56, 16, 198, 108, 56, 16]],
};
export const statusPaths = Object.fromEntries(Object.entries(icons).map(([key,[,mask]]) =>
  [key, mask.map((bits,y)=>Array.from({length:9},(_,x)=>
    bits & (256>>x) ? 'M'+x+' '+y+'h1v1h-1z' : '').join('')).join('')]
));

export const stateIndex=Object.keys(icons);

const self = new Set(["shield", "guard", "heal", "cleanse"]);
const purged = [
  "slow",
  "silence",
  "disarm",
  "root",
  "burn",
  "poison",
  "bleed",
  "pierce",
];
const buffTimelines=new WeakMap<any[],any[]>();
export function buffsAt(events:any[],tick:number){
  let rows=buffTimelines.get(events);
  if(!rows){
    rows=[];
    const live=new Map<string,any>();
    for(const e of events){
      if(e.type!=="buff"&&e.type!=="buffEnd")continue;
      const id=e.i+"/"+e.kind;
      const previous=live.get(id);
      if(previous)previous.until=Math.min(previous.until,e.t);
      if(e.type==="buff"){
        const row={...e,duration:e.until-e.t};
        rows.push(row);live.set(id,row);
      }else live.delete(id);
    }
    buffTimelines.set(events,rows);
  }
  return rows.filter(e=>e.t<=tick&&tick<e.until);
}
const timelines = new WeakMap<any[], any[][]>();
export function statesAt(events: any[], tick: number, i: number, tail = 0) {
  let rows = timelines.get(events);
  if (!rows) {
    rows = [[], []];
    const active = [new Map(), new Map()];
    for (const e of events) {
      const target = self.has(e.type) ? e.i : 1 - e.i;
      function stop(owner: number, k: string) {
        const prev = active[owner]?.get(k);
        if (prev) {
          // A cleanse, consumption or refresh cuts off even an existing fade.
          prev.until = Math.min(prev.until, e.t);
          prev.cutoff = e.t;
        }
      }
      if (e.type === "absorb" && e.until === e.t) stop(e.i, "shield");
      if (e.type === "detonate") stop(target, "mark");
      if (e.type === "synergy" && e.name === "引燃") stop(target, "burn");
      if(e.type==="releaseSlow")stop(e.i,"slow");
      if(e.type==="releaseRoot")stop(e.i,"root");
      if (e.type === "cleanse") for (const k of purged) stop(e.i, k);
      if (!(e.type in icons) || !(e.until > e.t) || !rows[target]) continue;
      stop(target, e.type);
      const entry = { ...e, duration: e.until - e.t };
      rows[target].push(entry);
      active[target].set(e.type, entry);
    }
    timelines.set(events, rows);
  }
  return rows[i].filter(
    (e) => e.t <= tick && tick < e.until + tail && tick < (e.cutoff ?? Infinity),
  );
}
const fracture=typeof Image==="undefined"?null:new Image();
if(fracture)fracture.src="/shared/fracture.png";
export function paintStatus(
  c: CanvasRenderingContext2D,
  k: string,
  age: number,
  expiry: number,
  calm: boolean,
  recovery?: string,
) {

  if(k==="pierce" && fracture?.naturalWidth){
    const frame=calm?7:expiry>=0?12+Math.min(5,Math.floor(expiry*2/3)):
      age<12?Math.max(0,Math.floor(age/2)):6+Math.floor((age-12)/4)%6;
    c.save();
    c.imageSmoothingEnabled=true;
    c.globalAlpha*=Math.max(0,1-Math.max(0,expiry)/9);
    c.drawImage(fracture,frame%6*192,Math.floor(frame/6)*192,192,192,-44,-69,88,80);
    c.restore();
    return;
  }
  if(!calm && (k==="burn"||k==="bleed"||k==="poison"||k==="heal"||k==="cleanse"||k==="slow"||k==="shield")){
    const [x,y,w,h]=placement[k];
    const cycle=k==="burn"?16:k==="shield"?32:24;
    const single=k==="heal"||k==="cleanse";
    const phase=single?Math.min(1,age/(k==="cleanse"?21:18)):Math.max(0,age)%cycle/cycle;
    c.save();
    c.globalAlpha*=Math.max(0,1-Math.max(0,expiry)/9)*(k==="shield"?.55:k==="cleanse"?.62:.86);
    const drawn=(k==="heal"&&recovery==="regen"&&
      feedback(c,"regen",phase,0,-21-phase*19,99,62)) ||
      feedback(c,k,phase,x,y,w,h);
    c.restore();
    if(drawn)return;
  }
  const atlas=atlases.bodyfx, idx=stateIndex.indexOf(k);
  if(idx<0||!atlas.naturalWidth)return;
  const t=calm?0:age, pulse=Math.sin(t*.23);
  if(k==="shield"){
    c.save();
    c.globalAlpha*=Math.max(0,1-Math.max(0,expiry)/9)*(.75+.09*pulse);
    c.imageSmoothingEnabled=true;
    c.drawImage(rim(),-55,-104,110,117);
    c.restore();
    return;
  }
  const [x,y,w,h]=placement[k];
  c.save();
  c.globalAlpha*=Math.max(0,1-Math.max(0,expiry)/9)*(.88+.1*pulse);
  if(k==="cleanse")c.globalAlpha*=.62;
  c.translate(x,y);
  if(k==="mark")c.rotate(t*.025);
  if(k==="stun"||k==="silence")c.translate(0,pulse*2);
  // Keep the contact edge planted. Animate only the upper edge of the effect.

  const stretch=k==="burn"?7:k==="poison"||k==="heal"||k==="cleanse"||k==="bleed"?3:0;
  const height=h+pulse*stretch;
  c.imageSmoothingEnabled=true;
  c.drawImage(atlas,idx%4*192,Math.floor(idx/4)*192,192,192,-w/2,h/2-height,w,height);
  c.restore();
}
const placement:Record<string,number[]>={
  poison:[0,-17,76,44],bleed:[0,-23,76,50],burn:[0,-25,84,68],
  shield:[0,-45,107,115],pierce:[0,-42,92,80],silence:[0,-97,54,28],
  disarm:[37,-32,39,42],root:[0,-18,83,53],slow:[0,-18,78,49],
  mark:[0,-34,94,64],cleanse:[0,-17,86,50],heal:[0,-16,72,42],
  stun:[0,-102,57,36],stagger:[0,-42,98,97],guard:[43,-40,46,84],weaken:[0,-49,96,100]
};

let border:HTMLCanvasElement|undefined;
function rim(){
  if(border)return border;
  const el=document.createElement("canvas");el.width=el.height=192;
  const c=el.getContext("2d")!;
  c.drawImage(atlases.bodyfx,576,0,192,192,0,0,192,192);
  c.globalCompositeOperation="destination-in";
  const fade=c.createRadialGradient(96,96,63,96,96,81);
  fade.addColorStop(0,"transparent");fade.addColorStop(1,"white");
  c.fillStyle=fade;c.fillRect(0,0,192,192);
  border=el;
  return el;
}
export function paintBreak(c:CanvasRenderingContext2D,age:number,calm:boolean){
  if(!calm && feedback(c,"break",age/15,0,-43,110,108))return;
  if(!atlases.bodyfx.naturalWidth)return;
  const p=calm?.32:Math.min(1,age/15);
  c.save();
  c.translate(0,-43);
  c.globalAlpha*=1-p*p;
  c.imageSmoothingEnabled=true;
  for(let i=0;i<8;i++){
    const angle=(i+.5)*Math.PI/4;
    const dist=(1-(1-p)**3)*(i%2?33:20);
    c.save();
    c.translate(Math.cos(angle)*dist,Math.sin(angle)*dist+9*p*p);
    c.beginPath();c.moveTo(0,0);c.arc(0,0,90,angle-Math.PI/8,angle+Math.PI/8);c.closePath();c.clip();
    c.drawImage(atlases.bodyfx,192,576,192,192,-53,-54,106,108);
    c.restore();
  }
  c.restore();
}
