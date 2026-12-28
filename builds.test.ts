import assert from "node:assert/strict";
import {develop,presets,basicConfig,simulate,compile,paths} from "./engine";
import {links,builds} from "./builds";
const seen=new Set();
let count=0;
for(const [i,f] of presets.entries()){
 for(let spec=0;spec<3;spec++){
  for(const keys of [...links.map(([a,b])=>[a,b,"heavy"]),...builds.map(b=>b.keys),...paths.map(p=>p.keys)]){
    const fighter=develop({...basicConfig(f),spec},keys);
    compile(fighter);
    for(let n=0;n<8;n++){
      const pair=[fighter,presets[(i+n+1)%6]];
      const m=simulate(pair,n,true,undefined,n);
      for(const e of m.events)if(e.type==="synergy")seen.add(e.name);
      assert(m.hp.every(v=>v>=0&&v<=1500));
      assert.deepEqual(m.hp,simulate(pair,n,false,undefined,n).hp);
      count++;
    }
  }
 }
}
console.log(count,seen);
assert.equal(seen.size,links.length);
