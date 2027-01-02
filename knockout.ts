import {accentFrame} from "./combatAccents";
import { feedback } from "./combatFeedback";
export const knockoutStyles = [
  "一闪",
  "交错",
  "引力坍缩",
  "镜面碎裂",
  "日冕冲击",
  "流星散落",
] as const;
// Same seed, same presentation on either client. Does not consume simulation RNG.
export function knockoutIndex(seed: number) {
  let x = seed >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) % knockoutStyles.length;
}
// A single replay-clock animation, fixed at the final hit even when the target falls.
export function paintKnockout(
  c: CanvasRenderingContext2D,
  age: number,
  x: number,
  y: number,
  titleX: number,
  titleY: number,
  zoom: number,
  style: number,
) {
  if (age >= 40) return;
  c.save();
  if (age < 28) {
    c.save();
    c.translate(x, y);
    c.globalCompositeOperation = "lighter";
    function streak(t: number, angle: number, length: number, color: string) {
      if (t < 0 || t >= 16) return;
      const grow = 1 - (1 - Math.min(1, t / 3)) ** 3;
      const fade = Math.min(1, (16 - t) / 10);
      const left = -length * (0.78 + 0.22 * grow),
        right = length * (2 * grow - 0.65);
      c.save();
      c.rotate(angle);
      c.globalAlpha = fade;
      const half = 1.4 + 2.4 * Math.max(0, 1 - t / 6);
      for (const [width, tint] of [
        [half * 3, color],
        [half, "#fffcf1"],
      ] as const) {
        c.fillStyle = tint;
        c.beginPath();
        c.moveTo(left, 0);
        c.lineTo(Math.min(0, right), -width * fade);
        c.lineTo(right, 0);
        c.lineTo(Math.min(0, right), width * fade);
        c.fill();
      }
      c.restore();
    }
    if (style<2 && age<12) {
      c.save();
      c.globalCompositeOperation="source-over";
      c.rotate(style===0 ? -.23 : -.64);
      accentFrame(c,"critical",age/12,0,0,158);
      c.restore();
    }
    if (style === 0) streak(age + 1, -0.23, 285, "#78ddff55");
    else if (style === 1) {
      streak(age + 1, -0.64, 193, "#ff952844");
      streak(age - 3, 0.83, 156, "#ffc25255");
    } else {
      const clip = (["vortex", "glass", "sun", "stars"] as const)[style - 2];
      c.globalCompositeOperation = "source-over";
      const duration = { vortex: 24, glass: 18, sun: 20, stars: 28 }[clip];
      const p = Math.min(1, age / duration);
      c.globalAlpha = Math.min(1, (1 - p) * 5);
      // Pull inward, burst outward, or let the trailing lights fall away.
      const size = {
        vortex: 270 - 145 * p ** 2,
        glass: 158 + 138 * Math.sqrt(p),
        sun: 160 + 130 * (1 - (1 - p) ** 3),
        stars: 258,
      }[clip];
      if (
        !feedback(
          c,
          clip,
          p,
          0,
          clip === "stars" ? -52 + 65 * p ** 2 : 0,
          size,
        )
      )
        streak(age + 1, -0.38, 240, "#78ddff55");
    }
    c.restore();
  }
  if (age >= 7) {
    c.globalAlpha = Math.min(1, (age - 7) / 2, (40 - age) / 8);
    c.translate(titleX, titleY);
    c.scale(1 / zoom, 1 / zoom);
    c.transform(1, 0, -0.15, 1, 0, 0);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font =
      "1000 " +
      Math.round(65 + 17 * Math.max(0, 1 - (age - 7) / 4)) +
      "px Arial Black, sans-serif";
    c.lineJoin = "round";
    c.lineWidth = 7;
    c.strokeStyle = "#141120";
    c.strokeText("K.O.", 0, 0);
    c.fillStyle = "#fff1c4";
    c.fillText("K.O.", 0, 0);
  }
  c.restore();
}
