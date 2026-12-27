import { presets, simulate, specialize } from "./engine";
import assert from "node:assert/strict";
// Balanced starting sides and spread-out seeds for sensitivity checks.
let seed = 317,
  left = 0,
  draws = 0,
  games = 0;
function score(a: any, b: any, n: number, count = false) {
  let points = 0;
  for (let i = 0; i < n; i++) {
    const side = i % 2;
    seed = (Math.imul(seed, 22695477) + 1) >>> 0;
    const m = simulate(side ? [b, a] : [a, b], seed, false);
    points += m.winner < 0 ? 0.5 : Number(m.winner === side);
    if (count) {
      games++;
      left += Number(m.winner === 0);
      draws += Number(m.winner < 0);
    }
  }
  return +((100 * points) / n).toFixed(1);
}
const rows = presets.map((a, i) =>
  presets.map((b, j) => (i < j ? score(a, b, 800, true) : null)),
);
console.table(rows);
console.log({ games, left, draws, right: games - left - draws });
assert(Math.abs((left + draws * 0.5) / games - 0.5) < 0.01);
assert(rows.flat().every((x) => x === null || (x >= 30 && x <= 70)));
for (const points of [
  ...presets.map((f, i) => specialize(f, i).points),
  [15, 65, 0, 0, 0, 0],
  [40, 40, 0, 0, 0, 0],
]) {
  const means = presets.map((a, i) =>
    Math.round(
      presets.reduce(
        (s, b, j) => (j === i ? s : s + score({ ...a, points }, b, 100)),
        0,
      ) / 5,
    ),
  );
  console.log(points.join("/"), means);
}
