import {compatible,extrasFor,isSelf,selfKeys,selfForms,selfEffects,magnitude,outputBudget} from "./selfSkills";
import {selfCombat} from "./selfCombat";
import {bodyMoves,phases} from "./attacks";
import {modifiers,supportSchema,validSupports,volleyTargets} from "./supports";
import {museOf,museRoster,museProfiles} from "./muses";
import {links,selfLinks} from "./builds";
import { arenas, bounds } from "./maps";
export { bounds } from "./maps";
import { attacks, shapes, areas, inside, updateAttack } from "./attacks";
import Ajv from "ajv";
export const critical = {
  chanceBase: 5,
  damageBase: 130,
  damagePerPoint: 2,
  legacy: [10, 10],
} as const;
export const colors = [
  "#55ecff",
  "#ff6989",
  "#b193ff",
  "#ffbc55",
  "#77ef98",
  "#fc81ee",
];
export const sides = ["#50efff", "#ff6999"];
export const basicNames = [
  "长剑横斩",
  "法杖星弹",
  "战斧劈砍",
  "臂炮点射",
  "长弓射击",
  "短刃刺击",
];
export const baseDelivery = {
  ...Object.fromEntries(selfKeys.map(k=>[k,6])),
  bolt: 4,
  blast: 6,
  dash: 8,
  beam: 7,
  fan: 6,
  pulse: 5,
  ...Object.fromEntries(Object.entries(attacks).map(([key,v])=>[key,v.cost])),
  mine: 6, link: 8, counter: 7, swap: 9,
};
export const slotForms = [
  ["slash","cleave","thrust","combo","dash","pass","retreat","bolt","lob","fan","wave","pulse","blast","delay"],
  ["slash","cleave","thrust","spin","charge","dash","pass","leap","blink","retreat","lob","snipe","fan","beam","wave","pulse","blast","mine","hook","swap","counter","link","clone","delay","summon"],
  ["slash","cleave","thrust","combo","spin","charge","dash","pass","leap","blink","bolt","lob","snipe","fan","beam","wave","wall","pulse","blast","rain","field","hook","swap","counter","clone","delay","summon"]
].map(row=>[...row,...selfKeys]);
export const creationDelivery=Object.fromEntries([...new Set(slotForms.flat())].map(k=>[k,baseDelivery[k]]));
// Family describes player intent. Only selfKeys are excluded from attack slots.
const families={
  defense:["barrier","fortify","sanctuary","mirror","counter"],
  recovery:["mend","purify"],
  enhancement:["rally","frenzy","precision","sprint","imbue"],
  tactical:["evade","stealth","mine","field","summon","swap","hook","clone","wall","link"],
  special:["sacrifice","berserk","store","morph","lifeline"],
};
export const skillFamilies={
  attack:Object.keys(creationDelivery).filter(k=>!Object.values(families).flat().includes(k)),
  ...families,
};
export function originalForms(f:any){return f.skills.map(s=>s.delivery)}
export function validForms(forms:string[]){
  return Array.isArray(forms)&&forms.length===3&&forms.some(k=>!isSelf(k))&&forms.every((k,i)=>slotForms[i].includes(k));
}
// A basic attack describes how the player fights. Weapon IDs select art only.
export const basicModes = {
  close: {name:"贴身打击", reach:110, contact:true},
  reach: {name:"延伸打击", reach:170, contact:true},
  cast: {name:"中程投射", reach:260, contact:false},
  shot: {name:"远程发射", reach:350, contact:false},
} as const;
export type BasicMode = keyof typeof basicModes;
export function basicMode(f:{basicMode?:string}) {
  return basicModes[f.basicMode as BasicMode]??basicModes.cast;
}
export const meleeForms = {
  bolt: ["快斩", "快速斩击身前，适合衔接普攻"],
  blast: ["重劈", "举起武器下劈，命中时必须贴近目标"],
  dash: ["突进斩", "冲向敌人，再贴身挥击。被定身时无法冲刺"],
  beam: ["直刺", "向前刺出，距离较长，侧移可躲开"],
  fan: ["横扫", "横挥武器，覆盖前方半圆"],
  pulse: ["旋风斩", "原地转身，扫击身边一圈"],
};
export const extraEffects = {
  silence: "沉默 · 1 秒内无法释放技能",
  disarm: "缴械 · 1 秒内无法普攻",
  weaken: "虚弱打击 · 1 秒内造成的伤害降低 25%",
  root: "定身 · 0.6 秒内无法移动或闪避",
};
export const catalog = {
  attacks,
  // Appearance never enters the player's combat profile.
  basicPower: 1,
  basicTempo: 1,
  basicWindup: 6,
  basicRecovery: 9,
  basicModes,
  delivery: baseDelivery,
  effect: {
    quickStep:4,comfort:4,veil:4,ease:4,
    pierce:6,burn:7,bleed:7,poison:7,drain:6,shield:7,cleanse:4,
    silence: 6,
    disarm: 5,
    weaken: 5,
    root: 6,
    heavy: 7,
    push: 2,
    slow: 4,
    stun: 7,
    pull: 4,
    finish: 5,
    mark: 5,
  },

  skillReach: {
    dash: [260, 320, 380],
    pulse: [150, 190, 230],
    ranged: [350, 435, 520],
  },
  budget: [30, 35, 55],
  heads: ["fox", "oni", "wizard", "robot", "frog", "bunny"],
  weapons: ["blade", "staff", "axe", "cannon", "bow", "dagger"],
  colors,
  armor: ["plate", "robe", "jacket"],
  back: ["cape", "wings", "jet"],
  boots: ["steel", "runner", "rune"],
  visor: ["eyes", "lens", "mask"],
};
const obj = (properties: any, optional: any = {}) => ({
  type: "object",
  additionalProperties: false,
  properties: { ...properties, ...optional },
  required: Object.keys(properties),
});
const num = (maximum: number, minimum = 0) => ({
  type: "integer",
  minimum,
  maximum,
});
const arr = (items: any, maxItems: number, minItems = maxItems) => ({
  type: "array",
  items,
  maxItems,
  minItems,
});
const name = { type: "string", minLength: 1, maxLength: 24, pattern: "\\S" };

export const parts = [
  "back",
  "boots",
  "body",
  "hand",
  "face",
  "blink",
  "head",
  "weapon",
  "fx",
];
export const artLimits = { grids: [72,144,216,384], maxLayers: 40, maxCommands: 1500, maxColors: 64 };
const point = arr(num(383), 2);
const ink = { type: "string", pattern: "^#[0-9a-fA-F]{6}$", maxLength: 7 };
const command = (op: string, fields: any) =>
  obj({ op: { const: op }, color: ink, ...fields });
export const artSchema = obj({
  layers: arr(
    obj({
      part: { enum: parts },
      commands: arr(
        {
          oneOf: [
            command("pixel", { at: point }),
            command("rect", { at: point, size: arr(num(384, 1), 2) }),
            command("line", { from: point, to: point }),
            command("curve", { from: point, control: point, to: point, width: num(12,1) }),
            command("facet", { points: arr(point,16,3), shadow: ink, shine: ink, material: {enum:["metal","cloth","glass","hair"]} }),
            command("polygon", { points: arr(point, 16, 3) }),
            command("circle", { at: point, radius: num(96, 1) }),
          ],
        },
        artLimits.maxCommands,
        1,
      ),
    }, { grid: { enum: artLimits.grids } }),
    artLimits.maxLayers,
    1,
  ),
});
function checkArt(art: any) {
  const commands = art.layers.flatMap((l) => l.commands);
  if (
    commands.length > artLimits.maxCommands ||
    new Set(commands.flatMap(c => [c.color,c.shadow,c.shine].filter(Boolean).map(v=>v.toLowerCase()))).size > artLimits.maxColors
  )
    throw Error("外观最多 1500 条指令、64 色");
  let area = 0;
  for (const layer of art.layers) for (const c of layer.commands) {
    const side=layer.grid ?? 72;
    const [x, y] = c.at ?? [0, 0],
      r = c.radius ?? 0,
      [w, h] = c.size ?? [1, 1];
    if (x - r < 0 || y - r < 0 || x + w + r > side || y + h + r > side || r > side/4)
      throw Error("图形超出 "+side+"×"+side+" 画布");
    const pts =
      c.points ??
      (c.from
        ? (c.control ? [c.from,c.control,c.to] : [c.from,c.to])
        : [
            [x - r, y - r],
            [x + w + r - 1, y + h + r - 1],
          ]);
    const span = (i) =>
      Math.max(...pts.map((p) => p[i])) - Math.min(...pts.map((p) => p[i])) + 1;
    if (pts.some(([u,v])=>u>=side || v>=side)) throw Error("坐标超出图层");
    const pad = Math.floor((c.width ?? 1)/2);
    if (pad && pts.some(([u,v])=>Math.min(u,v)<pad || Math.max(u,v)+pad>=side)) throw Error("曲线超出图层");
    area += (span(0)+2*pad) * (span(1)+2*pad) * (72/side)**2;
  }
  if (area > 60000)
    throw Error("外观过密，请减少大面积覆盖（包围盒总面积上限 60000）");
}
export const guardStyles = {
  aggressive: ["激进", "优先输出，偶尔格挡重招"],
  balanced: ["均衡", "优先防大招，兼顾反击"],
  counter: ["防反", "更常举盾，挡住后主动近身反击"],
  agile: ["灵活", "优先闪避，闪避不可用时尝试格挡"],
};
const hexTint = {type:"string", pattern:"^#[0-9a-fA-F]{6}$", maxLength:7};
export function skillColor(skill: {tint?:string|number} | undefined, base:number) {
  return typeof skill?.tint === "string" ? skill.tint : colors[skill?.tint ?? base];
}
export const schema = obj(
  {
    name,
    bio: { type: "string", maxLength: 160 },
    head: num(5),
    weapon: num(5),
    color: num(5),
    points: { anyOf: [arr(num(60), 4), arr(num(80), 6)] },
    skills: arr(
      obj(
        {
          name,
          delivery: { enum: Object.keys(catalog.delivery) },
          effect: { enum: Object.keys(catalog.effect) },
          range: num(2),
          power: num(8, 1),
        },
        { tint: {anyOf:[num(5),hexTint]}, accent: hexTint },
      ),
      3,
    ),
    rules: arr(
      obj({
        when: { enum: ["always", "hurt", "weak", "incoming", "near", "far", "blocking", "strained", "afflicted","unshielded","unbuffed","wounded","engaged","poisoned", "bleeding", "broken"] },
        action: {
          enum: ["Q", "W", "R", "dodge", "retreat", "attack", "chase"],
        },
      }),
      12,
      0,
    ),
  },
  {
    spec:num(2),
    guardStyle: { enum: Object.keys(guardStyles) },
    art: artSchema,
    weaponTint: hexTint,
    calibration:arr(obj({frame:num(48)},{source:num(48),crop:arr(num(320),4),offset:arr(num(120,-120),2),scale:num(160,50),grip:arr(num(60,-60),2),angle:num(360,-360),weaponScale:num(180,40)}),49,1),
    supports:supportSchema,
    evolutionArt:{type:"boolean"},
    variantArt:{type:"boolean"},
    atlasProjectile:{type:"boolean"},
    atlasDash:num(7),
    atlasForms:arr({enum:Object.keys(baseDelivery)},3),
    fxFlip:num(7),
    fxAuto:num(7),
    atlas:{type:"string",pattern:"^[a-f0-9-]{36}$"},
    weaponTitle:{type:"string",maxLength:10},
    weaponName:{type:"string",maxLength:80},
    appearance:{type:"string",maxLength:380},
    basicMode: {enum:Object.keys(basicModes)},
    polished: { type: "boolean" },
    armor: num(2),
    back: num(2),
    boots: num(2),
    visor: num(2),
  },
);
const valid: any = new Ajv({ allErrors: false }).compile(
  structuredClone(schema),
);
schema.properties.skills.items.properties.delivery.enum = Object.keys(creationDelivery);
const inputSkill = schema.properties.skills.items;
inputSkill.required = ["name", "delivery"];
for (const k of ["effect", "power", "range"]) delete inputSkill.properties[k];
Object.assign(schema.properties.skills,{contains:{type:"object",properties:{delivery:{not:{enum:selfKeys}}}}});
export const validNew = new Ajv({ allErrors: false }).compile(schema);
export const cooldowns = [4, 6, 9];
export function compile(c: any) {
  if(c.supports!==undefined&&!validSupports(c,c.supports))throw Error("无效技能树");
  if (!valid(c)) throw Error(JSON.stringify(valid.errors));
  if(c.skills.every(s=>isSelf(s.delivery)))throw Error("至少需要一个攻击技能");
  if(c.skills.some(s=>!compatible(s.delivery,s.effect)))throw Error("无效技能树");
  if (c.art) checkArt(c.art);
  const [a, b, m, d, l = 10, h = 10] = c.points,
    atk = 70 + Math.min(a, 40) * 2 + Math.max(0, a - 40) * 1.2,
    rate = 0.8 + b * 0.025;
  const chance = (5 + l) / 100,
    multiplier = (130 + 2 * h + (l >= 65 ? 40 : l >= 40 ? 20 : 0)) / 100;
  if (a + b + m + d + l + h > 80) throw Error("可自由分配 80 点，请降低总投入");
  const haste = b >= 40 ? 0.9 - 0.0045 * (b - 40) : 1;
  // Smooth out mixed damage builds without penalizing players who go all-in.
  const synergy =
    (Math.min(1, Math.max(0, (a + b - 45) / 35)) * Math.min(a, b)) / 40;
  const shotScale =
    (1 + (Math.max(0, b - 40) / 40) * 0.26) *
    (1 - synergy * 0.16) *
    // Extended contact attacks combine short travel time with extra reach.
    (c.basicMode === "reach" ? 1 - .23 * Math.max(0, Math.min(1, (b - 15) / 25)) : 1);
  const chargeTicks =
    h >= 40 ? Math.round(210 - (h - 40) * 2.5) : 0;
  const passives = [
    a >= 65 ? "破甲 · 第 2 秒起普攻额外削减 1 格架势，间隔 5 秒" : "",
    b >= 40
      ? "疾攻 · 技能冷却缩短 " +
        Math.round((1 - haste) * 100) +
        "%" +
        (shotScale > 1
          ? "，普攻增伤 " + Math.round((shotScale - 1) * 100) + "%"
          : "")
      : "",
    shotScale < 1
      ? "连续输出平衡 · 普攻伤害系数 " + Math.round(shotScale * 100) + "%"
      : "",
    m >= 40
      ? "掠影 · 闪避后 1.5 秒内下一次命中增伤 " + (m >= 65 ? 120 : 60) + "%"
      : "",
    d >= 40
      ? "坚守 · 当前减伤 " + Math.round(2000 + (d - 20) * 34) / 100 + "%"
      : "",
    l >= 40 ? "会心 · 额外暴伤 " + (l >= 65 ? 40 : 20) + " 个百分点" : "",
    h >= 40
      ? "蓄势 · 第 2 秒起首次未被格挡的命中必暴，间隔 " +
        +(chargeTicks / 30).toFixed(2) +
        " 秒"
      : "",
  ].filter(Boolean);
  const {basicBonus,skillBonus}=outputBudget(c.skills,basicMode(c).contact);
  const skills = c.skills.map((s: any, i: number) => {
    const cost =
      catalog.delivery[s.delivery as "bolt"] +
      catalog.effect[s.effect as "push"] +
      s.range * 3 +
      5 * s.power;
    if (cost > catalog.budget[i])
      throw Error(
        "技能 " +
          (i + 1) +
          " 成本 " +
          cost +
          " 超过 " +
          catalog.budget[i] +
          "，请降低 power 或 range",
      );
    const mod=modifiers(c.supports?.[i]);
    if(isSelf(s.delivery))return {...s,cost,mod,damage:0,reach:0,
      magnitude:magnitude(s.delivery,i),cd:Math.ceil(cooldowns[i]*30*haste*mod.cooldown)/30,
      description:[...selfForms[s.delivery],...selfEffects[s.effect]].join(" · ")};
    return {
      ...s,
      ...(c.supports?.[i]?.length?{mod}:{}),
      cost,
      damage: Math.round((32 + 15 * s.power)*mod.damage*(1+skillBonus/100)),
      reach: Math.round(mod.reach*(["spin","pulse","ring"].includes(s.delivery)?mod.area:1)*(shapes[s.delivery]?.reach
        ? shapes[s.delivery].reach + 30 * s.range
        : catalog.skillReach[
              s.delivery === "pulse"
                ? "pulse"
                : s.delivery === "dash"
                  ? "dash"
                  : "ranged"
            ][s.range])),
      cd: Math.ceil(cooldowns[i] * 30 * haste * mod.cooldown) / 30,
      description:
        (
          (
            {
              ...Object.fromEntries(
                Object.entries(attacks).map(([k, v]) => [
                  k,
                  v.name + " · " + v.description,
                ]),
              ),
              bolt: "弹道",
              blast: "爆炸",
              dash: "突进",
              beam: "穿透光束",
              fan: "扇形散射",
              pulse: "环形震荡",
              mine: "埋地雷 · 0.3 秒后启动，敌人踩中就炸",
              link: "连线电击 · 连满 1 秒造成伤害，跑出射程可躲开",
              counter: "挨打反击 · 0.6 秒内受伤就还击射程内的敌人",
              swap: "命中后和敌人交换位置",
            } as any
          )[s.delivery]) +
        " · " +
        (
          {
            ...Object.fromEntries(Object.entries(effects).map(([k,v])=>[k,v.join(" · ")])),
            ...extraEffects,
            finish: "追击 · 对手生命不超过 30% 时本击伤害提高 30%",
            push: "击退",
            pull: "把敌人拉近最多 80 距离单位",
            mark: "2 秒内下一击多造成 35% 伤害",
            slow: "减速 25% / 1秒",
            heavy: "重击 · 额外积累 1 格架势",
            stun: "重击 · 额外积累 1 格架势",
          } as any
        )[s.effect],
    };
  });
  return {
    basicReach: basicMode(c).reach,
    tempo: catalog.basicTempo,
    windup: catalog.basicWindup,
    recovery: catalog.basicRecovery,
    chance,
    multiplier,
    atk,
    rate,
    speed: 180 + m * 4,
    def: d <= 20 ? d : Math.round(2000 + (d - 20) * 34) / 100,
    skills,
    passives,
    shotScale:shotScale*(1+basicBonus/100),
    mobility: m >= 40,
    chargeTicks,
    mastery: c.points.findIndex((v) => v >= 65),
  };
}

export const effects = {
  ...selfEffects,
  pierce:["破甲","降低 8 点防御，持续 2 秒"],
  burn:["灼烧","每半秒 9 点伤害，持续 1.5 秒"],
  poison:["中毒","每秒 10 点伤害，持续 3 秒"],
  bleed:["流血","每半秒 7 点伤害，持续 2 秒"],
  drain:["吸血","回复本次伤害的 25%，最多 35 点"],
  shield:["护盾","获得 32 点护盾，持续 3 秒，不叠加"],
  cleanse:["净化","清除持续伤害、破甲、减速、定身、沉默与缴械"],
  silence:["沉默","1 秒内无法释放技能"],
  disarm:["缴械","1 秒内无法普攻"],
  slow: ["减速", "移速降低 25%，持续 1 秒"],
  root: ["定身", "不能移动或闪避 0.6 秒，仍可攻击"],
  heavy: ["重击", "多积 1 格架势，满 5 格破防"],
  mark: ["连击", "2 秒内下一次命中伤害提高 35%"],
  push: ["击退", "把对手推开 64 距离"],
  finish: ["追击", "对手生命 ≤ 30% 时，本击伤害提高 30%"],
};
export function trial(f: any, key: string) {
  if (!key) return f;
  const q = { ...f.skills[0], effect: key };
  const budget =
    catalog.budget[0] -
    catalog.delivery[q.delivery] -
    catalog.effect[key] -
    3 * q.range;
  q.power = Math.min(q.power, Math.floor(budget / 5));
  return { ...f, skills: [q, ...f.skills.slice(1)] };
}

export const paths = [
  { name: "强攻", keys: ["heavy", "pierce", "finish"], power: 1, range: 0 },
  { name: "控场", keys: ["slow", "root", "push"], power: 0, range: 1 },
  {name:"异常",keys:["burn","poison","bleed"],power:0,range:0},
  {name:"生存",keys:["drain","shield","cleanse"],power:0,range:0},
  {name:"战术",keys:["mark","silence","disarm"],power:0,range:0},
];
export const basicConfig = (f) => ({
  ...f,
  skills: f.skills.map(({ name, delivery, tint, accent }) => ({
    name,
    delivery,
    ...(accent == null ? {} : { accent }),
    ...(tint == null ? {} : { tint }),
  })),
});
export function develop(f: any, choices: string[] = []) {
  return {
    ...f,
    skills: f.skills.map((s, i) => {
      const effect = choices[i];
      if(isSelf(s.delivery))return {...s,power:1,range:0,effect:effect||extrasFor(s.delivery)[0]};
      const path = paths.find((p) => p.keys.includes(effect));
      // Reserve enough budget for the most expensive branch, including a power upgrade.
      const base = Math.min(
        7,
        Math.floor((catalog.budget[i] - baseDelivery[s.delivery] - 12) / 5),
      );
      return {
        ...s,
        power: base + (path?.power ?? 0),
        range: path?.range ?? 0,
        effect: effect || "push",
      };
    }),
  };
}
export function baseStats(f) {
  const stats = compile(develop(f));
  return {
    ...stats,
    skills: stats.skills.map(({ effect, cost, description, ...s }) => ({
      ...s,
      description: description.split(" · ")[0],
    })),
  };
}
export const focuses = ["攻击", "攻速", "移速", "防御", "暴击率", "暴击伤害"];
export function specialize(f: any, key?: number) {
  if (key == null || key === -1) return f;
  if (!Number.isInteger(key) || key < 0 || key >= 6)
    throw Error("全投属性编号须为 0 至 5");
  return { ...f, points: focuses.map((_, j) => (j === key ? 80 : 0)) };
}
export const presets = ["霜刃", "赤鬼", "星巫", "铜芯", "青苔", "月兔"].map(
  (name, i) => ({
    name,
    bio: [
      "冰原剑客",
      "熔岩狂战",
      "奥术法师",
      "机械炮手",
      "森林游侠",
      "月影刺客",
    ][i],
    guardStyle: [
      "counter",
      "aggressive",
      "agile",
      "balanced",
      "balanced",
      "agile",
    ][i],
    head: i,
    weapon: [0, 2, 1, 3, 4, 5][i],
    basicMode: ["close","reach","shot","cast","shot","close"][i],
    color: i,
    armor: [0, 0, 1, 2, 1, 2][i],
    boots: i % 3,
    back: [0, 2, 1, 2, 0, 1][i],
    visor: [0, 2, 0, 1, 1, 2][i],
    points: [
      [15, 15, 15, 15, 15, 5],
      [14, 15, 24, 12, 4, 11],
      [18, 15, 10, 17, 10, 10],
      [23, 15, 3, 19, 8, 12],
      [24, 15, 1, 20, 6, 14],
      [14, 15, 16, 15, 18, 2],
    ][i],
    skills: [
      "霜刃快斩 飞雪横扫 极寒突斩",
      "裂地重斧 怒焰冲锋 熔岩震地",
      "追星弹 星束封锁 陨星坠落",
      "穿甲炮弹 干扰光束 重炮轰炸",
      "散射箭 荆棘陷阱 贯穿箭",
      "影袭 月陨刃 月牙横扫",
    ][i]
      .split(" ")
      .map((name, j) => ({
        name,
        delivery: [
          ["bolt", "fan", "dash"],
          ["blast", "dash", "pulse"],
          ["bolt", "beam", "blast"],
          ["bolt", "beam", "blast"],
          ["fan", "blast", "beam"],
          ["dash", "blast", "fan"],
        ][i][j],
        tint: [
          [0, 0, 2],
          [3, 1, 3],
          [2, 5, 2],
          [0, 3, 3],
          [4, 4, 4],
          [5, 2, 5],
        ][i][j],
        effect: [
          ["mark", "slow", "heavy"],
          ["slow", "heavy", "push"],
          ["mark", "root", "heavy"],
          ["slow", "mark", "push"],
          ["finish", "root", "heavy"],
          ["heavy", "mark", "slow"],
        ][i][j],
        range: 1,
        power: [i < 2 ? 3 : 2, 3, [7, 8, 5, 6, 2, 7][i]][j],
      })),
    rules: [
      ["dodge", "R", "attack", "Q", "W"],
      ["dodge", "W", "R", "Q", "attack"],
      ["dodge", "R", "W", "Q", "attack"],
      ["dodge", "W", "Q", "R", "attack"],
      ["dodge", "Q", "R", "W", "attack"],
      ["dodge", "Q", "attack", "R", "W"],
    ][i].map((action, j) => ({
      action,
      when: j ? "always" : "incoming",
    })),
  }),
);
// Projected clearance accounts for the foreshortened vertical axis.

export const kits = [
  { title: "原技能", skills: [] },
  {
    title: "埋地雷 + 拉人踩雷",
    skills: [
      ["埋地雷", "mine", "mark"],
      ["把敌人拉近", "beam", "pull"],
      ["连线电击", "link", "slow"],
    ],
  },
  {
    title: "挨打反击 + 突进重击",
    skills: [
      ["挨打反击", "counter", "mark"],
      ["和敌人交换位置", "swap", "slow"],
      ["冲锋重击", "dash", "heavy"],
    ],
  },
  ...[
    ["近战 · 三连斩 / 旋风 / 穿刺", "combo", "spin", "thrust"],
    ["远程 · 三连射 / 追踪弹 / 回旋飞刃", "burst", "homing", "returner"],
    ["扫场 · 横扫激光 / 火墙 / 十字爆破", "sweep", "wall", "cross"],
    ["范围 · 落石 / 火海 / 空心爆环", "rain", "field", "ring"],
  ].map(([title, ...keys]) => ({
    title,
    skills: keys.map((k, i) => [
      shapes[k].name,
      k,
      ["slow", "mark", "heavy"][i],
    ]),
  })),
];
export const names: Record<string, string> = {
  bolt: "单发弹道",
  blast: "定点爆炸",
  dash: "突进攻击",
  beam: "直线光束",
  fan: "扇形散射",
  pulse: "周围震荡",
  mine: "埋地雷",
  link: "连线电击",
  counter: "挨打反击",
  swap: "交换位置",
  ...Object.fromEntries(Object.entries(attacks).map(([k, v]) => [k, v.name])),
};
export function equip(f: any, id = 0, mix?: string[]) {
  if (!id && !mix) return f;
  const entries = mix
    ? mix.map((k, i) => [
        isSelf(k)?selfForms[k][0]:names[k],
        k,
        isSelf(k)?extrasFor(k)[0]:["slow", "mark", "heavy"][i],
      ])
    : kits[id].skills;
  return {
    ...f,
    skills: entries.map(([name, delivery, effect], j) => ({
      name,
      delivery,
      effect,
      power: [baseDelivery[delivery]>=9 ? 2 : 3, 3, 7][j],
      range: 1,
      tint: (f.color + j) % 6,
    })),
    rules: [
      ...entries
        .map((v, i) => ({
          when: v[1] === "counter" ? "incoming" : "always",
          action: "QWR"[i],
        }))
        .sort(
          (a, b) =>
            Number(b.when === "incoming") - Number(a.when === "incoming"),
        ),
      { when: "always", action: "attack" },
      { when: "incoming", action: "dodge" },
    ],
  };
}

// Use world coordinates for contact. Perspective belongs to the camera.
export function inAttackReach(dx:number,dy:number,reach:number) {
  return dx*dx + dy*dy <= reach*reach;
}

function covers(s: any, p: any) {
  if (s.crossing) {
    // A pass-through slash hits along the segment actually travelled, even
    // when the opponent ends up behind the caster.
    return inside({x:s.fromX,y:s.fromY,ex:s.crossing.x,ey:s.crossing.y,r:66*(s.areaScale??1)},p);
  }
  if (s.contact) {
    const dx = s.x - s.fromX,
      dy = s.y - s.fromY,
      len = Math.hypot(dx, dy) || 1;
    const u = p.x - s.actor.x,
      v = p.y - s.actor.y;
    const along = (u * dx + v * dy) / len,
      across = Math.abs(u * dy - v * dx) / len;
    if (!inAttackReach(u,v,s.contact)) return false;
    if (s.kind === "pulse") return true;
    if (along < 0) return false;
    return (
      s.kind === "fan" ||
      across <= ({ bolt: 61, blast: 52, dash: 80, beam: 34 }[s.kind] ?? 0)*(s.areaScale??1)
    );
  }
  if (shapes[s.kind])
    return areas(s, s.next ?? 0, { x: s.fromX, y: s.fromY }).some((z) =>
      inside(z, p),
    );
  if (s.kind === "counter") return false;
  const dx = s.x - s.fromX,
    dy = s.y - s.fromY,
    u = p.x - s.fromX,
    v = p.y - s.fromY;
  const r = Math.hypot(dx, dy) || 1;
  const along = (dx * u + dy * v) / r,
    across = Math.abs(dx * v - dy * u) / r;
  if (s.kind === "beam"){
    if(s.evolution==="fork"){
      const angle=Math.atan2(dy,dx);
      return [-.28,0,.28].some(offset=>inside({x:s.fromX,y:s.fromY,
        ex:s.fromX+s.reach*Math.cos(angle+offset),ey:s.fromY+s.reach*Math.sin(angle+offset),r:32},p));
    }
    return along >= 0 && along <= s.reach && across <= 32*(s.areaScale??1);
  }
  if (s.kind === "fan")
    return Math.hypot(u, v) <= s.reach && across <= along * 0.48*(s.areaScale??1);
  if (s.kind === "pulse") return Math.hypot(u, v) <= s.reach;
  if(s.targets)return s.targets.some(q=>Math.hypot(p.x-q.x,p.y-q.y)<=s.radius);
  return Math.hypot(p.x - s.x, p.y - s.y) <= s.radius;
}
export const posture = {
  refreshBasicOnBreak: true,
  perfectGuardGain: 0,
  limit: 5,
  decayDelay: 45,
  decayStep: 15,
  weak: 24,
  protection: 60,
  bonus: 1.25,
};

export const museBots=museRoster();
export const museConfigs=museBots.map(b=>b.config);
export const tuning=[0.75, 0.726, 0.885, 0.856, 1.018, 0.59, 0.721, 0.762, 0.701, 0.96, 0.88];
export function combatStats(f:any) {
 const m=museOf(f);
 if(!m)return compile(f);
 const k=m.index;
 const stats:any={...museProfiles[k].stats};

 stats.skills=m.skills.map((a,j)=>({...a,tint:m.palette[0],power:3,range:1,cost:0,
  damage:[87,102,153][j],cd:[3.6,5,7][j],
  reach:([[300,390,385],[338,366,300],[385,175,423],[220,400,370],[335,136,142],[330,288,154],[360,310,390],[360,340,380],[370,380,330],[275,160,146],[345,155,355]][k][j])}));
 stats.passives=[m.passive+" · "+m.trait];
 return stats;
}

export type CollisionProbe = {
  t: number;
  side: number;
  contains: (point: {x: number; y: number}) => boolean;
};

export function simulate(
  input: any[],
  seed: number,
  record = true,
  signal?: string,
  map = 0,
  observe?: (probe: CollisionProbe) => void,
) {
  let n = seed >>> 0;
  const rng = () =>
    (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  const primed = input.map(()=>new Map<string,number>());
  const players = input.map((c, i) => ({
    ...combatStats(c),
    buffs:new Map(),lifeUsed:false,
    muse:museOf(c)?.index??-1,charge:0,lastMove:0,lastHurt:-100,prevSkill:-1,prevHit:-1,
    history:[] as number[],shadows:[] as {x:number,y:number}[],anchor:null as any,
    phaseUntil:0,castCount:0,lastForm:"",prevX:0,prevY:0,
    x: 540 + ((i ? 1 : -1) * arenas[map].gap) / 2,
    y: 260,
    spec:c.spec??-1,
    interruptSafe: 0, recoilUntil: 0,
    contactBasic:museOf(c)?museProfiles[museOf(c)!.index].melee:basicMode(c).contact,
    lastStrike:-100,ward:0,wardEnd:0,wardReady:0,
    armorEnd:0,armorLoss:0,controlEnd:0,
    dots:new Map<string,{next:number,end:number,step:number,value:number,j:number}>(),
    hp: 1500,
    ready: [0, 0, 30, 0, 0],
    silence: 0,
    disarm: 0,
    weaken: 0,
    root: 0,
    slow: 0,
    marked: 0,
    received: 0,
    boostUntil: 0,
    procReady: 60,
    gauge: 0,
    decay: 0,
    stun: 0,
    stagger: 0,
    brace: 0,
    immune: 0,
    lock: 0,
    dir: rng() < 0.5 ? -1 : 1,
  }));
  for (const p of players) {
    if (signal === "wind") p.speed *= 1.2;
    if (signal === "armor") p.def += 8;
  }
  const guards = players.map(() => ({
    blocking: false,
    until: 0,
    perfectUntil: 0,
    perfectReady: 0,
    counterUntil: 0,
    strong: false,
    ready: 0,
  }));
  // A threat gets one reaction roll, independent of how long it remains in range.
  const considered = new WeakSet<object>();
  const frames: any[] = [],
    events: any[] = [],
    shots: any[] = [],
    counts = players.map(() =>
      Array.from({ length: 4 }, () => ({
        casts: 0,
        hits: 0,
        crits: 0,
        damage: 0,
      })),
    );
  // One outcome per configured rule per actionable decision (every 3 ticks).
  const tactics = input.map(f => Array.from(f.rules, ({when, action}: any) => ({
    when, action, triggers: 0, skipped: {} as Record<string, number>,
  })));
  const statusBenefits = players.map(() => ({
    burn: 0, poison: 0, bleed: 0, absorbed: 0, healing: 0, cleansed: 0,
    detonations: 0, synergies: 0,
  }));
  const losses = players.map(() => [] as {
    t:number, damage:number, hp:number, j:number, kind:string, crit:boolean
  }[]);
  let crowdedTicks=0;
  let t = 0;
  function emit(type: string, i: number, data: any) {
    if (record) {
      const e = { t, type, i, ...data };
      for (const k of ["x", "y", "fromX", "fromY"])
        if (e[k] != null) e[k] = Math.round(e[k]) || 0;
      if (observe && type === "shape") {
        const zones = structuredClone(data.zones);
        observe({ t, side: i, contains: p => zones.some(z => inside(z, p)) });
      }
      events.push(e);
    }
  }
  const self=selfCombat(emit,statusBenefits);
  const clamp = (v: number, l: number, h: number) =>
    Math.max(l, Math.min(h, v));
  for (; t <= 1800; t++) {
    for(const [i,p] of players.entries()){
      if(t>=p.wardEnd)p.ward=0;
      self.tick(p,i,t);
      for(const [kind,dot] of p.dots){
        if(dot.next!==t)continue;
        const absorbed=Math.min(p.ward,dot.value);
        p.ward-=absorbed;
        if(absorbed&&!p.ward){self.broken(p,i,t);emit("absorb",i,{amount:absorbed,until:t});}
        const damage=Math.min(p.hp,dot.value-absorbed);
        p.hp-=damage;
        self.save(p,i,t);
        counts[1-i][dot.j].damage+=damage;
        statusBenefits[i].absorbed += absorbed;
        statusBenefits[1-i][kind as "burn"|"poison"|"bleed"] += damage;
        if (damage) losses[i].push({t, damage, hp:p.hp, j:dot.j, kind, crit:false});
        emit("tick",1-i,{damage,x:p.x,y:p.y,j:dot.j,kind});
        dot.next+=dot.step;
        if(dot.next>dot.end)p.dots.delete(kind);
      }
    }
    const { left, top } = bounds(t, map);
    for (const p of players)
      if (p.gauge && t >= p.decay) {
        p.gauge--;
        p.decay = t + posture.decayStep;
      }

    guards.forEach((g, i) => {
      if (t >= g.until) g.blocking = false;
    });
    if (t % 3 === 0) {
      for(const p of players){
        if(p.anchor && p.anchor.until<=t){p.x=p.anchor.x;p.y=p.anchor.y;p.anchor=null;}
        if(p.prevX!==p.x||p.prevY!==p.y)p.lastMove=t;
      }
      const initial = players.map((p) => ({ x: p.x, y: p.y, hidden:p.buffs.has("stealth") }));
      // Both planners see only projectiles and positions from the start of this tick.
      const moves = initial.map((p) => ({ ...p }));
      const queued: any[] = [];
      const first = rng() < 0.5 ? 0 : 1;
      for (const side of [first, 1 - first]) plan(players[side], side);
      function plan(p: (typeof players)[number], i: number) {
        if (t < p.stagger || t < p.stun || t < p.lock) return;
        const o = initial[1 - i],
          dx = o.x - p.x,
          dy = o.y - p.y,
          r = Math.hypot(dx, dy) || 1,
          x = dx / r,
          y = dy / r;
        // React only to casts visible before this planning tick. A mine's end
        // is its expiry, and a multi-hit attack threatens on its next phase.
        const impact = (s:any) => s.segments
          ? s.start + (s.times??shapes[s.kind].times)[s.next ?? 0]
          : s.kind==="mine" && p.muse>=0 ? s.end-60 : s.end;
        // Evaluate the landing zone when closing on ranged skills or avoiding roots.
        const rangedSkill = (s:any) => (p.muse >= 0 ||
          ((p.contactBasic || s.effect === "root") && !players[s.i].contactBasic)) && s.j!==3 &&
          (s.kind==="mine" || !players[s.i].contactBasic || Math.hypot(s.x-s.fromX,s.y-s.fromY)>170);
        const dodgeDistance=85 + Math.max(0, p.speed - 300) * 0.25;
        const incoming = shots.some(
          (s) =>
            s.i !== i &&
            impact(s) - t <= 6 &&
            covers(s, p),
        );
        const g = guards[i],
          style = input[i].guardStyle ?? "balanced";
        const punish = players[1 - i].stun > t && !incoming;
        const counter = t < g.counterUntil;
        const canStrike = inAttackReach(dx,dy,p.basicReach);
        const evade = p.ready[4] <= t && p.root <= t;
        if (g.blocking) return;
        const threat = shots.find(
          (s) =>
            s.i !== i &&
            !considered.has(s) &&
            t - s.castTick >= 2 &&
            (rangedSkill(s) ? impact(s)-t<=4 : s.end-t<=12) &&
            covers(s, p),
        );
        if (threat) {
          considered.add(threat);
          const danger = threat.j === 2 || threat.damage >= 110;
          // Prefer blocking when neither lateral dodge clears the hit area.
          const trapped = rangedSkill(threat) && [-1,1].every(sign=>{
            const u=p.x-y*dodgeDistance*sign, v=p.y+x*dodgeDistance*sign;
            return u<left || u>1080-left || v<top || v>520-top || covers(threat,{x:u,y:v});
          });
          const risk = threat.effect === "heavy" ? 2 : 1;
          const chance =
            ({ aggressive: 0.13, balanced: 0.2, counter: 0.27, agile: 0.27 }[
              style
            ] ?? 0.27) +
            // Aggressive fighters still guard against fast contact strings.
            (style === "aggressive" && p.muse < 0 && players[1-i].contactBasic ? .035 : 0) +
            // A ranged fighter can brace against an incoming gap closer.
            (!p.contactBasic && threat.kind==="dash" ? .18 : 0) +
            (trapped ? .4 : 0) + (danger ? 0.12 : 0) +
            (p.hp < 450 ? 0.06 : 0);
          if (
            t >= g.ready &&
            p.gauge + risk < posture.limit &&
            !(style === "agile" && evade && !trapped) &&
            !(counter && canStrike) &&
            rng() < chance
          ) {
            g.blocking = true;
            g.until = t + 9 + Math.floor(rng() * 5);
            g.ready = t + 75;
            g.perfectUntil = t + 4;
            emit("guard", i, { until: g.until });
            return;
          }
        }
        const conditions: any = {
          always: true,
          hurt: p.hp < 450,
          weak: players[1 - i].hp < 450,
          incoming,
          near: r < 150,
          far: r > 300,
          blocking: guards[1-i].blocking && guards[1-i].until > t,
          strained: p.gauge >= 4,
          engaged:canStrike,wounded:p.hp<1050,afflicted:self.ailments(p,t)>0,unshielded:!p.ward,unbuffed:!p.buffs.size,
          poisoned: players[1-i].dots.get("poison")?.end > t,
          bleeding: players[1-i].dots.get("bleed")?.end > t,
          broken: players[1-i].stun > t,
        };
        const move = (a: number, b: number) => {
          moves[i].x += a;
          moves[i].y += b;
        };
        // Choose a legal landing before spending movement. Keep the original
        // heading in open space, and turn along the wall near a corner.
        const clearance = (u:number,v:number) =>
          Math.min(u-left,1080-left-u,v-top,520-top-v);
        const steer = (a:number,b:number,dodge=false) => {
          const length=Math.hypot(a,b);
          const room=clearance(p.x,p.y);
          const seekSafety=dodge && shots.some(s=>s.i!==i && rangedSkill(s) && impact(s)-t<=6 && covers(s,p));
          if(!length || (!seekSafety && room>55 && clearance(p.x+a,p.y+b)>24))return move(a,b);
          const heading=Math.atan2(b,a);
          let best=-Infinity, ax=0,ay=0;
          for(let k=0;k<24;k++){
            const angle=heading+k*Math.PI/12;
            const u=length*Math.cos(angle),v=length*Math.sin(angle);
            const gap=clearance(p.x+u,p.y+v);
            if(gap<0)continue;
            const dist=Math.hypot(dx-u,(dy-v)*.72);
            const forward=(a*u+b*v)/length;
            // At the boundary a nominal sidestep can land inside the very
            // blast being dodged, then get pushed back against the wall.
            let risk=0;
            if(dodge)for(const s of shots){
              if(s.i===i || (p.muse>=0 ? impact(s) : s.end)-t>6 || !covers(s,{x:p.x+u,y:p.y+v}))continue;
              risk=seekSafety ? 300 : 120;
              if(s.effect==="push"){
                const angle=Math.atan2(p.y+v-s.fromY,p.x+u-s.fromX);
                const landedX=clamp(p.x+u+64*Math.cos(angle),left,1080-left);
                const landedY=clamp(p.y+v+64*Math.sin(angle),top,520-top);
                risk+=Math.max(0,length-Math.hypot(landedX-p.x,landedY-p.y));
              }
              break;
            }
            const score=forward*(dodge?.35:1)-risk
              +Math.min(64,gap)*(dodge?1.5:1.7)
              -Math.max(0,96-dist)*3
              +(dodge?Math.abs(x*v-y*u)*.65:0);
            if(score>best){best=score;ax=u;ay=v}
          }
          move(ax,ay);
        };
        const automatic = [
          ...((counter || punish) && canStrike
            ? [{ when: "always", action: "attack" }]
            : []),
          ...(counter &&
          !canStrike &&
          style === "agile" &&
          p.hp < 450 &&
          r < 230
            ? [{ when: "always", action: "retreat" }]
            : []),
          ...(counter &&
          !canStrike &&
          style === "counter" &&
          r < p.basicReach + 110
            ? [{ when: "always", action: "chase" }]
            : []),
          ...(style === "agile" ? [{ when: "incoming", action: "dodge" }] : []),
        ];
        const rules = [
          ...automatic, ...input[i].rules,
          { when: "always", action: "attack" },
          {
            when: "always",
            action:
              !punish &&
              (p.muse>=0 ? p.basicReach > 200 : style==="agile") &&
              r < p.basicReach * (p.muse>=0 ? .73 : .78)
                ? "kite"
                : "chase",
          },
        ];
        const stats = tactics[i];
        let index = -automatic.length;
        function skip(reason:string) {
          const row = stats[index];
          if (row) row.skipped[reason] = (row.skipped[reason] ?? 0) + 1;
        }
        for (; index < rules.length - automatic.length; index++) {
          const rule = rules[index + automatic.length];
          if (!conditions[rule.when]) { skip("condition"); continue; }
          const a = rule.action;
          if(p.muse>=0){
            if(a==="dodge" && (p.muse===7||p.muse===9) && p.ready[1]<=t && r<p.skills[1].reach)continue;
            if(a==="W" && (p.muse===7||p.muse===9) && !incoming && r>115) continue;
            if(a==="Q" && p.muse===0 && r>175&&!incoming)continue;
            if(a==="R" && p.muse===2 && !conditions.broken&&players[1-i].marked<=t&&p.ready[0]<=t)continue;
          }
          if (punish && (a === "retreat" || a === "dodge" || a === "kite"))
            { skip("punish"); continue; }
          if (punish && a === "chase" && canStrike) { skip("punish"); continue; }
          if (p.root > t && ["dodge", "chase", "retreat", "kite"].includes(a))
            { skip("root"); continue; }
          if (a === "dodge") {
            if (t < p.ready[4]) { skip("cooldown"); continue; }
            const k =
              (rng() < 0.5 ? -1 : 1) * dodgeDistance;
            if(p.muse===9)p.charge=1;
            if (p.mobility) p.boostUntil = t + 45;
            emit("dodge", i, { x: p.x, y: p.y });
            steer(-y * k, x * k,true);
            p.ready[4] = t + 90;
            break;
          }
          if (a === "kite") {
            const v =
              p.speed * self.speed(p) *
              ((p.muse>=0 ? p.muse===3||p.muse===6 : style==="agile") && r < 185 ? 0.1 : 0.06) *
              (p.slow > t ? 0.75 : 1);
            const flank = p.y < top + 55 ? 1 : p.y > 465 - top ? -1 : p.dir;
            // Lateral steering must not give a retreat extra speed.
            const lateral=-y+.48*flank;
            const stride=v/Math.max(1,Math.hypot(x,lateral));
            steer(-x*stride,lateral*stride);
            if (record && t % 15 === 0) emit("retreat", i, {});
            break;
          }
          if (a === "chase" || a === "retreat") {
            // Ease into agile pursuit only after closing the opening gap.
            const chasingKiter = !players[1-i].contactBasic && input[1-i].guardStyle === "agile";
            const pursuit = style==="agile" ? .115 + .045 * Math.max(0, Math.min(1, (850 - r) / 200)) : .115;
            const v =
              p.speed * self.speed(p) *
              (a==="chase" && p.contactBasic && !canStrike ? pursuit * (chasingKiter ? 1.3 : 1) : p.muse>=0 && a==="chase" ? .106 : .1) *
              (p.slow > t ? 0.75 : 1) *
              (a === "chase" ? 1 : -1);
            const approach =
              a === "chase"
                ? Math.min(
                    v,
                    Math.max(
                      0,
                      r - (p.basicReach - 14),
                    ),
                  )
                : v;
            // Step around the opponent if projected body separation blocks a vertical approach.
            const sidestep = a==="chase" && p.contactBasic && !canStrike &&
              Math.hypot(dx,dy*.72)<115;
            const orbit = sidestep ? v * (dx*y>=0 ? 1 : -1)
              : p.contactBasic ? (clearance(p.x,p.y)>55 ? 0 : v*.5*p.dir) : v * .32 * p.dir;
            steer(approach * x - orbit * y, approach * y + orbit * x);
            if (record && t % 15 === 0) emit(a, i, {});
            break;
          }
          const j = a === "attack" ? 3 : "QWR".indexOf(a);
          if (j === 3 ? p.disarm > t : p.silence > t) { skip(j === 3 ? "disarm" : "silence"); continue; }
          const s =
            j === 3
              ? {
                  damage:
                    p.atk *
                    0.42 *
                    p.tempo *
                    (museProfiles[p.muse]?.basicPower??catalog.basicPower),
                  reach: p.basicReach,
                  cd: p.tempo / p.rate / self.rate(p),
                  delivery: "bolt",
                  effect: "",
                }
              : {...p.skills[j]};
          if(isSelf(s.delivery)){
            if(p.ready[j]>t){skip("cooldown");continue;}
            if(!self.cast(p,i,s,j,t)){skip("condition");continue;}
            primed[i].set(s.effect,t+90);
            if(s.delivery==="evade")move(-x*self.strength(s),-y*self.strength(s));
            counts[i][j].casts++;
            p.ready[j]=t+Math.ceil(s.cd*30*(signal==="surge"?.8:1));
            p.lock=t+6;
            break;
          }
          if(o.hidden){skip("range");continue;}
          if(bodyMoves.includes(s.delivery)&&p.root>t){skip("root");continue;}
          const contact =
            j !== 3 &&
            ((p.muse < 0 && s.delivery === "dash") ||
             (museProfiles[p.muse]?.melee && Object.hasOwn(meleeForms, s.delivery)));
          if (
            contact &&
            s.delivery === "dash" &&
            p.root > t &&
            !inAttackReach(dx,dy,135)
          )
            { skip("root"); continue; }
          if (
            j === 3 ? !canStrike : !inAttackReach(dx,dy,s.reach)
          ) {
            { skip("range"); continue; }
          }
          const riposte = j === 3 && t < g.counterUntil;
          if (p.ready[j] > t && !riposte) { skip("cooldown"); continue; }
          if (riposte) {
            s.damage *= g.strong ? 2 : 1.5;
            s.effect = "heavy";
            emit("riposte", i, { x: p.x, y: p.y, strong: g.strong });
            g.counterUntil = 0;
          }
          const k=p.muse;
          if(k>=0){
            if(k===10 && j===1){
              p.ward=48;p.wardEnd=t+45;emit("shield",i,{until:p.wardEnd});
            }
            if(k===1 && j===1 && r<160){
              p.ward=62;p.wardEnd=t+63;emit("shield",i,{until:p.wardEnd});
              s.delivery="pulse";s.effect="push";
            }
            if(k===1 && j===3 && p.castCount%2)s.delivery="homing";
            if(k===8 && j===1 && p.lastForm)s.delivery=p.lastForm;
            if(k===5 && j===1)p.anchor={x:p.x,y:p.y,until:t+32};

            if((k===0||k===5)&&j===0&&p.root<=t){
              p.phaseUntil=t+6;
              move(dx+x*45,dy+y*45);
              emit("dodge",i,{x:p.x,y:p.y});
            }
            if(k===2 && j<3){
              const chapters=Math.min(3,Math.floor((t-p.lastHurt)/30));
              if(chapters)emit("resonance",i,{j,x:p.x,y:p.y,chapters});
              s.damage*=1+chapters*.055;
              p.lastHurt=t;
            }
            if(k===2 && j===2 && r>370)s.damage*=1.12;
            if(k===4&&players[1-i].lastMove>0&&t-players[1-i].lastMove<6)s.damage*=1.1;
            const empowerSeal=k===6 && j<3 && p.charge>=3;
            if(k===6 && j<3 && !empowerSeal)p.charge=p.prevSkill===j?1:p.charge+1;
            if(empowerSeal||(k===0&&j<3&&p.charge>=3)||(k===8&&p.charge>=4)||(k===9&&p.charge)||(k===10&&j===2&&p.charge)){
              s.damage*=1.32;p.charge=0;emit("resonance",i,{j,x:p.x,y:p.y});
            }
            if(j<3){p.prevSkill=j;if(k!==8 || j!==1)p.lastForm=s.delivery;}
            p.castCount++;
            s.damage*=tuning[k]*1.018;
          }
          const leech=self.attack(p,i,t,j,s);
          const blast = s.delivery === "blast",
            dash = s.delivery === "dash";
          const pattern = shapes[s.delivery];
          const times=phases(s.delivery,s.mod?.key,s.mod?.speed??1,r);
          if(s.mod?.key==="tip")s.damage*=r>=s.reach*.75?1.25:.9;
          let end = contact
            ? t +
              { bolt: 4, blast: 10, dash: 5, beam: 6, fan: 7, pulse: 9 }[
                s.delivery
              ]
            : pattern
              ? t + pattern.times.at(-1)
              : t +
                (({ mine: 69, link: 30, counter: 18, swap: 10 } as any)[
                  s.delivery
                ] ??
                  (blast
                    ? 12
                    : dash
                      ? 5
                      : s.delivery === "beam"
                        ? 9
                        : s.delivery === "fan"
                          ? 7
                          : s.delivery === "pulse"
                            ? 11
                            : j === 3
                              ? (riposte ? 3 : p.windup) +
                                (p.contactBasic ? 0 : Math.floor(r / 60))
                              : Math.ceil(r / (26*(s.mod?.speed??1)))));
          if(times)end=t+times.at(-1);
          else if(s.mod?.guard)end+=6;
          else if(s.mod?.trap)end-=6;
          else if(s.mod?.speed>1 && s.delivery!=="bolt")end=t+Math.round((end-t)/s.mod.speed);
          if (j === 3) s.damage *= p.shotScale * 0.9;
          // Release is independent of projectile travel. Movement, traps and
          // autonomous effects are already committed when queued.
          const windup = j === 3 ? (riposte ? 3 : p.windup)
            : ["charge","cleave","slash","thrust","combo","spin","clone","snipe","burst","sweep"].includes(s.delivery)
              ? (times ?? pattern?.times)?.[0] ?? 0
              : ["beam","fan","pulse","blast"].includes(s.delivery) ? Math.min(6,end-t) : 0;
          const shot = {
            ...(leech?{leech:true}:{}),
            release: Math.min(end,t+(s.delivery==="burst" ? Math.max(0,windup-5) : windup)),
            ...(contact ? { contact: dash ? 135 : s.reach } : {}),
            castTick: t,
            i,
            j,
            x: o.x,
            y: o.y,
            fromX: p.x,
            fromY: p.y,
            end,
            ...(s.delivery === "counter" ? { received: p.received } : {}),
            radius:
              s.delivery === "mine"
                ? 84
                : s.delivery === "swap"
                  ? 76
                  : blast
                    ? 95
                    : dash
                      ? 65
                      : 51,
            kind: s.delivery,
            reach: s.reach,
            effect: s.effect,
            damage: s.damage,
          };
          if(s.mod){
            shot.radius*=s.mod.area;
            if(shot.contact)shot.contact*=s.mod.area;
            Object.assign(shot,{evolution:s.mod.key,areaScale:s.mod.area,turn:s.mod.turn,...(times?{times}:{})});
            if(s.mod.spread)Object.assign(shot,{targets:volleyTargets(p.x,p.y,o.x,o.y)});
          }
          if(k===5&&j===2)Object.assign(shot,{shadows:p.shadows.slice()});
          if(k===5&&j===0&&p.root<=t)Object.assign(shot,{crossing:{...moves[i]}});
          if (dash && p.root<=t && k!==0 && k!==5) {
            // If already toe to toe, carry the actor through instead of
            // starting and ending the dash on the same spot.
            const through=k<0 && r<135 && clearance(o.x+x*101,o.y+y*101)>=48;
            const length=through?r+101:Math.min(contact?280:240,Math.max(0,r-100));
            move(x*length,y*length);
            if(through)Object.assign(shot,{crossing:{...moves[i]}});
          }
          if(j===3 && p.contactBasic && p.root<=t){
            const step=Math.min(48,Math.max(0,r-96));
            if(clearance(p.x,p.y)<48 && (step>14 || clearance(o.x,o.y)<36))steer(step*x,step*y);
            else move(step*x,step*y);
          }
          if(k===3&&j===0)Object.assign(shot,{mirror:{
            x:clamp(o.x+x*108,left,1080-left),y:clamp(o.y+y*108,top,520-top)
          }});
          if(k===3)Object.assign(shot,{star:p.castCount%2});
          if(bodyMoves.includes(s.delivery)){
            const distance=s.delivery==="retreat"?-110:s.delivery==="leap"?r:r+100;
            move(x*distance,y*distance);
            Object.assign(shot,{landing:{x:clamp(moves[i].x,left,1080-left),y:clamp(moves[i].y,top,520-top)}});
          }
          if (pattern||times)
            Object.assign(shot, {
              start: t,
              px: p.x,
              py: p.y,
              angle: Math.atan2(dy, dx),
              segments: (times??pattern.times).length,
              hitCount: 0,
              total: 0,
            });
          queued.push(contact ? { ...shot, actor: p } : shot);
          emit("cast", i, shot);
          counts[i][j].casts++;
          p.ready[j] =
            t +
            Math.ceil(s.cd * 30 * (j !== 3 && signal === "surge" ? 0.8 : 1));
          p.lock = t + (j === 3 ? p.recovery : p.muse>=0 ? 8 : 9);
          break;
        }
        if (stats[index]) stats[index].triggers++;
        // Only matching lower rules were actually displaced by a higher priority.
        for (index = Math.max(0, index + 1); index < stats.length; index++)
          skip(conditions[stats[index].when] ? "priority" : "condition");
      }
      players.forEach((p, i) => {
        p.prevX=p.x;p.prevY=p.y;
        Object.assign(p, moves[i]);
      });
      shots.push(...queued);
    }
    // Resolve contact against one snapshot before committing either side's hits.
    const impacts: any[] = [];
    for (let k = shots.length - 1; k >= 0; k--) {
      const s = shots[k];
      const o = players[1 - s.i],
        source = players[s.i];
      const dist = Math.hypot(o.x - source.x, o.y - source.y);
      let landed = false;
      if (s.segments) {
        landed = updateAttack(s, t, source, o, emit);
        s.next = (s.times??shapes[s.kind].times).findIndex((v) => v > t - s.start);
        if (t < s.end && !landed) continue;
      } else if (s.kind === "mine") {
        landed = t >= s.end - 60 && covers(s, o);
        if (!landed && t < s.end) continue;
      } else if (s.kind === "counter") {
        landed = source.received > s.received && dist <= s.reach;
        if (!landed && t < s.end) continue;
      } else if (s.kind === "link") {
        if (dist <= s.reach) {
          if (t < s.end) continue;
          landed = true;
        }
      } else {
        if (s.end !== t) continue;
        landed = covers(s, o);
        if (s.j === 3 && source.contactBasic)
          landed =
            landed &&
            inAttackReach(o.x-source.x,o.y-source.y,s.reach);
      }
      if (observe && !s.segments && (s.kind !== "mine" || t >= s.end - 60)) {
        const { x, y } = source;
        const shot = { ...s, actor: s.actor && { x: s.actor.x, y: s.actor.y } };
        const basic = s.j === 3 && source.contactBasic;
        observe({ t, side: s.i, contains: p =>
          shot.kind === "link" || shot.kind === "counter"
            ? Math.hypot(p.x - x, p.y - y) <= shot.reach
            : covers(shot, p) && (!basic || inAttackReach(p.x-x,p.y-y,shot.reach))
        });
      }
      if (!s.segments || t >= s.end) shots.splice(k, 1);
      if (["counter", "mine", "link", "swap"].includes(s.kind))
        emit("resolve", s.i, {
          j: s.j,
          kind: s.kind,
          landed,
          x: o.x,
          y: o.y,
          fromX: source.x,
          fromY: source.y,
        });
      if(o.phaseUntil>t)landed=false;
      if (!landed) {
        if (!s.hitCount) emit("miss", s.i, { x: s.x, y: s.y });
        continue;
      }

      if(s.j===3 && source.contactBasic) s.contactPoint={fromX:source.x,fromY:source.y,x:o.x,y:o.y};
      impacts.push({ s, source, o, dist, weakened: source.weaken > t });
    }
    let swap = false;
    const impulses = [
      [0, 0],
      [0, 0],
    ];
    for (const { s, source, o, dist, weakened } of impacts) {
      const defending = guards[1 - s.i];
      const blocked = defending.blocking;
      const perfect = blocked && t < defending.perfectUntil;
      const crit =
        rng() < source.chance+self.bonus(source,"precision") ||
        (source.chargeTicks > 0 && !blocked && t >= source.procReady);
      if (source.chargeTicks && crit && !blocked && t >= source.procReady)
        source.procReady = t + source.chargeTicks;
      const boost = source.boostUntil > t;
      if (boost) source.boostUntil = 0;
      const sp=source.spec;
      const first=!s.hitCount&&!blocked;
      const follow=first&&s.j<3?selfLinks.find(([key,next])=>
        next===s.effect && (primed[s.i].get(key)??0)>t):undefined;
      const combo=first?follow??links.find(([key,next])=>next===s.effect&&(
        key==="mark"?o.marked>t:key==="slow"?o.slow>t:key==="shield"?source.ward>0:o.dots.has(key)
      )):undefined;
      const defense=Math.max(0,o.def-(o.armorEnd>t?o.armorLoss:0));
      const burn=combo?.[0]==="burn"?o.dots.get("burn"):null;
      const ignite=burn?burn.value*(1+Math.floor((burn.end-burn.next)/burn.step)):0;
      let factor=1;
      if(!blocked && first){
        const type=s.j===3?3:s.j;
        const repeated=o.history.filter(v=>v===type).length;
        if(o.muse===1)factor*=1-.05*repeated;
        if(o.muse===7 && type!==3)factor*=1-.09*repeated;
        if(o.muse>=0){o.history.push(type);if(o.history.length>3)o.history.shift();o.lastHurt=t;}
        if(source.muse===3 && source.prevHit>=0 && source.prevHit!==s.star)factor*=1.19;
        source.prevHit=s.star??-1;
        if(source.muse===0||source.muse===8)source.charge=t-source.lastStrike<58?source.charge+1:1;
        if(source.muse===10 && type===0 && !blocked)source.charge=1;
        if(source.muse===5){
          source.shadows.push({x:o.x,y:o.y});if(source.shadows.length>3)source.shadows.shift();
        }
      }
      if(s.shadows)factor+=.1*s.shadows.filter(v=>Math.hypot(v.x-o.x,v.y-o.y)<155).length;
      let damage = Math.min(
        o.hp+o.ward,
        300 - (s.total ?? 0),
        Math.round(
          (factor * s.damage / (s.segments ?? 1)) *
            (blocked ? (perfect ? 0.1 : 0.3) : 1) *
            (s.effect === "finish" && o.hp <= 450 ? 1.3 : 1) *
            (weakened ? 0.75 : 1) *
            (o.stun > t ? posture.bonus : 1) *
            (o.marked > t ? 1.35 : 1) *
            (boost ? (source.mastery === 2 ? 2.2 : 1.6) : 1) *
            (crit ? source.multiplier : 1) *
            (0.92 + rng() * 0.16) *
            (1 - defense / 100)*(1+clamp((t-750)/1500,0,.5))*((combo?.[0]==="bleed"||combo?.[0]==="ease")?1.15:1)+ignite,
        ),
      );
      damage=Math.min(o.hp+o.ward,300-(s.total??0),self.direct(source,o,s.i,t,damage));
      const absorbed=Math.min(o.ward,damage);
      o.ward-=absorbed;
      statusBenefits[1-s.i].absorbed += absorbed;
      damage-=absorbed;
      if(absorbed&&!o.ward)self.broken(o,1-s.i,t);
      if(absorbed)emit("absorb",1-s.i,{amount:absorbed,until:o.ward?t+8:t});
      if (!damage) continue;
      const repeat = !!s.hitCount;
      if (s.segments) {
        s.hitCount++;
        s.total += damage;
      }
      if (s.effect === "finish" && o.hp <= 450)
        emit("finish", s.i, { x: o.x, y: o.y });
      if(first){
        if(follow)primed[s.i].delete(follow[0]);
        if (combo) statusBenefits[s.i].synergies++;
        if(combo)emit("synergy",s.i,{name:combo[2],x:o.x,y:o.y,j:s.j,until:t+24});
        if(burn)o.dots.delete("burn");
        if(combo?.[0]==="poison"){
          const poison=o.dots.get("poison");
          poison.end=Math.min(t+120,poison.end+30);
          emit("poison",s.i,{until:poison.end});
        }
        source.lastStrike=t;
        if(sp===1&&s.j<3)for(let k=0;k<3;k++)if(s.j!==k)source.ready[k]-=7;
        if(s.effect==="pierce"){
          o.armorEnd=Math.max(o.armorEnd,t+(combo?.[0]==="mark"||combo?.[0]==="quickStep"?120:60));
          o.armorLoss=8;
          emit("pierce",s.i,{until:o.armorEnd});
        }
        if(s.effect==="shield"||(sp===2&&s.j<3&&source.wardReady<=t)){
          source.ward=Math.max(source.ward,s.effect==="shield"?32:22);
          source.wardEnd=t+90;source.wardReady=t+120;
          emit("shield",s.i,{until:source.wardEnd});
        }
        const heal=(s.effect==="drain"?Math.min(35,Math.round(damage*.25))+(combo?12:0):0);
        if(heal&&source.hp>0){
          const value=Math.min(1500-source.hp,t>=1200?Math.round(heal*.5):heal);
          source.hp+=value;
          statusBenefits[s.i].healing += value;
          emit("heal",s.i,{recovery:"drain",value,x:source.x,y:source.y,until:t+18});
        }
        if(s.effect==="cleanse"){
          statusBenefits[s.i].cleansed += source.dots.size +
            [source.armorEnd,source.slow,source.root,source.silence,source.disarm].filter(end => end > t).length;
          source.dots.clear();
          source.armorEnd=source.slow=source.root=source.silence=source.disarm=0;
          emit("cleanse",s.i,{until:t+15});
        }
        if(["burn","bleed","poison"].includes(s.effect)){
          const step=s.effect==="poison"?30:15,end=t+(step===30?90:s.effect==="burn"?45:60);
          o.dots.set(s.effect,{step,next:o.dots.get(s.effect)?.next??t+step,end,value:step===30?10:s.effect==="burn"?9:7,j:s.j});
          emit(s.effect,s.i,{until:end});
        }
      }
      o.hp -= damage;
      const reflected=self.after(source,o,s,t,damage);
      if(reflected){
        const slot=o.buffs.get("mirror").j;
        counts[1-s.i][slot].damage+=reflected;
        losses[s.i].push({t,damage:reflected,hp:source.hp,j:slot,kind:"mirror",crit:false});
      }
      losses[1-s.i].push({t, damage, hp:o.hp, j:s.j, kind:"hit", crit:!!crit});
      if (o.marked > t) statusBenefits[s.i].detonations++;
      o.received++;
      if (o.marked > t) emit("detonate", s.i, { x: o.x, y: o.y });
      o.marked = 0;
      if (!blocked && !repeat && s.effect === "mark") {
        o.marked = t + 60;
        emit("mark", s.i, { until: t + 60 });
      }
      if (!blocked && s.kind === "swap") {
        if(s.mirror){
          if(source.root<=t){
            source.x=s.mirror.x;source.y=s.mirror.y;
            emit("mirror",s.i,{x:source.x,y:source.y,fromX:s.fromX,fromY:s.fromY});
          }
        }else swap = true;
      }
      const stat = counts[s.i][s.j];
      if (!repeat) stat.hits++;
      if (s.segments) (stat as any).impacts = ((stat as any).impacts ?? 0) + 1;
      if (crit) stat.crits++;
      stat.damage += damage;
      const heavyHit = s.effect==="heavy" || s.effect==="stun" || s.kind==="charge";
      const victim = 1-s.i;
      const cast = shots.find(a=>a.i===victim && a.release>t);
      const strength = s.j===3 ? 0 : s.j===2 || s.effect==="root" || s.effect==="stun" || s.kind==="hook" ? 3 : heavyHit ? 2 : 1;
      const armored = cast && (cast.j===2 || cast.kind==="charge") && cast.release-t<=3
        && strength<3 && !blocked && !repeat;
      emit("hit", s.i, {
        heavy: heavyHit || s.j===2,
        x: o.x,
        y: o.y,
        ...s.contactPoint,
        damage,
        crit,
        hp: o.hp,
        j: s.j,
        ...(blocked ? { blocked: true } : {}),
      });
      let broken=false;
      if (blocked) {
        defending.counterUntil = t + 31;
        defending.strong = perfect;
        defending.until = t + 1;
        emit("block", 1 - s.i, {
          x: o.x,
          y: o.y,
          perfect,
          until: defending.counterUntil,
        });
      }
      if (
        o.hp > 0 &&
        (blocked || (t >= o.immune && (!repeat || s.hitCount === 2)))
      ) {
        const heavy =
          !repeat &&
          (["heavy", "stun"].includes(s.effect) ||
            (source.mastery === 0 && s.j === 3 && t >= source.procReady));
        if (heavy && source.mastery === 0 && s.j === 3)
          source.procReady = t + 150;
        if (perfect) continue;
        o.gauge += (heavy ? 2 : 1)+(first&&((sp===0&&s.j===2)||combo?.[0]==="slow"||combo?.[0]==="comfort")?1:0);
        if (blocked && t < o.immune)
          o.gauge = Math.min(posture.limit - 1, o.gauge);
        o.decay = t + posture.decayDelay;
        if (o.gauge >= posture.limit) {
          defending.counterUntil = 0;
          defending.blocking = false;
          o.gauge = 0;
          broken=true;
          o.stun = t + posture.weak;
          // Breaking posture readies the basic attack, never a skill or a free hit.
          if (posture.refreshBasicOnBreak) source.ready[3] = t;
          o.immune = o.stun + posture.protection;
          emit("stun", s.i, { until: o.stun, protectedUntil: o.immune });
        }
      }
      if (cast && o.hp>0 && (broken || (!repeat && !blocked))) {
        const required = cast.j===3 ? 1 : cast.j===2 ? 3 : 2;
        if (broken || (!armored && strength>=required && t>=o.interruptSafe && t>=o.immune)) {
          shots.splice(shots.indexOf(cast),1);
          o.interruptSafe=t+30;
          const remaining=Math.max(0,o.ready[cast.j]-t);
          const refund=cast.j===3 ? 0 : Math.floor(remaining/2);
          o.ready[cast.j]-=refund;
          emit("interrupt",victim,{x:o.x,y:o.y,j:cast.j,castTick:cast.castTick,refund,broken});
        } else if (armored) {
          emit("armor",victim,{x:o.x,y:o.y,j:cast.j});
        }
      }
      if (repeat || blocked) continue;
      if (!armored && s.j !== 3 && o.brace <= t && o.immune <= t) {
        o.stagger = t + (s.j === 2 ? 8 : 5);
        o.brace = o.stagger + 24;
        emit("stagger", s.i, { until: o.stagger });
      }
      if (Object.hasOwn(extraEffects, s.effect)) {
        const until = t + Math.round((s.effect === "root" ? 18 : 30)*(t<o.controlEnd?.5:1));
        o.controlEnd=t+75;
        o[s.effect] = until;
        emit(s.effect, s.i, { until });
      }
      if (s.effect === "slow") {
        o.slow = t + 30;
        emit("slow", s.i, { until: o.slow });
      }
      const current =
        s.effect === "pull" || ["swap", "counter", "link"].includes(s.kind);
      const angle = Math.atan2(
          o.y - (current ? source.y : s.fromY),
          o.x - (current ? source.x : s.fromX),
        ),
        force =
          s.effect === "pull" || (s.kind==="hook"&&!blocked)
            ? -Math.min(s.kind==="hook"?(s.evolution==="pull"?200:140):80, Math.max(0, dist - 96))
            : s.effect === "push"
              ? 64
              : (armored ? 4 : s.j===3 ? 12
                : s.j===2 ? 24 : heavyHit ? 18 : 12) * (t<o.recoilUntil ? .5 : 1);
      o.recoilUntil=t+12;
      impulses[1 - s.i][0] += Math.cos(angle) * force;
      impulses[1 - s.i][1] += Math.sin(angle) * force;
    }
    if (swap) {
      const [a, b] = players;
      [a.x, b.x] = [b.x, a.x];
      [a.y, b.y] = [b.y, a.y];
    }
    players.forEach((p, i) => {
      const startX=p.x, startY=p.y;
      p.x += impulses[i][0];
      p.y += impulses[i][1];
      p.x = clamp(p.x, left, 1080 - left);
      p.y = clamp(p.y, top, 520 - top);
      if (record && (startX!==p.x || startY!==p.y))
        emit("recoil",i,{x:startX,y:startY,dx:p.x-startX,dy:p.y-startY});
    });
    const [a, b] = players;
    const dist = Math.hypot(a.x - b.x, (a.y - b.y) * 0.72);
    if (dist < 96) {
      // Move the pair together when a wall blocks one side.
      const dx = dist ? ((a.x - b.x) * 48) / dist : -48,
        dy = dist ? ((a.y - b.y) * 48) / dist : 0;
      const cx = clamp(
        (a.x + b.x) / 2,
        left + Math.abs(dx),
        1080 - left - Math.abs(dx),
      );
      const cy = clamp(
        (a.y + b.y) / 2,
        top + Math.abs(dy),
        520 - top - Math.abs(dy),
      );
      a.x = cx + dx;
      b.x = cx - dx;
      a.y = cy + dy;
      b.y = cy - dy;
    }
    // When both fighters stay pinned along the same rail, ease the pair
    // inward together without changing their spacing or facing.
    const railX=Math.max(a.x,b.x)-left<49 ? 1 : 1080-left-Math.min(a.x,b.x)<49 ? -1 : 0;
    const railY=Math.max(a.y,b.y)-top<49 ? 1 : 520-top-Math.min(a.y,b.y)<49 ? -1 : 0;
    crowdedTicks=(railX || railY) && dist<202 ? crowdedTicks+1 : 0;
    if(crowdedTicks>=42) for(const p of players){
      p.x+=railX*3;
      p.y+=railY*3;
    }
    for(const shot of shots){
      if(shot.castTick===t&&shot.landing){
        shot.landing.x=players[shot.i].x;
        shot.landing.y=players[shot.i].y;
      }
    }
    if (record)
      frames.push(
        players.map((p, i) => [
          Math.round(p.x),
          Math.round(p.y),
          p.hp,
          t < p.stun ? posture.limit : p.gauge,
          Math.max(0, p.stun - t),
          Math.max(0, p.immune - t),
          Number(guards[i].blocking),
        ]),
      );
    if (!players[0].hp || !players[1].hp || t === 1800) break;
  }
  const hp = players.map((p) => p.hp),
    winner = hp[0] === hp[1] ? -1 : hp[0] > hp[1] ? 0 : 1;
  return {
    seed,
    map,
    ...(signal ? { signal } : {}),
    version: 29,
    input,
    frames,
    events,
    t,
    hp,
    winner,
    report: {
      tactics,
      statusBenefits,
      // Victim side, chronological. Three largest losses plus first low HP and KO.
      keyLosses: losses.map(row => {
        const top = new Set([...row].sort((a,b) => b.damage - a.damage).slice(0,3));
        const low = row.find(e => e.hp < 450);
        return row.filter(e => top.has(e) || e === low || e.hp <= 0);
      }),
      defense: players.map((_, i) => {
        const own = events.filter((e) => e.i === i);
        return {
          blocks: own.filter((e) => e.type === "block").length,
          perfect: own.filter((e) => e.type === "block" && e.perfect).length,
          counters: own.filter((e) => e.type === "riposte").length,
        };
      }),
      counts: counts.map((row) =>
        row.map((s) => ({
          ...s,
          accuracy: Math.round((10000 * s.hits) / (s.casts || 1)) / 10000,
        })),
      ),
      failure: players.map(
        (p, i) =>
          events.find((e) => e.type === "hit" && e.i !== i && e.hp < 450)?.t ??
          null,
      ),
      decisions: events.filter((e) =>
        ["dodge", "cast", "retreat", "chase", "block", "riposte"].includes(
          e.type,
        ),
      ),
      statuses: events.filter((e) => e.until),
      health: events.filter((e) => e.type === "hit"),
    },
  };
}
