import {isSelf} from "./selfSkills";

import { seasonAt, weatherFor, encounterFor, encounters, weatherPool } from "./world";
import { arenas, arenaProjection, bounds as arenaBounds } from "./maps";
import { syncRankGear, recordRank, candidates, badges, rank, award, frameLevel } from "./career";
import { readFileSync } from "node:fs";
import { sounds, sampleRate } from "./soundBank";
import { cue } from "./sound";
import { attacks } from "./attacks";
import assert from "node:assert/strict";
for (const [map, {zoom}] of arenas.entries()) {
  const projection = arenaProjection(map);
  const screen = (y:number) => 342 + (projection.y(y)-342)*zoom;
  for (const tick of [0,1350,1575,1800]) {
    const {top} = arenaBounds(tick,map);
    assert(screen(top)-116*zoom >= 125, "HUD clearance on map "+map);
    assert(screen(520-top) <= 479, "front clearance on map "+map);
    assert(screen(top)<screen(520-top));
  }
}
import { knockoutIndex, knockoutStyles } from "./knockout";
const koSamples = Array.from({ length: 256 }, (_, seed) => knockoutIndex(seed));
assert.deepEqual(koSamples, koSamples.map((_, seed) => knockoutIndex(seed)));
assert.deepEqual(new Set(koSamples), new Set(knockoutStyles.keys()));
import { codeMail, dictionaries, languageOf, translate } from "./locale";
assert.deepEqual(Object.keys(dictionaries.en).sort(), Object.keys(dictionaries["zh-TW"]).sort());
for(const line of readFileSync("CHANGELOG.md","utf8").split(/\r?\n/)){
  if(!/^(## |- )/.test(line) || !/\p{Script=Han}/u.test(line))continue;
  const key=line.slice(2).trim();
  for(const lang of ["en","zh-TW"])assert(Object.hasOwn(dictionaries[lang],key),lang+" "+key);
  assert.doesNotMatch(translate(key,"en"),/\p{Script=Han}/u);
}
assert.equal(languageOf("zh-Hant-HK"), "zh-TW");
assert.equal(languageOf("zh-Hans"), "zh-CN");
assert.equal(languageOf("ja,en-US;q=0.9,zh;q=0.5"), "en");
assert.equal(languageOf("fr"), "zh-CN");
assert.equal(translate("验证码错误或已过期", "en"), "Invalid or expired code");
for (const purpose of ["创建账号", "绑定邮箱", "重置密码"]) {
  const mail = codeMail("en", purpose, "012345");
  assert.doesNotMatch(mail.subject + mail.text, /\p{Script=Han}/u);
  assert.match(mail.text, /012345.*10 minutes/);
  assert.match(codeMail("zh-TW", purpose, "012345").text, /驗證碼 012345/);
  assert.match(codeMail("zh-CN", purpose, "012345").text, /验证码 012345/);
}
import { museConfigs, basicConfig, basicModes, compile, develop, equip, presets, simulate, validNew } from "./engine";
// Exercise every preset slot, including the pass-through slash and the remembered
// positions used for both collision checks and the replay.
for(const [i,actor] of museConfigs.entries()){
  const landed=new Set<number>();
  for(let seed=0;seed<12;seed++){
    const other=museConfigs[(i+1+seed%10)%museConfigs.length];
    const match=simulate([actor,other],seed);
    for(const e of match.events){
      if(e.i!==0)continue;
      if(e.type==="hit" && e.j<3)landed.add(e.j);
      if(i===5 && e.type==="cast" && e.j===2 && e.shadows.length){
        const strikes=match.events.filter(x=>x.i===0 && x.type==="shape" &&
          x.j===2 && x.t>e.t && x.t<=e.end);
        strikes.forEach((strike,n)=>{
          const pos=e.shadows[n%e.shadows.length];
          assert.equal(strike.zones[0].x,pos.x);
          assert.equal(strike.zones[0].y,pos.y);
        });
      }
    }
  }
  assert.equal(landed.size,3,actor.name);
}
// A skin change must not alter combat.
for (const [basicMode, profile] of Object.entries(basicModes)) {
  for (const spec of [0,1,2]) {
    const actor = {...presets[0],basicMode,spec};
    const base=compile(actor);
    assert.equal(base.basicReach,profile.reach);
    assert.deepEqual(base.skills,compile({...actor,basicMode:"shot"}).skills);
    const baseline=simulate([actor,presets[2]],173);
    for(let weapon=0;weapon<6;weapon++){
      const next={...actor,weapon};
      assert.deepEqual(compile(next),base);
      const replay=simulate([next,presets[2]],173);
      assert.deepEqual(replay.events,baseline.events);
      assert.deepEqual(replay.frames,baseline.frames);
    }
  }
}
assert(!validNew({...basicConfig(presets[0]),basicMode:"unlimited"}));
assert(!validNew({...basicConfig(presets[0]),finisher:"invalid"}));
for (let w = 0; w < 6; w++) {
  const weapon = ["sword", "staff", "axe", "cannon", "bow", "knife"][w];
  for (const kind of ["bolt", "beam", "blast", "dash", "fan", "pulse"]) {
    const contact = [0, 2, 5].includes(w) ? 100 : 0;
    const key = cue({ type: "cast", kind, contact, j: 1 }, w);
    assert.equal(key, weapon + "." + kind);
    assert(sounds[key].length >= 2);
    assert.equal(cue({ type: "cast", kind, contact, j: 3 }, w), weapon);
  }
  for (const j of [0, 1, 2, 3]) {
    const hit = { type: "hit", damage: 180, j };
    const normal = cue(hit, w);
    const critical = cue({ ...hit, damage: 30, crit: true }, w);
    assert.equal(normal, weapon + "Hit");
    assert.equal(critical, normal.replace(/Hit$/, "Crit"));
    assert(sounds[normal][0][1] < sounds[critical][0][1]);
    assert.equal(sounds[critical].length, 3);
    assert.equal(cue({ ...hit, blocked: true, crit: true }, w), null);
  }
}
const wav = readFileSync("public/sfx/combat.wav");
assert.equal(wav.toString("ascii", 8, 12), "WAVE");
assert.equal(wav.readUInt32LE(24), sampleRate);
for (const clips of Object.values(sounds)) {
  for (const [start, length] of clips) {
    const end = 44 + 2 * (start + length);
    assert(end <= wav.length && length > 0);
    assert(wav.subarray(44 + start * 2, end).some((v) => v !== 0));
  }
}
process.env.TEST_LOCAL = "1";
const app = (await import("./server")).default;
async function call(p: string, token = "", payload?: any, status = 200) {
  const res = await app.inject({
    url: "/api/v1/" + p,
    method: payload ? "POST" : "GET",
    headers: token ? { authorization: "Bearer " + token } : {},
    payload,
  });
  assert.equal(res.statusCode, status, p + " " + res.body.slice(0, 160));
  return res.json();
}
assert.deepEqual([0,1,2,3,4].map(i => seasonAt(Date.UTC(2026,11,28+7*i))), [0,1,2,3,0]);
for (const id of arenas.keys()) for (let season=0;season<4;season++) {
  const pool = weatherPool(id,season);
  for(let seed=0;seed<100;seed++) assert(pool.includes(weatherFor(id,season,seed)));
}
const rolls = Array.from({length:100000},(_,seed)=>encounterFor(seed));
for (const event of encounters) {
  const count = rolls.filter(value=>value===event).length;
  assert(count>850 && count<1150);
}
const chosen = {fighter:"bot1", opponent:"bot4", map:10, season:0, weather:"雷雨", encounter:encounters[0]};
await call("matches","",chosen,400);
const exhibitionWeather = await call("matches","",{fighter:chosen.fighter,opponent:chosen.opponent,map:10,season:0});
assert.deepEqual(exhibitionWeather.discoveries,[[],[]]);
const replayWeather = await call("matches/"+exhibitionWeather.id+"/replay");
assert.equal(replayWeather.weather,weatherFor(10,0,exhibitionWeather.seed));
assert.equal(replayWeather.encounter,encounterFor(exhibitionWeather.seed));
await call("matches","",{...chosen,map:6},400);
await call("matches","",{...chosen,encounter:"invalid"},400);
for (const map of arenas.keys()) {
  const setup = { fighter: "bot1", opponent: "bot4", map, season:map%4 };
  const match = await call("matches", "", setup);
  assert.equal(match.map, map);
  assert.equal(match.season,map%4);
  assert.equal(match.weather,weatherFor(map,map%4,match.seed));
  assert.deepEqual(
    match.events,
    simulate(match.input, match.seed, true, undefined, map).events,
  );
  assert.equal((await call("matches/" + match.id + "/replay")).map, map);
}
await call("matches", "", { fighter: "bot1", map: arenas.length }, 400);
for (const key of Object.keys((await call("catalog")).delivery)) {
  if(isSelf(key)){
    await call("matches","",{fighter:"bot0",opponent:"bot1",mix:[key,key,key]},400);
    const trial=await call("matches","",{fighter:"bot0",opponent:"bot1",mix:[key,"blast",key]});
    assert.deepEqual(trial.input[0].skills.map(s=>s.delivery),[key,"blast",key]);
    continue;
  }
  const m = await call("matches", "", {
    fighter: "bot0",
    opponent: "bot1",
    mix: [key, key, key],
  });
  assert(m.input[0].skills.every((v) => v.delivery === key));
  const casts = m.events.filter(
    (e) => e.type === "cast" && e.i === 0 && e.j !== 3,
  );
  assert(casts.length && casts.every((e) => (e.kind==="dash" ? e.contact===135 : !e.contact) && e.reach===compile(m.input[0]).skills[e.j].reach));
  for (const e of casts) {
    assert(!("actor" in e));
    const sound = cue(e, 0);
    assert(!["bolt", "beam", "blast", "fan", "pulse"].includes(sound));
    if (e.kind === "burst") {
      assert.equal(sound, null);
      assert.equal(cue({ type: "bullet" }, 0), "sword.bolt");
    } else assert(sounds[sound]?.length);
  }
}
await call(
  "matches",
  "",
  { fighter: "bot0", opponent: "bot1", mix: ["bad", "field", "combo"] },
  400,
);
const tested = new Set();
for (let id = 3; id <= 6; id++) {
  for (let i = 0; i < 24; i++) {
    const pair = [equip(presets[i % 6], id), presets[(i + 1) % 6]];
    const m = simulate(pair, i);
    assert.deepEqual(m.events, simulate(pair, i).events);
    for (const e of m.events) if (e.type === "shape") tested.add(e.kind);
    for (const stat of m.report.counts[0])
      assert(stat.hits <= stat.casts && stat.damage <= 300 * stat.casts);
  }
  const match = await call("matches", "", {
    fighter: "bot0",
    opponent: "bot1",
    kit: id,
  });
  assert.deepEqual(match.input[0], equip(presets[0], id));
}
for(const kind of Object.keys(attacks)){
  const pair=[equip(presets[0],0,[kind,kind,kind]),presets[1]];
  const m=simulate(pair,42);
  assert.deepEqual(m.events,simulate(pair,42).events);
  for(const e of m.events)if(e.type==="shape")tested.add(e.kind);
}
assert.deepEqual(tested,new Set(Object.keys(attacks)));
const triggers = new Set();
for (let i = 0; i < 72; i++) {
  const pair = [equip(presets[i % 6], 1), equip(presets[(i + 1) % 6], 2)];
  const m = simulate(pair, i);
  assert.deepEqual(m.events, simulate(pair, i).events);
  for (const e of m.events)
    if (e.type === "resolve" && e.landed) triggers.add(e.kind);
  assert(m.t <= 1800 && m.report.counts.flat().every((x) => x.hits <= x.casts));
}
assert.equal(triggers.size, 4);
const text = (await app.inject("/skill.md")).body;
assert(text.includes("每招一行") && text.includes("分别说明保留或更换的理由"));
assert(text.includes("options.allowedBranches[i]"));
const catalog = await call("catalog");
assert.equal(Object.keys(catalog.delivery).length, 48);
for(const delivery of Object.keys(catalog.delivery)){
  const f=basicConfig(presets[0]);
  f.skills=f.skills.map(s=>({...s,delivery}));
  if(isSelf(delivery)){
    assert(!validNew(f));
    f.skills[1].delivery="blast";
    assert(validNew(f),delivery);
    compile(develop(f));
    continue;
  }
  assert(validNew(f),delivery);
  compile(develop(f,["heavy","root","push"]));
}
assert.equal(Object.keys(catalog.effect).length, 15);
for (let i = 0; i < 6; i++)
  for (const trialEffect of Object.keys(catalog.effect)) {
    const m = await call("matches", "", {
      fighter: "bot" + i,
      opponent: "bot" + ((i + 1) % 6),
      trialEffect,
    });
    assert.equal(m.input[0].skills[0].effect, trialEffect);
    assert.deepEqual(m.input[0].skills.slice(1), presets[i].skills.slice(1));
  }
await call("matches", "", { fighter: "bot0", trialEffect: "unknown" }, 400);
const sample = JSON.parse(text.split("```json")[1].split("```")[0]);
await call(
  "fighters/validate",
  "",
  { ...sample, skills: sample.skills.map((x) => ({ ...x, delivery: "unknown" })) },
  400,
);
for (const effect of ["root", "disarm", "silence", "weaken"]) {
  const cfg = {
    ...sample,
    skills: sample.skills.map((x) => ({ ...x, effect, power: 2 })),
  };
  await call("fighters/validate", "", cfg, 400);
  assert(
    simulate(
      [develop(sample, [effect, effect, effect]), presets[1]],
      1,
    ).events.some((e) => e.type === effect && e.i === 0),
  );
}
async function approve(user, agent) {
  const [d] = await call("drafts", user);
  const path = "drafts/" + d.id + "/decide";
  const body = {
    approve: true,
    branches: d.tree ? ["heavy", "root", "push"] : undefined,
  };
  if (d.tree) {
    await call(path, user, { approve: true }, 400);
    await call(
      path,
      user,
      { approve: true, branches: ["heal", "root", "push"] },
      400,
    );
  }
  if (d.tree)
    await call(
      path,
      user,
      { ...body, deliveries: ["bolt", "invalid", "beam"] },
      400,
    );
  await call(path, agent, body, 403);
  await call(path, user === "one" ? "two" : "one", body, 403);
  await call(path, user, { approve: "true" }, 403);
  await call(path, user, body);
  await call(path, user, body, 403);
}
async function join(user: string, f: any) {
  const code = await call("codes", user, {});
  const agent = await call("agents/bind", "", code);
  await call("agents/bind", "", code, 403);
  await call("fighters/validate", agent.token, f);
  const { id, pending } = await call("fighters", agent.token, f);
  assert(pending);
  assert(!(await call("fighters")).some((x) => x.id === id));
  await approve(user, agent.token);
  return { ...agent, fighter: id };
}
for (const [points, chance, multiplier] of [
  [[15, 15, 15, 15], 0.15, 1.5],
  [[0, 0, 0, 0, 35, 35], 0.4, 2],
  [[0, 0, 0, 0, 0, 0], 0.05, 1.3],
]) {
  const stats = await call("fighters/validate", "", { ...sample, points });
  assert.equal(stats.chance, chance);
  assert.equal(stats.multiplier, multiplier);
}
for (let template = 0; template < 6; template++) {
  const cfg = await call("starter", "", { template, name: "测试" });
  assert.equal(cfg.skills[0].delivery,basicConfig(presets[template]).skills[0].delivery);
  assert.deepEqual(cfg.skills,catalog.presets[template].skills);
  await call("fighters/validate", "", cfg);
}
for(const weaponName of ["长剑","匕首","长枪","法杖","长弓"]){
  const cfg={...basicConfig(presets[2]),weaponName};
  for(const mask of [0,1,2,4,7]){
    const explicitSkills=[1,2,4].map(bit=>!!(mask&bit));
    const stats=await call("fighters/validate","",{...cfg,explicitSkills});
    assert.deepEqual(stats.skills.map(s=>s.delivery),cfg.skills.map(s=>s.delivery));
  }
}
await call("starter", "", { template: 6, name: "测试" }, 400);
for (let focus = 0; focus < 6; focus++) {
  const cfg = await call("starter", "", { template: 0, name: "极限", focus });
  assert.equal(cfg.points[focus], 80);
  await call("fighters/validate", "", cfg);
}
const { ronin, gilded } = await call("art/templates");
await call("art/validate","",{art:gilded});
const fine={part:"weapon",grid:144,commands:[{op:"line",color:"#FABB45",from:[72,72],to:[78,7]}]};
await call("art/validate","",{art:{layers:[fine]}});
const hd={part:"blink",grid:216,commands:[{op:"pixel",at:[215,90],color:"#223344"}]};
await call("art/validate","",{art:{layers:[fine,hd]}});
await call("art/validate","",{art:{layers:[{...hd,grid:144}]}},400);
await call("art/validate","",{art:{layers:[{...fine,grid:72}]}},400);
await call("art/validate", "", { art: ronin });
const strand = {op:"curve",from:[15,20],control:[230,330],to:[375,20],width:4,color:"#ffeebb"};
const steel = {op:"facet",points:[[9,9],[300,60],[240,380]],color:"#335577",shine:"#eeeeff",shadow:"#122244",material:"metal"};
for (const [cmd,status] of [[strand,200],[steel,200],[{...strand,control:[384,12]},400],[{...strand,width:13},400],[{...steel,material:"other"},400]] as const)
  await call("art/validate","",{art:{layers:[{part:"head",grid:384,commands:[cmd]}]}},status);
const dot = { op: "pixel", color: "#112233", at: [34, 26] };
for (const commands of [
  [{ ...dot, op: "script" }],
  [{ ...dot, at: [72, 0] }],
  [{ ...dot, color: "#00000000" }],
  [{ ...dot, op: "circle", radius: 19 }],
  Array(1501).fill(dot),
  Array(13).fill({ ...dot, op: "rect", at: [0, 0], size: [72, 72] }),
]) {
  await call(
    "art/validate",
    "",
    { art: { layers: [{ part: "face", commands }] } },
    400,
  );
}
{
  const agent = await call("agents/bind", "", await call("codes", "one", {}));
  const { id:fid } = await call("fighters", agent.token, sample);
  const { code, base } = await call("fighters/" + fid + "/appearance-code", "one", {});
  assert.equal((await call("art/current", code)).id, base);
  await call("art/patch", code, { fid, base, weaponTint:"#50FBA5", part:"face", commands:[dot] });
  assert(!(await call("fighters")).some(f => f.id === fid));
  const [draft] = await call("drafts", "one");
  assert.equal(draft.fid, fid);
  assert(draft.tree);
  await call("drafts/" + draft.id + "/decide", code, { approve:true }, 403);
  await call("agents/" + agent.id + "/revoke", "one", {});
}
const a = await join("one", { ...sample, art: ronin });
{
 const path="fighters/"+a.fighter+"/polish";
 await call(path,"two",{v:1},403);
 await call(path,"one",{v:1});
 const [draft]=await call("drafts","one");
 assert.equal(draft.config.polished,true);
 assert.deepEqual(draft.config.art,ronin);
 await call(path,"one",{v:1},409);
 await call("drafts/"+draft.id+"/decide","one",{approve:false});
}
const respec = "fighters/" + a.fighter + "/respec";
await call(respec, a.token, {}, 403);
await call(respec, "two", {}, 403);
await call(respec, "one", {});
await call(respec, "one", {}, 409);
const [reset] = await call("drafts", "one");
assert(reset.tree);
await call("drafts/" + reset.id + "/decide", "one", { approve: false });
const patch = { part: "face", commands: [dot], base: "1" };
{
  const fid = a.fighter;
  const path = "fighters/" + fid + "/appearance-code";
  await call(path, "two", {}, 403);
  await call(path, a.token, {}, 403);
  const old = await call(path, "one", {});
  const { code, base } = await call(path, "one", {});
  await call("art/current", old.code, undefined, 403);
  assert.equal(base, "1");
  assert.equal((await call("art/current", code)).fid, fid);
  await call("fighters/" + fid + "/versions", code, sample, 403);
  await call("art/patch", code, { ...patch, fid:"other" }, 403);
  await call("art/patch", code, { ...patch, fid, base:"2" }, 409);
  await call("art/patch", code, { ...patch, fid, points:[] }, 400);
  await call("art/patch", code, { ...patch, fid, palette:[{slot:0,tint:"#123456",effect:"heavy"}] }, 400);
  await call("art/patch", code, { ...patch, fid, palette:[{slot:0,tint:"#123456"}] });
  await call("art/patch", code, { ...patch, fid }, 403);
  const [draft] = await call("drafts", "one");
  assert.equal(draft.config.skills[0].tint, "#123456");
  const stale = await call(path, "one", {});
  assert.equal(stale.base, draft.id);
  await call("drafts/" + draft.id + "/decide", "one", { approve:false });
  await call("art/current", stale.code, undefined, 409);
  await call("art/patch", stale.code, { ...patch, fid }, 409);
}
await call("art/patch", a.token, patch);
await call("art/patch", a.token, patch, 409);
const pending = await call("art/current", a.token);
assert.deepEqual(pending.config.art.layers.at(-1).commands, [dot]);
assert.equal(pending.config.art.layers.length, ronin.layers.length);
await call("art/patch", a.token, { ...patch, base: pending.id, commands: [] });
await call("drafts/" + pending.id + "/decide", "one", { approve: false }, 403);
await call(
  "matches",
  a.token,
  { fighter: a.fighter, trialEffect: "heavy" },
  400,
);
const train = await call("matches", a.token, { fighter: a.fighter });
assert.deepEqual(train.input[0].art, ronin);
assert.deepEqual(
  train.input[0].skills,
  develop(sample, ["heavy", "root", "push"]).skills,
);
assert.match(train.mode, /训练/);
const b = await join("two", basicConfig(presets[1]));
await call("fighters/" + a.fighter + "/versions", b.token, sample, 403);
for (const change of [
  { hp: 9999 },
  { points: [15, 15, 15, 15, 11, 10] },
  { points: [15, 25, 0, 0, 36, 5] },
  { points: [0, 0, 0, 0, 81, 0] },
  { points: [0, 0, 0, 61] },
  { skills: sample.skills.map((s) => ({ ...s, power: 8 })) },
  { skills: sample.skills.map((s) => ({ ...s, effect: "heal" })) },
  { rules: Array(13).fill(sample.rules[0]) },
]) {
  await call("fighters/validate", "", { ...sample, ...change }, 400);
}
const duel = { fighter: a.fighter, opponent: b.fighter };
const m = await call("matches", a.token, duel);
assert.equal(m.delta, 0);
assert.deepEqual(m.honors, [null, null]);
const report = await call("matches/" + m.id + "/report");
assert.equal(report.winner, m.winner);
assert.equal(report.counts[0][1].label, "技能 2");
{
  const path = "fighters/" + b.fighter + "/optimization-code";
  await call(path, "one", { match: m.id }, 403);
  await call(path, "two", { match:m.id, matches:[m.id,train.id] },400);
  await call(path, "two", { match:m.id, matches:[m.id,m.id] },400);
  const extra = await call("matches", a.token, duel);
  const batch = { match:m.id, matches:[m.id,extra.id], goal:"生存", locks:["points"] };
  const limited = await call(path,"two",batch);
  const context = await call("optimization/context","",{code:limited.code});
  assert.deepEqual(context.matches,batch.matches);
  assert.equal(context.goal,batch.goal);
  await call("optimization/draft","",{code:limited.code,reason:"测试",guardStyle:"counter",rules:[],
    points:context.config.points[0] === 80 ? [0,80,0,0,0,0] : [80,0,0,0,0,0]},400);
  const { code } = await call(path, "two", { match: m.id });
  await call("agents/bind", "", { code }, 403);
  const ctx = await call("optimization/context", "", { code });
  assert.equal(ctx.fighter, b.fighter);
  assert(ctx.options.conditions.includes("poisoned"));
  assert.equal("specs" in ctx.options,false);
  assert.equal("spec" in ctx.config,false);
  const patch = {
    code,
    guardStyle: "counter",
    rules: [{ when: "near", action: "技能 2" }],
    reason: "近身反击",
    points: [80, 0, 0, 0, 0, 0],
  };
  await call("optimization/draft", "", { ...patch, points: [80] }, 400);
  for (const invalid of [{spec:2},{spec:3},{branches:["burn"]},{deliveries:["dash","xxx","fan"]}])
    await call("optimization/draft","",{...patch,...invalid},400);
  await call("optimization/draft", "", patch);
  await call("optimization/draft", "", patch, 403);
  const [draft] = await call("drafts", "two");
  assert.equal(draft.tree, false);
  assert.deepEqual(draft.config.points, patch.points);
  assert.deepEqual(draft.optimization.points, ctx.config.points);
  assert.deepEqual(draft.config.skills, ctx.config.skills);
  assert.equal(draft.config.rules[0].action, "W");
  assert.equal((await call("fighters/" + b.fighter)).versions.length, ctx.v);
  await call("drafts/" + draft.id + "/decide", "one", { approve: true }, 403);
  await call("drafts/" + draft.id + "/decide", "two", { approve: false });
  const treeCode = (await call(path,"two",{match:m.id})).code;
  const branches=["poison","bleed","finish"];
  const deliveries=ctx.config.skills.map(s=>s.delivery);
  const supports=ctx.options.supports.map((row,i)=>i===2?[]:[row[0]]);
  await call("optimization/draft","",{...patch,code:treeCode,branches,supports:[ctx.options.supports[0].slice(0,2),[],[]]},400);
  const allRules=ctx.options.conditions.map(when=>({when,action:"技能 1"}));
  assert.equal(allRules.length,16);
  await call("optimization/draft","",{...patch,code:treeCode,branches,supports,rules:allRules},400);
  await call("optimization/draft","",{...patch,code:treeCode,branches,supports,rules:allRules.slice(0,12)});
  const [treeDraft] = await call("drafts","two");
  assert.deepEqual(treeDraft.config.skills.map(s=>s.effect),branches);
  assert.deepEqual(treeDraft.config.skills.map(s=>s.delivery),deliveries);
  assert.deepEqual(treeDraft.config.supports,supports);
  assert.equal(treeDraft.config.spec,draft.config.spec);
  assert.equal(treeDraft.config.weapon,ctx.config.weapon);
  assert.deepEqual(treeDraft.optimization.supports,ctx.config.supports ?? [[],[],[]]);
  assert.deepEqual(treeDraft.optimization.skills,ctx.config.skills);
  await call("drafts/"+treeDraft.id+"/decide","two",{approve:false});
  const extraCode=(await call(path,"two",{match:m.id})).code;
  await call("optimization/draft","",{...patch,code:extraCode,rules:allRules.slice(12)});
  const [extraDraft]=await call("drafts","two");
  assert.deepEqual(extraDraft.config.rules.map(r=>r.when),ctx.options.conditions.slice(12));
  await call("drafts/"+extraDraft.id+"/decide","two",{approve:false});
  const evolutionCode = (await call(path,"two",{match:m.id,locks:["rules","points"]})).code;
  const onlyEvolution = ctx.config.supports?.[0]?.length ? [] : [ctx.options.supports[0][0]];
  await call("optimization/draft","",{
    code:evolutionCode, reason:"只调整起手技进化", rules:ctx.config.rules,
    guardStyle:ctx.config.guardStyle ?? "balanced",
    supports:[onlyEvolution, ...(ctx.config.supports ?? [[],[],[]]).slice(1)],
  });
  const [evolutionDraft] = await call("drafts","two");
  assert.deepEqual(evolutionDraft.config.supports[0],onlyEvolution);
  await call("drafts/"+evolutionDraft.id+"/decide","two",{approve:false});
}
assert.deepEqual(
  m.frames.at(-1).map((v) => v[2]),
  m.hp,
);
assert.deepEqual(simulate(m.input, m.seed).events, m.events);
await call("fighters/" + a.fighter + "/versions", a.token, {
  ...sample,
  rules: presets[3].rules.slice(1),
});
await approve("one", a.token);
const before = await call("leaderboard");
const guest = {fighter:"bot0",opponent:a.fighter};
await call("matches","",guest,400);
await call("matches","",{fighter:"bot0",friendly:true},400);
const friendlyMatch = await call("matches","",{...guest,friendly:true,map:1});
assert.equal(friendlyMatch.delta,0);
assert.equal(friendlyMatch.mode,"好友擂台 · 非排位");
assert.deepEqual(friendlyMatch.gained,[[],[]]);
assert.equal((await call("matches/"+friendlyMatch.id+"/replay")).ids[1],a.fighter);
await call(
  "matches",
  b.token,
  {
    fighter: b.fighter,
    manual: true,
  },
  400,
);
assert.deepEqual(await call("leaderboard"), before);
const duelRange = simulate([presets[2], presets[0]], 8);
assert(
  duelRange.events.some(
    (e) =>
      e.type === "cast" &&
      e.i === 0 &&
      e.j === 3 &&
      Math.hypot(e.x - e.fromX, (e.y - e.fromY) * 0.72) > 250,
  ),
);
assert(duelRange.events.some((e) => e.type === "retreat" && e.i === 0));
assert(
  duelRange.events
    .filter((e) => e.type === "cast" && e.i === 1 && e.j === 3)
    .every((e) => e.reach === 110),
);
const petRoute = "fighters/" + a.fighter + "/pet";
await call(petRoute,"two",{pet:0},403);
await call(petRoute,"one",{pet:3},400);
await call(petRoute,"one",{pet:0});
assert.equal((await call("fighters/"+a.fighter)).pet,0);
const outfit = "fighters/" + a.fighter + "/outfit";
await call(outfit, "one", { tier: 0 }, 400);
const secretRoute="fighters/"+a.fighter+"/secrets";
await call(secretRoute,"one",{equip:31},400);
await call(secretRoute,"one",{equip:32},400);
await call(secretRoute,"one",{equip:14},400);
await call("fighters/"+b.fighter+"/pet","two",{pet:0});
const next = await call("matches", b.token, { fighter: b.fighter,map:10,season:0 });
assert.equal(next.weather,weatherFor(next.map,next.season,next.seed));
assert.equal(next.encounter,encounterFor(next.seed));
assert.deepEqual(next.versions, [1, 2]);
assert.equal(next.mode, "排位赛");
assert.equal(next.season,seasonAt(next.at));
assert.equal(next.pets[1],0);
assert(next.discoveries.every(ids=>ids.includes(14)));
await call(secretRoute,"two",{equip:14},403);
const inboxSecrets=(await call("leaderboard","one")).find(f=>f.id===a.fighter).secrets;
assert.equal(inboxSecrets[14].match,next.id);
assert.equal(inboxSecrets[14].seen,false);
const claimed=await call(secretRoute,"one",{equip:14,seen:[14]});
assert.equal(claimed.secrets[14].seen,true);
assert.equal(claimed.secret,14);
const sampleSecret=await call("matches",a.token,duel);
assert.equal(sampleSecret.secretGear[0],14);
assert.deepEqual(sampleSecret.discoveries,[[],[]]);
await call(secretRoute,"one",{equip:-1});
await call(petRoute,"one",{pet:-1});
// The random training round above may already have granted its opponent.
const {muses} = await import("./muses");
const lockedMuse = muses.find(m=>m.id!==train.ids[1])!;
const partnerId = lockedMuse.index + 4;
await call(petRoute,"one",{pet:partnerId},400);
for(let round=0;round<4;round++){
  const encounter=await call("matches","one",{fighter:a.fighter,opponent:lockedMuse.id,map:0});
  assert.equal(encounter.rewards[0].includes(lockedMuse.name),encounter.winner===0);
  if(encounter.winner!==0){
    assert.deepEqual(encounter.gained[0],[]);
    await call(petRoute,"one",{pet:partnerId},400);
    continue;
  }
  await call(petRoute,"one",{pet:partnerId});
  const rematch=await call("matches","one",{fighter:a.fighter,opponent:lockedMuse.id,map:0});
  assert.equal(rematch.pets[0],partnerId);
  assert.ok(!rematch.rewards[0].includes(lockedMuse.name));
  await call(petRoute,"one",{pet:-1});
  break;
}
const savedScene=await call("matches/"+next.id+"/replay");
assert.equal(savedScene.pets[1],0);
assert.equal(savedScene.weather,next.weather);
assert(arenas[next.map]);
assert.equal((await call("matches/" + next.id + "/replay")).map, next.map);
assert.deepEqual(simulate(next.input, next.seed, true, undefined, next.map).events, next.events);
assert(next.newTiers.every((t) => t >= 1));
await call(outfit, "two", { tier: 0 }, 403);
await call(outfit, "one", { tier: 7 }, 400);
await call(outfit, "one", { tier: 0 });
assert.equal(
  (await call("leaderboard")).find((f) => f.id === a.fighter).outfit,
  0,
);
assert.equal(
  (await call("leaderboard")).reduce((v, f) => v + f.elo, 0),
  2000,
);
assert.equal(badges.length, 63);
{
  assert.deepEqual([0,1,2,3,6,7,13,14,29,30,90].map(frameLevel), [0,1,1,2,2,3,3,4,4,5,5]);
  const fighter: any = { versions: [{}] };
  function dailyRound(day: number, weapon: number) {
    award(fighter, { id: "rival" }, {
      events: [], winner: 1,
      input: [{ weapon: 0 }, { weapon, name: "Rival" }],
      report: { defense: [{ blocks: 2, perfect: 0, counters: 0 }],
        counts: [Array(4).fill({damage: 0})] },
    }, 0, 0, Date.UTC(2026, 11, day));
  }
  dailyRound(1, 1);
  dailyRound(1, 1);
  assert.equal(fighter.career.stats.days, 0);
  dailyRound(1, 2);
  dailyRound(1, 3);
  assert.equal(fighter.career.stats.days, 1);
  dailyRound(3, 1);
  assert.equal(fighter.career.daily.done, false);
  assert.equal(fighter.career.daily.games, 1);
  dailyRound(3, 2);
  assert.equal(fighter.career.stats.days, 2);
}
assert.equal(rank(1000), "白银");
const peers = [
  { id: "near", elo: 1010 },
  { id: "again", elo: 980 },
  { id: "far", elo: 1400 },
];
assert.deepEqual(
  candidates(peers, { elo: 1000, id: "me" }, [
    { mode: "排位赛", ids: ["me", "again"] },
  ]),
  [peers[0]],
);
const hero = "fighters/" + a.fighter;
const careerAfter = await call(hero);
assert.equal(careerAfter.career.stats.games, 1);
const testRun = await call(hero + "/train", a.token, { versions: [1, 2] });
assert.equal(testRun[0].games, 220);
assert.deepEqual(
  testRun,
  await call(hero + "/train", a.token, { versions: [1, 2] }),
);
await call(hero + "/train", "two", { versions: [1] }, 403);
await call(hero + "/honors", "one", { pins: ["fake"], title: "" }, 400);
const odd = await call("matches", a.token, {
  fighter: a.fighter,
  signal: "wind",
  plan: "guard",
});
assert.equal(odd.signal, "wind");
assert.equal(odd.delta, 0);
assert.equal(odd.input[0].guardStyle, "counter");
assert.equal((await call(hero)).career.stats.games, 1);
await call("matches", a.token, { fighter: a.fighter, signal: "heal" }, 400);
assert.deepEqual(
  simulate(odd.input, odd.seed, true, odd.signal).events,
  odd.events,
);
for (let i = 0; i < 5; i++)
  await call("matches", b.token, { fighter: b.fighter });
const rating = await call(hero);
assert.equal(rating.career.stats.games, 5);
assert.equal(rating.career.persona.games,5);
assert(rating.career.persona.axes.every(v=>Number.isFinite(v)&&v>=0&&v<=100));
const honor = rating.career.titles.find(k=>k<8);
assert(Number.isInteger(honor));
await call(hero+"/honor","two",{honor},403);
await call(hero+"/honor","one",{honor:(honor+1)%8},400);
await call(hero+"/honor","one",{honor});
assert.equal((await call(hero)).career.title,honor);
await call(hero+"/honor","one",{honor:-1});
assert.equal(rating.career.ranked.games, 6);
for (const [elo, outfit, tier, expected] of [[1199,4,3,-1],[1349,5,4,-1],[1200,4,4,4],[850,3,3,3],[900,8,3,8]]) {
  const f = { elo, outfit, unlockedTier: 7 };
  syncRankGear(f);
  assert.equal(f.unlockedTier, tier);
  assert.equal(f.outfit, expected);
}
const ledger: any = {};
for (const won of [...Array(7).fill(true), ...Array(4).fill(false), ...Array(6).fill(true)])
  recordRank(ledger, won);
assert.deepEqual(ledger.rankedStats, { games:17, wins:13, run:6, streak:7 });
assert(!rating.career.earned["games-0"]);
await call(hero + "/honors", "two", { pins: [] }, 403);
await call(hero + "/honors", "one", { pins: ["games-0"] }, 400);
await call(hero + "/honors", "one", { pins: [] });
assert.equal((await call(hero)).career.title, undefined);
const tacticsPath = "fighters/" + a.fighter + "/tactics";
const plan = {
  guardStyle: "agile",
  rules: [{ when: "near", action: "retreat" }],
  v: 2,
};
await call(tacticsPath, "two", plan, 403);
await call(tacticsPath, a.token, plan, 403);
await call(
  tacticsPath,
  "one",
  { ...plan, rules: [{ when: "always", action: "heal" }] },
  400,
);
await call(tacticsPath, "one", { ...plan, guardStyle: "invalid" }, 400);
await call(
  tacticsPath,
  "one",
  { ...plan, rules: Array(13).fill(plan.rules[0]) },
  400,
);
assert.equal((await call(tacticsPath, "one", plan)).v, 3);
await call(tacticsPath, "one", plan, 409);
const versions = (await call("fighters/" + a.fighter)).versions;
assert.deepEqual(versions[2], {
  ...versions[1],
  rules: plan.rules,
  guardStyle: plan.guardStyle,
});
const allSpeed = [0, 80, 0, 0, 0, 0];
for (const points of [
  [81, 0, 0, 0, 0, 0],
  [1, 0, 0, 0, 0, 0],
  [-1, 81, 0, 0, 0, 0],
  [60, 0, 0, 0],
]) {
  await call(tacticsPath, "one", { ...plan, v: 3, points }, 400);
}
assert.equal(
  (await call(tacticsPath, "one", { ...plan, v: 3, points: allSpeed })).v,
  4,
);
await call(tacticsPath, "two", { v: 4, restore: 3 }, 403);
await call(tacticsPath, "one", { v: 3, restore: 2 }, 409);
assert.equal((await call(tacticsPath, "one", { v: 4, restore: 3 })).v, 5);
const switched = (await call("fighters/" + a.fighter)).versions;
assert.deepEqual(switched[3].points, allSpeed);
assert.deepEqual(switched[4], versions[2]);
await call("fighters/" + a.fighter + "/rollback", "one", { v: 1 });
await approve("one", a.token);
assert.deepEqual(await call("matches/" + m.id + "/replay"), m);
await call("agents/" + a.id + "/revoke", "one", {});
await call("matches", a.token, duel, 401);
const del = "fighters/" + b.fighter + "/delete",
  confirm = { confirm: b.fighter };
await call(del, "one", confirm, 403);
await call(del, b.token, confirm, 403);
await call(del, "two", {}, 400);
await call(
  "fighters/" + b.fighter + "/versions",
  b.token,
  basicConfig(presets[1]),
);
await call(del, "two", confirm);
assert.deepEqual(await call("drafts", "two"), []);
await call("art/current", b.token, undefined, 401);
await call("fighters/" + b.fighter, "", undefined, 404);
assert.deepEqual(await call("matches/" + m.id + "/replay"), m);
// Attack position is independent of the number of self casts.
{
  const make=(forms:string[])=>({...sample,skills:sample.skills.map((s,i)=>({...s,delivery:forms[i]}))});
  for(const mask of [1,2,3,4,5,6,7]){
    const forms=["bolt","blast","dash"].map((k,i)=>mask&(1<<i)?k:"mend");
    const result=await call("fighters/validate","",make(forms));
    assert.deepEqual(result.skills.map(s=>s.damage>0),forms.map(k=>!isSelf(k)));
  }
  await call("fighters/validate","",make(["mirror","morph","lifeline"]),400);
  const agent=await call("agents/bind","",await call("codes","two",{}));
  await call("fighters",agent.token,make(["mend","barrier","sprint"]),400);
  const {id}=await call("fighters",agent.token,make(["mend","blast","morph"]));
  const [pending]=await call("drafts","two");
  const decide="drafts/"+pending.id+"/decide";
  const body={approve:true,branches:["veil","heavy","comfort"],supports:[["renew"],[],["deepCast"]]};
  await call(decide,"two",{...body,branches:["comfort","heavy","veil"]},400);
  await call(decide,"two",{...body,branches:["veil","comfort","veil"]},400);
  await call(decide,"two",body);
  const saved=(await call("fighters/"+id)).versions.at(-1);
  assert.deepEqual(saved.skills.map(s=>s.effect),body.branches);
  assert.deepEqual(saved.supports,body.supports);
  await call("fighters/"+id+"/tactics","two",{v:1,guardStyle:"balanced",rules:saved.rules,branches:["heavy","heavy","comfort"]},400);
  await call("fighters/"+id+"/versions",agent.token,make(["mirror","imbue","berserk"]),400);
}
await app.close();
console.log("Two-user API flow OK");
