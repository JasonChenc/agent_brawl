const images = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<void>>();
export function playerImage(f: any) {
  return images.get(f?.atlas);
}
export async function preloadAtlases(data: any) {
  const ids = new Set<string>();
  function visit(f: any) {
    if (!f || typeof f !== "object") return;
    if (Array.isArray(f)) {
      for (const item of f) visit(item);
      return;
    }
    if (typeof f.atlas === "string" && /^[a-f0-9-]{36}$/.test(f.atlas))
      ids.add(f.atlas);
    for (const key of [
      "config",
      "input",
      "fighters",
      "versions",
      "draft",
      "items",
    ])
      if (f[key]) visit(f[key]);
  }
  visit(data);
  await Promise.all(
    [...ids].map((id) => {
      if (images.has(id) || pending.has(id)) return pending.get(id);
      const img = new Image();
      img.src = "/api/v1/atlas/" + id;
      const ready = img
        .decode()
        .then(() => {
          if (img.naturalWidth === 2240 && img.naturalHeight === 2240)
            images.set(id, img);
        })
        .catch(() => {})
        .finally(() => pending.delete(id));
      pending.set(id, ready);
      return ready;
    }),
  );
}
export function playerTile(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  index: number,
  x: number,
  y: number,
  size: number,
  f?: any,
) {
  const a = f?.calibration?.find((v) => v.frame === index);
  const source = a?.source ?? index;
  const [left, top, w, h] = a?.crop ?? [0, 0, 320, 320];
  const [dx, dy] = a?.offset ?? [0, 0];
  const scale = ((size / 320) * (a?.scale ?? 100)) / 100;
  c.drawImage(
    img,
    (source % 7) * 320 + left,
    Math.floor(source / 7) * 320 + top,
    w,
    h,
    x + (dx * size) / 320 - (w * scale) / 2,
    y + (dy * size) / 320 - (h * scale) / 2,
    w * scale,
    h * scale,
  );
}
export const grips = [
  [0, 10, -115],
  [0, 10, -115],
  [-15, 6, -140],
  [-16, 7, -150],
  [-16, 7, -150],
  [8, 6, -60],
  [14, 6, -70],
  [-15, 5, -140],
  [-21, -23, -95],
  [18, -8, -32],
  [28, 4, -7],
  [10, 18, 30],
  [0, 9, -60],
  [-11, 7, -125],
  [3, 12, -30],
  [-14, -25, -100],
  [25, 3, -8],
  [4, 10, -50],
  [-14, -20, -105],
];
export function playerPose(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  index: number,
  part: string,
  f?: any,
) {
  if (part !== "weapon") playerTile(c, img, index, 78, 94, 98, f);
  if (part === "body" || !grips[index]) return;
  const a = f?.calibration?.find((v) => v.frame === index);
  const [gx, gy, rotation] = grips[a?.source ?? index] ?? grips[index];
  const [x, y] = a?.grip ?? [gx, gy];
  const angle = a?.angle ?? rotation;
  c.save();
  c.translate(78 + x, 94 + y);
  c.rotate((angle * Math.PI) / 180);
  playerTile(
    c,
    img,
    index >= 7 && index <= 11 ? 22 : 21,
    8,
    0,
    (84 * (a?.weaponScale ?? 100)) / 100,
    f,
  );
  c.restore();
}
