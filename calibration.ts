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
