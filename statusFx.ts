// Bitmap masks are shared between the HUD and the battlefield.
export const icons: Record<string, [string, number[]]> = {
  poison: ["#adff62", [14, 31, 21, 31, 14, 10, 0]],
  bleed: ["#ff668e", [4, 4, 14, 14, 31, 31, 14]],
  burn: ["#ffa43a", [4, 6, 22, 31, 27, 17, 14]],
  shield: ["#6deeff", [4, 31, 31, 31, 14, 14, 4]],
  pierce: ["#ffb56a", [31, 27, 23, 25, 10, 6, 4]],
  silence: ["#dba1ff", [14, 17, 19, 21, 25, 17, 14]],
  disarm: ["#ff9079", [1, 3, 6, 20, 8, 20, 16]],
  root: ["#94ed93", [17, 10, 4, 31, 4, 14, 17]],
  slow: ["#7aeaff", [4, 21, 14, 31, 14, 21, 4]],
  mark: ["#ffde73", [4, 10, 17, 21, 17, 10, 4]],
  cleanse: ["#acfff7", [4, 4, 14, 31, 14, 4, 4]],
  heal: ["#68ffb5", [0, 4, 4, 31, 4, 4, 0]],
  stun: ["#ffdb67", [4, 4, 31, 14, 14, 17, 0]],
  stagger: ["#ffab68", [6, 12, 24, 31, 6, 12, 8]],
  guard: ["#96caff", [31, 17, 21, 21, 10, 10, 4]],
  weaken: ["#dea1ff", [17, 10, 4, 17, 10, 4, 0]],
};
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
        if (prev && prev.until > e.t) {
          prev.until = e.t;
          prev.replaced = k === e.type;
        }
      }
      if (e.type === "absorb" && e.until === e.t) stop(e.i, "shield");
      if (e.type === "detonate") stop(target, "mark");
      if (e.type === "synergy" && e.name === "引燃") stop(target, "burn");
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
    (e) => e.t <= tick && tick < e.until + (e.replaced ? 0 : tail),
  );
}
export function paintStatus(
  c: CanvasRenderingContext2D,
  k: string,
  age: number,
  expiry: number,
  calm: boolean,
) {
  const [ink, mask] = icons[k];
  const t = calm ? 8 : Math.floor(age),
    light = "#fffde9",
    dark = "#201534";
  function box(color: string, x: number, y: number, w = 3, h = w) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), w, h);
  }
  function spark(x: number, y: number) {
    box(ink, x - 4, y, 10, 2);
    box(ink, x, y - 4, 2, 10);
    box(light, x, y, 2);
  }
  c.save();
  if (expiry >= 0) {
    if (!calm) {
      c.globalAlpha *= Math.max(0, 1 - expiry / 9);
      for (let j = 0; j < 8; j++) {
        const x = Math.cos(j * 0.785) * (31 + expiry * 2),
          y = -31 + Math.sin(j * 0.785) * (35 + expiry);
        box(ink, x, y, 4, j % 2 ? 3 : 7);
      }
    }
  } else if (k === "shield") {
    for (let j = 0; j < 110; j++) {
      const a = (j * Math.PI) / 55,
        x = 43 * Math.cos(a),
        y = -35 + 44 * Math.sin(a);
      box("#225295", x - 1, y - 1, 4, 4);
      box((j + t) % 28 < 5 ? light : ink, x, y, 3, 2);
    }
    spark(43 * Math.cos(t * 0.08), -35 + 44 * Math.sin(t * 0.08));
  } else if (k === "poison") {
    for (let j = 0; j < 7; j++) {
      const f = ((t + j * 7) % 32) / 32,
        x = (j % 2 ? 1 : -1) * (26 + 9 * Math.sin(f * 6 + j)),
        y = -6 - f * 68,
        w = (j % 3) * 2 + 4;
      box("#3d7029", x + 2, y, w - 2, w + 2);
      box(ink, x, y + 2, w + 2, w - 2);
      box("#508e33", x + 2, y + 3, w - 2, w - 4);
      box(light, x + 2, y + 1, 2);
    }
  } else if (k === "bleed") {
    for (let j = 0; j < 5; j++) {
      const f = ((t + j * 7) % 23) / 23,
        x = (j % 2 ? 1 : -1) * (19 + 4 * j),
        y = -54 + 58 * f * f;
      box("#8c1542", x - 1, y - 5, 6, 10);
      box(ink, x, y - 8, 3, 12);
      box(light, x, y, 2);
    }
  } else if (k === "burn") {
    for (let j = -4; j <= 4; j++) {
      const x = j * 8,
        y = -2 - Math.abs(j) * 2,
        h = 8 + ((t * 3 + j * 17 + 100) % 17);
      for (let n = 0; n < h; n += 2) {
        const w = Math.ceil(6 * (1 - n / h)),
          u = x - w + Math.sin(n * 0.28 + t * 0.45 + j) * 3;
        box("#ee4723", u, y - n, w * 2 + 1, 3);
        box(ink, u + 1, y - n, w, 2);
        if (n < h * 0.45) box("#fff8a1", u + 2, y - n, 3, 2);
      }
      box(ink, x, y - ((t + j * 9 + 100) % 43) - 10, 2, 4);
    }
  } else if (k === "cleanse" || k === "heal") {
    for (let j = 0; j < 6; j++) {
      const x = (j % 2 ? 1 : -1) * (18 + j * 4),
        y = -((t * 4 + j * 17) % 73);
      if (k === "cleanse") box(ink, x, y, 2, 15);
      spark(x, y);
    }
  } else if (k === "root" || k === "slow") {
    for (let j = -4; j <= 4; j++) {
      const x = j * 8,
        y = -4 + 4 * Math.cos(j * 0.6);
      if (k === "root") {
        box("#396433", x, y - 6, 11, 6);
        box(ink, x, y - 8, 7, 3);
        box(ink, x + 6, y - 14, 3, 9);
      } else if (j % 2 === 0) spark(x, y + 2 * Math.sin(t * 0.25 + j));
    }
  } else if (k === "stun") {
    for (let j = 0; j < 3; j++)
      spark(
        22 * Math.cos(t * 0.4 + j * 2.094),
        -80 + 6 * Math.sin(t * 0.4 + j * 2.094),
      );
  } else {
    const x = k === "disarm" ? 32 : k === "pierce" ? -40 : 0,
      y = (x ? -48 : -106) + Math.round(2 * Math.sin(t * 0.3));
    for (const pass of [0, 1])
      mask.forEach((bits, row) => {
        for (let n = 0; n < 5; n++)
          if (bits & (16 >> n))
            box(
              pass ? ink : dark,
              x + n * 3 - 8 + pass,
              y + row * 3 - 1 + pass,
              pass ? 3 : 5,
            );
      });
  }
  c.restore();
}
