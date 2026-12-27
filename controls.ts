export const skillActions = ["Q", "W", "R"];
export const skillLabels = skillActions.map((_, i) => "技能 " + (i + 1));
export const actionLabel = (action: string) =>
  skillLabels[skillActions.indexOf(action)] ??
  { attack: "普攻", chase: "追击", retreat: "后撤", dodge: "闪避" }[action] ??
  action;

export function schemeName(v?: number) {
  return !v ? "当时的方案" : v === 1 ? "初始方案" : "第 " + v + " 套方案";
}
