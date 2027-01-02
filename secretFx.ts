import { standingBounds } from "./playerAtlas";
import { animateRelic, type GearMotion } from "./relicAnimation";
import { detailSheet } from "./sharedArt";
import { rankArt, hasRankCircle } from "./rankArt";
// Theme colors follow the vault order.
const designs = [
  // Combat
  ["暗红残影", "ff385d", "ffca84"],
  ["时光沙漏", "ffa843", "78edff"],
  ["镜像棱晶", "61daff", "ffbcff"],
  ["凤凰印记", "ff622f", "ffdf66"],
  ["奥术符文", "af75ff", "79ffff"],
  ["幻影足迹", "58f7e7", "dbffff"],
  ["反噬之刃", "ff526c", "ffdf94"],
  ["翡翠光环", "3dfa98", "fff59c"],
  ["宿敌纹章", "ff6654", "61d4ff"],
  ["孤王王冠", "ffba38", "ff526e"],
  // Companions
  ["天使猫心情", "ffb26a", "fff6c9"],
  ["苍蓝狐火", "2798ff", "73fff5"],
  ["月白兔影", "c0afff", "fff29c"],
  ["星灯流辉", "aa79ff", "ffef68"],
  ["双生爪印", "ff87bd", "79edff"],
  ["不离心结", "ff7295", "ffdc7b"],
  // Weather
  ["雷霆电弧", "ae83ff", "fff678"],
  ["冰晶足迹", "70dfff", "ffffff"],
  ["落樱花雨", "ff8cb3", "ffdd62"],
  ["暗月之印", "9971ff", "ffd790"],
  ["极光星幕", "50efcf", "bb84ff"],
  ["四季流转", "8ae565", "ffad56"],
  // Agent
  ["觉醒之瞳", "45eaff", "ffe78a"],
  ["进化螺旋", "79ff89", "50dfff"],
  ["精密芯核", "47c5ff", "ffcf55"],
  ["复仇准星", "ff475e", "ffbc68"],
  ["超越之阶", "b381ff", "72faff"],
  ["原初棱核", "69ffd2", "fff3a6"],
  ["群星幻影", "ffba4a", "fff3b9"],
  ["流金锦鲤", "ffad31", "ffe396"],
  ["月蝶伴影", "949aff", "eaceff"],
  ["星愿彗尾", "5bcfff", "ffed94"],
] as const;

export const secretRewardNames = designs.map((d) => d[0]);

export const secretIconUrl = (id: number) => `/shared/hd/secrets/${id}.webp`;
const icons = new Map<number, HTMLImageElement>();
export function relicImage(id: number) {
  let img = icons.get(id);
  if (!img) {
    img = new Image();
    img.src = secretIconUrl(id);
    icons.set(id, img);
  }
  return img;
}
const damageThemes = new Set([0, 1, 2, 3, 6, 8, 16, 22, 24, 25, 26]);
export const hasSecretDamage = (id: number) => damageThemes.has(id);
const ink = "#160e29";
const { sin, cos, PI } = Math;
const tau = 2 * PI;

const popupThemes=new WeakMap<HTMLCanvasElement,number>();
// Rasterize at the same resolution as ordinary combat text.
export function secretDigits(id:number,value:string,crit:boolean,label:string){
  const [,base,accent]=designs[id];
  const el=document.createElement("canvas");
  const c=el.getContext("2d")!;
  const caption="900 42px sans-serif", number="italic 900 64px Arial, sans-serif";
  c.font=caption;
  const pad=crit?Math.ceil(c.measureText(label).width)+10:0;
  c.font=number;
  const emblem=56;
  el.width=pad+Math.ceil(c.measureText(value).width)+24+emblem;
  el.height=80;
  // Reward silhouettes remain separate from the text, even on narrow hit labels.
  c.save();
  c.translate(28,40);
  c.fillStyle="#"+accent;
  c.strokeStyle="#"+base;
  c.lineWidth=4;
  c.lineJoin="round";
  const marks:Record<number,string>={
    0:"M-22 18L-8 -13L-2 -13L-15 18Z M-10 18L4 -18H12L-3 18Z M4 18L17 -13H23L10 18Z",
    1:"M-16 -21H16L13 -11L3 0L13 11L16 21H-16L-13 11L-3 0L-13 -11Z",
    2:"M0 -25L19 0L0 25L-19 0Z M0 -25V25M-19 0H19",
    3:"M0 22L-6 10Q-19 8 -23 -16L-6 -4L0 -22L6 -4L23 -16Q19 8 6 10Z",
    6:"M-15 18L-6 4L-13 -2L-10 -5L-4 -2L18 -23L13 -6L1 4L6 11L3 13L-3 9Z",
    8:"M-19 -16L0 -22L19 -16V4L0 23L-19 4Z M-12 -9L10 10M12 -9L-10 10",
    16:"M2 -24L-17 5H-2L-8 25L18 -5H3L13 -24Z",
    22:"M-23 0Q0 -28 23 0Q0 28 -23 0Z M-6 0A6 6 0 1 0 6 0A6 6 0 1 0 -6 0",
    24:"M-9 -12L-22 0L-9 12M9 -12L22 0L9 12M5 -19L-5 19",
    25:"M-18 0A18 18 0 1 0 18 0A18 18 0 1 0 -18 0M-24 0H-8M8 0H24M0 -24V-8M0 8V24",
    26:"M-18 18L0 4L18 18V8L0 -6L-18 8Z M-18 0L0 -14L18 0V-10L0 -24L-18 -10Z"
  };
  const shape=new Path2D(marks[id]);
  c.lineWidth=9;c.strokeStyle=ink;c.stroke(shape);
  if(id!==24&&id!==25)c.fill(shape,"evenodd");
  c.strokeStyle="#"+base;c.lineWidth=4;c.stroke(shape);
  c.restore();
  c.translate(emblem,0);
  c.lineJoin="round";
  c.strokeStyle=ink;
  c.lineWidth=9;
  if(crit){
    c.font=caption;
    c.strokeText(label,6,55);
    c.fillStyle="#ffdf75";
    c.fillText(label,6,55);
  }
  c.font=number;
  const fill=c.createLinearGradient(0,16,0,64);
  fill.addColorStop(0,"#fff");
  fill.addColorStop(.55,"#"+accent);
  fill.addColorStop(1,"#"+base);
  c.strokeText(value,pad+6,65);
  c.strokeText(value,pad+6,61);
  c.fillStyle=fill;
  c.fillText(value,pad+6,61);
  popupThemes.set(el,id);
  return el;
}

export function paintPopup(
  c: CanvasRenderingContext2D,
  tile: HTMLCanvasElement,
  h: number,
  age: number,
) {
  const kick = age < 4 ? sin((PI * age) / 4) : 0;
  const w = (h * tile.width) / tile.height;
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  const id=popupThemes.get(tile);
  const t=Math.min(1,age/14);
  c.scale(1+kick*.14,1+kick*.19);
  if(id===0||id===25||id===26){
    c.save();
    c.globalAlpha*=.35*(1-t);
    for(let j=1;j<=2;j++){
      c.drawImage(tile,-w/2-h*.23*j,-h/2+h*.12*j,w,h);
      c.globalAlpha*=.5;
    }
    c.restore();
  }
  if(id===16)c.translate(Math.sin(age*3)*h*.09*(1-t),0);
  if(id===3)c.translate(0,-h*.35*t);
  if(id===6)c.rotate(-.16*(1-t));
  if(id===1||id===2||id===8||id===22||id===24||id===26){
    c.save();
    c.beginPath();c.rect(-w/2,-h/2,w,h);c.clip();
    c.globalAlpha*=.8;
    c.fillStyle=id===8?"#ff7258":"#adfaff";
    if(id===1)c.fillRect(-w/2,h*.44,w*(1-t),h*.05);
    else if(id===2||id===8)c.fillRect(w*(t-.5),-h/2,h*.08,h);
    else for(let j=0;j<9;j++)c.fillRect(w*((j*7%9)/9-.46),h*((j*.33+1-t)%1-.5),h*.08,h*.055);
    c.restore();
  }
  c.drawImage(tile, -w / 2, -h / 2, w, h);
}


let mask: HTMLCanvasElement | undefined;
const trails = new Set([0, 2, 25, 26]);

// Both the vault and combat draw equipment in the fighter's local coordinates.
export function drawGear(
  c: CanvasRenderingContext2D,
  id: number,
  outfit: number,
  tick: number,
  body: HTMLCanvasElement,
  muse = false,
  motion: GearMotion = {},
  stance?:{x:number;feet:number;height:number},
) {
  const wings = !muse && outfit >= 0;
  // Background silhouettes and skies sit behind rank art. Side effects stay above it.
  const trail = trails.has(id) || id===20 || id===22 || id===23;
  if (trail) drawSecret(c, id, tick, body, muse, wings ? outfit : -1, motion, stance);
  if (wings) {
    c.save();
    c.translate(0, -42);
    c.scale(4 / 3, 4 / 3);
    rankArt(c,outfit,tick/30,1,undefined,stance&&{
      x:stance.x*.75,feet:(stance.feet+42)*.75,height:stance.height*.75
    });
    c.restore();
  }
  if (!trail && id >= 0)
    drawSecret(c, id, tick, body, muse, wings ? outfit : -1, motion, stance);
}

function drawSecret(
  c: CanvasRenderingContext2D,
  id: number,
  tick: number,
  body: HTMLCanvasElement,
  muse: boolean,
  outfit: number,
  motion: GearMotion,
  stance?: {x:number;feet:number;height:number},
) {

  if (!designs[id] || !Number.isFinite(tick)) return;
  if (animateRelic(c,id,outfit,tick,muse,motion)) return;
  const {round} = Math;
  const wings = outfit >= 0;
  if (trails.has(id) || id === 18) {
    const color = "#" + designs[id][1];
    // The lobby samples the idle cycle at 22.5 fps, combat at 30 fps.
    const a = tau * ((motion.poseTick ?? tick) % 72) / 72;
    const spread = 12 + 4*sin(a);
    const wingOffset = wings ? 32 : 0;
    const size = motion.bodySize ?? (muse ? 124 : 96);
    const top = motion.bodyTop ?? (muse ? -116 : -85);
    c.save();
    c.imageSmoothingEnabled = false;
    if (trails.has(id)) {
      if (id===0 || id===26) {
        const light=gearArt(id)[0];
        if (light.naturalWidth) {
          const pose=standingBounds(body);
          const end=-(wingOffset + spread);
          const length=(muse?66:57)+spread;
          c.save();
          c.imageSmoothingEnabled=true;
          c.imageSmoothingQuality="high";
          c.translate(end,top+size*(pose.top+pose.height*.36));
          c.globalAlpha*=.87+.12*sin(a);
          c.drawImage(light,-length,-24,length,43);
          if (id===26) {
            c.globalAlpha*=.48;
            c.drawImage(light,-length*.85,-7,length*.87,27);
          }
          c.restore();
        }
      }
      const res = body.width;
      if (!mask) mask = document.createElement("canvas");
      if (mask.width !== res) mask.width = mask.height = res;
      c.imageSmoothingEnabled = true;
      c.imageSmoothingQuality = "high";
      const g = mask.getContext("2d")!;
      g.setTransform(res/96,0,0,res/96,0,0);
      g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, 96, 96);
      g.drawImage(body, 0, 0, 96, 96);
      g.globalCompositeOperation = "source-in";
      if (id===0) {
        const crimson=g.createLinearGradient(0,8,0,90);
        crimson.addColorStop(0,"#a72254");
        crimson.addColorStop(.58,"#ef234f");
        crimson.addColorStop(1,"#ff3657aa");
        g.fillStyle=crimson;
      } else g.fillStyle=id===25 ? "#ffbf50" : color;
      g.fillRect(0, 0, 96, 96);
      if (id === 25) {
        // Keep the fighter silhouette as a bright tracing along the perimeter.
        g.globalCompositeOperation = "destination-out";
        g.globalAlpha = .55;
        g.drawImage(body,3,3,90,90);
        g.globalAlpha = 1;
      }
      if (id === 26) {
        g.globalCompositeOperation="destination-out";
        g.globalAlpha=.62;
        for (let y = 0; y < 96; y += 2) g.fillRect(0, y, 96, .8);
        g.globalAlpha=1;
      }
      c.save();
      const alpha = c.globalAlpha;
      for (const n of [2, 1]) {
        if (id===25 && n===2) continue;
        c.globalAlpha = alpha * (n === 1 ? 0.58 : 0.26);
        c.drawImage(
          mask,
          -size / 2 + (id===25 ? 12+5*cos(a) : -(n * spread + wingOffset)),
          top,
          size,
          size,
        );
      }
      c.restore();
    }
    if (id === 18) {
      const radius = muse ? 51 : wings ? 55 : 39;
      const alpha = c.globalAlpha;
      // Stagger depth, descent and flutter. Keep the central face clear.
      for (let i = 0; i < 10; i++) {
        const q = (tick / (185 + (i*37)%81) + i * .618) % 1;
        const phase = q * tau + i * 2.4;
        const side = (i*7)%10 < 4 ? 1 : -1;
        const x = side * (radius + (i % 5 - 2) * 8) + 12 * sin(phase) + 6 * sin(phase * 2);
        const y = -122 + 136 * q;
        const width = 2 + round(4 * Math.abs(cos(phase * 2)));
        c.globalAlpha = alpha * Math.min(1, q * 9, (1 - q) * 7) * (i % 3 ? 1 : .72);
        const sheet = detailSheet("particles");
        if (!sheet.naturalWidth) continue;
        const size = i%3 ? 11 : 8;
        c.save();
        c.imageSmoothingEnabled = true;
        c.translate(x,y);
        c.rotate(phase*2);
        c.scale(.45+width/10,1);
        c.drawImage(sheet,0,0,64,64,-size/2,-size/2,size,size);
        c.restore();
      }
    }
    c.restore();
    return;
  }
  const phase = tick * tau / 90;
  const frames = gearArt(id);
  const ring = frames[Math.floor(tick/90)%frames.length];
  const radius = muse ? 56 : hasRankCircle(outfit) ? 65 : 49;
  c.save();
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  if (ring?.naturalWidth && (id===4 || id===10 || id===11 || id===12)) {
    const t = tick*tau/180;
    c.translate(stance?.x ?? 0,stance?.feet ?? 0);
    const edge = radius*.78;
    const width = id===4 ? 45 : id===11 ? 59 : id===12 ? 50 : 41;
    const height = width*ring.naturalHeight/ring.naturalWidth;
    if (id===4) {
      c.translate(-edge*.49,0);
      c.rotate(-.42);
    } else if (id===12) {
      c.translate(-edge,-42+3*sin(t));
    } else if (id===10) {
      c.translate(-edge,1);
    } else {
      c.translate(-edge-4*cos(t),-3-5*(1+sin(t)));
    }
    c.globalAlpha *= .83+.11*cos(t);
    c.drawImage(ring,-width/2,-height,width,height);
    c.restore();
    return;
  }
  if (ring?.naturalWidth) {
    const slash = id===6 || id===8;
    const size = radius * (slash ? 2.32 : 2.04);
    const height = size * (slash ? .76 : .49);
    c.save();
    c.globalAlpha *= (hasRankCircle(outfit) ? .59 : .82) + .09*sin(phase);
    if (slash) {
      c.translate(0,-32);
      c.rotate(.10*sin(phase));
      c.globalAlpha *= motion.attack ? 1 : .78;
    } else {
      const bounds = stance ? null : standingBounds(body);
      const span = muse ? 124 : 96;
      c.translate(stance?.x ?? bounds!.axis*span,
        stance?.feet ?? (bounds!.top+bounds!.height)*span-(muse ? 116 : 85));
    }
    if (id===24) {
      const pulse = 1 + .06*sin(phase*2);
      c.scale(pulse,pulse);
      c.drawImage(ring,-size/2,-height/2,size,height);
    } else if (id===14) {
      for (const side of [-1,1])
        c.drawImage(ring,side*radius*.64-size*.28,-height*.32+side*4,size*.56,height*.64);
    } else {
      if (id===19) c.scale(-1,1.55);
      if (id===29) c.scale(1.16,.75);
      const next=frames[(Math.floor(tick/90)+1)%frames.length];
      const u=frames.length>1 && next?.naturalWidth ? Math.max(0,(tick%90-60)/30) : 0;
      const blend=u*u*(3-2*u);
      const opacity=c.globalAlpha;
      c.globalAlpha=opacity*(1-blend);
      c.drawImage(ring,-size/2,-height/2,size,height);
      if(blend>0){
        c.globalAlpha=opacity*blend;
        c.drawImage(next,-size/2,-height/2,size,height);
      }
    }
    c.restore();
  }
  const particles = detailSheet("particles");
  const count = id===30 ? 3 : id===29 ? 2 : id===17 || id===21 ? 8 : 0;
  for(let i=0;i<count;i++) {
    const q=(tick/90+i*.618)%1, a=q*tau+i*2.4;
    const falling = id===17;
    const x=id===29 ? radius*cos(q*tau) : (i%2?1:-1)*(radius*.84 + 14*sin(a+i) + (i%4-1.5)*7);
    const y=id===29 ? -10+12*sin(q*tau) : falling ? -116+122*q : -5-q*(id>=29?90:32);
    c.save();
    c.globalAlpha*=Math.sin(q*PI)*.87;
    c.translate(x,y);
    if (id===29 || id===30) {
      const sprite = relicImage(id);
      const w = id===29 ? 27 : 15;
      c.rotate(.35*sin(a));
      c.scale((i%2?1:-1)*(id===30?.38+.62*Math.abs(cos(a*4)):1),1);
      if (sprite.naturalWidth) c.drawImage(sprite,-w/2,-w/2,w,w);
    } else if (particles.naturalWidth) {
      const index = id===17 ? 5 : [0,6,7,5][i%4];
      const r = falling ? 5 : 3;
      c.rotate(a);
      c.drawImage(particles,index%4*64,Math.floor(index/4)*64,64,64,-r,-r,2*r,2*r);
    }
    c.restore();
  }
  c.restore();
}

// Effects are separate from the inventory icons. Sequence-based relics use animateRelic.
const effects: Record<number,number[]> = {
  0:[22],26:[23],1:[9],4:[18],5:[4],6:[2],7:[8],8:[1],9:[3],
  10:[20],11:[21],12:[19],14:[13],15:[15],17:[7],19:[5],21:[15,8,6,7],
  24:[11],27:[16],29:[4],30:[12],31:[17],
};
const sprites = new Map<number,HTMLImageElement>();
const cachedFrames = new Map<number,HTMLImageElement[]>();
export function gearArt(id:number) {
  const cached = cachedFrames.get(id);
  if (cached) return cached;
  const frames = (effects[id] ?? []).map(index=>{
    let img=sprites.get(index);
    if (!img) {
      img=new Image();
      img.src="/shared/hd/secrets/fx"+index+".webp";
      sprites.set(index,img);
    }
    return img;
  });
  cachedFrames.set(id,frames);
  return frames;
}
