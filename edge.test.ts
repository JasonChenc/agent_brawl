import { simulate, presets, bounds } from "./engine";
import assert from "node:assert/strict";
import { arenas } from "./maps";
let short = 0,
  dodges = 0,
  pinned = 0;
for (let map = 0; map < arenas.length; map++)
  for (let n = 0; n < 108; n++) {
    const m = simulate(
      [presets[n % 6], presets[Math.floor(n / 6) % 6]],
      map * 108 + n,
      true,
      undefined,
      map,
    );
    let streak = 0;
    for (const [t, frame] of m.frames.entries()) {
      const { left, top } = bounds(t, map);
      const gaps = frame.map(([x, y]) => [
        x - left,
        1080 - left - x,
        y - top,
        520 - top - y,
      ]);
      assert(Math.min(...gaps.flat()) >= -0.51);
      streak =
        gaps[0].some((v, j) => v < 48 && gaps[1][j] < 48) &&
        Math.hypot(frame[0][0] - frame[1][0], frame[0][1] - frame[1][1]) < 200
          ? streak + 1
          : 0;
      if (streak === 60) pinned++;
    }
    for (const e of m.events)
      if (e.type === "dodge") {
        const [x, y] = m.frames[e.t][e.i];
        dodges++;
        if (Math.hypot(x - e.x, y - e.y) < 50) short++;
      }
  }
console.log({ dodges, short, pinned });

assert.equal(short, 0);
assert.equal(pinned, 0);
