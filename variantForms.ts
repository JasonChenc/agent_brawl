import {originalForms,slotForms} from "./engine";
// V1 ordering is part of the stored art format. Keep stable for replays.
const choices=[
  ["thrust","combo","blast","fan","burst","pulse","bolt"],
  ["returner","mine","beam","homing","pulse","spin","link","counter","fan","blast"],
  ["wall","ring","blast","rain","sweep","field","cross","swap","fan","beam","pulse"]
];
// Keep the attack IDs with the atlas so future tuning cannot reorder its rows.
const related:Record<string,string[]>={
  dash:["bolt","combo","thrust","returner","spin","pulse","sweep"],
  bolt:["burst","fan","blast"],
  thrust:["combo","bolt","burst"],
  combo:["thrust","pulse","fan"],
  burst:["fan","blast","bolt","homing"],
  fan:["burst","returner","homing","bolt","blast","beam"],
  blast:["mine","pulse","homing","field","ring","bolt","fan"],
  pulse:["spin","ring","counter","blast","fan","field","combo"],
  beam:["sweep","link","thrust","burst","homing","fan"],
  returner:["homing","burst","spin","fan","sweep"],
  homing:["returner","burst","mine","fan","blast"],
  mine:["blast","counter","pulse"],
  spin:["pulse","returner","counter"],
  counter:["pulse","mine","spin"],
  link:["beam","homing","counter"],
  wall:["sweep","field","fan"],
  cross:["blast","beam","ring"],
  rain:["field","blast","burst"],
  field:["rain","ring","blast"],
  ring:["pulse","field","blast"],
  swap:["homing","returner","pulse"],
  sweep:["beam","wall","fan"]
};
export function planVariants(skills:any[]){
  return skills.flatMap(({delivery:k},i)=>{
    const options=[...new Set([...(related[k]??[]),...slotForms[i]])];
    return options.filter(v=>v!==k&&v!=="dash"&&slotForms[i].includes(v)).slice(0,3);
  });
}
export function formsFor(f:any,i:number){
  const originals=originalForms(f);
  const source=originals[i];
  if(f.variantPlan?.length===9)return [source,...f.variantPlan.slice(i*3,i*3+3)];
  if(!f.variantArt){
    const plan=planVariants(originals.map(delivery=>({delivery})));
    return [source,...plan.slice(i*3,i*3+3)];
  }
  const order=choices[i];
  const start=Math.max(0,order.indexOf(source)+1);
  return [source,...order.slice(start).concat(order.slice(0,start)).filter(k=>k!==source).slice(0,3)];
}
export function variantIndex(f:any,i:number){
  if(!f.variantArt || i>=3)return -1;
  const n=formsFor(f,i).indexOf(f.skills[i].delivery);
  return n>0?i*3+n-1:-1;
}
export function supportedForms(f:any,forms:string[]){
  return forms.length===3&&forms.every((k,i)=>formsFor(f,i).includes(k));
}
