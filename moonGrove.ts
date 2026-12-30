export function moonGrove(season=-1): (time: number) => HTMLCanvasElement {
  function surface() {
    const el = document.createElement("canvas");
    el.width = 540;
    el.height = 260;
    const ctx = el.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    return ctx;
  }
  const base = surface(),
    frame = surface();
  let c = base,
    seed = 712;
  const rnd = (n: number) =>
    Math.floor(((seed = (seed * 16807) % 2147483647) / 2147483647) * n);
  function r(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string | CanvasGradient,
  ) {
    c.fillStyle = color;
    c.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
  }
  function halo(x: number, y: number, size: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, size);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    r(x - size, y - size, size * 2, size * 2, g);
  }
  const ink = "#091627",
    jade = "#164455",
    gold = "#ffbf63";
  const sky = c.createLinearGradient(0, 0, 0, 74);
  if(season<0)sky.addColorStop(0, "#102443");
  if(season<0)sky.addColorStop(0.52, "#34848c");
  sky.addColorStop(1, "#b9dbbd");
  if(season>=0){
    sky.addColorStop(.01,["#719dcd","#288fc5","#c05a50","#849bc6"][season]);
    sky.addColorStop(.51,["#ffd4ce","#a5eff0","#ffc374","#d0ecfa"][season]);
  }
  r(0, 0, 540, 78, sky);
  for (let i = 0; i < 120; i++) r(rnd(540), rnd(45), 1, 1, season<0?"#fff6c58c":"#fff6c529");
  halo(260, 34, 117, "#ffdb87cf");
  halo(260, 34, 49, "#ffbf68");
  for (let y = -31; y <= 31; y++) {
    const a = Math.round(Math.sqrt(990 - y * y));
    r(260 - a, 34 + y, 2 * a + 1, 1, y < 10 ? "#fff2ba" : "#ffe29e");
    for (let j = 0; j < 3; j++)
      r(260 - a + rnd(a * 2), 34 + y, rnd(6), 1, "#ffbe692b");
  }
  for (let i = 0; i < 60; i++)
    r(155 + rnd(175), 20 + rnd(35), 6 + rnd(53), 1, "#fff3cd39");
  function pine(x: number, y: number, h: number, col: string) {
    r(x, y - h, 1, h, col);
    for (let j = 2; j < h * 0.9; j++) {
      const w = Math.floor(j * 0.19 * (1 - (j % 5) * 0.12)) + rnd(2);
      r(x - w, y - h + j, w * 2 + 1, 1, col);
    }
  }
  ["#45808a", "#265a70", "#12394e"].forEach((col, k) => {
    for (let x = 0; x < 540; x++) {
      const y = Math.floor(
        46 +
          k * 10 -
          Math.abs(x - 260) * 0.084 +
          6 * Math.sin(x * 0.041 + k * 4) +
          3 * Math.cos(x * 0.105 + k) +
          rnd(3),
      );
      r(x, y, 1, 78 - y, col);
      if (k && rnd(4) === 0) pine(x, y + 3, 5 + rnd(6 + k * 4), col);
    }
    for (let i = 0; i < 100; i++)
      r(rnd(540), 42 + k * 10 + rnd(10), rnd(64), 1, "#b0fbe918");
  });
  // Cliff shelves and spillways
  const falls = [
    [135, 43, 12],
    [151, 48, 4],
    [374, 49, 7],
    [386, 45, 15],
  ];
  for (const side of [0, 1]) {
    for (let i = 0; i < 60; i++) {
      const d = rnd(176),
        x = side ? 540 - d : d,
        y = 36 + d * 0.1 + rnd(10);
      r(x - 6, y, 13, 77 - y, "#102a40");
      r(x - 5, y, 3, rnd(21), jade);
      if (d < 120) pine(x, y, 14 + rnd(32), ink);
    }
  }
  for (const [x, y, w] of falls) {
    for (let j = 0; j < w; j++)
      r(x + j, y + rnd(3), 1, 76, ["#388696", "#66b6b8", "#479ba8"][rnd(3)]);
    r(x - 1, y, w + 2, 1, "#b1e6d4");
    halo(x, 71, 20, "#94fffaaa");
  }
  r(0, 70, 540, 8, "#266275");
  for (let i = 0; i < 190; i++) {
    const x = rnd(540);
    r(
      x,
      70 + rnd(7),
      rnd(14),
      1,
      Math.abs(x - 260) < 30 ? "#ffd58787" : "#9bffef4a",
    );
  }
  // Three sweeping tiled roofs
  const tower = 433;
  r(tower, 2, 1, 55, ink);
  for (let i = 0; i < 4; i++) r(tower - 1, 6 + i * 2, 3, 1, ink);
  for (let i = 0; i < 3; i++) {
    const y = 20 + i * 12,
      w = 15 + i * 5;
    r(tower - w + 7, y, 2 * w - 13, 14, ink);
    for (let j = 9 - w; j < w - 8; j += 4) r(tower + j, y + 2, 2, 5, gold);
    for (let j = -w; j <= w; j++) {
      const t = Math.abs(j) / w,
        b = y - Math.round(4 * t ** 6),
        a = y - Math.round(10 * (1 - t) ** 2 + 5 * t ** 7);
      r(tower + j, a, 1, b - a + 3, ink);
      r(tower + j, a, 1, 1, "#6bb5a9");
      if (j % 3 === 0) r(tower + j, b + 2, 1, 1, "#dd7750");
    }
  }
  halo(tower, 37, 23, "#ff76242f");
  // Paving starts at world y=155, rounded to the nearest pixel.
  r(0, 78, 540, 182, "#112b39");
  for (let row = 0, y = 78; y < 260; row++) {
    const h = 12 + row * 2,
      w = h * 2 + 12;
    for (
      let x = 270 - w * (Math.ceil(270 / w) + (row % 2) * 0.5);
      x < 540;
      x += w
    ) {
      r(
        x,
        y,
        w - 1,
        h - 1,
        ["#203e49", "#213f4b", "#22434c", "#203e47"][rnd(4)],
      );
      r(x + 1, y, w - 3, 1, "#34525a");
      r(x, y + 1, 1, h - 3, "#294c54");
      for (let i = 0; i < 22; i++)
        r(
          x + rnd(w - 5),
          y + rnd(h - 1),
          1 + rnd(5),
          1,
          i % 2 ? "#08162d28" : "#83b9ae12",
        );
      const moss = rnd(12);
      for (let i = 0; i < moss; i++)
        r(
          x + rnd(11) - 5,
          y + rnd(5) - 2,
          1 + rnd(4),
          1 + rnd(2),
          i % 2 ? "#28534e" : "#376058",
        );
    }
    y += h;
  }
  // Inlaid lotus and concentric stone grooves
  for (let i = 0; i < 900; i++) {
    const a = (i * Math.PI) / 450;
    for (const radius of [
      68,
      64,
      51,
      12,
      14 + 34 * Math.abs(Math.cos(4 * a)),
    ]) {
      const x = 270 + radius * Math.cos(a),
        y = 164 + radius * 0.56 * Math.sin(a);
      r(x, y + 1, 1, 1, "#35535a");
      r(x, y, 1, 1, "#163441");
    }
  }
  const shade = c.createRadialGradient(270, 131, 42, 270, 131, 288);
  shade.addColorStop(0, "#418d931a");
  shade.addColorStop(1, "#050f26ae");
  r(0, 78, 540, 182, shade);
  const lights: number[][] = [];
  function leaves(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) {
      const u = x + rnd(23) - 11,
        v = y + rnd(10) - 5;
      r(u, v, 3 + rnd(7), 2 + rnd(4), i % 3 ? ink : "#103340");
      if (rnd(3) === 0) r(u, v, 2 + rnd(4), 1, "#27625f");
    }
  }
  for (const side of [0, 1]) {
    const at = (d: number) => (side ? 539 - d : d);
    for (let j = 0; j < 95; j++) {
      const x = at(18 + 8 * Math.sin(j * 0.065));
      r(x - 15, j, 31, 1, ink);
      r(x - 6, j, 3, 1, "#123140");
      if (j < 80)
        r(at(j + 15), 27 - j * 0.29 + 3 * Math.sin(j * 0.1), 6, 6, ink);
    }
    for (let i = 0; i < 55; i++) {
      const d = rnd(124);
      leaves(at(d), rnd(42) - d * 0.31, 22);
      leaves(at(d), 77 + rnd(18) - d * 0.06, 18);
      leaves(at(d), 266 - rnd(31) + d * 0.21, 22);
    }
    for (const d of [63, 112, 184]) {
      const x = at(d),
        y = d === 63 ? 44 : d === 112 ? 73 : 72;
      if (d === 63) r(x, 0, 1, y, ink);
      else {
        r(x - 2, y, 5, 10, ink);
        r(x - 5, y + 7, 11, 3, ink);
      }
      r(x - 4, y - 5, 9, 10, ink);
      r(x - 6, y - 4, 13, 2, ink);
      r(x - 3, y - 2, 7, 6, "#f57a38");
      r(x - 2, y - 2, 5, 5, gold);
      r(x - 1, y - 2, 3, 4, "#fff8b1");
      r(x - 2, y + 5, 5, 1, gold);
      halo(x, y, 22, "#ff80296b");
      lights.push([x, y]);
    }
  }
  c = frame;
  return (time: number) => {
    c.drawImage(base.canvas, 0, 0);
    for (const [x, y] of lights)
      halo(x, y, 10 + Math.round(2 * Math.sin(time * 0.13 + x)), "#ffba4559");
    for (const [x, y, w] of falls) {
      for (let j = 0; j < w; j += 2)
        r(
          x + j,
          y + 1 + ((Math.floor(time * 0.85) + j * 13) % (68 - y)),
          1,
          3,
          "#d7fff68c",
        );
    }
    for (let i = 0; i < 34; i++) {
      const phase = time / 30 + i * 73;
      r(
        12 + i * 15 + 6 * Math.sin(phase * 0.6),
        63 + 19 * Math.sin(phase * 0.47),
        1,
        1,
        Math.sin(phase) > 0 ? "#ffee9b" : "#ffee9b45",
      );
    }
    return frame.canvas;
  };
}
