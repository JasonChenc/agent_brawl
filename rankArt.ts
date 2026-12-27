import { lightWings } from "./pixel";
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
export function rankArt(c: CanvasRenderingContext2D, t: number, time: number) {
  if (t === 8) return lightWings(c, time * 30);
  const tone = tones[t];
  c.save();
  c.strokeStyle = c.shadowColor = c.fillStyle = tone;
  c.shadowBlur = 6;
  c.lineWidth = 1.3;
  c.beginPath();
  c.ellipse(0, 42, 35 + t * 3, 6, 0, 0, Math.PI * 2);
  c.stroke();
  if (t >= 6) {
    c.save();
    c.translate(0, -15);
    c.rotate(time * 0.3);
    for (const radius of [48, 53]) {
      c.beginPath();
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.stroke();
    }
    for (let i = 0; i < 24; i++) {
      c.rotate(Math.PI / 12);
      c.fillRect(49, -1, i % 3 ? 3 : 10, 2);
    }
    c.restore();
  }
  for (const sign of [-1, 1]) {
    c.save();
    c.scale(sign, 1);
    for (let j = 0; j < t - 1; j++) {
      const x = 35 + t * 6 + Math.sin(j * 0.9) * 10 - j * 2;
      const y = -10 - t * 9 + j * 17 + Math.sin(time * 2 + j * 0.45) * 4;
      const gradient = c.createLinearGradient(14, 0, x, y);
      gradient.addColorStop(0, "#191734");
      gradient.addColorStop(0.55, t === 7 ? "#ff4926" : tone);
      gradient.addColorStop(1, "#fff");
      c.fillStyle = gradient;
      c.beginPath();
      c.moveTo(7, 9);
      c.quadraticCurveTo(x * 0.75, y * 0.3 + 10, x, y);
      c.lineTo(x * 0.62, y * 0.56 - 5);
      c.lineTo(x * 0.7, y * 0.65 - 8);
      c.closePath();
      c.fill();
      c.stroke();
    }
    c.restore();
  }
  for (let j = 0; j < 5 + t * 5; j++) {
    const a = (j * 0.618 + time * 0.27) % 1;
    c.globalAlpha = Math.sin(a * Math.PI);
    c.fillRect(
      Math.sin(17 * j + a) * (34 + t * 7),
      40 - a * (48 + t * 10),
      2,
      2,
    );
  }
  if (t === 7) {
    c.globalAlpha = 1;
    c.fillStyle = "#ffda61";
    c.beginPath();
    c.moveTo(-15, -58);
    c.lineTo(-20, -75);
    c.lineTo(-8, -66);
    c.lineTo(0, -82);
    c.lineTo(8, -66);
    c.lineTo(20, -75);
    c.lineTo(15, -58);
    c.closePath();
    c.fill();
    c.fillStyle = "#ff4621";
    c.fillRect(-3, -68, 6, 7);
  }
  c.restore();
}
