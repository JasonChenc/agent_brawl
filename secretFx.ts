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
  ["星轨王冠", "ffba4a", "fff3b9"],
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
const digits: Record<string, number[]> = {
  "−": [0, 0, 0, 15, 15, 0, 0],
  0: [14, 27, 27, 27, 27, 27, 14],
  1: [6, 14, 6, 6, 6, 6, 15],
  2: [30, 3, 3, 14, 24, 24, 31],
  3: [30, 3, 3, 14, 3, 3, 30],
  4: [3, 7, 15, 27, 31, 3, 3],
  5: [31, 24, 24, 30, 3, 3, 30],
  6: [14, 24, 24, 30, 27, 27, 14],
  7: [31, 3, 3, 6, 6, 12, 12],
  8: [14, 27, 27, 14, 27, 27, 14],
  9: [14, 27, 27, 15, 3, 3, 14],
};
const ink = "#160e29";
const { round, sin, cos, PI } = Math;
const tau = 2 * PI;

// A stepped incline, two-tone bevel and hard extrusion stay crisp at small sizes.
export function secretDigits(
  id: number,
  value: string,
  crit: boolean,
  label: string,
) {
  const [, base, accent] = designs[id];
  const el = document.createElement("canvas");
  const c = el.getContext("2d")!;
  c.font = "bold 8px sans-serif";
  const pad = crit ? Math.ceil(c.measureText(label).width) + 3 : 0;
  el.width = pad + 6 * value.length + 5;
  el.height = 12;
  if (crit) {
    c.font = "bold 8px sans-serif";
    c.lineWidth = 2;
    c.strokeStyle = ink;
    c.strokeText(label, 1, 9);
    c.fillStyle = "#ffdb5c";
    c.fillText(label, 1, 9);
  }
  for (const layer of [0, 1, 2]) {
    [...value].forEach((d, i) =>
      digits[d]?.forEach((bits, y) => {
        for (let x = 0; x < 5; x++)
          if (bits & (16 >> x)) {
            const u = pad + 1 + 6 * i + x + Math.floor((7 - y) / 3);
            if (!layer) {
              c.fillStyle = ink;
              c.fillRect(u - 1, y + 1, 3, 5);
            } else if (layer === 1) {
              c.fillStyle = crit ? "#ae3315" : "#482753";
              c.fillRect(u, y + 3, 1, 2);
            } else {
              c.fillStyle =
                y < 2 ? "#fffef4" : y < 4 ? "#" + accent : "#" + base;
              c.fillRect(u, y + 2, 1, 1);
            }
          }
      }),
    );
  }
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
  c.imageSmoothingEnabled = false;
  c.scale(1 + kick * 0.22, 1 + kick * 0.35);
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
) {
  const wings = !muse && outfit >= 0;
  // Background silhouettes and skies sit behind rank art. Side effects stay above it.
  const trail = trails.has(id) || id===20 || id===22 || id===23;
  if (trail) drawSecret(c, id, tick, body, muse, wings ? outfit : -1, motion);
  if (wings) {
    c.save();
    c.translate(0, -42);
    c.scale(4 / 3, 4 / 3);
    rankArt(c, outfit, tick / 30);
    c.restore();
  }
  if (!trail && id >= 0)
    drawSecret(c, id, tick, body, muse, wings ? outfit : -1, motion);
}

function drawSecret(
  c: CanvasRenderingContext2D,
  id: number,
  tick: number,
  body: HTMLCanvasElement,
  muse: boolean,
  outfit: number,
  motion: GearMotion,
) {
  const wings = outfit >= 0;
  const circle = hasRankCircle(outfit);
  if (!designs[id] || !Number.isFinite(tick)) return;
  if (animateRelic(c,id,outfit,tick,muse,motion)) return;
  const [, base, accent] = designs[id],
    color = "#" + base,
    light = "#" + accent;
  const p = (Math.floor(tick) % 90) / 90,
    a = tau * p;
  const img = relicImage(id);
  c.save();
  c.imageSmoothingEnabled = false;
  const box = (col: string, x: number, y: number, w: number, h: number) => {
    c.fillStyle = col;
    c.fillRect(round(x), round(y), w, h);
  };
  const item = (x: number, y: number, size: number, alpha = 1) => {
    if (!img.naturalWidth) return;
    c.save();
    c.globalAlpha *= alpha;
    c.drawImage(img, round(x - size / 2), round(y - size / 2), size, size);
    c.restore();
  };
  const particles = detailSheet("particles");
  function particle(index: number, x: number, y: number, size: number, angle = 0, stretch = 1) {
    if (!particles.naturalWidth) return false;
    c.save();
    c.translate(round(x),round(y));
    c.rotate(angle);
    c.imageSmoothingEnabled = true;
    c.drawImage(particles, index%4*64, Math.floor(index/4)*64, 64,64,
      -size*stretch/2,-size/2,size*stretch,size);
    c.restore();
    return true;
  }
  const seasons = [0,6,7,5];
  const star = (x: number, y: number, r: number) => {
    box(color, x - r, y - 1, r * 2 + 2, 3);
    box(color, x - 1, y - r, 3, r * 2 + 2);
    box("#ffffe7", x - 1, y - 1, 3, 3);
  };
  const bounce = Math.max(0, sin(a * 3));
  const raised = wings || muse;
  const top = raised ? -105 : -94;
  const radius = muse ? 51 : wings ? 55 : 39;
  const alpha = c.globalAlpha;
  if (id === 18) {
    // Stagger depth, descent and flutter. Keep the central face clear.
    for (let i = 0; i < 22; i++) {
      const q = (p * (i % 3 ? 1 : 2) + i * .618) % 1;
      const phase = q * tau + i * 2.4;
      const side = i % 2 ? 1 : -1;
      const x = side * (radius + (i % 5 - 2) * 8) + 10 * sin(phase) + 5 * sin(phase * 2);
      const y = -122 + 136 * q;
      const width = 2 + round(4 * Math.abs(cos(phase * 2)));
      const tilt = sin(phase * 3) > 0 ? 2 : -2;
      c.globalAlpha = alpha * Math.min(1, q * 9, (1 - q) * 7) * (i % 3 ? 1 : .72);
      if (particle(0,x,y,i%3 ? 11 : 8,phase*2,.45+width/10)) continue;
      box("#be416d", x, y + 1, width, 4);
      box(color, x, y, width, 4);
      box("#ffb7d3", x + tilt, y - 2, width, 4);
      box("#fff0f6", x + tilt, y - 2, 2, 2);
    }
  } else if (id === 9 || id === 28 || id === 19) {
    const y = (muse ? -117 : -104) + 2 * sin(a);
    item(muse ? -23 : 0, y, muse ? 25 : 30);
    for (const side of [-1, 1])
      star((muse ? -23 : 0) + side * (19 + 3 * cos(a)), y + 4 * sin(a * side), 3);
  } else if (id === 13 || id === 15 || id === 12) {
    for (let i = 0; i < 10; i++) {
      const b = a + i * tau / 10;
      const x = (radius + 7) * cos(b);
      const y = -43 + 46 * sin(b) + 9 * cos(2 * b);
      if (id === 13) {
        if (!particle(3,x,y,i%2 ? 8 : 15,a)) star(x,y,3);
      }
      else if (id === 15) {
        if (particle(4,x,y,11+2*sin(b*3))) continue;
        box(color,x-4,y-2,3,3);
        box(color,x+1,y-2,3,3);
        box(color,x-3,y,6,3);
        box(light,x-1,y+3,2,2);
      } else if (i % 5 === 0) item(x, y, 26);
      else star(x, y, 2);
    }
  } else if (id === 11 || id === 3 || id === 20 || id === 22 || id === 23 || id === 24 || id === 16) {
    for (const side of [-1, 1]) {
      for (let i = 0; i < 14; i++) {
        const q = (p * 2 + i / 14 + side * .1 + 1) % 1;
        const y = -4 - 94 * q;
        const x = side * (radius + 8 * sin(q * tau + a * side));
        c.globalAlpha = alpha * Math.min(1, 6 * q, 6 * (1 - q));
        if (id === 16) {
          const offset = (j:number) => round(9 * sin(j * 3.7 + Math.floor(p * 15) + side));
          for (let k = 0; k < 7; k++) {
            const dx = offset(i) + (offset(i+1) - offset(i)) * k / 7;
            box(color,x+dx,-8-i*7-k,6,3);
            box("#fffde2",x+dx+1,-8-i*7-k,3,2);
          }
        } else if (id === 20) {
          c.globalAlpha *= .55;
          box(i%2 ? light : color,x + side * (i%5)*3,y,4,12+round(8*sin(a+i)));
          if(i%4===0) star(x,y,3);
        } else if (id === 23) {
          const dx = 9 * sin(2 * tau * q + a);
          box(color,x+dx,y,4,4);
          box(light,x-dx,y,3,3);
        } else if (id === 22) {
          const dx = side * (i % 4) * 5;
          box(color,x+dx,y,3,4);
          box("#edffff",x+dx,y,2,2);
          if (i % 3 === 0) box(light,x+dx,y+6,2,6);
        } else if (id === 24) {
          box(color,x,y,2,7);
          if(i%2) box(light,x-2,y,6,2);
          else {box(light,x+4,y,2,7);box(light,x,y+5,5,2);}
        } else {
          const h = -5 - q * (id === 3 ? 92 : 60);
          if (id === 3) {
            const plume = side * (28 + q * 42 + 4 * sin(a + i));
            if (particle(2,plume,h,18+6*q,side*.42-.78)) continue;
            box(color,plume,h,5,10);
            box(color,plume+side*3,h-5,4,7);
            box(light,plume+side*2,h,2,8);
            continue;
          }
          const fx = x + side * (9 * sin(q * 12) - 8);
          if (particle(1,fx,h,22-10*q,.25*sin(a+i))) continue;
          box(color,fx,h,6,10);
          box(color,fx+side*3,h-4,4,6);
          box(light,fx+1,h+3,3,6);
        }
      }
    }
  } else if (id === 10) {
    const y = top - 4 * bounce;
    item(-43, y, 38 + round(3 * bounce));
    const heart = [54, 127, 127, 62, 28, 8];
    const lift = (p * 2) % 1;
    c.translate(-67, round(y + 5 - 16 * lift));
    c.globalAlpha *= Math.min(1, (1 - lift) * 5);
    for (const border of [1, 0])
      heart.forEach((bits, row) => {
        for (let x = 0; x < 7; x++)
          if (bits & (1 << x))
            box(
              border
                ? ink
                : row === 1 && x === 1
                  ? "#fff"
                  : row < 3
                    ? "#ff799b"
                    : "#eb315c",
              x * 2 - 7 - border,
              row * 2 - 6 - border,
              2 + 2 * border,
              2 + 2 * border,
            );
      });
  } else if (id === 5 || id === 14 || id === 17) {
    for (let i = 0; i < 3; i++) {
      const q = (p * 2 + i / 3) % 1;
      const x = circle ? -40 - 36 * q : -21 - 39 * q;
      const y = (circle ? 10 : 0) + (i % 2 ? 3 : -4);
      c.save();
      c.globalAlpha *= 1 - q * .85;
      if (id !== 17 || !particle(5,x,y,21-7*q,a)) item(x,y,round(23-8*q));
      c.restore();
      star(x - 3, y - 9, 2);
    }
  } else if (hasSecretDamage(id)) {
    // Trailing streaks flare behind the relic, never over the fighter's face.
    const y = -52 + round(4 * sin(a));
    for (let i = 0; i < 5; i++) {
      const q = (p * 3 + i / 5) % 1;
      const x = -35 - 19 * q,
        h = y + 8 * i - 16;
      box(i % 2 ? light : color, x, h, round(18 * (1 - q)) + 2, 3);
    }
    if (trails.has(id)) {
      if (!mask) {
        mask = document.createElement("canvas");
        mask.width = mask.height = 96;
      }
      const g = mask.getContext("2d")!;
      g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, 96, 96);
      g.drawImage(body, 0, 0, 96, 96);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = id === 0 ? "#e31c44" : color;
      g.fillRect(0, 0, 96, 96);
      if (id === 26) for (let y = 0; y < 96; y += 4) g.clearRect(0, y, 96, 2);
      const size = muse ? 124 : 96;
      c.save();
      const alpha = c.globalAlpha;
      for (const n of [2, 1]) {
        c.globalAlpha = alpha * (n === 1 ? 0.58 : 0.26);
        c.drawImage(
          mask,
          -size / 2 - round(n * (12 + 4 * sin(2 * a)) + (wings ? 32 : 0)),
          muse ? -116 : -85,
          size,
          size,
        );
      }
      c.restore();
    } else item(-radius, y, 30);
    star(-52, y - 12, round(3 + 2 * sin(a * 3)));
  } else {
    if (circle) {
      // Orbit the outside of the rank seal without drawing a second solid ring.
      item(-66, -5 + 4 * sin(a), 28);
      for (let i = 0; i < 4; i++) {
        const q = (p + i / 4) % 1;
        const x = 116 * q - 58,
          y = 9 + 12 * sin(PI * q);
        if (id === 21 && particle(seasons[i],x,y,14)) continue;
        const tone =
          id === 21 ? ["#ff9fc3", "#95ff71", "#ff9933", "#91e9ff"][i] : color;
        box(tone, x - 9, y, 10, 2);
        box(tone, x - 2, y - 3, 5, 7);
        box(light, x - 3, y - 1, 7, 3);
        box("#fff", x - 1, y - 1, 3, 3);
      }
      c.restore();
      return;
    }
    for (let i = 0; i < 64; i++) {
      const b = a + (i * tau) / 64;
      const x = 42 * cos(b),
        y = 9 * sin(b) - 3;
      box(i % 4 === 0 ? light : color, x, y, 4, 2);
      if (i % 16 === 0) star(x, y - 3, 4);
      if (id === 27)
        box(i % 2 ? light : color, x, y - 9 - 4 * sin(3 * b + a), 3, 2);
    }
    item(raised ? -57 : -38, -24 + 5 * sin(a), 32);
    if (id === 21)
      for (let i = 0; i < 4; i++) {
        const b = a + (i * PI) / 2;
        if (particle(seasons[i],46*cos(b),12*sin(b)-9,14)) continue;
        box(
          ["#ff9fc3", "#95ff71", "#ff9933", "#91e9ff"][i],
          46 * cos(b),
          12 * sin(b) - 9,
          6,
          5,
        );
      }
  }
  c.restore();
}
