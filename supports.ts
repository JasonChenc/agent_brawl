import {selfChoices,selfSupports} from "./selfSkills";
export const supportNames={
  ...selfSupports,
  echo:["残影追击","间隔 0.2 秒追加一击，总伤害 +15%，分段结算"],
  triple:["连续突刺","连刺三次，总伤害 +20%，分段结算"],
  tip:["极限距离","出手距离达到射程 75% 时伤害 +25%，否则 −10%"],
  quake:["冲击扩散","末段落点追加震荡，总伤害 +15%，分段结算"],
  drift:["移动领域","领域缓慢向前移动，半径 +10%，伤害 −6%"],
  widen:["渐扩领域","半径逐段扩大，最终 +60%，首段 −15%"],
  pull:["强力牵引","牵引距离上限增加 60，冷却 +10%"],
  retrace:["折返投射","沿原路折返，去回各结算 60% 伤害"],
  fork:["分叉射线","两侧增加分支，同一目标只结算一次，伤害 −10%"],
  sweepRay:["横向扫射","扫过五个方向，总伤害 +35%，分段结算"],
  volley:["中途分裂","飞至半程分出两枚侧弹，最多命中一次，伤害 −12%"],
  velocity:["高速投射","飞行速度 +50%，伤害 −6%"],
  tempo:["迅疾出手","判定时间缩短约 25%，伤害 −8%"],
  focus:["精准打击","命中范围 −20%，伤害 +15%"],
  guard:["延长架势","反击窗口延长 0.2 秒，冷却 +10%"],
  trap:["快速布设","提前 0.2 秒布好，伤害 −8%"],
  track:["灵巧追踪","转向速度 +50%，伤害 −8%"],
  area:["扩大范围","命中范围 +30%，冷却 +10%"],
  reach:["延伸攻击","攻击距离 +20%，伤害 −8%"],
  power:["强力一击","伤害 +20%，冷却 +25%"]
};
const choices:Record<string,string[]>={
  ...selfChoices,
  slash:["reach","echo","power"], cleave:["reach","quake","echo"],
  charge:["area","quake","tempo"], pass:["echo","area","reach"],
  leap:["quake","reach","tip"], blink:["echo","area","power"],
  retreat:["echo","reach","area"], lob:["area","tempo","echo"],
  snipe:["tip","reach","tempo"], wave:["area","tempo","reach"],
  hook:["pull","tempo","reach"], clone:["echo","reach","tempo"],
  delay:["echo","power","area"], summon:["echo","tempo","area"],
  bolt:["volley","velocity","retrace"], dash:["reach","area","power"],
  combo:["tempo","reach","power"], thrust:["triple","reach","tip"],
  spin:["area","tempo","power"], pulse:["area","tempo","power"],
  blast:["area","echo","focus"], beam:["sweepRay","power","fork"],
  fan:["area","reach","focus"], burst:["tempo","area","focus"],
  returner:["area","tempo","reach"], homing:["track","area","focus"],
  sweep:["area","tempo","reach"], wall:["area","tempo","reach"],
  cross:["area","tempo","focus"], rain:["area","tempo","focus"],
  field:["widen","tempo","drift"], ring:["area","tempo","power"],
  mine:["area","trap","focus"], link:["reach","tempo","power"],
  counter:["guard","reach","power"], swap:["reach","tempo","area"]
};
export function optionsFor(kind:string):string[]{
  return Object.hasOwn(choices,kind)?choices[kind]:[];
}
export const supportSchema={type:"array",minItems:3,maxItems:3,items:{type:"array",uniqueItems:true,maxItems:1,items:{enum:Object.keys(supportNames)}}};
export function validSupports(f,a){
  return Array.isArray(a)&&a.length===3&&a.every((row,i)=>Array.isArray(row)&&row.length<=1&&new Set(row).size===row.length&&row.every(k=>typeof k==="string"&&optionsFor(f.skills?.[i]?.delivery).includes(k)));
}
export function modifiers(keys:string[]=[]){
  const has=(k:string)=>keys.includes(k);
  const key=keys[0];
  const damage:Record<string,number>={
    echo:1.15,triple:1.2,quake:1.15,retrace:1.2,sweepRay:1.35,fork:.9,
    focus:1.15,tempo:.92,trap:.92,track:.92,volley:.88,velocity:.94,reach:.92,power:1.2,drift:.94
  };
  return {key,spread:has("volley"),speed:has("velocity")?1.5:has("tempo")?4/3:1,
    area:has("area")?1.3:has("focus")?.8:has("drift")?1.1:1,
    guard:has("guard"),trap:has("trap"),turn:has("track")?1.5:1,
    reach:has("reach")?1.2:1,damage:damage[key]??1,
    cooldown:has("swiftCast")?.85:has("safeCast")?1.1:has("deepCast")||has("power")?1.25:has("area")||has("guard")||has("pull")?1.1:1};
}
export function volleyTargets(x:number,y:number,tx:number,ty:number){
  const dx=tx-x,dy=ty-y;
  return [-.5,0,.5].map(a=>({x:x+dx-dy*Math.tan(a)/2,y:y+dy+dx*Math.tan(a)/2}));
}
