import { sheet } from "./pixel";

export function landscape(id: number, still = true, season = -1) {
  const layer = sheet(540, 260),
    { c, rect: r, poly: p } = layer;
  let seed = 7823 + id * 321;
  const n = (m: number) =>
    Math.floor(((seed = (seed * 16807) % 2147483647) * m) / 2147483647);
  let [sky, haze, fire, stone] = [
    "10142e 4284ad 89fff0 334865",
    "210e24 cd3821 ffaf39 503039",
    "251435 c95872 ffd887 43384a",
    "11274a 58a6af ffe692 325064",
    "100f2b 853456 ff863d 422842",
    "061932 117695 64ffed 183e56",
    "100d2a 663d98 e6adff 363155",
    "361431 cc5032 ffcc68 633942",
  ][id - 1]
    .split(" ")
    .map((v) => "#" + v);
  const daylight=season>=0 && [3,4,8].includes(id);
  if(daylight){
    sky=["#609fce","#218dca","#d87555","#708db9"][season];
    haze=["#ffded4","#aff4ed","#ffd177","#e2f6ff"][season];
    fire=["#fffae6","#fff7bc","#fff2bf","#ffffff"][season];
    stone=(id===3?["#588366","#357563","#996040","#778ead"]:
      id===4?["#99715c","#8c654f","#93513c","#6b8099"]:
      ["#af634b","#b77952","#a25239","#866976"])[season];
  }
  const ink = "#0c0c1d",
    white = "#fff4ce";
  function glow(x: number, y: number, d: number, color = fire) {
    const g = c.createRadialGradient(x, y, 0, x, y, d);
    g.addColorStop(0, color + "ad");
    g.addColorStop(1, color + "00");
    c.fillStyle = g;
    c.fillRect(x - d, y - d, d * 2, d * 2);
  }
  function disk(x: number, y: number, d: number, color: string) {
    for (let i = -d; i <= d; i++) {
      const w = Math.round(Math.sqrt(d * d - i * i));
      r(color, x - w, y + i, w * 2 + 1);
    }
  }
  function ring(
    x: number,
    y: number,
    w: number,
    h: number,
    slope: number,
    col: string,
  ) {
    for (let i = 0; i < 800; i++) {
      const a = (i * Math.PI) / 400,
        u = w * Math.cos(a);
      r(col, x + u, y + h * Math.sin(a) + u * slope);
    }
  }
  const g = c.createLinearGradient(0, 0, 0, 86);
  g.addColorStop(0, sky);
  g.addColorStop(0.76, haze);
  g.addColorStop(1, fire);
  c.fillStyle = g;
  c.fillRect(0, 0, 540, 260);
  const sun = [0, 355, 270, 178, 138, 309, 246, 346, 395][id];
  glow(sun, 45, 110);
  if (id !== 6) {
    const d = id === 7 ? 39 : id === 8 ? 32 : 19;
    disk(sun, 45, d, fire);
    if ([2, 5, 7].includes(id)) disk(sun + 2, 43, d - 1, sky);
    if (id === 7) {
      for (let j = 0; j < 29; j++)
        r(haze + "44", 318 + n(28), 19 + n(49), n(28));
      for (let i = 0; i < 7; i++)
        ring(sun, 45, 78 + i * 2, 9 + i, -0.34, i === 4 ? white : fire + "aa");
    }
  }
  if(daylight){
    for(let i=0;i<18;i++){
      const x=n(540),y=6+n(43);
      for(let j=0;j<9;j++){
        const h=1+n(5);
        r("#fffaf44a",x+n(36),y-h,6+n(36),h);
      }
    }
  }
  for (let i = 0; i < 520; i++) {
    const x = n(540),
      y = n(78);
    r(daylight?"#fffefa12":i % 3 ? white + "80" : sky + "28", x, y, i % 3 ? 1 : 3 + n(44));
  }
  if (id === 1)
    for (let x = 0; x < 540; x++) {
      const y = 32 + 12 * Math.cos(x / 36) + 6 * Math.sin(x / 17);
      r(fire + "20", x, 0, 1, y);
      r(fire + "58", x, y - n(13) - 4, 1, 10);
      r(fire + "88", x, y);
    }
  if (id === 6)
    for (let i = 0; i < 32; i++) {
      const x = n(600);
      p(fire + "12", x, 0, x + n(24), 0, x - 65, 122, x - 98, 122);
    }
  // Broken ridges in atmospheric perspective
  for (let k = 0; k < 3; k++) {
    let h = 0;
    for (let x = 0; x < 540; x++) {
      h = h * 0.94 + n(5) - 2;
      const y =
        58 + 10 * k + Math.sin(x / 32 + k) * 8 + h - (id === 1 ? 14 : 0);
      r(sky + ["49", "76", "ae"][k], x, y, 1, 100 - y);
      if (id === 1) r(white + "8a", x, y, 1, n(5));
    }
  }
  function spire(x: number, y: number, w: number, base = 94) {
    r(ink, x - w, y, 2 * w, base - y);
    r(stone, x - w, y, w, base - y);
    p(ink, x - w - 3, y, x, y - 2 * w - 6, x + w + 3, y);
    p(haze, x - w - 3, y, x, y - 2 * w - 6, x - w + 1, y);
    r(ink, x, y - 2 * w - 11, 1, 10);
    for (let j = y; j < base; j += 11) {
      r(ink, x - w - 2, j, w * 2 + 4, 2);
      r(fire + "72", x - w - 2, j, w + 2);
      for (let l = -w + 2; l < w; l += 4)
        if (n(4)) r(n(2) ? fire : haze, x + l, j + 4, 1, 4);
    }
  }
  function ship(x: number, y: number, w: number) {
    p(ink, x - w, y, x + w, y - 2, x + w - 7, y + 5, x - w + 6, y + 5);
    for (const a of [-1, 1]) {
      const u = x + a * 9,
        b = y - 31 - a * 6;
      r(ink, u, b - 5, 1, y - b + 6);
      p(id === 4 ? white : stone, u, b, u - 14, y - 4, u + 3, y - 6);
      p(ink, u, b - 4, u + 12, b - 2, u, b);
    }
  }
  if (id === 1 || id === 4) {
    r(sky, 0, 66, 540, 30);
    for (let i = 0; i < 920; i++) {
      const x = n(540);
      r(
        Math.abs(x - sun) < n(48) ? fire + "b0" : haze + "99",
        x,
        66 + n(27),
        n(13),
      );
    }
    ship(id === 1 ? 305 : 193, 75, 30);
    ship(id === 1 ? 410 : 65, 81, 22);
    if (id === 1) {
      for (let i = 0; i < 20; i++) spire(n(187), 34 + n(38), 3 + n(7), 73);
      for (let i = 0; i < 30; i++) {
        const x = n(2) ? n(118) : 468 + n(80),
          y = 37 + n(48);
        p(stone, x - 19, 94, x, y, x + 7, 94);
        p(fire, x - 19, 94, x, y, x - 10, 90);
      }
    } else {
      p(ink, 312, 95, 382, 62, 455, 51, 540, 75, 540, 96);
      p(ink, 395, 76, 408, 17, 422, 17, 436, 76);
      p("#dbad86", 399, 70, 408, 17, 415, 17, 412, 70);
      for (let y = 23; y < 70; y += 17)
        r("#892e39", 410 - (y - 17) / 5, y, 14 + (y - 17) * 0.4, 6);
      p(ink, 402, 9, 415, 0, 428, 9);
      r(ink, 403, 17, 25, 4);
      r(white, 408, 9, 14, 8);
      glow(415, 13, 36);
      spire(456, 50, 8);
    }
  }
  if (id === 2 || id === 5 || id === 7) {
    for (let i = 0; i < 72; i++) {
      const x = n(540);
      if (Math.abs(x - sun) > 54 || id === 5) spire(x, 43 + n(42), 3 + n(8));
    }
    if (id === 2) {
      for (const x of [175, 365]) {
        spire(x, 31, 15);
        spire(x - 25, 57, 9);
        spire(x + 25, 57, 9);
        for (let j = 0; j < 7; j++) {
          r("#ff5019", x - 11 + j, 61 - j, 22 - j * 2, 36);
          r(white, x - 7 + j, 66 - j, 14 - j * 2, 30);
        }
        glow(x, 78, 49);
      }
      for (let x = 0; x < 540; x++)
        r(ink, x, 5 + 44 * Math.abs(Math.sin(x / 114)), 1, 2 + (x % 4));
    }
    if (id === 5)
      for (let x = 0; x < 540; x += 64) {
        const y = 52 + n(17);
        p(
          ink,
          x - 9,
          y - 6,
          x + 22,
          y - 1,
          x + 32,
          y - 18,
          x + 43,
          y - 1,
          x + 73,
          y - 6,
          x + 58,
          y + 6,
          x + 6,
          y + 6,
        );
        r(ink, x, y + 4, 64, 36);
        for (let j = 6; j < 60; j += 5)
          r(n(2) ? fire : haze, x + j, y + 8, 4, 11);
        glow(x + 32, y + 13, 28);
      }
    if (id === 7)
      for (const x of [106, 467]) {
        ring(x, 37, 33, 33, 0, fire);
        ring(x, 37, 28, 28, 0, haze);
        spire(x, 48, 13);
        glow(x, 25, 19);
        disk(x, 25, 4, white);
      }
  }
  if (id === 3) {
    for (let i = 0; i < 14; i++) spire(215 + n(87), 55 + n(27), 3 + n(5));
    for (const [x, y, w] of [
      [86, 37, 17],
      [386, 54, 11],
    ]) {
      p(ink, x - w, 90, x - w / 2, y, x + w / 2, y, x + w, 90);
      p(stone, x - w, 90, x - w / 2, y, x, y, x, 90);
      p(ink, x - w, y, x, y - w, x + w, y);
      r(fire, x - 4, y + 12, 3, 7);
    }
  }
  if (id === 6) {
    for (const x of [0, 56, 112, 428, 484, 540]) {
      for (let i = 0; i < 56; i++) {
        const h = 12 + Math.sqrt(Math.abs(i - 28)) * 6;
        r(ink, x + i, 0, 1, h);
        r(fire, x + i, h);
      }
      spire(x, 35, 8);
    }
  }
  if (id === 8)
    for (const [x, w, y] of [
      [0, 128, 12],
      [143, 41, 36],
      [204, 22, 48],
      [459, 89, 21],
      [319, 25, 54],
    ]) {
      for (let j = 0; j < w; j++) {
        const top = y + n(4) + (Math.floor(j / 15) % 3) * 4;
        r(j < w * 0.74 ? stone : ink, x + j, top, 1, 96 - top);
        r(fire, x + j, top, 1, n(4));
        for (let k = 0; k < 6; k++) r(sky + "66", x + j, top + n(45), 1, n(21));
      }
      for (let i = 0; i < 62; i++)
        r(haze + "45", x + n(w), y + 7 + n(56), n(18));
    }
  r(daylight?stone:ink, 0, 91, 540, 169);
  if(daylight && (id===3||id===8)){
    const rolling=id===8;
    const soil=c.createLinearGradient(0,91,0,260);
    soil.addColorStop(0,stone);
    soil.addColorStop(1,rolling?"#864634":season===3?"#7997b4":season===2?"#74412d":"#1c4941");
    c.fillStyle=soil;c.fillRect(0,91,540,169);
    for(let j=0;j<26;j++){
      const phase=n(60),y=91+n(169);
      for(let x=0;x<540;x+=2){
        const v=y+Math.sin(x*.018+phase)*7+Math.sin(x*.034+phase)*2;
        r(rolling?"#ffcf921d":"#b6f98a10",x,v,2,1+n(3));
        r("#3113280e",x,v+3,2,4+n(5));
      }
    }
    for(let j=0;j<2600;j++){
      const x=n(540),y=92+n(168);
      if(rolling)r(n(2)?"#ffd68845":"#62273144",x,y,1+n(6));
      else{
        r("#102b362b",x,y,3);
        r("#fffba345",x,y-1,1,2);
        r("#fffba338",x+2,y-2,1,2);
      }
    }
  }else for (let y = 91; y < 260;) {
    const h = 6 + Math.floor((y - 91) / 12);
    for (let x = -n(55); x < 540;) {
      const w = daylight&&id===4?112+n(60):h * 2 + n(24);
      r(stone, x, y, w - 1, h - 1);
      r(n(2) ? ink + "38" : haze + "19", x, y, w - 1, h - 1);
      r(fire + "45", x + 2, y, w - 5);
      r(ink + "69", x, y + h - 3, w - 1, 2);
      for (let j = 0; j < h; j++)
        r(n(2) ? ink + "47" : white + "13", x + n(w), y + n(h), 1 + n(7));
      if(daylight&&id===4){
        r("#231b28aa",x+3,y+2,2,2);
        r("#ffecb266",x+4,y+2);
        for(let j=0;j<h;j++)r("#ffce9321",x+n(w),y+n(h),n(32));
      }else if (n(3) === 0)
        for (let j = 0; j < h; j++)
          r(ink + "80", x + 6 + Math.round(j * 0.6) + n(2), y + j, 2);
      x += w;
    }
    y += h;
  }
  for (let j = 0; j < 900; j++) {
    const y = n(157),
      x = sun + n(50 + y) - n(50 + y);
    r(fire + (y < 38 ? "50" : "16"), x, 92 + y, n(16));
  }
  if ([2, 6, 7].includes(id)) {
    for (const d of [65, 71, 85]) ring(270, 163, d, d * 0.52, 0, fire + "67");
    for (let j = 0; j < 32; j++)
      r(
        fire + "68",
        268 + 78 * Math.cos(j * 0.19635),
        162 + 40 * Math.sin(j * 0.19635),
        4,
        2,
      );
  }
  for (const x of [0, 539]) {
    if (id === 2) {
      r("#db3716", x - 26, 92, 52, 175);
      for (let j = 0; j < 490; j++)
        r(n(3) ? ink : fire, x + n(52) - 26, 92 + n(168), n(9), n(5));
    }
    glow(x, 112, 78);
  }
  if (id === 3 || id === 6 || id === 1) {
    for (let i = 0; i < 2700; i++) {
      const x = n(540),
        y = n(2)
          ? 84 + n(13)
          : 260 - n(14) - Math.max(0, 40 - Math.min(x, 540 - x));
      r(id === 3 ? "#214237" : stone, x, y, 4, 5);
      r(
        id === 3 ? ["#ea677b", "#ffcb83", "#56914b"][n(3)] : fire + "91",
        x,
        y,
        2,
        2,
      );
    }
  }
  const v = c.createRadialGradient(270, 108, 65, 270, 108, 310);
  v.addColorStop(0, "#06071812");
  v.addColorStop(1, daylight?"#16243945":"#050416ab");
  c.fillStyle = v;
  c.fillRect(0, 0, 540, 260);
  if (still) animateLandscape(layer, id, 0);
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
        y = 237 + ((i * 47) % 22),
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
      r("#89cecf", x, y + ((x * 23) % 3), 1, 5);
      r("#122739", x, y + 5, 1, 55);
    }
    for (let i = 0; i < 110; i++)
      r("#38738a", (i * 197) % 540, 245 + ((i * 7) % 15), 2);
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
