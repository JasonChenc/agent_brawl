import { sheet } from "./pixel";
let buffer: ReturnType<typeof sheet> | undefined;
// Sample the replay clock directly so seeking never leaves a particle trail.
export function skillFx(
  c: CanvasRenderingContext2D,
  weapon: number,
  slot: number,
  tint: string,
  progress: number,
  impact: boolean,
  calm: boolean,
  accent?: string,
) {
  const { c: g, rect: r, poly: p } = (buffer ??= sheet(100, 100));
  g.clearRect(0, 0, 100, 100);
  g.save();
  g.translate(50, 50);
  const t = calm ? 0.38 : Math.max(0, Math.min(1, progress));
  const u = 1 - (1 - t) ** 3,
    round = Math.round;
  function shade(amount: number) {
    return (
      "#" +
      [1, 3, 5]
        .map((i) => {
          const n = parseInt(tint.slice(i, i + 2), 16);
          return round(n + ((amount > 0 ? 255 : 0) - n) * Math.abs(amount))
            .toString(16)
            .padStart(2, "0");
        })
        .join("")
    );
  }
  const dark = shade(-0.54),
    mid = shade(-0.24),
    hot = accent ?? shade(0.58),
    core = "#fffefa";
  function star(x: number, y: number, w: number) {
    r(tint, x - w, y - 1, w * 2 + 1, 3);
    r(tint, x - 1, y - w - 1, 3, w * 2 + 3);
    r(core, x - w, y, w * 2 + 1, 1);
    r(core, x, y - w - 1, 1, w * 2 + 3);
  }
  function slash(offset: number, slope: number, curve: number, width: number) {
    for (let x = -37; x <= 37; x++) {
      const f = (x + 37) / 74;
      if (f > u * 1.5 || f < t * 1.45 - 0.65) continue;
      const y = round(offset + x * slope + curve * ((x * x) / 1369 - 0.5));
      const w = round(width * Math.sin(f * Math.PI) * (1 - t * 0.55));
      r(dark, x, y - w - 1, 1, w * 2 + 4);
      r(tint, x, y - w, 1, w * 2 + 1);
      r(hot, x, y - w, 1, w + 1);
      r(core, x, y - w, 1, Math.ceil(w * 0.45));
    }
  }
  // Each skill slot uses a distinct charge seal and impact silhouette.
  if (!calm) {
    const count = [4, 6, 8][slot] ?? 4;
    const radius = impact ? 8 + u * (25 + slot * 5) : 9 + 22 * (1-t);
    const spin = (impact ? u : t) * Math.PI * .65;
    g.save();
    g.globalAlpha = impact ? (1-t)**2 : .8;
    for(let i=0; i<count; i++) {
      const angle = spin + i * Math.PI * 2 / count;
      const x = round(radius*Math.cos(angle)), y = round(radius*Math.sin(angle));
      star(x,y,slot+1);
      for (let k=1; k<=6; k++) {
        const a = angle - k*.075;
        r(k<3 ? hot : tint, round(radius*Math.cos(a)),round(radius*Math.sin(a)),2,2);
      }
    }
    g.restore();
  }
  if (!impact) {
    // Gather motes at the grip before release.
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + t,
        d = (1 - t) * (13 + i * 2);
      r(i % 2 ? tint : hot, Math.cos(a) * d, Math.sin(a) * d, 2, 2);
    }
    star(0, 0, round(2 + t * 7));
  } else if (weapon === 0) {
    for (let i = 0; i < 5; i++) {
      const x = round((i - 2) * 12 * u),
        y = round(14 - x * 0.48);
      const h = round((i % 2 ? 22 : 13) * u * (1 - t * 0.6));
      p(mid, x - 4, y, x + 6, y - h, x + 4, y, x, y + 3);
      p(tint, x - 4, y, x + 6, y - h, x, y + 2);
      p(core, x - 4, y, x + 6, y - h, x - 2, y);
    }
    slash(4, -0.65, 8, 6);
    if (slot !== 0) slash(-5, -0.68, 13, 2);
    star(16, -10, 4);
  } else if (weapon === 2) {
    for (let i = -3; i <= 3; i++) {
      const x = i * 9,
        y = 17 - Math.abs(i);
      const h = round(
        [54, 30, 39, 20][Math.abs(i)] *
          Math.sin(Math.PI * Math.min(1, 0.07 + t * 1.35 - Math.abs(i) * 0.06)),
      );
      if (h < 3) continue;
      const top = y - h,
        lean = i * 3;
      p(dark, x - 8, y, x - 4, top + 10, x + lean, top, x + 6, y - 7, x + 9, y);
      p(
        tint,
        x - 7,
        y,
        x - 3,
        y - h * 0.5,
        x + lean,
        top,
        x + lean + 5,
        top + 9,
        x + 5,
        y,
      );
      p(hot, x - 5, y, x + lean, top + 10, x + 4, y);
      p(core, x - 3, y, x + 1, y - h * 0.36, x + 3, y);
    }
    slash(17, 0, -4, 3);
  } else if (weapon === 1) {
    for (let i = 0; i < 3; i++) {
      const x = [0, -22, 21][i],
        y = [0, 11, -14][i];
      if (i > slot) continue;
      for (let j = 0; j < 31; j++) {
        const w = round((1 - j / 31) * (i ? 3 : 6));
        r(mid, x + j * 0.68 - w, y - j, 2 * w + 1, 1);
        r(tint, x + j * 0.68 - w, y - j, w + 1, 1);
      }
      const h = round((i ? 10 : 21) * u);
      for (const [col, k] of [
        [dark, 1.2],
        [tint, 1],
        [hot, 0.7],
        [core, 0.43],
      ] as const) {
        const a = round(h * k),
          b = round(a * 0.28);
        p(
          col,
          x,
          y - a,
          x + b,
          y - b,
          x + a,
          y,
          x + b,
          y + b,
          x,
          y + a,
          x - b,
          y + b,
          x - a,
          y,
          x - b,
          y - b,
        );
      }
    }
    star(0, 0, 5);
  } else if (weapon === 3) {
    for (let i = 0; i < 3; i++) {
      const x = round(26 * u - i * 13),
        h = round((24 - i * 5) * u);
      for (let j = -h; j <= h; j++) {
        const dx = round(x + 6 * Math.sqrt(1 - (j / h) ** 2 || 0));
        r(mid, dx - 2, j, 5, 1);
        r(i ? tint : hot, dx, j, 2, 1);
      }
    }
    slash(0, 0, 0, 6);
    for (let i = 0; i < 5; i++)
      r(i % 2 ? hot : tint, -34 + i * 3, i * 6 - 12, 12 + i * 2, 1);
    star(10, 0, 6);
  } else if (weapon === 4) {
    for (const sign of [-1, 1]) {
      for (let x = -35; x < 40 * u; x++) {
        const y = round(sign * (6 + 9 * Math.sin(x * 0.083 + t * 3)));
        r(dark, x, y, 1, 4);
        r(tint, x, y, 1, 2);
        r(hot, x, y, 1, 1);
        if (x % 14 === 0) {
          const tip = y + sign * 11;
          p(mid, x, y, x + 2, tip + sign * 2, x + 12, tip, x + 8, y);
          p(tint, x, y, x + 2, tip + sign * 2, x + 12, tip);
          p(hot, x, y, x + 12, tip, x + 5, y + sign * 3);
        }
      }
    }
    slash(0, -0.08, 0, 2);
    p(core, 19, -8, 39, -3, 19, 3, 24, -3);
  } else {
    slash(0, -0.54, 21, 6);
    slash(0, 0.54, -21, 5);
    if (slot === 2) slash(-6, -0.51, 26, 2);
    star(7, -1, 4);
  }
  if (impact)
    for (let i = 0; i < 13; i++) {
      const x = round(Math.sin(i * 7) * (10 + u * 30)),
        y = round(Math.cos(i * 3.7) * (7 + u * 23) + t * t * 12 - 6);
      if (i % 5 === 0) star(x, y, 2);
      else
        r(i % 2 ? tint : hot, x, y, weapon === 3 ? 6 : 2, weapon === 2 ? 4 : 2);
    }
  g.restore();
  c.save();
  const size = (impact ? 1.65 : 1.1) * (1 + slot * 0.12);
  c.imageSmoothingEnabled = false;
  c.globalAlpha *= impact
    ? Math.min(1, (1 - progress) * 2.2)
    : Math.sin(Math.PI * progress);
  c.drawImage(g.canvas, -50 * size, -50 * size, 100 * size, 100 * size);
  c.restore();
}
