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
// Repeated entries are weights. Special habitats keep their own climate.
export function weatherPool(id: number, season: number): string[] {
  const signature = ["花雨","流萤","落叶","飘雪"][season];
  if (id === 6) return [["浮游微光","蓝潮"],["暖流","浮游微光"],["蓝潮","暖流"],["冰晶流","蓝潮"]][season];
  if (id === 7) return [["星尘","流星雨"],["日冕","星尘"],["流星雨"],["极光带"]][season];
  if (id === 1) return season === 3 ? ["飞雪","飘雪"] : ["极光","极光","极光","极光带"];
  if (id === 2 || id === 8) return [
    [["暖风","大风","雷雨"],["热浪","热浪","雷雨"],["金风","大风","大雾"],["冷雾","冷雾","大风"]],
    [["暖风","晴天","大风"],["热浪","热浪","雷雨"],["金风","大风","阴天"],["冷雾","大风","飞雪"]],
  ][id === 2 ? 0 : 1][season];
  if (season === 3) return ["飘雪","飞雪","飘雪","飞雪","冷雾","大风"];
  const rain = ["细雨","阵雨","秋雨"][season];
  const favored = id === 11 ? "雷雨" : [0,10,13].includes(id) ? "大雾" :
    [3,4,12].includes(id) ? "大风" : signature;
  return [signature,signature,signature,rain,rain,"雷雨","雷雨",favored,id === 11 ? "阴天" : "晴天","阴天","大风","大雾"];
}

function sample(seed: number, salt: number) {
  // Mix the full seed separately from combat and from the other visual roll.
  let x = (seed ^ salt) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
}
export function weatherFor(id: number, season: number, seed: number) {
  const pool = weatherPool(id,season);
  return pool[Math.floor(sample(seed, 0x587fa6) * pool.length)];
}

export const encounters = ["金鲤游天","月蝶成群","星愿划空"];
export const firstEncounter = 29;
export const secretCount = firstEncounter + encounters.length;
export function encounterFor(seed: number): string | undefined {
  const roll = Math.floor(sample(seed, 0x2be49c) * 100);
  return encounters[roll];
}

export function equippedPet(f:any){
  const id=f.pet??-1;
  return id<basePets.length || hasPartner(f,id) ? id : -1;
}
