import {simulate,museConfigs as a,presets,tuning} from "./engine";
const seeds=Number(process.argv[2]??1);
let ticks=0,total=0,worst=0,player=0,pg=0;
const wins=a.map(()=>0),games=a.map(()=>0);
for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
 let w=0;
 for(let map=0;map<9;map++)for(let n=0;n<seeds;n++)for(let side=0;side<2;side++){
 const m=simulate(side?[a[j],a[i]]:[a[i],a[j]],(map*101+n+1)*7919,false,undefined,map);
 const score=m.winner<0?.5:+(m.winner===side); w+=score;
 wins[i]+=score;wins[j]+=1-score;games[i]++;games[j]++;total++;ticks+=m.t;
 }
 if(Math.abs(w/(18*seeds)-.5)>.28)console.log(i,j,w/(18*seeds));
 worst=Math.max(worst,Math.abs(w/(18*seeds)-.5));
}
for(const f of a)for(const p of presets)for(let k=0;k<Math.min(seeds*2,18);k++){
 const m=simulate(k%2?[p,f]:[f,p],7919*(k+1),false,undefined,k%9);pg++;player+=+(m.winner===k%2)
}
console.log(JSON.stringify({total,seconds:ticks/total/30,worst:worst+.5,vsStarter:player/pg,rates:wins.map((w,i)=>Math.round(1000*w/games[i])/10),tuning}))