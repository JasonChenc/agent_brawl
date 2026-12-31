import assert from "node:assert/strict";
import { simulate, museConfigs, presets } from "./engine";

// A ranged starter with overlapping area threats. No player data or art required.
const starter = {
  ...presets[3], basicMode:"cast", guardStyle:"agile", points:[15,15,15,15,10,10],
  supports:[["reach"],["trap"],["focus"]],
  skills:presets[3].skills.map((s,j)=>({...s,range:0,power:[2,3,8][j],
    delivery:["fan","mine","rain"][j], effect:["bleed","drain","finish"][j]})),
  rules:[{when:"incoming",action:"dodge"},
    ...["W","Q","R","attack"].map(action=>({when:"always",action})),
    {when:"near",action:"retreat"}],
};
const offense={...starter,points:[35,25,0,20,0,0]};
const poison={...offense,skills:offense.skills.map((s,j)=>j?s:{...s,effect:"poison"})};
const rounds=Number(process.argv[2]??18);
function campaign(builds:typeof starter[]){
  const clears=builds.map(()=>0);
  let firstWins=0;
  for(let j=0;j<rounds;j++){
    const done=new Set<number>();
    builds.forEach((player,k)=>{
      museConfigs.forEach((bot,l)=>{
        if(done.has(l))return;
        const side=j%2, seed=Math.imul(j*44+k*11+l+1039,22695477)>>>0;
        const pair=side?[bot,player]:[player,bot];
        const map=(j+k+l)%9;
        const m=simulate(pair,seed,false,undefined,map);
        if(!j && !k)assert.equal(m.winner,simulate(pair,seed,true,undefined,map).winner);
        if(m.winner===side)done.add(l);
      });
      if(!k)firstWins+=done.size;
      if(done.size===museConfigs.length)clears[k]++;
    });
  }
  return {firstWins,clears};
}
const fixed=campaign([starter,starter,starter,starter]);
const tuned=campaign([starter,offense,poison,{...poison,supports:[[],[],[]]}]);
console.log({rounds,fixed,tuned});
assert.equal(fixed.firstWins,tuned.firstWins);
assert(fixed.firstWins<rounds*museConfigs.length*.7);
assert(tuned.clears[2]>fixed.clears[2]);
assert(tuned.clears[3]>=rounds*.5);
