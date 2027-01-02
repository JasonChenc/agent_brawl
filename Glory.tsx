import {PixelMedal} from "./PixelMedal";
import { tr } from "./i18n";

import { schemeName } from "./controls";
import React, { useState } from "react";
import { badges, badge, dailyTasks, frameDays } from "./career";
import { plans } from "./arena";
import { museConfigs as presets } from "./engine";

export function Medal({ id }) {
  const b = badge(id);
  if (!b) return null;
  const color = ["#f29468", "#88ddff", "#ffdf70"][b.tier];
  return (
    <span style={{ color }} className="honor" data-tier={b.tier}>
      <PixelMedal stat={b.stat} tier={b.tier}/>
      {tr(b.name)}
    </span>
  );
}
type Pins = { pins:string[], busy:boolean, wear:(ids:string[])=>Promise<void> };

export function PinBar({pins,busy,wear}:Pins) {
  return <div className="medalSlots" aria-live="polite">
    <b>{tr("已佩戴")} {pins.length}/3</b>
    {pins.map(id=><button key={id} disabled={busy} title={tr("卸下")}
      aria-label={tr("卸下")+" "+tr(badge(id).name)}
      onClick={()=>wear(pins.filter(k=>k!==id))}><Medal id={id}/> ×</button>)}
  </div>;
}

export function PinAction({id,pins,busy,wear}:Pins & {id:string}) {
  const dialog=React.useRef<HTMLDialogElement>(null);
  const on=pins.includes(id), full=!on && pins.length>=3;
  return <>
    <button className={on?"":"yellow"} disabled={busy} onClick={()=>{
      if(full) dialog.current?.showModal();
      else wear(on?pins.filter(k=>k!==id):[...pins,id]);
    }}>{tr(on?"卸下":full?"替换":"佩戴")}</button>
    {full && <dialog className="choosePin" ref={dialog} aria-label={tr("替换徽章")}
      onKeyDown={e=>e.stopPropagation()} onClick={e=>e.stopPropagation()}>
      <Medal id={id}/>
      <p>{tr("已佩戴 3 枚，请选择要换下的徽章")}</p>
      {pins.map(k=><button key={k} disabled={busy} onClick={()=>{
        dialog.current?.close();
        wear(pins.map(old=>old===k?id:old));
      }}><Medal id={k}/></button>)}
      <button onClick={()=>dialog.current?.close()}>{tr("取消替换")}</button>
    </dialog>}
  </>;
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
  async function selectFrame(frame:number){
    wait(true);
    try{
      set(await api(base+"/frame",{frame}));
      await refresh();
    }finally{wait(false)}
  }
  async function wear(pins) {
    wait(true);
    try {
      set(await api(base + "/honors", { pins }));
      await refresh();
    } finally {
      wait(false);
    }
  }
  const daily = c.daily;
  return (
    <div
      className="glory"
      hidden={!["生涯", "荣耀殿堂", "方案记录"].includes(tab)}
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
            {c.ranked?.games || 0}
            {tr(" 场 · 胜 ")}
            {c.ranked?.wins || 0}
            {tr(" · 当前连胜 ")}{c.ranked?.run || 0}
            {tr(" · 最高")} {c.ranked?.streak || 0}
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
            <div className="dayCard">
              <div className="dayHead">
                <b>✦ {tr("每日任务")}</b>
                <span>{tr(daily.done ? "✓ 今日光效已激活" : "全部完成点亮今日头像")}</span>
              </div>
              <div className="dayTasks">
                {dailyTasks(daily).map(({name,value,goal}) => (
                  <div key={name} data-complete={value >= goal}>
                    <span>{tr(name)}</span>
                    <b>{value >= goal && "✓ "}{Math.min(value,goal)}/{goal}</b>
                    <i><em style={{width: Math.min(100, value / goal * 100) + "%"}} /></i>
                  </div>
                ))}
              </div>
              <div className="dayHead">
                <b>{tr("永久头像框")}</b>
                <span>{tr("累计完成")} {c.stats.days === 1 ? tr("1 天") : <>{c.stats.days || 0} {tr("天")}</>}</span>
              </div>
              <div className="daySteps">
                {frameDays.map((n,i) => (
                  <button key={n} data-unlocked={c.stats.days >= n} disabled={!item.mine||busy||!(c.stats.days>=n)}
                    aria-pressed={c.frame===i+1} onClick={()=>selectFrame(i+1)}>
                    <i data-frame={i+1}>{c.stats.days >= n ? "✓" : "✦"}</i>
                    {n === 1 ? tr("1 天") : <>{n} {tr("天")}</>}
                  </button>
                ))}
                {item.mine && <div className="frameModes">
                  <button disabled={busy} aria-pressed={(c.frame??-1)===-1} onClick={()=>selectFrame(-1)}>{tr("自动升级")}</button>
                  <button disabled={busy} aria-pressed={c.frame===0} onClick={()=>selectFrame(0)}>{tr("不佩戴")}</button>
                </div>}
              </div>
            </div>
          )}

          {item.mine && <PinBar pins={c.pins} busy={busy} wear={wear}/>}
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
              <div className="vaultPages">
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
              </div>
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
                          {info ? item.mine && <PinAction id={g.id} pins={c.pins} busy={busy} wear={wear}/> : (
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
      {item.mine && tab === "方案记录" && (
        <>
          <details className="trainingFold"><summary>{tr("平行训练场")}</summary>
          <h3>{tr("比较最近的战士方案")}</h3>
          <p>
            {tr("每版轮换站位挑战十位 AI 娘各 20 场。相同种子，不计排位或徽章。")}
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
        </details></>
      )}
    </div>
  );
}
