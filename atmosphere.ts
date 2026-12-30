import { sheet } from "./pixel";
import { ground } from "./grounds";
import { landscape, animateLandscape } from "./landscapes";
import { weatherFor } from "./world";

export function livingScene(id: number, season: number, seed: number, backdrop?: (clock:number)=>HTMLCanvasElement) {
  const base = backdrop ? backdrop(0) : id >= 3 ? landscape(id, false) : ground(id);
  const layer = sheet(540, 260),
    { c, rect: r } = layer;
  const weather = weatherFor(id, season, seed);
  const tint = ["#ff95be16", "#32dca915", "#ff942638", "#91caff45"][season];
  const fleck = ["#ffbbde", "#fffb89", "#ff9739", "#edfbff"][season];
  const rain = ["细雨", "阵雨", "秋雨"].includes(weather);
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sin = Math.sin;
  if (!backdrop && id === 0 && season !== 0) {
    const pen = base.getContext("2d")!,
      pix = pen.getImageData(0, 0, 540, 78),
      d = pix.data;
    for (let i = 0; i < d.length; i += 4) {
      const x = (i / 4) % 540;
      if (x > 126 && x < 414) continue;
      const red = d[i],
        g = d[i + 1],
        b = d[i + 2];
      if (red > g * 1.32 && b > g * 1.22 && red > b && red > 64) {
        const v = red / 255;
        const color = [
          [0, 0, 0],
          [80, 215, 151],
          [255, 137, 43],
          [207, 232, 255],
        ][season];
        for (let j = 0; j < 3; j++) d[i + j] = v * color[j];
      }
    }
    pen.putImageData(pix, 0, 0);
  }
  // Remap the meadow's foliage once, before adding moving elements.
  if (id === 3) {
    const pen = base.getContext("2d")!,
      pixels = pen.getImageData(0, 0, 540, 260),
      d = pixels.data;
    for (let j = 0; j < d.length; j += 4) {
      const [red, g, b] = [d[j], d[j + 1], d[j + 2]];
      if (g > red && g > b && j >= 540 * 4 * 38) {
        if (season === 2) {
          d[j] = g * 1.26;
          d[j + 1] = g * 0.76;
          d[j + 2] = b * 0.52;
        }
        if (season === 3) {
          d[j] = g * 0.9 + 46;
          d[j + 1] = g * 0.9 + 69;
          d[j + 2] = g * 0.77 + 104;
        }
        if (season === 0) {
          d[j] += 24;
          d[j + 2] += 15;
        }
      }
    }
    pen.putImageData(pixels, 0, 0);
  }
  let last = -1;
  return (clock: number) => {
    const t = calm ? 0 : Math.floor(clock / 2) * 2;
    if (t === last) return c.canvas;
    last = t;
    c.drawImage(backdrop ? backdrop(t) : base, 0, 0);
    if (id >= 3) animateLandscape(layer, id, t);
    r(tint, 0, 0, 540, 260);
    if (rain) r("#1826573d", 0, 0, 540, 260);
    if (id === 1 || (id === 7 && season === 3)) {
      for (let x = 0; x < 540; x += 2) {
        const y =
          20 + 8 * sin(x * 0.025 + t * 0.04) + 7 * sin(x * 0.042 - t * 0.018);
        r("#62ffe533", x, y, 2, 3);
        r("#70fed616", x, y - 13, 2, 13);
      }
    }
    if (id === 2) {
      for (const x of [8, 512])
        for (let k = 0; k < 12; k++) {
          const y = 98 + ((k * 17 + t * 0.48) % 156);
          r("#ffb235a0", x + 6 * sin(t * 0.14 + k), y, 9, 2);
          r("#ffe47298", x + 4 * sin(t * 0.18 + k), y, 3);
        }
    }
    if (id === 4) {
      for (let k = 0; k < 52; k++)
        r(
          "#fdffdf9a",
          (k * 71 + t * 0.6) % 540,
          78 + ((k * 53) % 130),
          3 + 2 * sin(k + t * 0.2),
        );
      const beam = sin(t * 0.044);
      layer.poly(
        "#fff1bd40",
        415,
        13,
        415 + 110 * beam,
        8,
        415 + 110 * beam,
        27,
      );
    }
    if (id === 0 || id === 3 || id === 5) {
      for (let i = 0; i < 120; i++) {
        const x = (i * 137) % 540,
          y = 255 - ((i * i) % 11);
        if (season === 3) r("#d8edffb3", x, y, 8, 260 - y);
        else if (season !== 1) {
          r(fleck, x, y, 3, 2);
          r("#ffdf9c", x + 1, y - 1);
        }
      }
    }
    for (let i = 0; i < 64; i++) {
      const k = i * 131 + (seed % 181);
      const x = (k * 7 + t * 0.41 + 7 * sin(i + t * 0.046) + 540) % 540;
      const y = (i * 71 + t * (rain ? 3.5 : 0.54)) % 260;
      if (id === 6) {
        const v = 259 - y;
        r("#baffff9c", x, v, 2);
        r("#cdffff7c", x - 1, v + 1, 1, 2);
        r("#bbffff99", x + 2, v + 1, 1, 2);
        r(fleck, x, v + 3, 2);
      } else if (id === 7) {
        const u = (x + t * (season === 2 ? 2 : 0.35)) % 540,
          v = (i * 37) % 90;
        r(fleck, u, v, season === 2 ? 6 : 1);
        if (i % 11 === 0) r("#ffffff", u, v - 1, 1, 3);
      } else if (id === 2 || id === 8) {
        r(
          id === 2 ? "#ffb643bc" : "#ffdc9194",
          id === 2 ? x : (x + t * 1.6) % 540,
          id === 2 ? 260 - y : y,
          id === 2 ? 1 : 5,
          id === 2 ? 3 : 1,
        );
        if (i < 10)
          r(season === 3 ? "#dbeafe35" : "#ffbc5114", x, 80 + i * 16, 47, 2);
      } else if (rain) {
        r("#d8eaff9c", x, y, 1, 5);
        r("#defbff7d", x - 1, y + 5, 1, 2);
        if (i % 4 === 0)
          r("#dafaff66", x, 118 + i * 2, Math.floor((i + t * 0.4) % 9));
      } else if (season === 1 && id !== 1) {
        const v = 90 + ((i * 31) % 154) + 6 * sin(i + t * 0.067);
        if (sin(i + t * 0.12) > 0) {
          r("#fcff6130", x - 2, v - 2, 6, 6);
          r("#fffdac", x, v, 2, 2);
        }
      } else {
        r(id === 1 ? "#ddfaff" : fleck, x, y, 2, 2);
        if (season === 2 && id !== 1) r("#ffbf60", x + 1, y - 1, 3, 2);
      }
    }
    return c.canvas;
  };
}
