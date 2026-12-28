import { tr, language } from "./i18n";
import { titles } from "./career";
import { schemeName } from "./controls";
import React, { useState } from "react";
import { badges, badge } from "./career";
import { plans } from "./arena";
import { presets } from "./engine";

export function Medal({ id }) {
  const b = badge(id);
  if (!b) return null;
  const color = ["#f29468", "#88ddff", "#ffdf70"][b.tier];
  const symbol = (badges.indexOf(b) / 3) | 0;
  return (
    <span style={{ color }} className="honor">
      <svg
        width="23"
        height="26"
        viewBox="0 0 16 18"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <path fill="#6742a8" d="M2 0h5v5H2zm7 0h5v5H9z" />
        <path fill={color} d="M1 4h14v8h-2v2h-3v2H6v-2H3v-2H1z" />
        <path fill="#27213f" d="M3 6h10v5h-2v2H5v-2H3z" />
        <path
          fill={color}
          d={
            [
              "M5 6h6v3H9v2h1v1H6v-1h1V9H5z",
              "M5 6h6v4H9v2H7v-2H5z",
              "M7 6h2v2h2v2H9v2H7v-2H5V8h2z",
              "M8 5l4 4-4 4-4-4z",
              "M5 6h2v2h3V6h2v5H5z",
              "M7 5h2v4h2v1H9v2H7v-2H5V9h2z",
            ][symbol % 6]
          }
        />
        <path fill="#fff7c5" d="M2 4h8v1H2zM2 5h1v5H2z" />
      </svg>
      {tr(b.name)}
    </span>
  );
}
export function Glory({ item, api, refresh, tab, c, set }) {
  const [only, filter] = useState(false),
    [page, turn] = useState(0),
    [scores, result] = useState<any[]>([]),
    [plan, choose] = useState("default"),
    [busy, wait] = useState(false);
  const base = "fighters/" + item.id;
  const rival = Object.entries<any>(c.rivals || {}).sort(
    (a, b) => b[1].games - a[1].games,
  )[0];
  const earned = badges.filter((b) => c.earned[b.id]);
  const groups = badges.filter(
    (b) => !b.tier && (!only || earned.some((g) => g.stat === b.stat)),
  );
  const pages = Math.ceil(groups.length / 3);
  async function wear(pins, title = c.title) {
    wait(true);
    try {
      set(await api(base + "/honors", { pins, title }));
      refresh();
    } finally {
      wait(false);
    }
  }
  const daily = c.daily;
  return (
    <div
      className="glory"
      hidden={!["生涯", "荣耀殿堂", "平行训练场"].includes(tab)}
    >
      {tab === "生涯" && (
        <>
          <h3>
            {tr(c.rank)}
            {tr(" · 排位分 ")}
            {item.elo}　{tr(c.style ?? "初登擂台")}
          </h3>
          <p>
            {tr("计入生涯 ")}
            {c.stats.games || 0}
            {tr(" 场 · 胜 ")}
            {c.stats.wins || 0}
            {tr(" · 最高")} {c.stats.streak || 0}
            {tr(" 连胜")}
          </p>
          {rival && (
            <p>
              {tr("交手最多 · ")}
              {rival[1].name}　{rival[1].games}
              {tr(" 场 ")}
              {rival[1].wins}
              {tr(" 胜")}
            </p>
          )}
        </>
      )}{" "}
      {tab === "荣耀殿堂" && (
        <>
          {item.mine && (
            <p>
              {tr("今日排位 · 对战 ")}
              {Math.min(daily.games, 2)}
              {tr("/2 格挡")} {Math.min(daily.blocks, 3)}
              {tr("/3 对手武器")} {Math.min(daily.weapons.length, 2)}/2{" "}
              {daily.done ? "✓" : ""}
            </p>
          )}

          {item.mine && (
            <label>
              {tr("战士称号")}
              <select
                className="max-w-full"
                value={c.title}
                disabled={busy || !c.stats.games}
                onChange={(e) => wear(c.pins, e.target.value)}
              >
                <option value="">
                  {tr(c.stats.games ? "不佩戴称号" : "完成首场排位解锁")}
                </option>
                {titles.map((t) => (
                  <option
                    key={t.name}
                    value={t.name}
                    disabled={!t.ready(c.stats)}
                  >
                    {tr(t.name)}
                    {tr(!t.ready(c.stats) ? " · " + t.goal : "")}
                  </option>
                ))}
              </select>
            </label>
          )}
          <div className="folio vaultHead">
            <b>{tr("徽章收藏")}</b>
            {tr("已获 ")}
            {earned.length} / {badges.length}
            <button
              aria-pressed={only}
              className={only ? "yellow" : ""}
              onClick={() => {
                filter(!only);
                turn(0);
              }}
            >
              {tr("只看已获得")}
            </button>
            {pages > 1 && (
              <>
                <button disabled={!page} onClick={() => turn(page - 1)}>
                  {tr("上一页")}
                </button>
                {page + 1} / {pages}
                <button
                  disabled={page + 1 >= pages}
                  onClick={() => turn(page + 1)}
                >
                  {tr("下一页")}
                </button>
              </>
            )}
          </div>
          <small className="vaultHint">
            {tr("每日 UTC 零点重置 · 同一对手每日前 5 场排位计入进度")}
          </small>
          {only && !earned.length && (
            <p>{tr("尚未获得徽章，参加排位赛可积累进度。")}</p>
          )}
          {groups.slice(page * 3, page * 3 + 3).map((b) => {
            const group = badges.filter((g) => g.stat === b.stat);
            const value = c.stats[b.stat] || 0;
            const goal = (group.find((g) => !c.earned[g.id]) ?? group[2]).goal;
            return (
              <div className="honorRow" key={b.stat}>
                <small>
                  {tr(b.desc)}　{value} / {goal}
                </small>
                <progress value={value} max={goal} />
                <div className="honorList">
                  {group
                    .filter((g) => !only || c.earned[g.id])
                    .map((g) => {
                      const info = c.earned[g.id],
                        on = c.pins.includes(g.id);
                      return (
                        <div
                          key={g.id}
                          className={
                            info ? (on ? "pinned" : "earned") : "locked"
                          }
                        >
                          <Medal id={g.id} />
                          {info ? (
                            <>
                              <a
                                title={tr(
                                  new Date(info.at).toLocaleString(language),
                                )}
                                href={"/?match=" + info.match}
                              >
                                {tr(schemeName(info.version))}
                                {tr(" · 回放 ↗")}
                              </a>
                              {item.mine && (
                                <button
                                  disabled={busy || (!on && c.pins.length >= 3)}
                                  onClick={() =>
                                    wear(
                                      on
                                        ? c.pins.filter((k) => k !== g.id)
                                        : [...c.pins, g.id],
                                    )
                                  }
                                >
                                  {tr(on ? "卸下" : "佩戴")}
                                </button>
                              )}
                            </>
                          ) : (
                            <small>
                              {tr(g.goal)}
                              {tr(" 解锁")}
                            </small>
                          )}
                        </div>
                      );
                    })}
                </div>
              </div>
            );
          })}
        </>
      )}
      {item.mine && tab === "平行训练场" && (
        <>
          <h3>{tr("比较最近的战士方案")}</h3>
          <p>
            {tr("每版轮换站位挑战六名预设各 20 场。相同种子，不计排位或徽章。")}
          </p>
          <select
            aria-label={tr("训练策略")}
            value={plan}
            onChange={(e) => {
              choose(e.target.value);
              result([]);
            }}
            disabled={busy}
          >
            {Object.entries(plans).map(([k, v]) => (
              <option key={k} value={k}>
                {tr(v)}
              </option>
            ))}
          </select>
          <button
            disabled={busy}
            onClick={async () => {
              wait(true);
              try {
                result(
                  await api(base + "/train", {
                    plan,
                    versions: Array.from(
                      { length: Math.min(3, item.v) },
                      (_, i) => item.v - i,
                    ),
                  }),
                );
              } finally {
                wait(false);
              }
            }}
          >
            {tr(busy ? "模拟中…" : "开始训练")}
          </button>
          {scores.length > 0 && (
            <table>
              <thead>
                <tr>
                  <th>{tr("得分率")}</th>
                  {scores.map((s) => (
                    <th key={s.v}>
                      {tr(schemeName(s.v))}
                      {s.v === item.v && <em>{tr(" · 使用中")}</em>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...presets.map((p) => p.name), "胜 / 平", "平均耗时"].map(
                  (label, i) => (
                    <tr key={i}>
                      <td>{tr(label)}</td>
                      {scores.map((s) => (
                        <td key={s.v}>
                          {i < presets.length
                            ? s.scores[i] + "%"
                            : i === presets.length
                              ? s.wins + " / " + s.draws
                              : s.seconds + "s"}
                        </td>
                      ))}
                    </tr>
                  ),
                )}
              </tbody>
            </table>
          )}
          <small>{tr("平局计半分")}</small>
        </>
      )}
    </div>
  );
}
