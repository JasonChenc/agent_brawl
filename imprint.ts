import { compile, effects, trial } from "./engine";
export function imprint(f: any, raw: string) {
  const data = JSON.parse(raw);
  if (
    !data ||
    Object.keys(data).length !== 1 ||
    !Number.isInteger(data.roll) ||
    data.roll < 0 ||
    data.roll > 99
  )
    throw Error("请粘贴仅含 roll 的 JSON，数值为 0 到 99 的整数");
  const keys = Object.keys(effects).filter(
    (k) => k !== f.skills[0].effect && trial(f, k).skills[0].power >= 1,
  );
  if (!keys.length) throw Error("此招式没有可替换的效果");
  const key = keys[data.roll % keys.length];
  const input = trial(f, key);
  const skill = compile(input).skills[0];
  return { input, key, skill, roll: data.roll };
}
