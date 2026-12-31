export type FrameAdjustment = {
  frame: number;
  source?: number;
  crop?: number[];
  offset?: number[];
  scale?: number;
  grip?: number[];
  angle?: number;
  weaponScale?: number;
};
export const group = (n: number) =>
  n < 21
    ? 0
    : n < 23
      ? 1
      : n < 25
        ? 2
        : n < 28
          ? n - 22
          : 3 + Math.floor((n - 28) / 7);
export function validFrames(frames: any) {
  const range = (v: any, min: number, max: number) =>
    Number.isInteger(v) && v >= min && v <= max;
  const pair = (v: any, max: number) =>
    Array.isArray(v) && v.length === 2 && v.every((n) => range(n, -max, max));
  const seen = new Set();
  return (
    Array.isArray(frames) &&
    frames.length > 0 &&
    frames.length <= 49 &&
    frames.every((a) => {
      if (
        !a ||
        typeof a !== "object" ||
        Object.keys(a).some(
          (k) =>
            ![
              "frame",
              "source",
              "crop",
              "offset",
              "scale",
              "grip",
              "angle",
              "weaponScale",
            ].includes(k),
        )
      )
        return false;
      const {
        frame,
        source = frame,
        crop = [0, 0, 320, 320],
        offset = [0, 0],
        scale = 100,
        grip = [0, 0],
        angle = 0,
        weaponScale = 100,
      } = a;
      if (
        seen.has(frame) ||
        !range(frame, 0, 48) ||
        !range(source, 0, 48) ||
        group(frame) !== group(source)
      )
        return false;
      seen.add(frame);
      return (
        Array.isArray(crop) &&
        crop.length === 4 &&
        crop.every((v, i) => range(v, i < 2 ? 0 : 16, 320)) &&
        crop[0] + crop[2] <= 320 &&
        crop[1] + crop[3] <= 320 &&
        pair(offset, 120) &&
        range(scale, 50, 160) &&
        pair(grip, 60) &&
        range(angle, -360, 360) &&
        range(weaponScale, 40, 180) &&
        (frame < 19 || !["grip", "angle", "weaponScale"].some((k) => k in a))
      );
    })
  );
}

// Screen-right fist of a right-facing fighter. Coordinates are relative to pose center.
export const forwardHand = [
 [26,15,-32],[26,15,-32],[28,5,-15],[25,8,-15],[27,10,-20],[19,14,-35],[20,8,-40],
 [18,8,-56],[2,-27,-72],[37,-4,-18],[36,2,0],[23,24,29],[22,14,-18],[22,12,-30],
 [15,21,-24],[0,-24,-60],[31,5,-15],[20,13,-32],[28,-15,-45]
];
export function shortBlade(name=""){
 return /匕首|短刃|短刀|短剑|短劍|dagger|knife|stiletto/i.test(name);
}
export function weaponFit(short:boolean){
 return forwardHand.map(([x,y,angle],frame)=>({frame,grip:[x,y],angle,weaponScale:short?46:88}));
}
