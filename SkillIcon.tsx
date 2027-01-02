import type { effects } from "./engine";
import type { supportNames } from "./supports";

// Explicit cells keep existing art stable when rule definitions change order.
const cells = {
  swiftCast:27,deepCast:34,safeCast:5,safeLife:29,longLife:33,deepLife:4,
  renew:4,
  rescue:14,
  overflow:5,
  thick:5,
  lasting:29,
  escape:27,
  brace:29,
  endure:5,
  parry:19,
  chargedHit:34,
  morale:22,
  streak:16,
  flurry:27,
  rapid:16,
  stride:33,
  relieve:4,
  wash:6,
  liberty:27,
  burstRun:27,
  jog:33,
  freeRun:6,
  singleRune:34,
  manyRunes:16,
  leechRune:4,
  quickStep:27,
  comfort:4,
  veil:5,
  ease:6,
  pierce:0, burn:1, poison:2, bleed:3, drain:4, shield:5,
  cleanse:6, silence:7, disarm:8, slow:9, root:10, heavy:11,
  mark:12, push:13, finish:14, echo:15, triple:16, tip:17,
  quake:18, drift:19, widen:20, pull:21, retrace:22, fork:23,
  sweepRay:24, volley:25, velocity:26, tempo:27, focus:28, guard:29,
  trap:30, track:31, area:32, reach:33, power:34,
} satisfies Record<keyof typeof effects | keyof typeof supportNames,number>;

export function SkillIcon({name}:{name:string}) {
  const i = cells[name] ?? 35;
  return <svg width="26" height="26" className="skillGlyph" aria-hidden="true"
    viewBox={`${i%6} ${Math.floor(i/6)} 1 1`}>
    <image href="/shared/arena/runes.webp" width="6" height="6"/>
  </svg>;
}
