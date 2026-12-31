import { feedback } from "./combatFeedback";
// Shared combat cues for characters without a personal effects atlas.
export function contactFlash(
  c: CanvasRenderingContext2D,
  tint: string,
  progress: number,
  impact: boolean,
  calm: boolean,
  accent = "#fff4cf",
) {
  const p = calm ? 0.45 : Math.max(0, Math.min(progress, 1));
  if (!impact && !calm && feedback(c, "spark", p, 0, 0, 14 + p * 24)) return;
  if (impact && !calm && feedback(c, "hit", p, 0, 0, 84)) return;
  c.save();
  c.globalAlpha *= impact ? 1 - p * p : 0.45 + p * 0.5;
  const radius = impact ? 5 + p * 32 : 5 + p * 7;
  c.fillStyle = tint;
  c.strokeStyle = tint;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.stroke();
  for (let j = 0; j < 8; j++) {
    c.rotate(Math.PI / 4);
    const length = impact ? (j % 2 ? 14 : 24) * (1 - p) : 4;
    c.fillStyle = tint;
    c.fillRect(radius - 2, -2, length + 3, 4);
    c.fillStyle = accent;
    c.fillRect(radius - 1, -1, length, 2);
  }
  const core = impact ? 10 * (1 - p) : 3 + p * 3;
  c.fillRect(-core, -2, core * 2, 4);
  c.fillRect(-2, -core, 4, core * 2);
  c.restore();
}
