import assert from "node:assert/strict";
import { presets, simulate } from "./engine";

const input = structuredClone(presets.slice(0, 2));
input.forEach((p, i) => {
  p.skills.forEach((s, j) => Object.assign(s, {
    power: 1, range: 1,
    effect: [["burn","bleed","poison"],["shield","drain","cleanse"]][i][j],
  }));
  p.rules.push({when:"always", action:"chase"}, {when:"always", action:"chase"});
});
let total = 0;
for (let seed = 1; seed <= 16; seed++) {
  const {report, events, hp} = simulate(input, seed);
  const fast = simulate(input, seed, false);
  assert.deepEqual(fast.hp, hp);
  for (const field of ["tactics","statusBenefits","keyLosses"] as const)
    assert.deepEqual(fast.report[field], report[field]);
  for (const i of [0,1]) {
    const rules = report.tactics[i];
    const decisions = rules.map(r => r.triggers + Object.values(r.skipped).reduce((a,b)=>a+b,0));
    assert.equal(new Set(decisions).size, 1);
    assert.equal(rules.at(-1)!.triggers, 0);
    assert.ok(rules.at(-1)!.skipped.priority > 0);
    assert.equal(rules.find(r=>r.action==="Q")!.triggers, report.counts[i][0].casts);
    const benefits = report.statusBenefits[i];
    const own = events.filter(e => e.i === i);
    for (const kind of ["burn","poison","bleed"] as const) {
      const damage = own.filter(e=>e.type==="tick" && e.kind===kind).reduce((a,e)=>a+e.damage,0);
      assert.equal(benefits[kind], damage);
      total += damage;
    }
    assert.equal(benefits.healing, own.filter(e=>e.type==="heal").reduce((a,e)=>a+e.value,0));
    const losses = events.filter(e=>e.i!==i && (e.type==="hit" || e.type==="tick") && e.damage);
    const keys = report.keyLosses[i];
    assert.ok(keys.length <= 5);
    assert.equal(Math.max(...keys.map(e=>e.damage)), Math.max(...losses.map(e=>e.damage)));
    if (hp[i]===0) assert.equal(keys.at(-1)?.hp, 0);
    assert.equal(1500 + benefits.healing - losses.reduce((a,e)=>a+e.damage,0), hp[i]);
  }
}
assert.ok(total > 0);
console.log("engine telemetry passed");

for (const [i, fighter] of presets.entries()) {
  const pair = [fighter, presets[(i+1)%presets.length]];
  const probes: import("./engine").CollisionProbe[] = [];
  const expected = simulate(pair, 173+i);
  const observed = simulate(pair, 173+i, true, undefined, 0, probe => probes.push(probe));
  assert.deepEqual(observed, expected);
  assert.ok(probes.length);
  for (const probe of probes) {
    const [x,y] = observed.frames[probe.t][1-probe.side];
    assert.equal(typeof probe.contains({x,y}), "boolean");
  }
}
