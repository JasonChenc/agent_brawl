import { simulate, presets, specialize } from "./engine";
let n = 0,
  t = 0,
  twice = 0,
  once = 0,
  total = 0;
const wins = presets.map(() => 0);
for (let a = 0; a < 6; a++)
  for (let b = 0; b < 6; b++)
    if (a !== b)
      for (let k = 0; k < 60; k++) {
        const m = simulate(
          process.argv.includes("--focused")
            ? [
                specialize(presets[a], k % 6),
                specialize(presets[b], Math.floor(k / 6) % 6),
              ]
            : [presets[a], presets[b]],
          ++n,
          true,
        );
        t += m.t;
        if (m.winner >= 0) wins[[a, b][m.winner]]++;
        for (let i = 0; i < 2; i++) {
          const count = m.events.filter(
            (e) => e.type === "cast" && e.j === 2 && e.i === i,
          ).length;
          total += count;
          if (count >= 2) twice++;
          if (count === 1) once++;
        }
      }
console.log({
  n,
  seconds: t / n / 30,
  once: once / n / 2,
  twice: twice / n / 2,
  avg: total / n / 2,
  wins: wins.map((w) => w / 600),
});
