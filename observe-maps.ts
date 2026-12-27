import {simulate,presets} from "./engine";
import {arenas} from "./maps";
const pct=(a,b)=>+(100*a/b).toFixed(1)
console.log(presets.map(p=>[p.name,p.weapon]))
for(const map of [0,1,2]){
const win=presets.map(()=>0),matrix=presets.map(()=>presets.map(()=>0)),dur=[],gaps=[],box=[],first=[];
let n=0,draw=0,seek=0,hidden=0,peek=0,blocks=0,ever=0,instant=0,stuck=0,overlap=0,quick=0,basics=0,hits=0,p1=0,largest=0,example=[],short=0,repeat=0
for(let a=0;a<6;a++)for(let b=0;b<6;b++)if(a!==b)for(let k=1;k<=120;k++){
const seed=k+Math.min(a,b)*10000+Math.max(a,b)*1000;
const m=simulate([presets[a],presets[b]],seed,true,undefined,map);n++;
const pts=m.winner<0?.5:1-m.winner;win[a]+=pts;win[b]+=1-pts;matrix[a][b]+=pts;matrix[b][a]+=1-pts;p1+=pts;
draw+=+(m.winner<0);dur.push(m.t);
const h=m.events.filter(e=>e.type==="hit");hits+=h.length;basics+=h.filter(e=>e.j===3).length;
first.push(h[0]?.t??m.t);
let gap=0,at=0;for(let j=1;j<h.length;j++)if(h[j].t-h[j-1].t>gap){gap=h[j].t-h[j-1].t;at=h[j-1].t}gaps.push(gap);
if(gap>largest){largest=gap;example=[a,b,seed,at,at+gap]}
if(gap>=150)stuck++;
if(m.frames.some(([p,q])=>Math.hypot(p[0]-q[0],(p[1]-q[1])*.72)<94))overlap++;
const c=m.events.filter(e=>e.type==="cover");
blocks+=c.length;ever+=+(c.length>0);
const breakAt=c.find(e=>e.hp===0)?.t;
if(breakAt){box.push(breakAt);instant+=+(breakAt<=60)}
seek+=m.events.filter(e=>e.type==="seekCover").length;
for(const e of m.events){
if(e.type==="shelter"){hidden++;if(h.some(v=>v.i!==e.i&&v.t>=e.t&&v.t<e.t+12))short++}
if(e.type==="peek"){peek++;if(h.some(v=>v.i===e.i&&v.t>=e.t&&v.t<=e.t+30))quick++}
}
}
const quant=(xs,q=.5)=>xs.length?+(xs.sort((a,b)=>a-b)[Math.floor(q*xs.length)]/30).toFixed(2):null;
console.log(JSON.stringify({map,n,win:win.map(x=>pct(x,n/3)),matrix:matrix.map(r=>r.map(v=>pct(v,240))),draw,p1:pct(p1,n),duration:quant(dur),first:quant(first),gap95:quant(gaps,.95),largest:largest/30,example,stuck,overlap,seek,hidden,short,peek,quick,blocks,ever,box:box.length,breakTime:quant(box),instant,basic:pct(basics,hits)}))
}
