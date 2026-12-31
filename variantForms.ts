import {optionsFor} from "./supports";

export function variantIndex(f:any,i:number){
  if(!f.evolutionArt || i<0 || i>=3)return -1;
  const n=optionsFor(f.skills[i].delivery).indexOf(f.supports?.[i]?.[0]);
  return n<0?-1:i*3+n;
}
