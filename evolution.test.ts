import assert from "node:assert/strict";
import {compile,develop,presets,simulate,slotForms} from "./engine";
import {optionsFor,validSupports,volleyTargets} from "./supports";
import {variantIndex} from "./variantForms";
import {variantPrompt} from "./atlasProvider";

let checked=0;
for(const kind of new Set(slotForms.flat())){
  const slot=slotForms.findIndex(forms=>forms.includes(kind));
  const base=structuredClone(presets[0]);
  base.skills[slot].delivery=kind;
  if(kind==="purify")base.rules=[{when:"always",action:"Q"},{when:"always",action:"W"}];
  const options=optionsFor(kind);
  assert.equal(new Set(options).size,3);
  const f={...develop(base),variantArt:true,evolutionArt:true};
  const prompt=variantPrompt(f);
  assert.equal(variantIndex(f,slot),-1);
  assert(!validSupports(f,f.skills.map((_,i)=>i===slot?options.slice(0,2):[])));
  for(const [index,key] of options.entries()){
    const config={...f,supports:f.skills.map((_,i)=>i===slot?[key]:[])};
    assert.equal(variantIndex(config,slot),slot*3+index);
    assert(prompt.includes("["+kind+" + "+key+"]"));
    assert.equal(compile(config).skills[slot].delivery,kind);
    const match=simulate([config,presets[1]],42);
    const casts=match.events.filter(e=>e.type==="cast"&&e.i===0&&e.j===slot);
    assert(casts.length>0,kind);
    assert(casts.every(e=>e.kind===kind && e.end>e.t),key);
    checked++;
  }
}
assert.equal(checked,144);
const split=volleyTargets(0,0,200,0);
assert.deepEqual(split[1],{x:200,y:0});
assert.equal(split[0].y,-split[2].y);
console.log("Verified all",checked,"evolution routes");
