import {readFileSync,writeFileSync,unlinkSync} from "node:fs";
import {tsImport} from "tsx/esm/api";
const read=f=>readFileSync(f,"utf8");
const tmp="./.map-audit-"+process.pid;
const files=[];
function save(name,data){const path=tmp+name+".ts";writeFileSync(path,data,{flag:"wx"});files.push(path);return path}
try{
save("Map",read("maps.ts").replace("330, 175","330, 215").replace("750, 345","750, 305"));
const source=read("engine.ts");
for(const [name,body] of Object.entries({base:source,empty:source.replace("const walls = obstacles(map)","const walls = []"),noSeek:source.replace("if (walls.length && t < 1350","if (false && t < 1350"),shift:source.replaceAll('"./maps"','"'+tmp+'Map"')})){
const {presets,simulate}=await tsImport(save(name,body),import.meta.url);
for(const map of name==="shift"?[2]:[1,2]){
let stall=0,fixed=0,peak=0,n=0;const win=presets.map(()=>0);
for(let a=0;a<6;a++)for(let b=0;b<6;b++)if(a!==b)for(let k=1;k<=40;k++){
const m=simulate([presets[a],presets[b]],k+Math.min(a,b)*10000+Math.max(a,b)*1000,true,undefined,map);n++;
const pts=m.winner<0?.5:1-m.winner;win[a]+=pts;win[b]+=1-pts;
let prev=0,gap=0,last=0,still=0;
for(const e of m.events)if(e.type==="hit"){if(prev)gap=Math.max(gap,e.t-prev);prev=e.t}
for(const [t,f] of m.frames.entries()){
if(f.some(([x,y],i)=>Math.hypot(x-m.frames[last][i][0],y-m.frames[last][i][1])>6))last=t;
still=Math.max(still,t-last)
}
peak=Math.max(peak,gap);if(gap>=150)stall++;if(still>=150)fixed++;
}
console.log(name,map,{n,stall,fixed,peak:peak/30,win:win.map(x=>+(300*x/n).toFixed(1))});
}
}
}finally{for(const f of files)unlinkSync(f)}

