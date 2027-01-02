import {compatible,extrasFor,isSelf} from "./selfSkills";
// Shared mastery slots: posture, cooldowns and protection.
export const specs = [
 ["震地","第三招额外积累 1 格架势"],
 ["回响","技能命中缩短其他技能冷却 约 0.23 秒"],
 ["法衣","每 4 秒技能命中获得 22 护盾"],
];
export const builds = [
 {id:"break",name:"破防",keys:["slow","heavy","finish"],spec:0},
 {id:"attrition",name:"消耗",keys:["poison","root","burn"],spec:1},
 {id:"sustain",name:"续航",keys:["bleed","drain","finish"],spec:2},
];
export const links=[
 ["slow","heavy","冰裂","额外积累 1 格架势"],
 ["burn","push","引燃","结算剩余灼烧伤害"],
 ["bleed","finish","猎杀","本击伤害提高 15%"],
 ["mark","pierce","穿甲","破甲持续时间翻倍"],
 ["poison","root","毒缚","中毒延长 1 秒"],
 ["shield","drain","回流","护盾存在时额外回复 12 生命"]
];
export const selfLinks=[
 ["comfort","heavy","振威","额外积累 1 格架势"],
 ["quickStep","pierce","疾破","破甲持续时间翻倍"],
 ["veil","drain","护脉","额外回复 12 生命"],
 ["ease","finish","脱困反击","本击伤害提高 15%"],
];
export function linksFor(skills:{delivery:string}[]){
 const attacks=skills.filter(s=>!isSelf(s.delivery)).length;
 return [...(attacks>=2?links:[]),...selfLinks.filter(([key])=>
   skills.some(s=>isSelf(s.delivery)&&compatible(s.delivery,key)))];
}
export function buildsFor(skills:{delivery:string}[]){
 if(!skills.some(s=>isSelf(s.delivery)))return builds;
 return selfLinks.filter(([key])=>skills.some(s=>isSelf(s.delivery)&&compatible(s.delivery,key)))
   .map(([key,hit,name])=>{
     const primer=skills.findIndex(s=>isSelf(s.delivery)&&compatible(s.delivery,key));
     const keys=skills.map(({delivery},i)=>i===primer?key:isSelf(delivery)
       ?extrasFor(delivery).find(k=>k!==key)!
       :hit);
     return {id:"self-"+key,name,keys};
   });
}
