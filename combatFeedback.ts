// Two eight-frame sequences per file. The clock comes from replay time, never a second timer.
export const combatClips = {
  vortex: ["collapse", 0],
  glass: ["collapse", 1],
  sun: ["starlight", 0],
  stars: ["starlight", 1],
  wings: ["glory", 1],
  crown: ["triumph", 0],
  halo: ["triumph", 1],
  arrow: ["bolts", 0],
  bullet: ["bolts", 1],
  orb: ["seeker", 0],
  returner: ["seeker", 1],
  mine: ["runes", 0],
  ward: ["runes", 1],
  beam: ["stream", 0],
  spark: ["stream", 1],
  wall: ["terrain", 0],
  rain: ["terrain", 1],
  heart: ["mood", 0],
  sweat: ["mood", 1],
  paw: ["paw", 0],
  confetti: ["paw", 1],
  moon: ["moonfire", 0],
  soul: ["moonfire", 1],
  hit: ["impact", 0],
  critical: ["impact", 1],
  heavy: ["force", 0],
  slash: ["force", 1],
  block: ["deflect", 0],
  counter: ["deflect", 1],
  burn: ["alchemy", 0],
  poison: ["alchemy", 1],
  bleed: ["restore", 0],
  heal: ["restore", 1],
  regen: ["recovery", 0],
  drain: ["recovery", 1],
  cleanse: ["frost", 0],
  slow: ["frost", 1],
  shield: ["barrier", 0],
  break: ["barrier", 1],
  blast: ["blast", 0],
  dust: ["blast", 1],
  dodge: ["move", 0],
  dash: ["move", 1],
} as const;
export type CombatClip = keyof typeof combatClips;
const cache = new Map<string, HTMLImageElement>();
function sheet(name: string) {
  let image = cache.get(name);
  if (!image && typeof Image !== "undefined") {
    image = new Image();
    image.decoding = "async";
    image.src = "/shared/combat/" + name + ".webp";
    cache.set(name, image);
  }
  return image;
}
export function readyCombat(){
  warmCombat();
  return Promise.allSettled([...cache.values()].map(img=>img.decode()));
}
export function warmCombat() {
  for (const [name] of Object.values(combatClips)) sheet(name);
}
export function feedback(
  c: CanvasRenderingContext2D,
  clip: CombatClip,
  phase: number,
  x: number,
  y: number,
  w: number,
  h = w,
) {
  const [name, sequence] = combatClips[clip];
  const img = sheet(name);
  const size = name === "glory" ? 256 : 192;
  if (
    !img?.complete ||
    img.naturalWidth !== size * 4 ||
    img.naturalHeight !== size * 4 ||
    !Number.isFinite(phase)
  )
    return false;
  const f = sequence * 8 + Math.max(0, Math.min(7, Math.floor(phase * 8)));
  c.save();
  // Leave the silhouette readable through the brightest frames.
  if (clip === "blast" || clip === "break") c.globalAlpha *= 0.68;
  else if (clip === "critical" || clip === "heavy" || clip === "counter")
    c.globalAlpha *= 0.84;
  c.shadowBlur = 0;
  c.imageSmoothingEnabled = true;
  c.drawImage(
    img,
    (f % 4) * size,
    (f >> 2) * size,
    size,
    size,
    x - w / 2,
    y - h / 2,
    w,
    h,
  );
  c.restore();
  return true;
}
