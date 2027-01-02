import {tacticSequence} from "./selfSkills";
import { tr } from "./i18n";
import { skillLabels } from "./controls";
import React from "react";
import { guardStyles } from "./engine";

export const conditions = {
  always: "无条件",
  incoming: "即将被击中时",
  engaged:"敌人在普攻范围内",
  afflicted:"自身有可净化的异常",
  unshielded:"自身没有护盾",
  unbuffed:"自身没有强化状态",
  wounded:"自身生命低于 70%",
  hurt: "自己生命低于 30% 时",
  weak: "敌人生命低于 30% 时",
  near: "距离小于 150 时",
  blocking: "敌人正在格挡",
  strained: "自身架势达到 4 格",
  poisoned: "敌人中毒时",
  bleeding: "敌人流血时",
  broken: "敌人破防时",
  far: "距离大于 300 时",
};
const plans = [
  ["贴身猛攻", "aggressive", "Q R W attack chase", "主动追击，贴身输出"],
  [
    "远程拉扯",
    "agile",
    "incoming:dodge W Q R attack near:retreat",
    "边打边退，保持距离",
  ],
  ["防守反击", "counter", "weak:R near:W Q attack R W", "格挡反击，残血收割"],
  ["攻守兼备", "balanced", "incoming:dodge R Q W attack", "遇险闪避，伺机出击"],
];
export function Tactics({ f, value, onChange }) {
  const { guardStyle, rules } = value;
  const [atk, rate, , def, crit = 10, damage = 10] = f.points;
  const recommended =
    def >= 20
      ? "counter"
      : f.points[2]>=20
        ? "agile"
        : atk + rate + crit + damage >= 50
          ? "aggressive"
          : "balanced";
  const slots = rules.flatMap((r, i) =>
    r.when === "always" && ["Q", "W", "R"].includes(r.action) ? [i] : [],
  );
  const drag = React.useRef<number | null>(null);
  function move(from: number, to: number) {
    if (from === to || slots[from] === undefined || slots[to] === undefined)
      return;
    const ordered = slots.map((i) => rules[i]);
    ordered.splice(to, 0, ...ordered.splice(from, 1));
    const next = rules.slice();
    slots.forEach((i, j) => (next[i] = ordered[j]));
    replace(next);
  }
  const sequenceKey = rules
    .map((r) => (r.when === "always" ? r.action : r.when + ":" + r.action))
    .join(" ");
  const active = plans.find(
    ([, style, sequence]) => style === guardStyle && tacticSequence(f.skills,sequence) === sequenceKey,
  )?.[0];
  const actions = {
    Q: tr(skillLabels[0]) + " · " + f.skills[0].name,
    W: tr(skillLabels[1]) + " · " + f.skills[1].name,
    R: tr(skillLabels[2]) + " · " + f.skills[2].name,
    attack: "普攻",
    dodge: "闪避",
    chase: "追击",
    retreat: "后撤",
  };
  function replace(next) {
    onChange({ ...value, rules: next });
  }
  function shift(i, j) {
    const next = rules.slice();
    [next[i], next[j]] = [next[j], next[i]];
    replace(next);
  }
  function options(items) {
    return Object.entries(items).map(([k, v]) => (
      <option key={k} value={k}>
        {items === actions && ["Q", "W", "R"].includes(k)
          ? String(v)
          : tr(String(v))}
      </option>
    ));
  }
  const unused = ["Q", "W", "R"].filter(
    (k) => !rules.some((r) => r.action === k),
  );
  return (
    <div className="tactics">
      <div className="planHeading">
        <b>{tr("快捷预设")}</b>
        <small>{tr("选择一种打法即可开战，切换会重置防守和行动顺序")}</small>
        <button
          onClick={() =>
            onChange({ guardStyle: f.guardStyle ?? "balanced", rules: f.rules })
          }
        >
          {tr("恢复原方案")}
        </button>
      </div>
      <div className="plans">
        {plans.map(([name, style, sequence, desc]) => (
          <button
            key={name}
            aria-pressed={active === name}
            onClick={() =>
              onChange({
                guardStyle: style,
                rules: tacticSequence(f.skills,sequence).split(" ").map((pair) => {
                  const [a, b] = pair.split(":");
                  return b
                    ? { when: a, action: b }
                    : { when: "always", action: a };
                }),
              })
            }
          >
            <strong>{tr(name)}</strong>
            {recommended === style && <em>{tr("推荐")}</em>}
            <small>{tr(desc)}</small>
          </button>
        ))}
      </div>
      <p>
        {tr("当前 · ")}
        {tr(active ?? "自定义战术")}　{tr(guardStyles[guardStyle][1])}
      </p>
      <div className="guardModes" role="group" aria-label={tr("防守策略")}>
        <b>{tr("防守策略")}</b>
        {Object.entries(guardStyles).map(([key, [label, description]]) => (
          <button
            key={key}
            title={tr(description)}
            aria-pressed={guardStyle === key}
            onClick={() => onChange({ ...value, guardStyle: key })}
          >
            {tr(label)}
          </button>
        ))}
      </div>
      <details className="priority">
        <summary>{tr("技能优先级")}</summary>
        <p>
          {tr(
            "拖动或用箭头调整常规技能。冷却中或打不到时跳过，普攻和追击自动处理。",
          )}
        </p>
        {rules.some(
          (r) => r.when !== "always" && ["Q", "W", "R"].includes(r.action),
        ) && <p>{tr("有条件的技能保留原优先级，可在高级战术中调整。")}</p>}
        <div className="skillOrder">
          {slots.map((slot, i) => {
            const name =
              f.skills[["Q", "W", "R"].indexOf(rules[slot].action)].name;
            return (
              <div
                key={slot}
                draggable
                onDragStart={(e) => {
                  drag.current = i;
                  e.dataTransfer.setData("text/plain", name);
                }}
                onDragEnd={() => (drag.current = null)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (drag.current !== null) move(drag.current, i);
                  drag.current = null;
                }}
              >
                <b>{i + 1}</b>
                <span>{name}</span>
                <button
                  disabled={!i}
                  aria-label={tr("提前") + " " + name}
                  onClick={() => move(i, i - 1)}
                >
                  ←
                </button>
                <button
                  disabled={i === slots.length - 1}
                  aria-label={tr("推迟") + " " + name}
                  onClick={() => move(i, i + 1)}
                >
                  →
                </button>
              </div>
            );
          })}
        </div>
      </details>
      {!!unused.length && (
        <p style={{ color: "#ffd077" }}>
          {tr("未安排的技能不会释放 · ")}
          {unused.map((k) => actions[k]).join(" / ")}
        </p>
      )}
      <RuleWarnings rules={rules} />
      <details className="fineTune">
        <summary>
          {tr("高级战术（")}
          {rules.length}/12{tr(" 条规则）")}
        </summary>

        <p>
          {tr(
            "先判断格挡和反击，再从上到下执行第一条可用规则。技能冷却或超出射程时跳到下一条。",
          )}
        </p>
        {rules.map((r, i) => (
          <div className="ruleLine" key={i}>
            <span>{i + 1}</span>
            {["when", "action"].map((k) => (
              <select
                key={k}
                aria-label={tr(
                  "第" + (i + 1) + "条" + (k === "when" ? "条件" : "动作"),
                )}
                value={r[k]}
                onChange={(e) =>
                  replace(
                    rules.map((row, j) =>
                      j === i ? { ...row, [k]: e.target.value } : row,
                    ),
                  )
                }
              >
                {options(k === "when" ? conditions : actions)}
              </select>
            ))}
            <button
              aria-label={tr("上移第" + (i + 1) + "条")}
              disabled={!i}
              onClick={() => shift(i, i - 1)}
            >
              ↑
            </button>
            <button
              aria-label={tr("下移第" + (i + 1) + "条")}
              disabled={i === rules.length - 1}
              onClick={() => shift(i, i + 1)}
            >
              ↓
            </button>
            <button
              aria-label={tr("删除第" + (i + 1) + "条")}
              onClick={() => replace(rules.filter((_, j) => j !== i))}
            >
              ×
            </button>
          </div>
        ))}
        <button
          disabled={rules.length >= 12}
          onClick={() =>
            replace([...rules, { when: "near", action: "attack" }])
          }
        >
          {tr("＋ 添加规则 ")}
          {rules.length}/12
        </button>
        <p>{tr("无可用规则时自动普攻或追击，灵活策略会尝试拉开距离。")}</p>
      </details>
    </div>
  );
}

export function RuleWarnings({ rules }) {
  const warnings = rules
    .map((r, i) => {
      const previous = rules.findIndex(
        (p, j) =>
          j < i &&
          (p.when === "always" || p.when === r.when) &&
          p.action === r.action,
      );
      if (previous >= 0) return [i + 1, previous + 1, tr("重复动作")];
      const move = rules.findIndex(
        (p, j) =>
          j < i &&
          (p.when === "always" || p.when === r.when) &&
          ["retreat", "chase"].includes(p.action),
      );
      if (move >= 0) return [i + 1, move + 1, tr("移动可能阻挡后续动作")];
    })
    .filter(Boolean);
  return warnings.length ? (
    <div className="ruleWarning" role="status">
      {warnings.map(([line, source, label]) => (
        <p key={line}>
          #{line} ← #{source} · {label}
        </p>
      ))}
    </div>
  ) : null;
}
