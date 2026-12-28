import { simulate, presets } from "./engine";
import assert from "node:assert/strict";
const output = presets.map(() => [0, 0]);
const wins = presets.map(() => 0);
let expected = 0,
  guards = 0,
  blocks = 0,
  precise = 0,
  counters = 0;
let crits = 0,
  hits = 0;
let draws = 0,
  total = 0;
for (let a = 0; a < 6; a++)
  for (let b = 0; b < 6; b++)
    if (a !== b)
      for (let k = 0; k < 340; k++) {
        const m = simulate([presets[a], presets[b]], ++total, true);
        assert(m.t <= 1800 && m.hp.every((x) => x >= 0 && x <= 1500));
        for (const [p, q] of m.frames)
          assert(Math.hypot(p[0] - q[0], 0.72 * (p[1] - q[1])) >= 94);
        const blocked = [0, 0];
        let last = [-100, -100];
        const windows = [-1, -1];
        for (const e of m.events) {
          if (e.type === "guard") {
            guards++;
            assert(m.frames[e.t][e.i][6] === 1 || m.frames[e.t][e.i][4] > 0);
          }
          if (e.type === "block") {
            blocks++;
            if (e.perfect) precise++;
            windows[e.i] = e.until;
          }
          if (e.type === "riposte") {
            counters++;
            assert(e.t < windows[e.i]);
            windows[e.i] = -1;
          }
          if (e.type === "stun") windows[1 - e.i] = -1;
          if (e.type === "cast" && e.j === 3)
            assert(
              Math.hypot(e.x - e.fromX, (e.y - e.fromY) * 0.72) <=
                e.reach + 1.3,
            );
          if (["cast", "chase", "retreat", "dodge"].includes(e.type))
            assert(e.t >= blocked[e.i]);
          if (["stagger", "stun"].includes(e.type)) {
            if (e.type === "stun") {
              assert.equal(e.until - e.t, 24);
              assert.equal(m.frames[e.t][1 - e.i][3], 5);
            } else assert(e.until - e.t <= 8);
            blocked[1 - e.i] = e.until;
          }
          if (e.type === "stun") {
            assert(e.t - last[e.i] >= 84);
            last[e.i] = e.t;
          }
          if (e.type === "hit") {
            output[e.i ? b : a][Number(e.j === 3)] += e.damage;
            hits++;
            expected += (5 + presets[e.i ? b : a].points[4]) / 100;
            if (e.crit) crits++;
            assert(e.damage <= 300);
          }
        }
        if (m.winner < 0) draws++;
        else wins[m.winner ? b : a]++;
      }
assert(Math.abs((crits - expected) / hits) < 0.005);
assert(
  guards > 0 && blocks > 0 && precise > 0 && precise < blocks && counters > 0,
);
console.log({
  guards,
  blocks,
  precise,
  counters,
  crits,
  hits,
  total,
  draws,
  rates: wins.map((x) => x / 34),
});
console.log(
  "Basic attack share (%)",
  output.map(([skill, basic]) => Math.round((100 * basic) / (basic + skill))),
);
assert(wins.every((x) => x >= 1360 && x <= 2040));
