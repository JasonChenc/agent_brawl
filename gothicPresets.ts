import type { sheet } from "./pixel";
type Motion = { rise: number; flutter: number; stride: number; lift: number; grip: number };
type Surface = ReturnType<typeof sheet>;
const ink = "#0b0916",
  gold = "#d39751",
  ivory = "#fff2cb";
const dyes = [
  [],
  ["#411629", "#9f2935", "#fc5831", "#ffcf52"],
  ["#281940", "#59398d", "#bc84ff", "#98ffff"],
  ["#362032", "#904531", "#ef9951", "#60ffee"],
  ["#102c2b", "#21604c", "#72af52", "#dcff77"],
  ["#272041", "#634e89", "#dedafa", "#ff91c9"],
];
const arsenal = new Map<number, HTMLCanvasElement>();
function weapon({ rect: r, poly: p, c }: Surface, id: number) {
  const [d, b, h, l] = dyes[id];
  c.translate(36, 36);
  if (id !== 3 && id !== 4) {
    r(ink, -3, -27, 6, 40);
    r(b, -2, -26, 4, 37);
    r(gold, -2, 9, 4, 2);
  }
  switch (id) {
    case 1:
      // Split executioner's axe
      for (const s of [-1, 1]) {
        c.save();
        c.scale(s, 1);
        p(ink, 0, -25, 8, -27, 12, -33, 15, -21, 12, -11, 6, -7, 8, -16, 0, -18);
        p(b, 1, -24, 9, -26, 12, -30, 14, -20, 9, -12, 10, -18, 1, -20);
        p(h, 12, -30, 14, -20, 8, -10, 11, -20);
        p(l, 12, -27, 13, -20, 10, -15, 12, -20);
        c.restore();
      }
      p(gold, 0, -34, 4, -23, 0, -16, -4, -23);
      r(l, -1, -25, 2, 5);
      break;
    case 2:
      p(gold, -10, -31, -4, -21, 0, -19, 6, -23, 9, -33, 9, -22, 0, -14, -9, -22);
      p(h, 0, -35, 3, -29, 8, -27, 3, -26, 0, -20, -2, -26, -8, -27, -2, -29);
      r(l, -1, -31, 2, 8);
      r(ivory, -3, -28, 6, 2);
      for (const y of [-15, -11, -7]) r(gold, -3, y, 6, 1);
      break;
    case 3:
      r(ink, -9, -8, 28, 16);
      r(b, -8, -7, 26, 13);
      r(d, -6, -3, 24, 7);
      for (const x of [-6, 0, 6, 13]) {
        r(gold, x, -7, 3, 13);
        r(ivory, x, -6, 2, 2);
        r(l, x, -2, 2, 5);
      }
      r(ink, 15, -9, 5, 18);
      r(h, 16, -8, 3, 15);
      r(l, 18, -4, 2, 8);
      p(gold, -7, -7, -9, -14, 3, -7);
      break;
    case 4:
      for (const s of [-1, 1]) {
        c.save();
        c.scale(1, s);
        p(ink, -8, -23, 5, -17, 10, -7, 7, 1, 1, 1, 5, -9, 2, -15);
        p(gold, -8, -23, 4, -17, 8, -7, 4, 1, 6, -9, 2, -16);
        p(h, 5, -11, 13, -17, 11, -11, 6, -7);
        p(ivory, -7, -22, -6, -22, -11, 1, -12, 1);
        c.restore();
      }
      r(l, -12, -1, 26, 2);
      p(l, 18, 0, 10, -5, 12, 0, 10, 5);
      break;
    case 5:
      p(ink, -3, -4, -8, -16, -5, -25, 6, -33, 1, -21, 4, -14, 3, -4);
      p(h, -2, -5, -7, -16, -4, -24, 5, -31, -1, -20, 3, -13, 2, -5);
      p(b, -2, -6, -5, -17, 1, -26, -2, -17, 1, -7);
      p(l, -9, -12, 0, -7, 9, -12, 5, -5, 0, -3, -6, -6);
  }
  r(ink, -5, -4, 10, 9);
  r(b, -4, -3, 8, 6);
  r(h, -4, -3, 7, 2);
  r(gold, -4, 2, 8);
}
export function drawGothic(
  { c, rect: r, poly: p }: Surface,
  id: number,
  pose: number,
  part: string,
  m: Motion | undefined,
  make: typeof sheet,
) {
  const [d, b, h, l] = dyes[id];
  const a = pose === 3 ? -1 : pose === 4 ? 1 : 0,
    step = m?.stride ?? (pose === 1 ? 5 : pose === 2 ? -5 : 0),
    lift = m?.lift ?? step;
  const y = m?.rise ?? (a < 0 ? 3 : step ? 1 : 0),
    w = m?.flutter ?? step + 3 * a,
    grip = 43 - 2 * a + (m?.grip ?? 0);
  function jewel(x: number, t: number, n: number, col = l) {
    p(col, x, t - n, x + n, t, x, t + n, x - n, t);
    r(ivory, x - 1, t - 1, 2, 2);
  }
  if (part !== "weapon") {
    c.save();
    c.translate(0, y);
    // Mantle and broken hems
    p(ink, 28, 29, 40, 48, 19, 62 + w, 20, 54, 4, 60 + w, 13, 44, 5, 45 + w);
    p(d, 26, 32, 33, 47, 10, 56 + w, 19, 42, 10, 44 + w);
    p(b, 26, 32, 18, 45, 7, 53 + w, 17, 38);
    for (const s of [-1, 1]) {
      const x = 32 + s * (7 + step),
        t = 65 - y - Math.max(0, s * lift);
      p(ink, 31, 46, x + 5, 49, x + 5, t, x - 5, t, x - 5, 54);
      r(ink, x - 5, t - 6, 13, 7);
      r(b, x - 4, t - 9, 8, 7);
      r(gold, x - 4, t - 7, 8);
      r(h, x, t - 4, 6, 2);
    }
    c.translate(a * 2, 0);
    p(ink, 18, 31, 45, 31, 42, 46, 47, 55, 34, 53, 27, 59, 16, 55, 22, 44);
    p(d, 21, 33, 43, 33, 40, 46, 44, 53, 33, 50, 27, 57, 19, 54, 25, 44);
    for (const t of [36, 40, 44]) {
      p(b, 23, t, 35, t + 3, 42, t, 36, t + 6, 26, t + 4);
      r(h, 27, t + 2, 4);
    }
    r(ink, 22, 47, 20, 4);
    r(gold, 24, 48, 17);
    jewel(34, 49, 3);
    r(ink, 39, grip - 5, 10, 9);
    r(b, 40, grip - 4, 8, 5);
    c.save();
    c.translate(-step, 0);
    r(ink, 15, 39, 11, 12);
    r(b, 16, 40, 9, 9);
    r(gold, 16, 45, 9);
    p(ink, 12, 43, 16, 32, 25, 31, 30, 40, 21, 44);
    p(b, 14, 41, 18, 33, 24, 33, 28, 39, 21, 42);
    r(h, 17, 36, 8, 2);
    jewel(21, 39, 2);
    c.restore();
    // Mask
    p(ink, 14, 26, 19, 15, 32, 10, 46, 16, 49, 29, 43, 36, 31, 39, 18, 34);
    p(b, 16, 26, 21, 16, 32, 12, 45, 17, 47, 27, 39, 34, 24, 36);
    p(d, 17, 27, 28, 16, 23, 34);
    p(ink, 24, 23, 37, 19, 47, 23, 45, 32, 36, 37, 25, 32);
    p(l, 27, 25, 35, 27, 34, 30, 29, 29);
    r(l, 40, 26, 5, 3);
    r(ivory, 32, 27, 2, 2);
    r(ivory, 41, 26, 2, 2);
    switch (id) {
      case 1:
        for (const s of [-1, 1]) {
          c.save();
          c.translate(32, 0);
          c.scale(s, 1);
          p(ink, 7, 18, 16, 12, 20, 3, 22, 16, 13, 25);
          p(gold, 9, 18, 17, 13, 20, 6, 20, 16, 13, 22);
          p(ivory, 13, 17, 20, 7, 17, 16);
          c.restore();
        }
        p(h, 20, 20, 27, 9, 33, 16, 38, 5, 44, 21, 36, 26);
        for (const x of [30, 40]) p(ivory, x, 35, x - 2, 30, x + 2, 33);
        jewel(36, 20, 3);
        break;
      case 2:
        p(ink, 3, 24 + w, 18, 16, 25, 4, 12, 10 + w, 21, 2, 33, 4, 45, 17, 55, 21, 32, 24);
        p(b, 10, 22 + w, 20, 16, 27, 4, 16, 8 + w, 23, 3, 32, 6, 44, 18);
        p(gold, 16, 18, 44, 15, 47, 18, 14, 21);
        jewel(35, 17, 5);
        jewel(12, 12 + w, 2);
        p(b, 22, 40, 31, 50, 27, 63, 14, 62 + w);
        p(gold, 23, 48, 27, 60, 17, 60 + w);
        break;
      case 3:
        r(ink, 14, 13, 33, 11);
        r(b, 16, 14, 29, 8);
        r(h, 19, 15, 23, 2);
        for (const x of [20, 26, 32, 38, 44]) r(gold, x, 20, 2, 2);
        r(ink, 12, 21, 12, 12);
        r(gold, 14, 23, 8, 8);
        jewel(18, 27, 4);
        r(gold, 26, 24, 20, 7);
        r(ink, 27, 25, 19, 5);
        r(l, 28, 26, 17, 2);
        for (const x of [32, 36, 40]) r(h, x, 32, 2, 4);
        for (const t of [0, 5, 10]) r(l, 10 + (t % 4), 12 - t + w, 2, 2);
        break;
      case 4:
        p(ink, 11, 34, 15, 16, 34, 5, 48, 17, 51, 29, 36, 21, 26, 27, 22, 39);
        p(b, 13, 31, 17, 17, 34, 7, 47, 19, 35, 16, 21, 30);
        p(h, 17, 23, 34, 8, 43, 16, 35, 13);
        for (const t of [0, 6, 12]) p(h, 22, 24 - t / 2, 5 + w, 15 - t, 17, 16 - t / 2);
        p(d, 24, 30, 37, 33, 48, 30, 40, 39, 30, 41);
        jewel(35, 19, 3);
        break;
      case 5:
        for (const x of [21, 36]) {
          const u = x + w - (x === 21 ? 10 : 1);
          p(ink, x, 20, u - 4, 7, u, 3, u + 6, 6, x + 7, 18);
          p(h, x + 1, 19, u - 2, 7, u, 4, u + 5, 7, x + 6, 18);
          p(l, x + 3, 17, u, 6, u + 3, 8, x + 5, 17);
        }
        p(h, 15, 29, 20, 17, 32, 12, 45, 17, 48, 25, 39, 19, 31, 25, 29, 21, 22, 33, 21, 24);
        p(gold, 29, 14, 36, 20, 44, 13, 40, 21, 35, 23);
        p(l, 32, 36, 16, 40, 4, 36 + w, 16, 44, 37, 38);
    }
    c.restore();
    if (part === "body") return;
  }
  let blade = arsenal.get(id);
  if (!blade) {
    const layer = make(72, 72);
    weapon(layer, id);
    blade = layer.c.canvas;
    arsenal.set(id, blade);
  }
  c.imageSmoothingEnabled = false;
  if (part === "weapon") c.translate(36, 36);
  else {
    c.translate(46 + 5 * a, y + grip);
    if (id === 3) c.translate(-6 - 4 * a, -6);
    else if (id === 4) c.translate(-1, -5);
    else {
      c.rotate(id === 2 ? (a > 0 ? 0.64 : 0.2) : a < 0 ? -0.96 : a > 0 ? 1.18 : 0.32);
      if (a > 0 && id !== 2) c.scale(0.84, 0.54);
    }
  }
  c.drawImage(blade, -36, -36);
  const [x, t] = [[], [12, -30], [0, -34], [19, 0], [17, 0], [5, -31]][id];
  return c.getTransform().transformPoint({ x, y: t });
}
