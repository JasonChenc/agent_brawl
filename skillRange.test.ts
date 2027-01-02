import {isSelf} from "./selfSkills";
import assert from "node:assert/strict";
import {basicConfig, creationDelivery, develop, museConfigs, presets, simulate, validNew} from "./engine";
import {inside} from "./attacks";
import {optionsFor} from "./supports";

function check(f:any,seed:number){
  const m=simulate([f,presets[2]],seed);
  let casts=0;
  for(const e of m.events){
    if(e.type!=="cast"||e.i!==0||e.j>=3)continue;
    casts++;
    // Both endpoints are rounded independently when recording the replay.
    assert(Math.hypot(e.x-e.fromX,e.y-e.fromY)<=e.reach+Math.SQRT2,e.kind);
  }
  assert(casts>0);
}
for(const [i,f] of [...presets,...museConfigs].entries())check(f,18+i);
let checked=0;
for(const delivery of Object.keys(creationDelivery)){
  const draft=basicConfig(presets[0]);
  draft.skills=draft.skills.map(s=>({...s,delivery}));
  if(isSelf(delivery))draft.skills[1].delivery="blast";
  assert(validNew(draft),delivery);
  for(const key of ["",...optionsFor(delivery)]){
    const f=develop(draft,isSelf(delivery)?[]:["heavy","root","push"]);
    f.supports=f.skills.map(s=>key&&s.delivery===delivery?[key]:[]);
    check(f,++checked);
  }
}
for(const sign of [-1,1]){
  const z={x:0,y:0,r:170};
  assert(inside(z,{x:0,y:sign*170}));
  assert(!inside(z,{x:0,y:sign*171}));
  assert(!inside(z,{x:125,y:sign*125}));
  assert(!inside({...z,ex:150,ey:0,r:32},{x:75,y:sign*33}));
}
console.log(checked,"skill configurations",presets.length+museConfigs.length,"bots");
