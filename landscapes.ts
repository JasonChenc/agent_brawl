import { sheet } from "./pixel";

// The horizon stays above the playable plane. All scenery is non-colliding.
export function landscape(id: number, still = true) {
  const { c, rect: r, poly: p } = sheet(540, 260);
  let seed = 1723 * id;
  const rnd = (n: number) =>
    Math.floor(((seed = (seed * 16807) % 2147483647) * n) / 2147483647);
  function wash(y: number, end: number, a: string, b: string) {
    const g = c.createLinearGradient(0, y, 0, end);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.fillStyle = g;
    c.fillRect(0, y, 540, end - y);
  }
  function oval(x: number, y: number, w: number, h: number, col: string) {
    for (let j = -h; j <= h; j++) {
      const d = Math.round(w * Math.sqrt(1 - (j * j) / (h * h)));
      r(col, x - d, y + j, 2 * d + 1);
    }
  }
  function spark(x: number, y: number, color: string) {
    r(color, x - 2, y, 5);
    r(color, x, y - 2, 1, 5);
  }
  function cloud(x: number, y: number, w: number, col: string) {
    for (let i = 0; i < 8; i++)
      oval(x + rnd(w), y - rnd(5), 7 + rnd(17), 2 + rnd(5), col);
    r(col, x - 14, y, w + 36, 2);
  }
  function glints(top: number, n: number, color: string, len: number) {
    for (let j = 0; j < n; j++)
      r(color, rnd(540), top + rnd(260 - top), 1 + rnd(len));
  }
  function ring(x: number, y: number, w: number, h: number, col: string) {
    for (let i = 0; i < 720; i++)
      r(
        col,
        x + Math.cos((i * Math.PI) / 360) * w,
        y + Math.sin((i * Math.PI) / 360) * h,
        2,
      );
  }
  if (id === 3) {
    // Harvest valley
    wash(0, 88, "#54b9d8", "#fff2b1");
    for (let j = 0; j < 8; j++) cloud(rnd(540), 12 + rnd(30), 42, "#fff9d9");
    for (let k = 0; k < 3; k++)
      for (let x = 0; x < 540; x++) {
        const y =
          55 + 12 * k + 8 * Math.sin(x / 46 + k * 2) + 4 * Math.sin(x / 20);
        r(["#74b298", "#519772", "#28665b"][k], x, y, 1, 100 - y);
      }
    for (const [x, y, s] of [
      [86, 37, 1],
      [386, 54, 0.65],
    ]) {
      p(
        "#ffda90",
        x - 10 * s,
        y,
        x + 10 * s,
        y,
        x + 16 * s,
        88,
        x - 16 * s,
        88,
      );
      p("#bb6750", x + 4 * s, y, x + 10 * s, y, x + 16 * s, 88, x + 6 * s, 88);
      p("#973f37", x - 15 * s, y + 2, x, y - 18 * s, x + 15 * s, y + 2);
      r("#603c3f", x - 3, 76, 6, 12);
    }
    for (let x = 0; x < 540; x += 3) {
      const y = 81 + rnd(9);
      r("#cc843a", x, y, 4, 23);
      r("#ffda66", x, y, 3, 5);
    }
    wash(99, 260, "#70a648", "#255849");
    for (let i = 0; i < 3900; i++) {
      const x = rnd(540),
        y = 99 + rnd(161);
      r(i % 2 ? "#cbdf672e" : "#163e382b", x, y, rnd(6) + 1, 2);
      if (i % 5 === 0) r("#c3de6440", x, y - 2, 1, 3);
    }
    for (let i = 0; i < 380; i++) {
      const x = rnd(540),
        y = i % 2 ? 93 + rnd(11) : 241 + rnd(20);
      r("#204e37", x, y, 1, 8);
      oval(x, y, 2, 2, ["#ffae31", "#fff1c6", "#f58766"][rnd(3)]);
      r("#97542f", x, y);
    }
  } else if (id === 4) {
    // Low tide
    wash(0, 70, "#307bd2", "#9ef6fb");
    for (let j = 0; j < 8; j++) cloud(rnd(540), 18 + rnd(35), 46, "#dcffff");
    wash(68, 260, "#216baa", "#48b6ac");
    for (const x of [64, 423]) {
      oval(x, 71, 55, 8, "#2f6078");
      oval(x + 10, 65, 29, 11, "#287877");
    }
    p("#fff1cc", 404, 62, 410, 20, 421, 20, 428, 62);
    for (let j = 0; j < 2; j++)
      r("#e35343", 409 - j * 2, 29 + j * 16, 14 + j * 4, 7);
    r("#263960", 405, 18, 21, 4);
    r("#ffe88c", 410, 10, 11, 8);
    p("#aa3542", 404, 10, 415, 3, 427, 10);
    for (const x of [146, 182, 333]) {
      const y = 74 + rnd(12);
      p("#37376a", x - 11, y, x + 12, y, x + 7, y + 4, x - 7, y + 4);
      p("#ffe7ba", x - 10, y - 2, x, y - 24, x, y - 2);
      p("#ff7960", x + 2, y - 18, x + 10, y - 3, x + 2, y - 3);
    }
    glints(70, 1400, "#bcffff38", 15);
  } else if (id === 5) {
    // Lantern market
    wash(0, 108, "#190f37", "#ae3d68");
    oval(304, 30, 20, 20, "#ffd48e");
    for (let x = -20; x < 540; x += 34) {
      const y = 39 + rnd(34);
      r("#311831", x, y, 34, 104 - y);
      p("#241431", x - 8, y + 3, x + 18, y - 16, x + 42, y + 3);
      for (let j = 0; j < 4; j++) r("#ed884a", x + 4 + 7 * j, y + 7, 4, 8);
    }
    for (let x = 0; x < 540; x += 54) {
      r("#542235", x, 83, 53, 25);
      r("#ffb554", x + 5, 86, 42, 14);
      for (let k = 1; k < 7; k++) r("#a04738", x + 7 * k, 86, 1, 15);
      p("#301a39", x - 8, 85, x + 6, 72, x + 48, 72, x + 61, 85);
      r("#c94e54", x, 83, 54, 2);
    }
    for (let x = 0; x < 540; x++) {
      const y = 3 + 22 * Math.abs(Math.sin((x * Math.PI) / 180));
      r("#381732", x, y, 1, 2);
    }
    wash(107, 260, "#833546", "#29182e");
    for (let y = 107; y < 260; y += 11)
      for (let x = -(y % 2) * 24; x < 540; x += 48) {
        r("#26132988", x, y, 47, 10);
        r("#ffad7840", x, y, 46);
      }
    for (let i = 0; i < 700; i++)
      r("#ff874129", rnd(10) * 54 + 12 + rnd(22), 108 + rnd(147), rnd(17), 1);
    ring(270, 173, 102, 41, "#ffb15377");
    ring(270, 173, 96, 38, "#ffb15355");
  } else if (id === 6) {
    // Submerged ruins
    wash(0, 260, "#1dc6c3", "#071936");
    for (let j = 0; j < 23; j++) {
      let x = rnd(680);
      p("#afffff10", x, 0, x + 8 + rnd(35), 0, x - 110, 190, x - 125, 190);
    }
    for (let i = 0; i < 400; i++) r("#c5ffff7a", rnd(540), rnd(9), rnd(21));
    for (let x = -15; x < 540; x += 57) {
      const y = 24 + rnd(40);
      r("#125975", x, y, 19, 110 - y);
      r("#297f89", x, y, 4, 110 - y);
      r("#18516b", x - 5, y, 29, 5);
      r("#319196", x - 5, y, 29, 2);
    }
    wash(98, 260, "#195569", "#08172f");
    for (let j = 0; j < 2200; j++)
      r("#62e2d51a", rnd(540), 98 + rnd(162), rnd(11), 2);
    for (let i = 0; i < 90; i++) {
      const x = rnd(540),
        y = i % 2 ? 102 : 260;
      const h = rnd(y === 102 ? 24 : 30);
      const col = ["#f47781", "#5450ac", "#42baaf"][rnd(3)];
      r(col, x, y - h, 3, h);
      r(col, x - 5, y - h / 2, 11, 2);
      r(col, x - 5, y - h / 2 - 5, 2, 6);
      r(col, x + 5, y - h / 2 - 9, 2, 10);
      oval(x, y, 9, 4, "#112b49");
    }
  } else if (id === 7) {
    // Orbital station
    wash(0, 260, "#07091e", "#513585");
    for (let i = 0; i < 400; i++) r("#cbc9ff", rnd(540), rnd(110));
    for (let i = 0; i < 9; i++) spark(rnd(540), rnd(83), "#fffde3");
    oval(365, 64, 54, 54, "#ffc27e");
    oval(371, 68, 53, 53, "#d87882");
    for (let j = 0; j < 27; j++) {
      const y = 16 + rnd(88),
        w = Math.sqrt(51 ** 2 - (y - 64) ** 2);
      r("#792d6055", 365 - w, y, 2 * w, 1 + rnd(4));
    }
    oval(386, 76, 43, 43, "#44175880");
    for (let x = 256; x < 478; x++) {
      let y = 65 - (x - 365) * 0.26;
      const a = 13 * Math.sqrt(Math.max(0, 1 - ((x - 365) / 112) ** 2));
      r("#fdd8a7", x, y + a, 1, 4);
      r("#ff92a6", x, y + a + 6, 1, 1);
    }
    for (const x of [44, 173]) {
      r("#8293bc", x, 44, 66, 3);
      for (const a of [x, x + 45]) {
        r("#283275", a, 30, 22, 29);
        for (let t = 0; t < 5; t++) r("#6571ca", a, 31 + t * 6, 22);
      }
      r("#d9e4ff", x + 29, 35, 9, 22);
    }
    wash(98, 260, "#3d426a", "#171937");
    for (let x = -300; x < 850; x += 62)
      p(
        "#111735",
        270 + (x - 270) * 0.48,
        98,
        271 + (x - 270) * 0.48,
        98,
        x + 2,
        260,
        x,
        260,
      );
    for (const y of [98, 105, 117, 137, 167, 210, 250]) {
      r("#101329", 0, y, 540, 2);
      r("#7da2cd88", 0, y + 2, 540);
    }
    for (let x = 0; x < 540; x += 30) {
      r("#65e8ff", x, 101, 20, 2);
      r("#9a8bff", x, 246, 20, 2);
    }
    for (const k of [1, 0.85, 0.26])
      ring(270, 171, 120 * k, 51 * k, "#67ddff65");
  } else {
    // Sandstone canyon
    wash(0, 105, "#e15e3e", "#ffdc94");
    oval(182, 47, 35, 35, "#fff1a1");
    for (let i = 0; i < 100; i++) r("#ffdf9544", rnd(540), rnd(75), rnd(57));
    for (let k = 0; k < 3; k++)
      for (let x = -33; x < 540; x += 64) {
        const y = 14 + k * 22 + rnd(29),
          w = 10 + rnd(27),
          color = ["#e99152", "#b94e3e", "#813340"][k];
        p(color, x - 19, 108, x, y, x + w, y, x + w + 18, 108);
        p(
          "#481a3980",
          x + w * 0.68,
          y,
          x + w,
          y,
          x + w + 18,
          108,
          x + w * 0.68,
          108,
        );
        r("#ffc976a1", x, y, w, 2);
        for (let j = 0; j < 4; j++)
          r("#64223852", x - 2, y + rnd(30), w + 4, 2);
      }
    wash(104, 260, "#bd6745", "#70343b");
    glints(105, 950, "#ffcf7133", 13);
    for (const x of [15, 47, 122, 405, 477, 522]) {
      const y = 102 + rnd(9),
        h = 21 + rnd(24);
      r("#214340", x, y - h, 7, h);
      r("#5f8150", x, y - h, 2, h);
      r("#23423e", x - 8, y - 12, 23, 5);
      r("#23423e", x - 8, y - 22, 4, 14);
      r("#23423e", x + 12, y - 18, 4, 10);
    }
    for (let j = 0; j < 125; j++) {
      const x = rnd(540),
        y = 244 + rnd(20);
      oval(x, y, 12, 6, "#4d2235");
      r("#d46d44", x - 6, y - 6, 12, 2);
    }
  }
  if (still) animateLandscape({ c, rect: r, poly: p }, id, 0);
  return c.canvas;
}

export function animateLandscape(
  { c, rect: r, poly: p }: ReturnType<typeof sheet>,
  id: number,
  t: number,
) {
  function oval(x: number, y: number, w: number, h: number, col: string) {
    for (let j = -h; j <= h; j++) {
      const d = Math.round(w * Math.sqrt(1 - (j * j) / (h * h)));
      r(col, x - d, y + j, 2 * d + 1);
    }
  }

  if (id === 3) {
    for (const [x, y, s] of [
      [86, 37, 1],
      [386, 54, 0.65],
    ]) {
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.54 + t * (s === 1 ? 0.019 : 0.024);
        const xy = (u: number, v: number) => [
          x + s * (u * Math.cos(a) - v * Math.sin(a)),
          y + s * (u * Math.sin(a) + v * Math.cos(a)),
        ];
        p("#704130", ...xy(0, -1), ...xy(34, -1), ...xy(34, 1), ...xy(0, 1));
        p("#fff4c5", ...xy(7, 1), ...xy(33, 1), ...xy(33, 7), ...xy(7, 4));
      }
      oval(x, y, 3, 3, "#714338");
    }
    for (let i = 0; i < 130; i++) {
      const x = (i * 127) % 540,
        y = 98 + ((i * 47) % 150),
        shift = Math.round(2 * Math.sin(t * 0.12 + x * 0.05));
      r("#aace6e", x, y, 1, 3);
      r("#c1d37d", x + shift, y - 2, 2, 2);
    }
  } else if (id === 4) {
    for (let x = 0; x < 540; x++) {
      const y =
        224 +
        4 * Math.sin(t * 0.055 + x * 0.025) +
        11 * Math.sin(x / 61) +
        4 * Math.sin(x / 17);
      r("#b1ffda77", x, y - 10, 1, 20);
      r("#eeffff", x, y + ((x * 23) % 3), 1, 5);
      r("#eed18c", x, y + 5, 1, 55);
    }
    for (let i = 0; i < 110; i++)
      r("#c58b51", (i * 197) % 540, 245 + ((i * 7) % 15), 2);
  } else if (id === 5) {
    for (let x = 10; x < 540; x += 24) {
      const y = 3 + 22 * Math.abs(Math.sin((x * Math.PI) / 180));
      const shift = Math.round(3 * Math.sin(t * 0.066 + x * 0.041));
      r("#382039", x, y, 1, 9);
      c.save();
      c.translate(shift, 0);
      oval(x, y + 14, 11, 12, "#ff653033");
      oval(x, y + 14, 7, 9, "#ed4336");
      oval(x, y + 14, 4, 8, "#ff9b32");
      r("#ffe489", x - 2, y + 9, 4, 10);
      r("#6b2234", x - 4, y + 22, 9, 2);
      r("#ffbc44", x, y + 24, 1, 5);
      c.restore();
    }
  } else if (id === 6) {
    function whale(x: number, y: number, s: number) {
      const ink = "#0a3c58";
      oval(x, y, 46 * s, 13 * s, ink);
      p(ink, x, y + 11 * s, x + 76 * s, y - 10 * s, x + 35 * s, y - 8 * s);
      p(
        ink,
        x + 70 * s,
        y - 8 * s,
        x + 54 * s,
        y - (23 + 5 * Math.sin(t * 0.13)) * s,
        x + 73 * s,
        y - 16 * s,
        x + 90 * s,
        y - (21 + 5 * Math.sin(t * 0.13)) * s,
        x + 75 * s,
        y - 7 * s,
      );
      p(
        ink,
        x - 14 * s,
        y + 7 * s,
        x + 12 * s,
        y + (23 + 4 * Math.cos(t * 0.13)) * s,
        x + 4 * s,
        y + 7 * s,
      );
      r("#63d4d5", x - 34 * s, y, 2);
    }
    whale(630 - ((407 + t * 0.42) % 740), 40 + 6 * Math.sin(t * 0.035), 1);
    whale(610 - ((255 + t * 0.54) % 680), 22 + 4 * Math.sin(t * 0.045), 0.5);
  }
}
