import { playerImage, playerTile, playerPose } from "./playerAtlas";
export { preloadAtlases } from "./playerAtlas";
export function hasAtlas(f: any) {
  return !!playerImage(f);
}
// Shared timeline to 21 body keys. Reuse the raised pose for anticipation.
const poses = [
  0, 1, 2, 3, 4, 3, 5, 6, 0, 7, 8, 9, 10, 11, 12, 0, 14, 15, 16, 17, 13, 6, 5,
  0, 0, 8, 18, 18, 13, 19, 19, 20,
];
const cache = new Map<string, HTMLCanvasElement>();
function render(n: number, wide: boolean, part: string, dy = 0, f?: any) {
  const key = [
    f?.atlas,
    JSON.stringify(f?.calibration),
    n,
    wide,
    part,
    dy,
  ].join(":");
  const saved = cache.get(key);
  if (saved) return saved;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = wide ? 480 : 384;
  const c = canvas.getContext("2d")!;
  const scale = wide ? 3 : 3.3;
  c.scale(scale, scale);
  c.translate(canvas.width / (2 * scale) - 78, (wide ? 130 : 108) - 139 + dy);
  if (playerImage(f)) playerPose(c, playerImage(f), poses[n], part, f);
  if (cache.size >= 96) cache.delete(cache.keys().next().value);
  cache.set(key, canvas);
  return canvas;
}
export function atlasSprite(
  pose: number,
  part: string,
  motion?: { blink?: boolean; rise: number },
  f?: any,
) {
  return render(
    motion?.blink ? 1 : ([0, 2, 4, 9, 12][pose] ?? 0),
    false,
    part,
    motion?.rise ?? 0,
    f,
  );
}
export function atlasPose(
  s: {
    action: any;
    outro: number;
    won: boolean;
    time: number;
    reaction: number;
    moving: boolean;
  },
  f?: any,
) {
  const a = s.action;
  const u = a
    ? Math.min(0.999, Math.max(0, (s.time - a.t) / Math.max(1, a.end - a.t)))
    : 0;
  const n = s.outro
    ? (s.won ? 24 : 28) + Math.min(3, Math.floor(s.outro / 5))
    : s.reaction ||
      (a
        ? a.j === 3
          ? 8 + Math.floor(8 * u)
          : 16 + Math.floor(4 * u)
        : s.moving
          ? 2 + (Math.floor(s.time / 4) % 4)
          : s.time % 72 > 67
            ? 1
            : 0);
  return render(n, true, "full", 0, f);
}
export function atlasEffect(
  c: CanvasRenderingContext2D,
  slot: number,
  t: number,
  x: number,
  y: number,
  size: number,
  f?: any,
) {
  const k = Math.min(7, Math.max(0, Math.floor(t * 8)));
  const r = slot === 3 || k === 0 ? 3 : 4 + slot;
  const col = slot === 3 ? (k < 3 ? 2 : 3) : k === 0 ? slot + 4 : k - 1;
  c.save();
  c.globalAlpha *= Math.min(1, (1 - t) * 5);
  if (playerImage(f)) {
    playerTile(c, playerImage(f), r * 7 + col, x, y, size, f);
    c.restore();
    return;
  }
  c.restore();
}
export function drawAtlasWeapon(
  c: CanvasRenderingContext2D,
  t: number,
  f?: any,
) {
  c.save();
  c.rotate(-0.4 + 0.18 * Math.sin(t * Math.PI * 2));
  if (playerImage(f))
    playerTile(c, playerImage(f), t < 0.5 ? 21 : 22, 0, 0, 212, f);
  c.restore();
}
