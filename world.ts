export const seasons = ["春日", "盛夏", "金秋", "寒冬"];
import {muses} from "./muses";
export const basePets = [
  { name: "蜜糖猫", days: 0 },
  { name: "青芽兔", days: 1 },
  { name: "枫尾狐", days: 3 },
  { name: "星灯灵", days: 7 },
];
export const pets=[...basePets,...muses.map(m=>({name:m.name,days:Infinity}))];
export function hasPartner(f:any,id:number){
 const m=muses[id-basePets.length];
 return m ? !!(f.museWins?.includes(m.id)) :
   !!basePets[id] && (f.frameDays??f.career?.stats?.days??0)>=basePets[id].days;
}
export function seasonAt(ms: number) {
  const weeks = Math.floor((ms - Date.UTC(2026, 11, 28)) / (7 * 86400000));
  return ((weeks % 4) + 4) % 4;
}
export function weatherFor(id: number, season: number, seed: number) {
  if (id === 6) return ["浮游微光", "暖流", "蓝潮", "冰晶流"][season];
  if (id === 7) return ["星尘", "日冕", "流星雨", "极光带"][season];
  if (id === 2 || id === 8) return ["暖风", "热浪", "金风", "冷雾"][season];
  if (id === 1) return season === 3 ? "飞雪" : "极光";
  return (
    seed % 3 === 0
      ? ["细雨", "阵雨", "秋雨", "飞雪"]
      : ["花雨", "流萤", "落叶", "飘雪"]
  )[season];
}

export function equippedPet(f:any){
  const id=f.pet??-1;
  return id<basePets.length || hasPartner(f,id) ? id : -1;
}
