import assert from "node:assert/strict";
import { presets, simulate } from "./engine";

let interrupted=0, armor=0, refunded=0;
for(let seed=0;seed<108;seed++){
  const pair=[presets[seed%6],presets[Math.floor(seed/6)%6]];
  const map=seed%3;
  const m=simulate(pair,seed,true,undefined,map);
  const fast=simulate(pair,seed,false,undefined,map);
  assert.deepEqual([m.winner,m.t,m.hp],[fast.winner,fast.t,fast.hp]);
  const last=[-Infinity,-Infinity];
  for(const e of m.events){
    if(e.type==="interrupt"){
      const cast=m.events.find(c=>c.type==="cast" && c.i===e.i && c.t===e.castTick && c.j===e.j);
      assert.ok(cast && e.t<cast.release);
      if(!e.broken)assert.ok(e.t-last[e.i]>=30);
      last[e.i]=e.t;
      if(e.j===3)assert.equal(e.refund,0);
      if(e.refund>0)refunded++;
      interrupted++;
    }
    if(e.type==="armor"){
      assert.ok(m.events.some(c=>c.type==="cast" && c.i===e.i && c.j===e.j && c.t<=e.t &&
        c.release>e.t && c.release-e.t<=3 && (c.j===2 || c.kind==="charge")));
      armor++;
    }
  }
}
assert.ok(interrupted && refunded && armor);
console.log({interrupted,refunded,armor});
