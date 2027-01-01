import assert from "node:assert/strict";
import test from "node:test";
import { discover } from "./secretRules";
import { presets, simulate } from "./engine";

const report = (casts = 1, cleansed = 0, triggers: number[] = []) => ({
  counts: [[{}, {}, {}, { casts }]],
  statusBenefits: [{ cleansed }],
  tactics: [triggers.map(n => ({ triggers: n }))],
});
const base = {
  mode: "排位赛", at: 0, winner: 0, hp: [100, 0], t: 900,
  input: presets.slice(0, 2), versions: [1, 1], pets: [-1, -1],
  season: 1, map: 2, weather: "热浪", report: report(),
};
const play = (m = {}, f = {}, owner = "a") =>
  discover(f, { owner }, { ...base, ...m }, 0);
const frame = (a: number, b: number) => [[0,0,a],[0,0,b]];
const hit = { type: "hit", i: 0, t: 6, hp: 0, j: 3, crit: true };
const dodge = [0,90,180].flatMap(t => [
  { type: "dodge", i: 0, t }, { type: "miss", i: 1, t: t+10 },
]);
const agent = () => ({ agentBuilds: { 2: { matches: ["x"], beatsOriginal: true } } });
const build = { versions: [2,1] };
const cases: [number, object, object?][] = [
  [0,{hp:[1,0]}], [1,{t:1770}], [2,{input:[presets[0],structuredClone(presets[0])]}],
  [3,{frames:[frame(74,751)]}], [4,{report:report(0)}], [5,{events:dodge}],
  [6,{events:[{type:"riposte",i:0,t:3},{type:"cast",i:0,j:3,t:3,end:6},hit]}],
  [7,{report:report(1,3)}], [10,{pets:[0,-1],hp:[74,0]}],
  [11,{pets:[2,-1],events:[{...hit,hp:50},hit]}],
  [12,{pets:[1,-1],map:0}], [13,{pets:[3,-1],weather:"流星雨"}],
  [14,{pets:[0,0]}], [16,{weather:"阵雨",events:[hit]}],
  [17,{season:3,weather:"飞雪",hp:[1500,0]}], [18,{season:0,map:3}],
  [19,{map:0,frames:[frame(500,875)]}], [20,{weather:"极光带"}],
  [24,{report:report(1,0,Array(12).fill(1))}],
  [25,{...build,agentRevenge:[true,false]},agent()], [26,build,agent()],
  [27,{}, {elo:1200}],
];
for (const [id,m,f] of cases) test("secret "+id, () => {
  assert.ok(play(m,f).includes(id));
  assert.deepEqual(play(),[]);
});
test("8, 9 account identity, UTC day and distinct streak",()=>{
  let f = {};
  for(let k=0;k<10;k++) assert.deepEqual(play({},f),[]);
  f = JSON.parse(JSON.stringify(f));
  assert.deepEqual(play({at:86400000},f),[8]);
  for(let k=1;k<=9;k++) assert.equal(play({},f,String(k)).includes(9),k===9);
  play({winner:-1},f);
  assert.ok(!play({},f,"10").includes(9));
});
test("15 separate pets and ignore draws",()=>{
  const f = {};
  for(let k=0;k<49;k++) assert.deepEqual(play({winner:1,pets:[0,-1]},f),[]);
  assert.deepEqual(play({winner:-1,pets:[0,-1]},f),[]);
  assert.deepEqual(play({winner:1,pets:[2,-1]},f),[]);
  assert.deepEqual(play({winner:1,pets:[0,-1]},f),[15]);
});
test("21 seasonal wins",()=>{
  const f = {};
  for(const season of [0,1,2,2]) assert.deepEqual(play({season},f),[]);
  assert.deepEqual(play({season:3,winner:1},f),[]);
  assert.deepEqual(play({season:3},f),[21]);
});
test("22, 23 first Agent streak, minimum samples and exact 20pp",()=>{
  const f = agent();
  for(let k=0;k<20;k++) play({winner:k<8?0:1},f);
  for(let k=0;k<20;k++){
    const ids=play({...build,winner:k<8?1:0},f);
    assert.equal(ids.includes(22),k>=10);
    assert.equal(ids.includes(23),k===19);
  }
  assert.ok(!play({...build,winner:1},f).includes(23));
});
test("boundaries, interrupted evasion, healed damage and early counter",()=>{
  assert.deepEqual(play({t:1769,frames:[frame(75,751),frame(74,750)]}),[]);
  assert.deepEqual(play({t:1800,hp:[100,1]}),[]);
  assert.deepEqual(play({events:[...dodge.slice(0,4),{...hit,i:1},...dodge.slice(4)]}),[]);
  assert.deepEqual(play({season:3,weather:"飘雪",hp:[1500,0],events:[{i:1,type:"tick",damage:1}]}),[]);
  assert.deepEqual(play({events:[{...hit,type:"resolve",kind:"counter",landed:true},hit]}),[6]);
  assert.deepEqual(play({mode:"机器人训练赛 · 非排位",hp:[1,0]}),[]);
});
test("real replay, both perspectives and no match mutation",()=>{
  const m={...base,...simulate(presets.slice(0,2),42,true),pets:[2,2]};
  const before=structuredClone(m);
  for(const i of [0,1]) assert.ok(discover({}, {owner:"x"},m,i).includes(14));
  assert.deepEqual(m,before);
});

test("rare encounters are ranked only and keep the Muse reward separate",()=>{
  for (const [index, encounter] of ["金鲤游天","月蝶成群","星愿划空"].entries()) {
    assert.deepEqual(play({encounter}),[29+index]);
    assert.deepEqual(play({encounter,winner:1}),[29+index]);
    assert.deepEqual(play({encounter,mode:"指定挑战 · 非排位"}),[]);
  }
  assert.deepEqual(play({weather:"雷雨",events:[hit]}),[16]);
});
