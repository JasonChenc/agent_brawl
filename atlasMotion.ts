import {feedback} from "./combatFeedback";
import { playerImage, playerTile, playerPose } from "./playerAtlas";
export { preloadAtlases } from "./playerAtlas";
export function hasAtlas(f: any) {
  return !!playerImage(f);
}
// Timeline keys map to the first 18 cells. The weapon is baked into each pose.
const poses = [0,1,6,7,8,9,3,2,0,12,12,13,14,14,15,0,5,12,14,15,4,2,3,0,16,16,16,16,17,17,17,17,10,11];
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
  canvas.width = canvas.height = wide ? 480 : 512;
  const c = canvas.getContext("2d")!;
  const scale = wide ? 3 : 4.4;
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
          ? [2,3,4,5,32,33][Math.floor(s.time / 4) % 6]
          : s.time % 72 > 67
            ? 1
            : 0);
  return render(n, true, s.outro ? "body" : "full", 0, f);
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
  if(slot===3){
    if(f.basicMode==="close" || f.basicMode==="reach")return;
    const img=playerImage(f);
    if(img && f.atlasProjectile){
      playerTile(c,img,18+Math.floor(t*6)%2,x,y,size*.5,f);
      return;
    }
    const name=f.weaponName??"";
    const kind=/弓|弩|bow/i.test(name)?"arrow":/炮|枪|铳|gun/i.test(name)?"bullet":"orb";
    const w=size*.65;
    feedback(c,kind,t,x-w/2,y-w/3,w,w*2/3);
    return;
  }
  const k=Math.max(0,Math.min(5,Math.floor(t*6)));
  c.save();
  c.globalAlpha *= Math.min(1, (1 - t) * 5);
  if (playerImage(f)) {
    playerTile(c, playerImage(f), 18 + slot*6 + k, x, y, size, f);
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
  const img=playerImage(f);
  if(img)playerTile(c,img,[0,12,13,14,15,0][Math.min(5,Math.floor(t*6))],0,0,158,f);
}
