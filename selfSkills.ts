export const selfForms = {
  sanctuary: ["免伤", "短暂免疫直接伤害"],
  mirror: ["反射", "按实际直击损失反伤，持续 3 秒，每击最多 45"],
  precision: ["会心强化", "提高暴击率，持续 3 秒"],
  evade: ["撤步", "向后位移，不能穿越边界"],
  stealth: ["隐匿", "阻止新锁定，现身攻击伤害提高 50%"],
  sacrifice: ["献祭", "消耗 75 生命，提高直击伤害，持续 3 秒"],
  berserk: ["狂暴", "提高普攻速度，生命低于 30% 时增幅翻倍，持续 3 秒"],
  store: ["蓄能", "蓄能 1 秒后强化下一次直击，持续至第 5 秒"],
  morph: ["变身", "变身 3 秒，同时强化直击伤害与移速"],
  lifeline: ["濒死保命", "3 秒内抵挡一次致死伤害并恢复生命，每局一次"],

  mend: ["治疗", "立即回复生命"],
  barrier: ["主动护盾", "吸收伤害，持续 3 秒"],
  fortify: ["铁壁", "减少直击伤害，持续 3 秒"],
  rally: ["战吼", "提高直击伤害，持续 3 秒"],
  frenzy: ["狂热", "提高普攻速度，持续 3 秒"],
  purify: ["主动净化", "解除可净化异常并回复生命"],
  sprint: ["疾行", "提高移速，持续 3 秒"],
  imbue: ["武器附魔", "强化接下来三次普攻的伤害，持续 5 秒"],
};
// Percentage points calibrated against matched three-attack builds in selfBalance.ts.
const outputPoints: Record<keyof typeof selfForms,number> = {
  barrier:1, mirror:2, fortify:5, mend:5, imbue:5,
  evade:19, sprint:25, lifeline:19, stealth:15, frenzy:15, precision:15, berserk:15,
  sanctuary:10, sacrifice:10, store:10, morph:10, rally:10, purify:10,
};
export function outputBudget(skills:{delivery:string}[],contact:boolean){
  const self=skills.filter(s=>isSelf(s.delivery));
  const points=self.reduce((sum,s)=>sum+outputPoints[s.delivery as keyof typeof selfForms],0);
  // Two remaining attacks already share the benefit. Contact basics lose uptime while closing.
  const skillBonus=Math.max(0,points-(self.length===1?3:0));
  return {skillBonus,basicBonus:skillBonus+(contact?3*self.length:0)};
}
// Only rewrite explicit template choices. Saved player rules remain authoritative.
export function tacticSequence(skills:{delivery:string}[],sequence:string){
  const timing:Partial<Record<keyof typeof selfForms,string>>={
    mend:"wounded", purify:"afflicted", stealth:"near", imbue:"engaged",
    frenzy:"engaged", berserk:"engaged", precision:"engaged", lifeline:"weak",
    sanctuary:"incoming", barrier:"incoming", mirror:"engaged", fortify:"incoming",
    morph:"engaged", rally:"engaged", sacrifice:"engaged", evade:"near", sprint:"far",
  };
  const seen=new Set<string>();
  return sequence.split(" ").flatMap(token=>{
    const action=token.split(":").pop()!;
    const delivery=skills["QWR".indexOf(action)]?.delivery;
    if(!isSelf(delivery))return [token];
    if(seen.has(action))return [];
    seen.add(action);
    return [timing[delivery]?timing[delivery]+":"+action:action];
  }).join(" ");
}
export const selfKeys = Object.keys(selfForms);
export const isSelf = (k: string) => Object.hasOwn(selfForms, k);
export const selfEffects = {
  quickStep: ["轻步", "施放后移速提高 10%，持续 1 秒"],
  comfort: ["抚慰", "施放后回复 15 生命"],
  veil: ["薄盾", "施放后获得 15 点护盾，持续 1 秒"],
  ease: ["松绑", "施放时移除减速"],
};
export const selfChoices = {
  sanctuary: ["swiftCast", "deepCast", "safeCast"],
  mirror: ["swiftCast", "deepCast", "safeCast"],
  precision: ["swiftCast", "deepCast", "safeCast"],
  evade: ["swiftCast", "deepCast", "safeCast"],
  stealth: ["swiftCast", "deepCast", "safeCast"],
  sacrifice: ["swiftCast", "deepCast", "safeCast"],
  berserk: ["swiftCast", "deepCast", "safeCast"],
  store: ["swiftCast", "deepCast", "safeCast"],
  morph: ["swiftCast", "deepCast", "safeCast"],
  lifeline: ["safeLife", "longLife", "deepLife"],

  mend: ["renew", "rescue", "overflow"],
  barrier: ["thick", "lasting", "escape"],
  fortify: ["brace", "endure", "parry"],
  rally: ["chargedHit", "morale", "streak"],
  frenzy: ["flurry", "rapid", "stride"],
  purify: ["relieve", "wash", "liberty"],
  sprint: ["burstRun", "jog", "freeRun"],
  imbue: ["singleRune", "manyRunes", "leechRune"],
};
export const selfSupports = {
  swiftCast: ["轻装", "冷却减少 15%，强度或时长降低 20%"],
  deepCast: ["强化施放", "强度或时长提高 25%，冷却增加 25%"],
  safeCast: ["护身", "额外获得 20 点短盾，冷却增加 10%"],
  safeLife: ["护心", "触发时额外获得 30 点短盾"],
  longLife: ["延长庇护", "保命窗口延长至 5 秒，回复减少 20%"],
  deepLife: ["绝境重生", "保命窗口缩短至 1.5 秒，回复提高 50%"],

  renew: ["持续恢复", "分四次恢复，治疗量提高 20%"],
  rescue: ["绝境急救", "低于 30% 生命时多恢复 40%，否则少恢复 20%"],
  overflow: ["溢出护盾", "治疗减少 15%，溢出部分转为短盾"],
  thick: ["厚盾", "盾量提高 35%，持续 1.5 秒"],
  lasting: ["长效护盾", "盾量降低 15%，持续 5 秒"],
  escape: ["碎盾疾行", "盾量降低 10%，被击碎后加速 2 秒"],
  brace: ["短时坚守", "减伤提高 50%，持续 1.5 秒"],
  endure: ["持久坚守", "减伤降低 25%，持续 5 秒"],
  parry: ["单次抵御", "减伤翻倍，仅抵御下一次直击"],
  chargedHit: ["孤注一掷", "增幅翻倍，仅强化下一次直击"],
  morale: ["持久战意", "增幅降低 25%，持续 5 秒"],
  streak: ["连战", "初始增幅减半，连续命中逐步增强，间隔超过 1 秒重置"],
  flurry: ["极速爆发", "增幅翻倍，持续 1.5 秒"],
  rapid: ["三连加速", "增幅提高 50%，最多三次普攻，持续 5 秒"],
  stride: ["灵动步伐", "增幅降低 25%，同时移速提高 15%"],
  relieve: ["舒缓", "每清除一种异常回复 12 生命"],
  wash: ["二次净化", "1 秒后再次净化"],
  liberty: ["脱困", "净化后移速提高 20%，持续 2 秒"],
  burstRun: ["飞奔", "增幅提高 50%，持续 1.5 秒"],
  jog: ["长跑", "增幅降低 25%，持续 5 秒"],
  freeRun: ["挣脱", "解除定身和减速，增幅降低 20%"],
  singleRune: ["凝聚附魔", "增幅翻倍，仅强化一次普攻"],
  manyRunes: ["持久附魔", "增幅降低 25%，强化五次普攻"],
  leechRune: ["汲取附魔", "增幅减半，每次强化普攻命中回复 8 生命"],
};
export function extrasFor(kind: string) {
  return Object.keys(selfEffects).filter(
    (k) =>
      !(
        (k === "comfort" && kind === "mend") ||
        (k === "veil" && kind === "barrier") ||
        (k === "ease" && kind === "purify") ||
        (k === "quickStep" && kind === "sprint")
      ),
  );
}
export function compatible(kind: string, key: string) {
  return isSelf(kind)
    ? extrasFor(kind).includes(key)
    : !Object.hasOwn(selfEffects, key);
}
export function magnitude(kind: string, j: number) {
  return {
    sanctuary: [12, 17, 23],
    mirror: [25, 35, 50],
    precision: [28, 36, 46],
    evade: [110, 155, 205],
    stealth: [30, 42, 60],
    sacrifice: [55, 68, 82],
    berserk: [34, 45, 58],
    store: [65, 85, 110],
    morph: [20, 26, 34],
    lifeline: [95, 130, 175],
    mend: [60, 88, 126],
    barrier: [56, 83, 118],
    fortify: [22, 29, 36],
    rally: [24, 30, 38],
    frenzy: [40, 52, 65],
    sprint: [28, 38, 48],
    imbue: [52, 67, 85],
    purify: [42, 65, 94],
  }[kind][j];
}
