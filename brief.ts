import { focuses } from "./engine";
export const weapons = ["长剑", "法杖", "战斧", "臂炮", "长弓", "短刃"];
export const stats = focuses.map((x) => "80 点全投" + x);
export const directions = [
  {
    label: "配点",
    options: ["均衡发展", ...stats],
    hint: "攻击 50、攻速 20、暴击率 10",
  },
  { label: "武器", options: weapons, hint: "双持冰晶短刃，以短刃为基础" },
  {
    label: "技能",
    options: ["近战突进", "远程射击", "范围攻击"],
    hint: "战斧冲锋，落地震出一圈冲击波",
  },
  {
    label: "外观",
    options: ["白发斗笠浪人", "霓虹机甲", "月影刺客", "星空法师"],
    hint: "银发、红披风，肩头有漂浮灵剑",
  },
];
