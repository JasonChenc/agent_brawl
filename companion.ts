import { sheet } from "./pixel";
const frames = new Map<number, HTMLCanvasElement>();
export function companion(id: number, time: number) {
  const frame = Math.floor(time / 4) % 32,
    key = id * 32 + frame;
  if (frames.has(key)) return frames.get(key)!;
  const { c, rect: r, poly: p } = sheet(32, 32);
  const [fur, shade, cream, accent] = [
      ["#ffc95e", "#dc7530", "#fff2cb", "#47cbd1"],
      ["#d6fff0", "#60c7ac", "#ffffff", "#68da65"],
      ["#ff8550", "#c44533", "#fff5d9", "#ffe476"],
      ["#ac8eff", "#7251d7", "#efe9ff", "#86fff7"],
    ][id],
    ink = "#231a39",
    wave = Math.sin((frame * Math.PI) / 8),
    lift = Math.round(wave);
  const box = (x, y, w, h, col) => {
    r(ink, x - 1, y, w + 2, h);
    r(ink, x, y - 1, w, h + 2);
    r(col, x, y, w, h);
  };
  r("#15122c60", 6, 28, 21, 2);
  c.translate(
    0,
    id === 3
      ? -3 + 2 * lift
      : id === 1
        ? -Math.round(Math.max(0, wave) * 3)
        : 0,
  );
  if (id === 0 || id === 2) {
    c.save();
    c.translate(10, 24);
    c.rotate(0.22 * wave);
    box(-7, -8, id === 2 ? 8 : 4, 9, shade);
    box(-8, -11, id === 2 ? 7 : 4, 5, fur);
    r(cream, -8, -11, id === 2 ? 7 : 4, 3);
    c.restore();
  }
  box(10, 18, 13, 9, shade);
  r(cream, 13, 20, 7, 7);
  if (id !== 3) {
    box(9, 26, 5, 2, cream);
    box(19, 26, 5, 2, cream);
  }
  c.translate(0, lift);
  if (id === 1) {
    for (const x of [10, 19]) {
      box(x, 3, 4, 11, fur);
      r("#ffa6b4", x + 1, 5, 2, 8);
    }
    p(accent, 15, 11, 12, 6, 17, 8, 21, 6, 18, 11);
  } else if (id !== 3) {
    for (const x of [8, 19]) {
      const tip = x === 8 ? x : x + 6,
        y = id === 2 ? 3 : 6;
      p(ink, x - 1, 15, tip, y - 2, x + 8, 15);
      p(fur, x, 15, tip, y + 1, x + 7, 15);
      r("#e67970", x + 2, 11, 3, 3);
    }
  } else {
    r(accent, 16, 2, 1, 7);
    r(accent, 13, 5, 7);
    r("#fffac7", 15, 4, 3, 3);
    for (const x of [5, 24]) box(x, 15 - lift, 4, 6, shade);
  }
  box(8, 12, 17, 9, fur);
  r(ink, 10, 9, 13);
  r(fur, 10, 10, 13, 3);
  r(cream, 9, 18, 15, 3);
  r(cream, 14, 16, 5, 3);
  if (id === 0) for (const x of [13, 16, 19]) r(shade, x, 10, 1, 3);
  for (const x of [11, 20]) {
    r(ink, x, frame === 15 ? 16 : 14, 2, frame === 15 ? 1 : 4);
    if (frame !== 15) r("white", x, 14);
    r("#f48c91", x - 1, 18, 3);
  }
  r(ink, 16, 17, 1, 2);
  r(ink, 15, 19, 3);
  r(accent, 10, 22, 13, 2);
  r("#fff2a4", 16, 23, 2, 2);
  frames.set(key, c.canvas);
  return c.canvas;
}
