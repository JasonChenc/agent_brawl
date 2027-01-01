import assert from "node:assert/strict";
import {soundProfile,combatCue} from "./sound";
import {sounds} from "./soundBank";
import {readFileSync} from "node:fs";
for (const [weaponName,expected] of Object.entries({
  寒汐刃:"knife",赤阳飞轮:"disc",星霜杖:"ice",空手:"fist",长枪:"pole",弩:"bow",手枪:"cannon",战锤:"hammer"
})) {
  const p=soundProfile({weaponName,weapon:weaponName==="寒汐刃"?5:0,skills:[{name:"焰击"}]});
  assert.equal(combatCue({type:"cast",j:3},p),expected);
  assert.equal(combatCue({type:"bullet",j:0},p),"fire");
  assert.equal(combatCue({type:"hit",j:3,blocked:true},p),null);
  assert.ok(sounds[expected]);
}
const wav=readFileSync("public/sfx/combat.wav");
for(const clips of Object.values(sounds)) for(const [start,len] of clips){
  assert.ok(44+2*(start+len)<=wav.length);
  assert.ok(wav.subarray(44+start*2,44+(start+len)*2).some(Boolean));
}
import {museConfigs,simulate} from "./engine";
for(const [i,c] of museConfigs.entries()){
  const p=soundProfile(c);
  assert.ok(p.voice);
  for(const move of p.voice.moves){
    const [release,hit]=move.split(" ");
    for(const k of [release,hit+"Hit",hit+"Crit"]) assert.ok(sounds[k],k);
  }
  if(p.voice.finish) assert.ok(sounds[p.voice.finish]);
  const m=simulate([c,museConfigs[(i+2)%museConfigs.length]],758,true);
  const slots=new Set();
  for(const e of m.events){
    if(e.i!==0)continue;
    const key=combatCue(e,p);
    if(key)assert.ok(sounds[key],key);
    if(e.type==="cast"){
      slots.add(e.j);
      if(e.kind==="burst")assert.equal(key,null);
      else assert.ok(key);
    }
    if(e.type==="hit" && e.blocked)assert.equal(key,null);
  }
  assert.equal(slots.size,4);
}

for(const [name,key] of Object.entries({长枪:"pole",战锤:"hammer",飞轮:"disc",拳套:"fist"})){
  const p=soundProfile({weaponName:name,skills:[{name:"冰刃"},{name:"焰击"}]});
  assert.equal(combatCue({type:"hit",j:3},p),key+"Hit");
  assert.equal(combatCue({type:"hit",j:0},p),"iceHit");
  assert.equal(combatCue({type:"hit",j:1},p),"fireHit");
  assert.equal(combatCue({type:"interrupt",broken:true},p),null);
  for(const type of ["armor","interrupt"])assert.equal(combatCue({type},p),type);
}

import { climates, habitats, visitors } from "./ambience";
import { encounters, seasons, weatherPool } from "./world";
import { arenas } from "./maps";
assert.equal(habitats.length, arenas.length);
for (const map of arenas.keys()) {
  for (const season of seasons.keys()) {
    for (const weather of weatherPool(map,season)) assert.ok(climates[weather],weather);
  }
}
for (const event of encounters) assert.ok(visitors[event],event);
