import {buildsFor,linksFor,selfLinks} from "./builds";
import assert from "node:assert/strict";
import {
  creationDelivery,
  skillFamilies,
  basicConfig,
  compile,
  develop,
  presets,
  simulate,
  validForms,
} from "./engine";
import { outputBudget,tacticSequence,selfKeys, extrasFor, isSelf } from "./selfSkills";
import { optionsFor } from "./supports";
import { selfCombat } from "./selfCombat";

assert.deepEqual(
  Object.values(skillFamilies).flat().sort(),
  Object.keys(creationDelivery).sort(),
);
const seed = 829347969;
const base = basicConfig(presets[0]);
const make = (forms: string[]) =>
  develop({
    ...base,
    rules: ["Q", "W", "R"].map((action) => ({ when: "always", action })),
    skills: forms.map((delivery, i) => ({ ...base.skills[i], delivery })),
  });
assert(!validForms(["mirror", "morph", "sacrifice"]));
assert.throws(() => compile(make(["mend", "mirror", "sprint"])));
for(const a of selfKeys)for(const b of selfKeys)for(let j=0;j<3;j++){
  const forms=[a,b];
  forms.splice(j,0,"blast");
  const f=make(forms);
  const kits=buildsFor(f.skills);
  assert(kits.length>=3);
  for(const kit of kits){
    assert(linksFor(f.skills).some(([x,y])=>kit.keys.includes(x)&&kit.keys.includes(y)));
    compile(develop(f,kit.keys));
  }
}
for(const [key,hit,name] of selfLinks){
  const f=develop(make(["mirror","barrier","blast"]),[key,"comfort",hit]);
  if(key==="veil"){
    const blocked=simulate([f,presets[0]],seed).events;
    assert(blocked.some(e=>e.t===189&&e.type==="hit"&&e.blocked&&e.i===0));
    assert(!blocked.some(e=>e.t===189&&e.type==="synergy"&&e.i===0));
  }
  const events=simulate([f,{...presets[0],rules:[{action:"attack",when:"always"}]}],seed).events;
  const triggers=events.filter(e=>e.i===0&&e.type==="synergy"&&e.name===name);
  assert(triggers.length,name);
  let last=-1;
  for(const e of triggers){
    assert(events.some(c=>c.type==="cast"&&c.i===0&&c.effect===key&&c.t>last&&c.t<=e.t&&e.t-c.t<90));
    last=e.t;
  }
}
assert.deepEqual(outputBudget(base.skills,true),{skillBonus:0,basicBonus:0});
const tactical=make(["stealth","imbue","thrust"]);
assert.equal(tacticSequence(tactical.skills,"Q W R attack"),"near:Q engaged:W R attack");
assert.equal(tacticSequence(base.skills,"weak:R near:W Q attack R W"),"weak:R near:W Q attack R W");
assert.deepEqual(outputBudget(tactical.skills,true),outputBudget([...tactical.skills].reverse(),true));
let routes = 0;
for (const k of selfKeys)
  for (let j = 0; j < 3; j++) {
    const forms = ["bolt", "blast", "dash"];
    forms[j] = k;
    assert(validForms(forms));
    const f = make(forms);
    for (const key of ["", ...optionsFor(k)]) {
      f.supports = forms.map((_, i) => (i === j && key ? [key] : []));
      for (const effect of extrasFor(k)) {
        f.skills[j].effect = effect;
        assert.equal(compile(f).skills[j].damage, 0);
      }
      const m = simulate([f, presets[1]], seed);
      assert.deepEqual(m.hp, simulate([f, presets[1]], seed, false).hp);
      assert(
        m.frames.every((frame) =>
          frame.every((p) => p[2] >= 0 && p[2] <= 1500),
        ),
      );
      assert(!m.events.some((e) => e.i === 0 && e.j === j && e.type === "hit"));
      for (const e of m.events.filter(
        (e) => e.i === 0 && e.j === j && e.type === "cast",
      )) {
        assert.equal(e.fromX, e.x);
        assert.equal(e.fromY, e.y);
      }
      routes++;
    }
  }
assert.equal(routes, 216);
for (const forms of [
  ["barrier", "rally", "dash"],
  ["mend", "blast", "morph"],
  ["bolt", "mirror", "lifeline"],
]) {
  const f = make(forms);
  const m = simulate([f, presets[1]], seed);
  assert.deepEqual(m.events, simulate([f, presets[1]], seed).events);
  if (forms[0] === "barrier")
    assert(
      m.events.some(
        (e) => e.kind === "barrier" && e.t === 0 && e.type === "cast",
      ),
    );
  if (forms[0] === "mend")
    assert(!m.events.some((e) => e.kind === "mend" && e.t === 0));
  assert(
    m.events.some((e) => e.i === 0 && e.type === "cast" && !isSelf(e.kind)),
  );
}
const stats = [
  { healing: 0, cleansed: 0 },
  { healing: 0, cleansed: 0 },
];
const recoveries:string[]=[];
const sim = selfCombat((type,i,data) => {
  if(type==="heal")recoveries.push(data.recovery);
}, stats);
const actor = () => ({
  hp: 1000,
  ward: 0,
  buffs: new Map(),
  dots: new Map(),
  slow: 0,
});
const p = actor(),
  o = actor();
const cast = (p, k, t = 0, key = "") =>
  sim.cast(p, 0, { delivery: k, magnitude: 100, mod: { key } }, 0, t);
cast(p, "mend", 1200);
assert.equal(p.hp, 1050);
cast(p, "mend", 1201, "renew");
for (let t = 1202; t <= 1262; t++) sim.tick(p, 0, t);
assert.equal(p.hp, 1110);
assert.deepEqual(recoveries,["self","regen","regen","regen","regen"]);
cast(p, "lifeline", 1300);
p.hp = 0;
sim.save(p, 0, 1301);
assert.equal(p.hp, 51);
assert(!cast(p, "lifeline", 1400));
cast(o, "sanctuary");
assert.equal(sim.direct(p, o, 0, 1, 90), 0);
sim.tick(o, 1, 101);
assert.equal(sim.direct(p, o, 0, 101, 90), 90);
cast(p, "imbue", 1401, "singleRune");
const hit = { damage: 10 };
sim.attack(p, 0, 1402, 3, hit);
assert.equal(hit.damage, 30);
assert(!p.buffs.has("imbue"));
cast(o, "mirror", 110);
const hp = p.hp;
assert.equal(sim.after(p, o, { i: 0 }, 111, 80), 45);
assert.equal(p.hp, hp - 45);
const q = actor();
q.dots.set("burn", {});
assert(cast(q, "purify"));
assert.equal(q.dots.size, 0);
assert.equal(q.hp, 1100);
assert(!cast(q, "purify", 10));
cast(q, "fortify", 11, "parry");
q.buffs.get("fortify").value = 50;
assert.equal(sim.direct(p, q, 0, 12, 100), 50);
assert.equal(sim.direct(p, q, 0, 13, 100), 100);
cast(q, "frenzy", 20, "rapid");
assert(sim.rate(q) > 1);
for (let t = 21; t < 24; t++) sim.attack(q, 0, t, 3, { damage: 10 });
assert.equal(sim.rate(q), 1);
cast(q, "sacrifice", 25);
assert.equal(q.hp, 1025);
assert(sim.direct(q, o, 0, 26, 50) > 50);
cast(q, "stealth", 30);
assert(q.buffs.has("stealth"));
const ambush = { damage: 60 };
sim.attack(q, 0, 31, 0, ambush);
assert.equal(ambush.damage, 90);
assert(!q.buffs.has("stealth"));
console.log(routes, "self skill slot and evolution scenarios OK");
