import { colors } from "./engine";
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
export function sprite(
  f: any,
  pose = 0,
  part: "full" | "body" | "weapon" = "full",
  motion?: {
    rise: number;
    flutter: number;
    grip: number;
    stride: number;
    lift: number;
  },
) {
  const base = sheet(72, 72);
  const { c, rect: r, poly: p } = base;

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
      face: [14, 19, 38, 19],
      head: [3, 0, 57, 38],
      weapon: [17, 0, 39, 59],
      fx: [0, 0, 72, 72],
    }[part];
    c.beginPath();
    c.rect(x, y, width, height);
    c.clip();
    for (const l of f.art.layers)
      if (l.part === part)
        for (const cmd of l.commands) {
          const col = cmd.color,
            [u, v] = cmd.at ?? [0, 0];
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
    c.clearRect(0, 0, 72, 72);
    c.translate(36, 36);
  } else c.translate(46 + attack * 5, 43 - attack * 2 + (motion?.grip ?? 0));
  c.shadowColor = colors[f.color];
  c.shadowBlur = 4;
  if (has("weapon")) {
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
      if (f.weapon === 5) c.scale(1, 0.63);
    }
    const blade = sheet(72, 72);
    layer("weapon", 0, 0, blade);
    c.imageSmoothingEnabled = false;
    c.drawImage(blade.c.canvas, -36, -36);
  } else if (f.weapon === 3) {
    c.translate(-6 - attack * 4, -6);
    r(k, -5, -5, 24, 14);
    r(s, -3, -3, 16, 9);
    r(g, 0, -3, 11, 3);
    r(k, 12, -4, 9, 11);
    r(a, 14, -2, 4, 7);
    r(w, 15, -2, 2, 4);
    r(b, -4, 5, 12, 4);
    r(a, 0, 2, 7, 2);
  } else if (f.weapon === 4) {
    c.translate(-1, -5);
    for (let sign of [-1, 1]) {
      c.save();
      c.scale(1, sign);
      p(k, 0, -1, 7, -1, 4, 12, -6, 20, -6, 15, -1, 9);
      p(a, 2, 0, 5, 0, 3, 11, -5, 18, 0, 10);
      r(g, 1, 5, 4, 2);
      for (let j = 0; j < 17; j++)
        r(light, -5 - (attack < 0 ? 10 : 2) * (1 - j / 17), j);
      c.restore();
    }
    if (attack !== 1) {
      r(w, -15, -1, 26, 2);
      p(a, 9, -4, 15, 0, 9, 4);
    }
  } else {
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
    if (f.weapon === 5) c.scale(1, 0.63);
    r(k, -3, -24, 6, 33);
    r(g, -1, -23, 2, 30);
    if (!f.weapon || f.weapon === 5) {
      p(k, -4, -8, -4, -29, 3, -36, 4, -7);
      p(a, -3, -9, -3, -28, 2, -34, 2, -8);
      p(w, 0, -9, 0, -29, 2, -33, 2, -9);
      r(k, -8, -9, 16, 5);
      r(g, -7, -8, 14, 2);
      r(a, -2, -9, 4, 4);
    } else if (f.weapon === 1) {
      p(k, -9, -24, 0, -35, 9, -24, 0, -13);
      p(g, -8, -24, 0, -33, 8, -24, 0, -16);
      p(a, -6, -24, 0, -32, 6, -24, 0, -18);
      p(w, -3, -24, 0, -30, 2, -24, 0, -21);
    } else {
      p(k, -8, -28, 4, -26, 11, -32, 15, -21, 10, -12, 3, -18, -8, -17);
      p(dark, -6, -26, 6, -24, 10, -29, 12, -20, 10, -15, 3, -20, -6, -19);
      p(a, 9, -28, 12, -29, 14, -20, 10, -14, 9, -18);
      r(w, 11, -25, 2, 6);
    }
  }
  c.shadowBlur = 0;
  const [tx, ty] = [
    [1, -30],
    [0, -25],
    [11, -23],
    [17, 1],
    [13, 0],
    [1, -30],
  ][f.weapon];
  tips.set(c.canvas, c.getTransform().transformPoint({ x: tx, y: ty }));
  r(k, -5, -4, 10, 9);
  r(s, -4, -3, 8, 5);
  r(light, -2, -3, 5, 2);
  return c.canvas;
}

// Keep the boots planted at rest. Sample motion on the same clock as replay.
export function fighterCycle(f: any) {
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
        sprite(f, 0, "full", {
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
