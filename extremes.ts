import { simulate, specialize, presets } from "./engine";
import assert from "node:assert/strict";
const wins = Array(6).fill(0);
let draws = 0,
  total = 0;
for (let a = 0; a < 6; a++)
  for (let b = 0; b < 6; b++)
    for (let i = 0; i < 6; i++)
      for (let j = 0; j < 6; j++)
        for (let k = 0; k < 4; k++) {
          const m = simulate(
            [specialize(presets[i], a), specialize(presets[j], b)],
            ++total,
            false,
          );
          assert(m.t <= 1800);
          if (m.winner < 0) draws++;
          else wins[m.winner ? b : a]++;
        }
console.log({ total, draws, wins });
