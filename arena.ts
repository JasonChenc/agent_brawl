export const omens = {
  wind: ["疾风", "双方移速提高 20%"],
  surge: ["超频", "双方技能冷却缩短 20%"],
  armor: ["坚壁", "双方减伤增加 8 个百分点"],
};
export const signals = ["wind", "surge", "armor"] as const;
export function weekly(time: number) {
  return signals[Math.floor((time + 3 * 86400000) / 604800000) % 3];
}
export const plans = {
  default: "沿用原战术",
  rush: "主动压制",
  guard: "防守反击",
  kite: "保持距离",
  break: "优先破防",
  burst: "残血追击",
};
export function strategy(f: any, plan: string) {
  if (!plan || plan === "default") return f;
  const heavy = f.skills.findIndex((s) => s.effect === "heavy");
  const extra = {
    rush: [
      ["always", "Q"],
      ["always", "attack"],
    ],
    guard: [
      ["near", "attack"],
      ["always", "W"],
    ],
    kite: [
      ["incoming", "dodge"],
      ["near", "retreat"],
      ["always", "attack"],
    ],
    break: [["always", "QWR"[heavy < 0 ? 2 : heavy]]],
    burst: [
      ["weak", "R"],
      ["always", "attack"],
    ],
  }[plan];
  const front = extra.map(([when, action]) => ({ when, action }));
  return {
    ...f,
    guardStyle:
      { rush: "aggressive", guard: "counter", kite: "agile" }[plan] ||
      f.guardStyle,
    rules: [
      ...front,
      ...f.rules.filter(
        (v) =>
          !front.some((x) => x.action === v.action && x.when === v.when) &&
          (plan !== "burst" || v.action !== "R"),
      ),
    ].slice(0, 12),
  };
}
