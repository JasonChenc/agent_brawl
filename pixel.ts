import {hasAtlas,atlasSprite} from "./atlasMotion";
import {feedback} from "./combatFeedback";
import {museOf} from "./muses";
import {museFrame,museFx} from "./museArt";
import { drawFrostBlade } from "./frostBlade";
import { heldWeapon } from "./weaponPortrait";
import { drawGothic } from "./gothicPresets";
import { colors, presets } from "./engine";
// Rasterize once per command. Palette bands stay aligned to the layer grid across poses.
const detailCache = new WeakMap<object, {tile: HTMLCanvasElement, x:number, y:number}>();
function paintDetail(ctx: CanvasRenderingContext2D, cmd: any) {
  let entry = detailCache.get(cmd);
  if (!entry) {
    const path = cmd.points ?? [cmd.from,cmd.control,cmd.to];
    const xs = path.map(v=>v[0]), ys = path.map(v=>v[1]);
    const pad = Math.floor((cmd.width ?? 1)/2);
    const x = Math.min(...xs)-pad, y = Math.min(...ys)-pad;
    const w = Math.max(...xs)-x+pad+1, h = Math.max(...ys)-y+pad+1;
    const {c,poly,rect} = sheet(w,h);
    if (cmd.op === "curve") {
      const n = 2*Math.max(w,h);
      for (let j=0;j<=n;j++) {
        const t=j/n, u=1-t;
        const at=(v:number[])=>u*u*v[0]+2*u*t*v[1]+t*t*v[2];
        rect(cmd.color,at(xs)-x-pad,at(ys)-y-pad,cmd.width,cmd.width);
      }
    } else {
      poly(cmd.color,...path.flatMap(([u,v])=>[u-x,v-y]));
      c.globalCompositeOperation="source-atop";
      const stops = {
        metal:[1,2,2,1,1,0,0,1,1,0],
        cloth:[2,1,1,1,1,1,1,0,0,0],
        glass:[0,1,2,2,1,0,1,1,2,1],
        hair:[1,1,2,1,1,1,0,0,1,0],
      }[cmd.material];
      const palette=[cmd.shadow,cmd.color,cmd.shine];
      for (let i=0;i<10;i++) {
        const top=Math.round(h*i/10), end=Math.round(h*(i+1)/10);
        rect(palette[stops[i]],0,top,w,end-top);
      }
    }
    entry={tile:c.canvas,x,y};
    detailCache.set(cmd,entry);
  }
  ctx.drawImage(entry.tile,entry.x,entry.y);
}
export function sheet(width: number, height: number) {
  const el = document.createElement("canvas");
  el.width = width;
  el.height = height;
  const c = el.getContext("2d")!;
  const rect = (col: string, x: number, y: number, w = 1, h = 1) => {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  // Integer scanlines keep every edge crisp.
  function poly(col: string, ...v: number[]) {
    for (
      let y = Math.min(...v.filter((_, i) => i % 2));
      y < Math.max(...v.filter((_, i) => i % 2));
      y++
    ) {
      const cuts: number[] = [];
      for (let a = 0; a < v.length; a += 2) {
        const b = (a + 2) % v.length;
        if (v[a + 1] > y !== v[b + 1] > y)
          cuts.push(
            Math.round(
              v[a] + ((v[b] - v[a]) * (y - v[a + 1])) / (v[b + 1] - v[a + 1]),
            ),
          );
      }
      cuts.sort((a, b) => a - b);
      for (let j = 0; j < cuts.length; j += 2)
        rect(col, cuts[j], y, cuts[j + 1] - cuts[j]);
    }
  }
  return { c, rect, poly };
}
export function aura(
  c: CanvasRenderingContext2D,
  tint: string,
  time: number,
  burst = false,
  weapon = -1,
) {
  c.save();
  const pulse = Math.sin(time * 0.28);
  const phase = time * Math.PI / 36;
  if(feedback(c,"spark",time%24/24,0,0,burst?29:14+pulse*3)){
    const tintGlow=c.createRadialGradient(0,0,0,0,0,burst?18:10);
    tintGlow.addColorStop(0,tint+"cc");
    tintGlow.addColorStop(1,tint+"00");
    c.fillStyle=tintGlow;
    c.fillRect(-18,-18,36,36);
    c.restore();
    return;
  }
  const dot = (x:number,y:number,w:number,h:number,color:string) => {
    c.fillStyle=color;
    c.fillRect(Math.round(x),Math.round(y),w,h);
  };
  // Weapon-local particles follow the tip, including custom weapon sprites.
  if (weapon >= 0) {
    c.save();
    if (burst) c.scale(1.35,1.35);
    for (let n=0;n<12;n++) {
      const f=((time+3*n)%36)/36;
      const angle=phase*2+n*Math.PI/6;
      const shine=n%3 ? tint : "#fff9cf";
      c.globalAlpha=.4+.6*Math.sin(f*Math.PI);
      switch(weapon) {
        case 0: // Blade glints
          dot(-f*8+2*Math.sin(angle),f*24,2,3,shine);
          break;
        case 1: // Two orbiting rune bands
          dot(13*Math.cos(angle),6*Math.sin(angle)+4*Math.cos(angle),2,2,shine);
          if(n%3===0) dot(10*Math.cos(-angle),13*Math.sin(-angle),3,3,"#fff");
          break;
        case 2: // Rising forge embers
          dot(8*Math.cos(n*9+f),10-f*25,2,n%2+2,n%2?"#ff9138":"#ffe6a0");
          break;
        case 3: // Capacitor rings
          dot(6*Math.cos(angle)+5*Math.sin(phase),11*Math.sin(angle),2,3,shine);
          break;
        case 4: // Draw into the arrowhead
          dot(-18*(1-f),Math.sin(n*8)*10*(1-f),4,1,shine);
          break;
        case 5: // Paired knife afterimages
          dot(-f*10+(n%2?4:-4),f*19,1,4,shine);
      }
    }
    c.restore();
  }
  const radius = burst ? 21 : 13 + pulse * 2;
  const glow = c.createRadialGradient(0, 0, 0, 0, 0, radius);
  glow.addColorStop(0, tint + "bd");
  glow.addColorStop(1, tint + "00");
  c.globalCompositeOperation = "lighter";
  c.fillStyle = glow;
  c.fillRect(-radius, -radius, 2 * radius, 2 * radius);
  for (let j = 0; j < (burst ? 15 : 7); j++) {
    const age = ((time * (burst ? 1.6 : 1) + j * 13) % 27) / 27;
    const x = Math.round(
      Math.sin(j * 8 + age * 2) * (5 + age * (burst ? 23 : 9)),
    );
    const y = Math.round(7 - age * (burst ? 39 : 26));
    c.globalAlpha = 1 - age;
    c.fillStyle = j % 3 ? tint : "#ffffff";
    c.fillRect(x, y, 1.6, burst ? 4 : 2);
  }
  c.globalAlpha = 0.7 + 0.28 * pulse;
  c.fillStyle = "#fff";
  c.fillRect(-4, 0, 9, 1);
  c.fillRect(0, -5, 1, 11);
  c.restore();
}
export const tips = new WeakMap<HTMLCanvasElement, DOMPoint>();
export function sprite(...args:Parameters<typeof paintSprite>) {
  if(hasAtlas(args[0])){
    const motion=args[3]
    const canvas=atlasSprite(args[1]??0,args[2]??"full",typeof motion==="object"?motion:undefined,args[0])
    tips.set(canvas,new DOMPoint(20,23))
    return canvas
  }
  if(museOf(args[0])){
    const body=museFrame(args[0]);
    tips.set(body,new DOMPoint(57,37));
    return body;
  }
  const canvas=paintSprite(...args);
  const tip=tips.get(canvas);
  if(tip && canvas.width>72) tips.set(canvas,new DOMPoint(tip.x*72/canvas.width,tip.y*72/canvas.width));
  if(canvas.width===72 && args[3]!==true && args[0].art){
    // Scale2x only joins matching edge neighbours; keep isolated details and the logical grip.
    const src=canvas.getContext("2d")!.getImageData(0,0,72,72);
    const pixels=new Uint32Array(src.data.buffer);
    const dst=new ImageData(144,144), out=new Uint32Array(dst.data.buffer);
    for(let y=0;y<72;y++)for(let x=0;x<72;x++){
      const i=y*72+x,j=288*y+x*2,e=pixels[i];
      const n=y?pixels[i-72]:e,l=x?pixels[i-1]:e,
            r=x<71?pixels[i+1]:e,b=y<71?pixels[i+72]:e;
      const corner=n!==b&&l!==r;
      out[j]=corner&&l===n?l:e;
      out[j+1]=corner&&r===n?r:e;
      out[j+144]=corner&&l===b?l:e;
      out[j+145]=corner&&r===b?r:e;
    }
    canvas.width=canvas.height=144;
    canvas.getContext("2d")!.putImageData(dst,0,0);
  }
  if(args[0].polished) polishSprite(canvas);
  return canvas;
}

// Light the upper edge of each material, leaving silhouette and transparency intact.
function polishSprite(canvas:HTMLCanvasElement){
  const ctx=canvas.getContext("2d")!, w=canvas.width;
  const image=ctx.getImageData(0,0,w,w), pixels=image.data;
  const light=new Uint16Array(w*w);
  for(let i=0;i<light.length;i++) light[i]=pixels[4*i]+2*pixels[4*i+1]+pixels[4*i+2];
  for(let i=w+1;i<light.length-w-1;i++){
    if(pixels[4*i+3]<240 || light[i]<174)continue;
    const edge=light[i]-light[i-w]>105 || light[i]-light[i-1]>150;
    const shade=light[i]-light[i+w]>96;
    for(let j=0;j<3;j++){
      const a=4*i+j;
      if(edge) pixels[a]+=(255-pixels[a])*(.24-j*.035);
      else if(shade) pixels[a]*=.77+j*.04;
    }
  }
  ctx.putImageData(image,0,0);
}

function paintSprite(
  f: any,
  pose = 0,
  part: "full" | "body" | "weapon" = "full",
  legacy: boolean | {
    blink?: boolean;
    rise: number;
    flutter: number;
    grip: number;
    stride: number;
    lift: number;
  } = false,
) {
  const motion = typeof legacy === "object" ? legacy : undefined;
  const scale=Math.max(1,...(f.art?.layers.map(l=>(l.grid??72)/72)??[]));
  const base = sheet(72*scale,72*scale);
  base.c.scale(scale,scale);
  const { c, rect: r, poly: p } = base;

  if (legacy !== true && !f.art && f.name === "霜刃" &&
      [f.head, f.weapon, f.color, f.armor, f.boots, f.back, f.visor].every(v => v === 0)) {
    const tip = drawFrostBlade(base, pose, part, motion, sheet);
    if (tip) tips.set(c.canvas, tip);
    return c.canvas;
  }

  if (legacy !== true && !f.art && Number.isInteger(f.head) && f.head > 0 && f.head <= 5) {
    const preset = presets[f.head];
    if (f.name === preset.name && (["weapon","color","armor","boots","back","visor"] as const)
        .every(key => f[key] === preset[key])) {
      const tip = drawGothic(base, f.head, pose, part, motion, sheet);
      if (tip) tips.set(c.canvas, tip);
      return c.canvas;
    }
  }

  function layer(part: string, dx = 0, dy = 0, target = base) {
    const { c, rect: r, poly: p } = target;
    if (!f.art) return;
    c.save();
    c.translate(dx, dy);
    const [x, y, width, height] = {
      back: [0, 4, 36, 64],
      boots: [21, 51, 20, 16],
      body: [17, 33, 32, 27],
      hand: [11, 32, 18, 22],
      blink: [14, 19, 38, 19],
      face: [14, 19, 38, 19],
      head: [3, 0, 57, 38],
      weapon: [17, 0, 39, 59],
      fx: [0, 0, 72, 72],
    }[part];
    c.beginPath();
    c.rect(x, y, width, height);
    c.clip();
    for (const l of f.art.layers)
      if (l.part === part) {
        c.save();
        if(l.grid)c.scale(72/l.grid,72/l.grid);
        for (const cmd of l.commands) {
          const col = cmd.color,
            [u, v] = cmd.at ?? [0, 0];
          if (cmd.op === "curve" || cmd.op === "facet") paintDetail(c,cmd);
          if (cmd.op === "polygon") p(col, ...cmd.points.flat());
          if (cmd.op === "pixel") r(col, u, v);
          if (cmd.op === "rect")
            r(col, u, v, ...(cmd.size as [number, number]));
          if (cmd.op === "circle")
            for (let i = -cmd.radius; i <= cmd.radius; i++) {
              const half = Math.floor(Math.sqrt(cmd.radius ** 2 - i * i));
              r(col, u - half, v + i, half * 2 + 1);
            }
          if (cmd.op === "line") {
            const [a, b] = cmd.from,
              X = cmd.to[0] - a,
              Y = cmd.to[1] - b,
              n = Math.max(1, Math.abs(X), Math.abs(Y));
            for (let i = 0; i <= n; i++)
              r(col, a + (i * X) / n, b + (i * Y) / n);
          }
        }
        c.restore();
      }
    c.restore();
  }
  const has = (part: string) => f.art?.layers.some((l) => l.part === part);
  const a = colors[f.color],
    k = "#0e0c21",
    b = "#272440",
    s = "#514b72",
    w = "#fff9eb",
    g = "#ffc773",
    h = f.head;
  const dark = [
    "#23609c",
    "#9c234e",
    "#5335a1",
    "#a94c29",
    "#237567",
    "#9f357a",
  ][f.color];
  const light = [
    "#d6f8ff",
    "#ffcb81",
    "#edd8ff",
    "#ffefc6",
    "#c6ffc1",
    "#ffdcf7",
  ][f.color];
  const run = motion?.stride ?? (pose === 1 ? 5 : pose === 2 ? -4 : 0),
    attack = pose === 3 ? -1 : pose === 4 ? 1 : 0;
  c.save();
  c.translate(attack * 2, run ? 1 : 0);
  // trailing fabric, pinions and propulsion pack
  const wave = motion?.flutter ?? run + attack * 3;
  if (has("back")) layer("back", 0, Math.round(wave / 3));
  else if (!f.back) {
    p(
      k,
      29,
      32,
      15,
      40,
      2,
      38 + wave,
      10,
      48,
      3,
      59 + wave,
      18,
      57,
      28,
      61,
      38,
      37,
    );
    p(dark, 28, 34, 15, 42, 5, 41 + wave, 14, 48, 6, 57 + wave, 28, 53);
    p(a, 25, 37, 13, 45, 7, 42 + wave, 16, 47, 9, 55 + wave, 20, 47);
    p(b, 27, 40, 14, 55, 24, 58);
  } else if (f.back === 1) {
    for (let j = 0; j < 4; j++) {
      let y = 13 + j * 9 + wave;
      p(k, 27, 38, 3 + j, y, 9 + j, y + 14, 24, 49);
      p(j % 2 ? dark : a, 26, 40, 5 + j, y + 4, 12 + j, y + 13, 23, 46);
      p(light, 23, 38, 5 + j, y + 4, 14 + j, y + 10);
    }
  } else {
    p(k, 12, 28, 25, 34, 22, 48, 10, 48);
    r(s, 13, 33, 6, 11);
    r(a, 13, 39, 6, 3);
    p(a, 12, 48, 18, 48, 9, 58 + wave);
    p(w, 13, 48, 16, 48, 12, 54);
  }
  c.restore();
  for (const sign of [1, -1]) {
    const x = 32 + sign * 8 + sign * run,
      y =
        57 -
        (motion ? Math.max(0, motion.lift * sign) : run * sign > 0 ? 4 : 0);
    p(
      k,
      32,
      44,
      40,
      47,
      x + 5,
      y,
      x + 9,
      y + 5,
      x + 9,
      y + 8,
      x - 6,
      y + 8,
      x - 6,
      y,
    );
    r(b, x - 4, y - 2, 8, 8);
    r(s, x - 3, y - 1, 7, 3);
    r(a, x - 5, y + 1, 10, 2);
    r(dark, x - 4, y + 5, 11, 2);
    r(light, x + 2, y + 4, 4, 1);
    if (f.boots === 1) p(g, x - 5, y, x - 10, y - 3, x - 6, y + 4);
    if (f.boots === 2) r(w, x, y - 1, 2, 6);
    layer("boots", x - 32, y - 57);
  }
  c.translate(attack * 3, motion?.rise ?? (run ? 1 : pose === 3 ? 3 : 0));
  p(
    k,
    22,
    33,
    43,
    32,
    48,
    43,
    43,
    48,
    47,
    55,
    36,
    54,
    32,
    51,
    19,
    56,
    23,
    46,
    17,
    42,
  );
  p(dark, 24, 36, 42, 36, 42, 50, 33, 47, 22, 53);
  for (let i = 0; i < 3; i++) {
    const y = 37 + i * 4;
    p(
      f.armor === 2 ? a : s,
      24,
      y,
      34,
      y + 3,
      42,
      y,
      40,
      y + 4,
      34,
      y + 6,
      24,
      y + 3,
    );
    r(light, 26, y + 1, 4, 1);
  }
  if (f.armor === 1) {
    p(dark, 23, 45, 41, 45, 48, 58, 36, 55, 33, 51, 30, 58, 17, 60);
    p(a, 21, 50, 25, 50, 20, 58, 17, 59);
  }
  r(k, 23, 46, 20, 3);
  r(g, 32, 45, 5, 5);
  r(dark, 33, 46, 3, 3);
  layer("body");
  p(k, 19, 34, 30, 37, 23, 51, 13, 50);
  p(dark, 20, 35, 27, 38, 22, 46, 15, 45);
  r(a, 18, 37, 6, 3);
  r(w, 20, 37, 3, 1);
  r(s, 16, 46, 6, 3);
  layer("hand");
  // helmet and eyes
  p(k, 15, 20, 21, 13, 38, 10, 49, 18, 51, 29, 43, 37, 24, 37, 13, 31);
  p(dark, 16, 22, 22, 14, 37, 12, 47, 18, 49, 29, 42, 35, 24, 34, 15, 30);
  p(k, 23, 24, 40, 19, 48, 22, 47, 30, 40, 34, 28, 32);
  for (const x of [30, 42]) {
    if(motion?.blink && !has("face") && !f.visor){r(a,x,28,4,1);continue;}
    r(a, x, 25, 4, 5);
    r(w, x + 1, 25, 2, 3);
    r(light, x, 30, 3, 1);
  }
  if (f.visor === 1) {
    r(a, 27, 25, 21, 3);
    r(w, 31, 25, 12);
  }
  if (f.visor === 2) {
    p(b, 26, 27, 38, 30, 48, 27, 42, 35, 32, 34);
    r(g, 37, 30, 2, 3);
  }
  layer("face");
  if(motion?.blink) layer("blink");
  if (has("head")) layer("head");
  else if (h === 0 || h === 5) {
    for (let x of [17, 39]) {
      const tip = x === 17 ? x - 6 : x + 9,
        y = h === 5 ? 1 : 6;
      p(k, x - 2, 21, tip, y, tip + 5, y + 1, x + 10, 17);
      p(light, x, 20, tip + 2, y + 3, x + 8, 16);
      p(a, x + 3, 20, tip + 3, y + 6, x + 7, 16);
    }
    p(
      light,
      11,
      27,
      21,
      15,
      34,
      11,
      46,
      15,
      50,
      23,
      40,
      20,
      35,
      25,
      35,
      20,
      24,
      29,
      24,
      35,
      16,
      32,
      12,
      35,
      16,
      26,
    );
    p(w, 14, 24, 23, 16, 36, 12, 29, 18, 21, 20);
    p(a, 17, 29, 27, 21, 21, 33);
    p(dark, 35, 14, 40, 17, 37, 20);
  } else if (h === 2) {
    p(k, 5, 27, 19, 17, 23, 8, 40, 2, 35, 8, 46, 17, 56, 21, 52, 25, 17, 29);
    p(dark, 10, 26, 22, 17, 24, 10, 36, 5, 32, 9, 45, 19, 53, 22);
    p(a, 18, 21, 25, 10, 35, 6, 28, 12, 26, 19);
    p(g, 16, 22, 45, 17, 48, 20, 17, 25);
    r(w, 32, 17, 4, 5);
  } else if (h === 1) {
    p(b, 16, 23, 24, 12, 34, 8, 45, 14, 50, 23, 38, 20, 34, 24, 23, 22, 19, 34);
    for (const x of [17, 42]) {
      let tip = x === 17 ? 8 : 55;
      p(k, x, 23, tip, 5, x + 7, 18, x + 6, 24);
      p(g, x + 1, 21, tip, 6, x + 6, 19, x + 5, 22);
    }
    p(a, 27, 13, 35, 10, 39, 20, 36, 17, 34, 22);
    r(w, 30, 30, 2, 4);
    r(w, 43, 30, 2, 4);
  } else if (h === 3) {
    p(s, 14, 24, 22, 13, 41, 14, 50, 22, 26, 23, 22, 32, 14, 30);
    r(g, 24, 15, 17, 4);
    r(w, 26, 15, 8);
    r(k, 13, 20, 10, 12);
    r(a, 14, 22, 6, 8);
    r(b, 16, 23, 3, 5);
    r(a, 16, 9, 2, 11);
  } else {
    p(a, 14, 26, 18, 16, 40, 12, 49, 21, 25, 24, 19, 33);
    for (const x of [18, 37]) {
      r(k, x, 9, 10, 11);
      r(light, x + 1, 10, 8, 8);
      r(k, x + 4, 12, 4, 5);
      r(w, x + 5, 12, 2, 2);
    }
    p(dark, 13, 29, 22, 24, 20, 33);
  }
  p(k, 19, 31, 34, 35, 46, 32, 42, 39, 30, 41, 20, 37);
  p(a, 20, 32, 33, 36, 45, 33, 40, 38, 30, 39);
  r(g, 24, 35, 4, 4);
  layer("fx");
  // weapon pivot anchored at the fist
  if (part === "body") return c.canvas;
  if (part === "weapon") {
    c.resetTransform();
    c.scale(scale,scale);
    c.clearRect(0, 0, 72, 72);
    c.translate(36, 36);
  } else c.translate(46 + attack * 5, 43 - attack * 2 + (motion?.grip ?? 0));
  if(part==="full" && scale===3 && !has("weapon")){
    const shift=[2,7,5,9,13,4][f.weapon];
    c.translate(shift,2);
    r(k,-shift-2,-3,shift+4,7);
    r(s,-shift,-2,shift,4);
  }
  c.shadowColor = f.weaponTint ?? colors[f.color];
  c.shadowBlur = 4;
  const custom = has("weapon");
  if(part==="full" && f.weapon===2 && !custom){
    c.translate(-1,0);
    c.scale(attack>0?.54:.75,1);
  }
  if (f.weapon === 3) c.translate(-6 - attack * 4, -6);
  else if (f.weapon === 4) c.translate(-1, -5);
  else {
    c.rotate(
      part === "weapon"
        ? 0
        : f.weapon === 1
          ? attack > 0
            ? 0.64
            : 0.2
          : attack < 0
            ? -0.96
            : attack > 0
              ? 1.18
              : 0.32,
    );
    if (custom && f.weapon === 5) c.scale(1, 0.63);
  }
  if (custom) {
    const blade = sheet(72*scale,72*scale);
    blade.c.scale(scale,scale);
    layer("weapon", 0, 0, blade);
    c.imageSmoothingEnabled = false;
    // Fit the extended blade around the fist without moving the grip.
    const reach=part==="full" && attack>0 && (f.weapon===0 || f.weapon===2) ? .6 : 1;
    c.save();
    c.scale(reach,reach);
    c.drawImage(blade.c.canvas, -36, -36,72,72);
    const [tx, ty] = [
      [1, -30],
      [0, -25],
      [11, -23],
      [17, 1],
      [13, 0],
      [1, -30],
    ][f.weapon];
    tips.set(c.canvas, c.getTransform().transformPoint({ x: tx, y: ty }));
    c.restore();
  } else {
    tips.set(c.canvas, heldWeapon(c, f.weapon, attack, f.weaponTint ? [dark,f.weaponTint,"#fffaf0"] : [dark, a, light]));
  }
  c.shadowBlur = 0;
  if(scale===3 && !custom){
    const gauntlet=c;
    gauntlet.scale(1/3,1/3);
    r(k,-12,-10,24,21);r(s,-10,-8,20,16);
    r(dark,-9,3,18,5);
    for(let i=-8;i<=4;i+=6){
      r(k,i,-6,6,10);r(light,i,-6,5,7);r(w,i,-6,4,2);
    }
    r(a,-8,5,16,2);
    return c.canvas;
  }
  r(k, -5, -4, 10, 9);
  r(s, -4, -3, 8, 5);
  r(light, -2, -3, 5, 2);
  return c.canvas;
}

// Keep the boots planted at rest. Sample motion on the same clock as replay.
export function fighterCycle(f: any, legacy=false) {
  const frames = new Map<number, HTMLCanvasElement>();
  return (tick: number, running = false) => {
    const period = running ? 12 : 72;
    const frame = Math.floor(tick) % period;
    const key = frame + (running ? 72 : 0);
    if (!frames.has(key)) {
      const a = (frame * 2 * Math.PI) / period;
      const wave = (phase: number, size: number) =>
        Math.round(Math.sin(phase) * size);
      frames.set(
        key,
        sprite(f, 0, "full", legacy || {
          blink: !running && frame>=47 && frame<51,
          rise: running ? wave(2 * a + Math.PI / 2, 1) : wave(a, 1.6),
          flutter: running ? wave(a - 0.6, 4) : wave(a - 0.9, 3),
          grip: wave(a + 1.2, 1),
          stride: running ? wave(a, 5) : 0,
          lift: running ? wave(a + Math.PI / 2, 5) : 0,
        }),
      );
    }
    return frames.get(key)!;
  };
}
