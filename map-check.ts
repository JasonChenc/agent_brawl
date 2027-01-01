import assert from "node:assert/strict";
import { presets, simulate } from "./engine";
import { arenas, bounds, replayObstacles } from "./maps";
for (const [map, arena] of arenas.entries()) {
  let timeout = 0,
    overlap = 0;
  for (let n = 0; n < 300; n++) {
    const input = [
      presets[n % 6],
      presets[((n % 6) + 1 + (Math.floor(n / 6) % 5)) % 6],
    ];
    const m = simulate(input, n, true, undefined, map);
    assert.equal(m.map, map);
    assert.equal(m.version, 29);
    assert.deepEqual(replayObstacles(map, m.version), []);
    assert(
      !m.events.some(
        (e) =>
          e.wall != null ||
          ["seekCover", "cover", "peek", "retire", "flank", "shelter"].includes(
            e.type,
          ),
      ),
    );
    assert(m.t <= 1800);
    if (n < 10)
      assert.deepEqual(
        m.events,
        simulate(input, n, true, undefined, map).events,
      );
    if (m.t === 1800) timeout++;
    for (const [t, frame] of m.frames.entries()) {
      const { left, top } = bounds(t, map);
      for (const [x, y] of frame) {
        assert(
          x >= left - 1 && x <= 1081 - left && y >= top - 1 && y <= 521 - top,
          [map, n, t, x, y].join(),
        );
      }
      if (
        Math.hypot(
          frame[0][0] - frame[1][0],
          (frame[0][1] - frame[1][1]) * 0.72,
        ) < 75
      )
        overlap++;
    }
  }
  console.log(arena.name, { timeout, overlap });
  assert.equal(overlap, 0);
  assert.equal(timeout, 0);
}
assert.equal(replayObstacles(1, 17).length, 4);
assert.equal(replayObstacles(2, 16).length, 3);
