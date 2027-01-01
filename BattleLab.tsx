import React, { useEffect, useRef, useState } from "react";
import { type CollisionProbe, presets, simulate } from "./engine";
import { arenas } from "./maps";
import { seasonAt, seasons, weatherFor, encounterFor } from "./world";
import { signals, omens } from "./arena";

function region(probe: CollisionProbe, width: number, height: number) {
  let path = "";
  for (let y = 2; y < height; y += 4) {
    let start = -1;
    for (let x = 2; x < width + 4; x += 4) {
      if (x < width && probe.contains({ x, y })) {
        if (start < 0) start = x;
      } else if (start >= 0) {
        path += "M" + (start-2) + " " + (y-2) + "h" + (x-start) + "v4H" + (start-2) + "Z";
        start = -1;
      }
    }
  }
  return path;
}

export default function BattleLab({ t, copies, clear }: {
  t: (key: string) => string;
  copies: ({ build: unknown; label: string; id: string } | null)[];
  clear: () => void;
}) {
  const [rows, setRows] = useState<any[]>([]);
  const [running, run] = useState(false);
  const [picked, pick] = useState(0);
  const [tick, seek] = useState(0);
  const timer = useRef<number>(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  function stop() {
    clearTimeout(timer.current);
    run(false);
  }
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const n = (key: string) => Number(f.get(key));
    const input = ["left", "right"].map((key, side) =>
      f.get(key) === "copy" ? structuredClone(copies[side]!.build) : presets[n(key)]
    );
    const map = n("map"),
      season = n("season"),
      signal = String(f.get("signal")) || undefined;
    const results: any[] = [];
    setRows([]);
    pick(0);
    seek(0);
    run(true);
    function step() {
      const seed = (n("seed") + results.length) >>> 0;
      const m = simulate(input, seed, true, signal, map);
      results.push({
        seed,
        winner: m.winner,
        hp: m.hp,
        weather: weatherFor(map, season, seed),
        encounter: encounterFor(seed),
        input,
        map,
        signal,
      });
      setRows([...results]);
      if (results.length < n("count"))
        timer.current = window.setTimeout(step, 0);
      else run(false);
    }
    step();
  }
  const row = rows[picked];
  const { match, probes } = React.useMemo(() => {
    const probes: CollisionProbe[] = [];
    const match = row ? simulate(row.input, row.seed, true, row.signal, row.map, p => probes.push(p)) : null;
    return { match, probes };
  }, [row]);
  const arena = arenas[row?.map ?? 0];
  const frame = match?.frames[tick];
  const hits = match?.events.filter((e) => e.type === "hit") ?? [];
  const names = presets.map((p) => p.name);
  const options = (items: string[]) =>
    items.map((label, i) => (
      <option key={i} value={i}>
        {t(label)}
      </option>
    ));
  return (
    <section className="battleLab">
      <h2>{t("测试实验室")}</h2>
      <p>{t("仅在浏览器模拟，不写入战绩、排位或活动进度。")}</p>
      <form
        onSubmit={submit}
        onChange={() => {
          setRows([]);
          pick(0);
          seek(0);
        }}
      >
        <fieldset disabled={running} className="compose">
          {["left", "right"].map((key, side) => {
            const copy = copies[side];
            return (
              <label key={key + Boolean(copy)}>
                {t(side ? "右方" : "左方")}
                <select name={key} defaultValue={copy ? "copy" : side}>
                  {copy && <option value="copy">{copy.label} · {copy.id}</option>}
                  {options(names)}
                </select>
              </label>
            );
          })}
          {copies.some(Boolean) && (
            <button type="button" onClick={() => {
              clear();
              setRows([]);
              pick(0);
              seek(0);
            }}>{t("清除副本")}</button>
          )}
          <label>
            {t("地图")}
            <select name="map">{options(arenas.map((a) => a.name))}</select>
          </label>
          <label>
            {t("季节")}
            <select name="season" defaultValue={seasonAt(Date.now())}>
              {options(seasons)}
            </select>
          </label>
          <label>
            {t("战场效果")}
            <select name="signal">
              <option value="">{t("无")}</option>
              {signals.map((k) => (
                <option key={k} value={k}>
                  {t(omens[k][0])}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t("起始种子")}
            <input
              name="seed"
              type="number"
              min={0}
              max={4294967295}
              required
              defaultValue={173}
            />
          </label>
          <label>
            {t("模拟场次")}
            <input
              name="count"
              type="number"
              min={1}
              max={100}
              required
              defaultValue={1}
            />
          </label>
          <button>{t("运行模拟")}</button>
        </fieldset>
        {running && (
          <button type="button" onClick={stop}>
            {t("停止模拟")}
          </button>
        )}
      </form>
      {match && frame && (
        <>
          <output>
            {rows.length} · {t("左胜 / 平 / 右胜")}{" "}
            {[0, -1, 1]
              .map((i) => rows.filter((r) => r.winner === i).length)
              .join(" / ")}
          </output>
          <article>
            <select
              aria-label={t("起始种子")}
              value={picked}
              onChange={(e) => {
                pick(Number(e.target.value));
                seek(0);
              }}
            >
              {rows.map((r, i) => (
                <option key={i} value={i}>
                  #{r.seed} · {t(r.weather)} · {t(r.encounter ?? "无")}
                </option>
              ))}
            </select>
            <p>
              {t("剩余生命")} {row.hp.join(" / ")}
            </p>
            <svg
              viewBox={"0 0 " + arena.width + " " + arena.height}
              width="100%"
              style={{ background: "#0d0e1e" }}
            >
              {probes.filter(p => p.t === tick).map((p,i) => (
                <path key={i} d={region(p, arena.width, arena.height)}
                  fill={p.side ? "#ff947a" : "#84e6d4"} opacity=".3" />
              ))}
              {frame.map(([x, y, hp], i) => (
                <g
                  key={i}
                  transform={"translate(" + x + " " + y + ")"}
                  fill={i ? "#ff947a" : "#84e6d4"}
                >
                  <circle r="14" />
                  <text y="-24" textAnchor="middle" fontSize="28">
                    {hp}
                  </text>
                </g>
              ))}
              {hits
                .filter((e) => e.t === tick)
                .map((e, i) => (
                  <g key={i} transform={"translate(" + e.x + " " + e.y + ")"}>
                    <circle
                      r="22"
                      fill="none"
                      stroke="#ffdb87"
                      strokeWidth="4"
                    />
                    <text fill="#ffdb87" y="48" fontSize="32">
                      −{e.damage}
                    </text>
                  </g>
                ))}
            </svg>
            <small>{t("色块为攻击范围，金圈为实际命中。")}</small>
            <label>
              {t("战斗帧")} {tick} / {match.t}
              <input
                type="range"
                min={0}
                max={match.frames.length - 1}
                value={tick}
                onChange={(e) => seek(+e.target.value)}
              />
            </label>
            <select
              aria-label={t("命中记录")}
              value=""
              onChange={(e) => seek(Number(e.target.value))}
            >
              <option value="" disabled>
                {t("命中记录")} · {hits.length}
              </option>
              {hits.map((e, i) => (
                <option key={i} value={e.t}>
                  #{e.t} · {t(e.i ? "右方" : "左方")} · −{e.damage}
                </option>
              ))}
            </select>
          </article>
        </>
      )}
    </section>
  );
}
