import assert from "node:assert/strict";
import {simulate,presets,inAttackReach} from "./engine";
for(const sign of [-1,1]){
  assert(inAttackReach(sign*110,0,110));
  assert(inAttackReach(0,sign*110,110));
  assert(!inAttackReach(sign*111,0,110));
  assert(!inAttackReach(0,sign*111,110));
  assert(!inAttackReach(sign*80,80,110));
  assert(!inAttackReach(17,sign*154,110));
}
for(const mode of ["close","reach"]){
  const reach=mode==="close"?110:170;
  const pair=[presets[0],presets[1]].map(f=>({...f,basicMode:mode}));
  let casts=0,hits=0;
  for(let seed=0;seed<40;seed++){
    const m=simulate(pair,seed);
    for(const e of m.events){
      if(e.j!==3)continue;
      if(e.type==="cast"){
        casts++;
        assert(Math.hypot(e.x-e.fromX,e.y-e.fromY)<=reach+Math.SQRT2);
      }
      if(e.type==="hit"){
        hits++;
        assert(Math.hypot(e.x-e.fromX,e.y-e.fromY)<=reach+Math.SQRT2);
      }
    }
  }
  assert(casts>0&&hits>0);
}
