// Back edge of the painted floor in the 1080 × 520 viewport, indexed by arena.
const floorEdge = [230,245,250,202,202,220,244,244,213,200,220,247,225,238,241];

export function partnerPosition(map:number, i:number, zoom:number, age:number,
  ownerX:number, ownerY:number, rivalX:number) {
  const floor = (floorEdge[map] ?? 240) + 14;
  const inset = 22 + 40*zoom;
  const start = i ? 1080-inset : inset;
  const home = floor - 32*zoom;
  if (age <= 0) return {x:start,y:home};

  // Reserve space for both fighters and the opposite spectator, even in a corner.
  const near = (i ? 1 : -1);
  const gap = 102*zoom;
  const other = 1080-start;
  let target = start;
  let best = Infinity;
  for (let n=0;n<=40;n++) for (const sign of [near,-near]) {
    if (gap+n*14*zoom > best) break;
    const x = ownerX + sign*(gap+n*14*zoom);
    if (x < inset || x > 1080-inset || Math.abs(x-rivalX)<gap || Math.abs(x-other)<82*zoom) continue;
    const score = Math.abs(x-ownerX) + .06*Math.abs(x-start);
    if (score < best) { best=score; target=x; }
  }
  const t = Math.min(1,age/24);
  const u = t*t*(3-2*t);
  const feet = Math.max(floor,Math.min(492,ownerY+5*zoom));
  return {x:start+(target-start)*u,y:home+(feet-floor)*u};
}
