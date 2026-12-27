import assert from "node:assert/strict";
import { simulate, presets } from "./engine";
const stats = presets.map(() => ({ windows: 0, idle: 0, noHit: 0 }));

for (let a = 0; a < 6; a++)
  for (let b = 0; b < 6; b++)
    if (a !== b)
      for (let k = 0; k < 60; k++) {
        const m = simulate(
          [presets[a], presets[b]],
          (a * 6 + b) * 60 + k + 1,
          true,
        );
        for (const e of m.events) {
          if (e.type !== "stun" || m.t < e.until) continue;
          const idx = e.i ? b : a,
            s = stats[idx];
          s.windows++;
          const events = m.events.filter(
            (v) => v.i === e.i && v.t > e.t && v.t < e.until,
          );
          if (!events.some((v) => v.type === "hit")) s.noHit++;
          if (events.some((v) => v.type === "cast")) continue;
          s.idle++;
        }
      }
console.table(stats);
for (const row of stats) {
  assert(row.windows > 0);
  assert(row.idle / row.windows < 0.13);
  assert(row.noHit / row.windows < 0.21);
}
