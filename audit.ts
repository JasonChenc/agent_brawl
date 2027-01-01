import { presets, simulate, specialize, museConfigs } from "./engine";
import { arenas } from "./maps";
import { optionsFor } from "./supports";
import assert from "node:assert/strict";
import { fork } from "node:child_process";

const initial = Number(process.env.AUDIT_SEED ?? 317);
// Each layout starts the same deterministic sequence. Keep output grouped by layout.
if (process.argv[2] === "--layout") {
  const map = Number(process.argv[3]);
  assert([0,1,2].includes(map));
  audit(map);
} else {
  const results = await Promise.all([0,1,2].map(map => new Promise<number>((resolve,reject) => {
    const child = fork(process.argv[1], ["--layout", String(map)], {silent:true});
    let output = "";
    child.stdout.on("data", data => output += data);
    child.stderr.on("data", data => output += data);
    child.on("error", reject);
    child.on("close", code => {
      console.log(arenas[map].style, output);
      resolve(code ?? 1);
    });
  })));
  assert(results.every(code => code === 0));
}

function audit(map: number) {
  const failures: string[] = [];
  const skills = ["Q","W","R","basic"].map(slot => ({slot,casts:0,hits:0,damage:0}));
  let controls = 0, sampled = 0;
  let seed = initial, left = 0, draws = 0, games = 0, timeout = 0;
  function score(a: any, b: any, n: number, count = false) {
    let points = 0;
    for (let i = 0; i < n; i++) {
      const side = i % 2;
      seed = (Math.imul(seed, 22695477) + 1) >>> 0;
      const record = count && i < 40;
      const m = simulate(side ? [b, a] : [a, b], seed, record, undefined, map);
      if (record) {
        sampled++;
        controls += m.events.filter(e => ["root","stun","stagger"].includes(e.type)).length;
        for (const counts of m.report.counts) counts.forEach((stat,j) => {
          skills[j].casts += stat.casts;
          skills[j].hits += stat.hits;
          skills[j].damage += stat.damage;
        });
      }
      points += m.winner < 0 ? 0.5 : Number(m.winner === side);
      if (count) {
        games++;
        left += Number(m.winner === 0);
        draws += Number(m.winner < 0);
        timeout += Number(m.t >= 1800);
      }
    }
    return +((100 * points) / n).toFixed(1);
  }
  const rows = presets.map((a, i) =>
    presets.map((b, j) => (i < j ? score(a, b, 800, true) : null)),
  );
  console.table(rows);
  console.log({sampled, controls});
  console.table(skills.map(s => ({...s, accuracy: (s.hits/s.casts).toFixed(3)})));
  const style = arenas[map].style;
  console.log({ style, initial, games, left, draws, timeout, right: games - left - draws });
  if (Math.abs((left + draws * 0.5) / games - 0.5) >= 0.01) failures.push(style + " side");
  if (!rows.flat().every(x => x === null || (x >= 30 && x <= 70))) failures.push(style + " matchup");
  function evaluate(group: any[], opponents: any[]) {
    return group.map((a, i) => {
      const others = opponents.filter((_, j) => i !== j);
      return +(others.reduce((s,b) => s + score(a,b,100),0) / others.length).toFixed(1);
    });
  }
  for (const points of [
    ...presets.map((f, i) => specialize(f, i).points),
    [15, 65, 0, 0, 0, 0],
    [40, 40, 0, 0, 0, 0],
  ]) console.log(points.join("/"), evaluate(presets.map(a => ({...a,points})), presets));
  console.log("Muse", evaluate(museConfigs, museConfigs));
  for (const branch of [0,1,2]) {
    const builds = presets.map(a => ({
      ...a, supports: a.skills.map(s => [optionsFor(s.delivery)[branch]]),
    }));
    console.log("branch", branch, evaluate(builds, presets));
  }
  // Independent paired sides, identical seeds for the two starting positions.
  for (const b of [40, 65, 80]) {
    let points = 0;
    const build = {...presets[1], points: [80-b,b,0,0,0,0]};
    const others = presets.filter((_,i) => i !== 1);
    for (let n=0; n<200; n++) {
      const other = others[n % others.length];
      for (const side of [0,1]) {
        const m = simulate(side ? [other,build] : [build,other], n*104729+991, false, undefined, map);
        points += m.winner < 0 ? .5 : Number(m.winner === side);
      }
    }
    console.log("reach", b, points/4);
    if (points/4 > 75) failures.push(style + " reach " + b);
  }
  assert.deepEqual(failures, []);
}
