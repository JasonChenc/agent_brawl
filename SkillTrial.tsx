import React, { useState } from "react";
import { imprint } from "./imprint";
import { effects, compile, simulate } from "./engine";
import { strategy } from "./arena";
export function SkillTrial({ map, team, plan, copy, watch }) {
  const [raw, input] = useState("");
  let option = null,
    error = "";
  if (raw.trim())
    try {
      option = imprint(team[0], raw);
    } catch (e) {
      error =
        e.message === "此招式没有可替换的效果"
          ? e.message
          : '请粘贴 Agent 返回的完整结果，如 {"roll":42}，数字范围为 0–99。';
    }
  return (
    <details className="trialPanel">
      <summary>外部技能试炼 · 本机非排位</summary>
      <p>
        {team[0].name} 对战 {team[1].name}。让你的 Agent
        用外部数据生成一个数字，临时替换「{team[0].skills[0].name}
        」的附加效果。只影响本局，不会改动角色或积分。
      </p>
      <button
        onClick={() =>
          copy(
            '请先让我选择一个已授权的只读 Tool、Skill 或 MCP 数据源，并与我约定把结果转为 0–99 整数的规则。确认后只调用一次，失败就停止。仅返回形如 {"roll":42} 的 JSON，不返回原始数据、密钥或链接。',
          )
        }
      >
        复制提示给 Agent
      </button>
      <input
        aria-label="外部结果"
        maxLength={100}
        placeholder='粘贴结果 {"roll":42}'
        value={raw}
        onChange={(e) => input(e.target.value)}
      />
      {error && <p>{error}</p>}
      {option && (
        <p>
          {option.skill.name} · {effects[team[0].skills[0].effect]?.[0]} →{" "}
          {effects[option.key][0]}　伤害 {compile(team[0]).skills[0].damage} →{" "}
          {option.skill.damage}
          <br />
          {effects[option.key][1]}
        </p>
      )}

      <button
        disabled={!option}
        onClick={() =>
          watch({
            ...simulate(
              [strategy(option.input, plan), team[1]],
              crypto.getRandomValues(new Uint32Array(1))[0],
              true,
              undefined,
              map,
            ),
            mode: "外部技能 · " + effects[option.key][0] + " · 非排位",
          })
        }
      >
        确认并开战
      </button>
    </details>
  );
}
