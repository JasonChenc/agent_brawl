import assert from "node:assert/strict";
import {arenas} from "./maps";
import {partnerPosition} from "./partnerPosition";

arenas.forEach(({zoom},map)=>{
  for(const i of [0,1]) for(const owner of [30,60,110,240,540,850,985,1050])
    for(const rival of [60,140,300,540,920,1020]) {
      const at=(t:number)=>partnerPosition(map,i,zoom,t,owner,280,rival);
      const end=at(45);
      assert(end.x>=40*zoom && end.x<=1080-40*zoom);
      for(const x of [owner,rival]) assert(Math.abs(end.x-x)>=101*zoom);
      assert(Math.abs(end.x-partnerPosition(map,1-i,zoom,0,rival,280,owner).x)>=81*zoom);
      for(let t=1;t<=45;t++) assert(at(t).y>=at(t-1).y);
      assert.deepEqual(at(24),end);
    }
});
