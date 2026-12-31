import { rankSpan } from "./rankArt";

const sources = import.meta.glob<string>("./assets/relics/*.webp", {
  eager: true, import: "default", query: "?url",
});
const cache = new Map<string, HTMLImageElement>();
function strip(name: string) {
  let img = cache.get(name);
  if (!img) {
    img = new Image();
    img.src = sources["./assets/relics/" + name + ".webp"];
    cache.set(name, img);
  }
  return img;
}

// Interpolate adjacent cells in match time so a seek always restores the same pose.
function frame(c: CanvasRenderingContext2D, name: string, phase: number,
  x: number, y: number, width: number, height: number, opacity = 1) {
  const img = strip(name);
  if (!img.naturalWidth) return;
  const i = Math.floor(phase), t = phase - i, alpha = c.globalAlpha;
  for (let j=0;j<2;j++) {
    const weight = j ? t : 1-t;
    if (!weight) continue;
    c.globalAlpha = alpha * opacity * weight;
    c.drawImage(img, ((i+j)&7)*192,0,192,192,x-width/2,y-height/2,width,height);
  }
  c.globalAlpha = alpha;
}

export type GearMotion = {moving?:boolean, attack?:boolean, victory?:number};
const sequences: Record<number,string> = {
  0:"crimson",3:"wing",11:"fox",13:"star",16:"arc",20:"aurora",
  22:"data",23:"helix",24:"core",26:"holo",
};
export function preloadRelic(id:number) {
  const names=id===28?["reunion"]:id===3 ? ["wing","embers","phoenix"] : sequences[id] ? [sequences[id]] : [];
  return Promise.allSettled(names.map(name=>strip(name).decode()));
}
export function animateRelic(c:CanvasRenderingContext2D,id:number,outfit:number,tick:number,
  muse:boolean, motion:GearMotion) {
  if(id===28){
    starReunion(c,tick);
    return true;
  }
  const ranked = outfit >= 0;
  const name = id===3 && ranked ? "embers" : sequences[id];
  if (!name) return false;
  const image=strip(name);
  if (!image.naturalWidth) return !image.complete || (ranked && id===3);
  const phase=tick/3, angle=tick*Math.PI/36;
  const edge=ranked ? rankSpan[outfit]*4/3 : muse ? 54 : 41;
  c.save();
  c.imageSmoothingEnabled=true;
  if (id===0 || id===26) {
    // Overlap two dissolves, fading in the first frame instead of flashing at the seam.
    for(const offset of [0,4]){
      const u=(phase+offset)%8;
      c.save();
      c.scale(-1,1);
      frame(c,name,u,edge-1+u*2,-46+4*Math.sin(angle+offset),82,78,Math.min(1,u)*.86);
      c.restore();
    }
  } else if(id===13){
    for(let j=0;j<8;j++){
      const a=angle+j*Math.PI/4;
      const size=18+9*Math.sin(2*angle+j);
      frame(c,name,phase+j,Math.min(73,edge+9)*Math.cos(a),-46+43*Math.sin(a),size,size);
    }
  } else for(const side of [-1,1]){
    c.save();
    c.scale(-side,1);
    const p=phase+(side>0?3:0);
    if(id===3){
      if(!ranked){
        c.save();
        c.translate(-13,muse?-48:-38);
        c.rotate(.12*Math.sin(angle*2));
        frame(c,"wing",phase,-32,-25,116,118,.9);
        c.restore();
      }
      if(ranked){
        c.translate(0,-38);
        c.rotate(-.055*Math.sin(angle));
        c.translate(0,38);
      }
      const length=ranked ? edge : 74;
      const rise=ranked ? edge*.57 : 54;
      const flare=motion.attack?1.36:1;
      for(let k=0;k<3;k++){
        const q=(tick/38+k/3)%1;
        const size=(ranked?33:19)*flare*(1-.45*q);
        frame(c,"embers",p+k,-length*(.85-.19*k)-6*q,
          -39-rise*(.84-.25*k)-q*18,size,size*1.22,Math.sin(q*Math.PI));
      }
      if(motion.moving && side===-1)
        frame(c,"embers",phase,-63,-14+4*Math.sin(angle),30,34);
    }else if(id===11){
      for(let j=0;j<3;j++){
        const t=angle*2+j*2.1+side;
        const size=53-j*9;
        frame(c,name,p+2*j,-edge+7*Math.sin(t),-21-j*21+6*Math.cos(t),size,size);
      }
    }else if(id===16){
      frame(c,name,p*1.45,-edge+6*Math.sin(angle*2),-49,65,141,.9);
      frame(c,name,p*1.6+2,-edge+11,-40,39,100,.56);
    }else if(id===20){
      c.rotate(-.21+.1*Math.sin(angle));
      frame(c,name,p,-edge+7,-56+8*Math.sin(angle+side),98,153,.8);
    }else if(id===22){
      for(let j=0;j<3;j++){
        const q=(tick/60+j/3)%1;
        frame(c,name,p+j,-edge+9*Math.sin(angle+j*2),-10-q*89,39,52,Math.sin(Math.PI*q));
      }
    }else if(id===23){
      frame(c,name,p,-edge+5*Math.sin(angle*2),-46,61,116);
    }else if(id===24){
      const size=side<0?42:28;
      frame(c,name,p,-edge,-36+15*Math.sin(angle*side),size,size);
    }
    c.restore();
  }
  if(id===3 && motion.victory!==undefined){
    const q=Math.min(1,motion.victory/45);
    frame(c,"phoenix",phase,0,-66-42*q,100,78,Math.sin(Math.PI*q));
  }
  c.restore();
  return id!==0 && id!==26;
}

// One apparition at a time, synchronized to the replay clock.
function starReunion(c:CanvasRenderingContext2D,tick:number){
  const sheet=strip("reunion");
  if(!sheet.naturalWidth)return;
  const phase=tick/90;
  const index=Math.floor(phase)%11;
  const u=phase-Math.floor(phase);
  const fade=Math.min(1,u*5,(1-u)*4);
  c.save();
  c.imageSmoothingEnabled=true;
  c.globalAlpha*=.91*fade*fade*(3-2*fade);
  c.drawImage(sheet,index*320,0,320,320,-91,-125-10*u,121,121);
  c.restore();
}
