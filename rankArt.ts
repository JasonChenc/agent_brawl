import { sheet } from "./pixel";
export const regalia = [
  "铁星余烬",
  "熔铜印",
  "银月刃",
  "烈阳羽",
  "极光双翼",
  "冰晶羽阵",
  "紫夜星环",
  "日蚀王冠",
  "苍穹光翼",
];
export const tones = [
  "#93a1bf",
  "#ef9051",
  "#d6eeff",
  "#ffc340",
  "#46ffdc",
  "#69bfff",
  "#c782ff",
  "#ffcd54",
  "#70beff",
];

// Endpoints in fighter pixels, ordered from the lowest feather to the leading edge.
const fans = [
  [[30, -5]],
  [
    [33, 2],
    [37, -17],
  ],
  [
    [35, 4],
    [42, -12],
    [38, -28],
  ],
  [
    [32, 12],
    [43, -2],
    [48, -22],
    [39, -36],
  ],
  [
    [31, 17],
    [43, 6],
    [51, -11],
    [49, -28],
    [39, -41],
  ],
  [
    [34, 18],
    [44, 4],
    [55, -16],
    [45, -25],
    [48, -45],
  ],
  [
    [37, 15],
    [50, 2],
    [55, -18],
    [49, -33],
    [38, -48],
  ],
  [
    [33, 21],
    [46, 10],
    [54, -6],
    [58, -25],
    [50, -38],
    [39, -50],
  ],
];
const shades = [
  ["#363958", "#60688e"],
  ["#672f44", "#bb5431"],
  ["#384477", "#788ace"],
  ["#8a2735", "#ed631c"],
  ["#124167", "#008f9d"],
  ["#263285", "#2261dc"],
  ["#442080", "#9241d9"],
  ["#741a39", "#f64121"],
  ["#122989", "#186bff"],
];
const cache = new Map<number, HTMLCanvasElement>();
export function rankArt(c: CanvasRenderingContext2D, t: number, time: number, reveal = 1) {
  if (!shades[t]) return;
  const frame = Math.floor(time * 30) % 72;
  const key = 72 * t + frame;
  if (!cache.has(key)) cache.set(key, plumage(t, frame));
  c.save();
  c.imageSmoothingEnabled = false;
  // Unfurl from the shoulder line. The cached idle frame stays reusable.
  const spread = 1 - (1 - reveal) ** 3;
  if (reveal < 1) {
    c.scale(.24 + .76 * spread, .55 + .45 * spread);
    c.globalAlpha *= Math.min(1, reveal * 4);
  }
  c.drawImage(cache.get(key)!, -64, -66);
  c.restore();
}

function plumage(t: number, frame: number) {
  const { c, rect: r, poly: p } = sheet(128, 112);
  c.translate(64, 66);
  const [dark, mid] = shades[t],
    light = tones[t],
    ink = "#18152f",
    white = "#fffbea";
  const phase = (frame * Math.PI) / 36;
  const round = Math.round;
  function star(x: number, y: number, size: number) {
    r(light, x - size, y, size * 2 + 1, 1);
    r(light, x, y - size, 1, size * 2 + 1);
    r(white, x, y);
  }
  // Stepped setting, split facets and a pinpoint reflection.
  function jewel(x: number, y: number) {
    r(dark, x - 1, y - 3, 3, 7);
    r(dark, x - 2, y - 2, 5, 5);
    r(dark, x - 3, y - 1, 7, 3);
    r(mid, x - 2, y, 5, 1);
    r(mid, x - 1, y - 1, 3, 3);
    r(light, x, y - 2, 1, 5);
    r(light, x - 2, y, 2, 1);
    r(light, x + 1, y + 1);
    r(white, x - 1, y - 1, 2, 1);
    r(white, x, y);
  }
  // Ground ornaments belong to ranked sets only. Keep the boot line at y=31.
  if (t >= 4 && t <= 7) {
    const radius = 27 + 2 * (t - 4);
    for (let layer = 0; layer < (t >= 6 ? 2 : 1); layer++) {
      const rx = radius - layer * 6,
        ry = 7 - layer * 2;
      for (let k = 0; k < 240; k++) {
        const a = (k * Math.PI) / 120;
        const step = (k + round((frame * 240) / 72)) % 60;
        if (layer && step > 34) continue;
        const x = round(rx * Math.cos(a)),
          y = 31 + round(ry * Math.sin(a));
        r(!layer && step < 12 ? mid : dark, x, y + 1, 1, 2);
        r(step < 6 ? white : layer || step > 42 ? mid : light, x, y);
      }
    }
    for (let i = 0; i < (t === 4 ? 2 : 4); i++) {
      const a = phase + (i * Math.PI) / (t === 4 ? 1 : 2);
      const x = round(radius * Math.cos(a)),
        y = 31 + round(7 * Math.sin(a));
      star(x, y, t === 7 ? 3 : 2);
    }
    if (t === 7)
      for (const side of [-1, 1]) {
        const x = side * (radius + 4);
        p(mid, x - 4, 31, x, 26, x + 4, 31, x, 36);
        jewel(x, 31);
      }
  }
  if (t === 6 || t === 7) {
    for (let i = 0; i < 240; i++) {
      const a = (i * Math.PI) / 120;
      const x = round(36 * Math.cos(a)),
        y = round(36 * Math.sin(a)) - 14;
      r(dark, x - 1, y - 1, 3, 3);
      if (i % 30 < 10) r(mid, x + round(x / 18), y + round((y + 14) / 18));
      r(i % 6 ? light : white, x, y);
    }
    for (let i = 0; i < 8; i++) {
      const a = phase / 4 + (i * Math.PI) / 4;
      star(round(36 * Math.cos(a)), round(36 * Math.sin(a)) - 14, 2);
    }
  }
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    if (t === 8) {
      // Draw the bloom first so overlapping halos never dim a ribbon core.
      const ribbons = [
        [48, 46, 12],
        [55, 31, 11],
        [52, 15, 9],
      ];
      for (const [width, tint] of [
        [6, "#245fff35"],
        [4, "#187dff62"],
        [2, "#45cfff"],
        [1, "#f4ffff"],
      ] as const) {
        ribbons.forEach(([span, height, curl], i) => {
          const wave = phase - i * 0.38;
          const end = span - 1 + 4 * Math.cos(wave);
          let last = 0;
          for (let x = 9; x <= end; x++) {
            const u = (x - 9) / (end - 9);
            const lift = Math.sin(u * Math.PI * 0.54) ** 2;
            const y = round(
              2 +
                i * 2 -
                height * lift +
                curl * 0.48 * u ** 5 +
                10 * u * Math.sin(wave - 2.5 * u),
            );
            if (x === 9) last = y;
            const w = round(width * (1 - u ** 1.9));
            c.globalAlpha = Math.min(1, (1 - u) * (width === 1 ? 4 : 3));
            r(
              tint,
              x,
              Math.min(last, y) - w,
              1,
              Math.abs(last - y) + 2 * w + 1,
            );
            last = y;
          }
          if (width === 1) {
            const travel = ((frame + 12 * i) % 36) / 36;
            const lift = Math.sin(travel * Math.PI * .54) ** 2;
            c.globalAlpha = Math.sin(Math.PI * travel);
            star(round(9 + (end - 9) * travel),
              round(2 + i * 2 - height * lift + curl * .48 * travel ** 5
                + 10 * travel * Math.sin(wave - 2.5 * travel)), 3);
          }
        });
      }
      c.globalAlpha = 1;
      for (let j = 0; j < 8; j++) {
        const u = ((frame + 29 * j) % 72) / 72;
        c.globalAlpha = Math.sin(Math.PI * u);
        star(
          round(17 + 32 * u + 4 * Math.sin(j)),
          round(9 - 42 * u + 9 * Math.cos(j * 5)),
          j % 3 === 0 && u > 0.4 && u < 0.65 ? 1 : 0,
        );
      }
      c.globalAlpha = 1;
    } else {
      fans[t].forEach(([end, h], j) => {
        const beat = phase - j * .34;
        const x = end - round((1 - Math.cos(beat)) * (2 + t * .55));
        const y = h + round((4 + t * .8) * Math.sin(beat));
        const bend = h > 0 ? -2 : t === 5 ? 0 : 4;
        const mx = round(x * 0.68),
          my = round(y * 0.6) + bend;
        if (h > 0) {
          p(ink, 10, 1, mx, my - 6, x + 2, y, mx + 2, my + 8, 10, 13);
          p(mid, 12, 3, mx, my - 4, x, y, mx + 2, my + 6, 11, 11);
          p(light, 13, 5, mx, my - 4, x, y, mx, my, 15, 8);
          p(dark, mx, my + 2, x, y, mx + 2, my + 5);
          p(light, mx, my, x, y, mx + 3, my + 1);
          p(white, mx, my - 4, x, y, mx + 2, my - 1);
          return;
        }
        const w = t === 5 ? 5 : 7;
        p(
          ink,
          8,
          7,
          mx - 5,
          my - w,
          x + 2,
          y - 2,
          x - 3,
          y + 10,
          mx + 3,
          my + w,
          11,
          14,
        );
        p(
          dark,
          10,
          7,
          mx - 4,
          my - w + 1,
          x,
          y,
          x - 4,
          y + 9,
          mx + 2,
          my + w - 1,
          11,
          12,
        );
        p(mid, 11, 6, mx - 3, my - w + 2, x, y, mx + 2, my + 3, 14, 11);
        p(light, 12, 6, mx - 3, my - w + 2, x, y, mx, my, 19, 7);
        p(white, mx - 3, my - w + 2, x, y, mx, my - w + 4);
        // Break the lower vane into a bright ridge and a recessed barb.
        p(light, mx, my, x - 1, y + 2, mx + 3, my + 1);
        p(mid, mx + 2, my + 4, x - 2, y + 4, x - 4, y + 7);
        r(white, mx - 1, my - w + 3, 2, 1);
        if (t >= 3) p(light, 15, 8, mx + 1, my + 3, mx - 3, my + 6, 19, 10);
        const travel = ((frame + 72 - j * 3) % 72) / 42;
        if (travel < 1) {
          const px = round(12 + (x - 12) * travel);
          const py = round(6 + (y - 6) * travel);
          star(px, py, t >= 4 ? 2 : 1);
          if (travel > .75) star(x, y, 2);
        }
      });
      const y = round(2 * Math.sin(phase));
      p(ink, 13, y, 24, y - 10, 31, y - 6, 27, y + 4, 16, y + 10);
      p(light, 14, y, 24, y - 8, 29, y - 5, 26, y + 3, 16, y + 8);
      p(mid, 16, y, 24, y - 5, 26, y - 4, 24, y + 2, 16, y + 7);
      p(white, 15, y, 24, y - 8, 22, y - 5);
      p(dark, 16, y + 6, 23, y + 1, 25, y + 2);
      jewel(24, y - 3);
    }
    for (let j = 0; j < (t === 8 ? 0 : 3 + t); j++) {
      const u = ((frame + 23 * j) % 72) / 72;
      const x = round(20 + ((j * 17) % (10 + t * 3)) + 4 * Math.sin(phase + j));
      const y = round(20 - u * (38 + t * 5));
      if (u > 0.08 && u < 0.92) star(x, y, u > 0.36 && u < 0.58 ? 1 : 0);
    }
    c.restore();
  }
  if (t === 7) {
    p(ink, -11, -40, -14, -55, -6, -49, 0, -61, 6, -49, 14, -55, 11, -40);
    p(light, -10, -41, -12, -52, -5, -47, 0, -58, 5, -47, 12, -52, 10, -41);
    r(mid, -9, -44, 19, 2);
    p(dark, -4, -48, 0, -54, 4, -48, 0, -43);
    for (const side of [-1, 1]) {
      p(mid, 5 * side, -47, 12 * side, -52, 9 * side, -45);
      r(white, 9 * side, -50, 1, 2);
      r(white, 6 * side - 1, -44, 3, 1);
    }
    jewel(0, -49);
  }
  return c.canvas;
}
