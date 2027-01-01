import { useEffect, useState } from "react";
import { language, tr } from "./i18n";
import {
  simulate,
  museConfigs as presets,
  focuses,
  effects,
  guardStyles,
} from "./engine";
import { arenas } from "./maps";
import { conditions } from "./Tactics";
import { actionLabel } from "./controls";
import { supportNames } from "./supports";

const t = (cn: string, tw: string, en: string) =>
  language === "en" ? en : language === "zh-TW" ? tw : cn;
const ranged = {
  bolt: "弹道",
  blast: "爆炸",
  dash: "突进",
  beam: "穿透光束",
  fan: "扇形散射",
  pulse: "环形震荡",
};
type Build = {
  supports?: string[][];
  weapon: number;
  points: number[];
  guardStyle?: string;
  rules: { when: string; action: string }[];
  skills: {
    name: string;
    delivery: string;
    effect: string;
    power: number;
    range: number;
  }[];
};
type Props = { current: Build; next: Build; versions?: [number, number] };
const total = presets.length * 2;
const empty = () => ({
  wins: 0,
  draws: 0,
  damage: 0,
  ticks: 0,
  opponents: presets.map(() => 0),
});

export function DraftComparison({ current, next, versions }: Props) {
  const [all, showAll] = useState(false);
  const rows: string[][] = [];
  function row(title: string, values: string[]) {
    rows.push([title, ...values]);
  }
  const pair = [current, next];
  focuses.forEach((name, i) =>
    row(
      tr(name),
      pair.map((b) => String(b.points[i] ?? 10)),
    ),
  );
  row(
    t("防守", "防守", "Guard"),
    pair.map((b) => tr(guardStyles[b.guardStyle ?? "balanced"][0])),
  );
  next.skills.forEach((_, i) => {
    const slot = ["Q", "W", "R"][i];
    row(
      slot,
      pair.map((b) => {
        const s = b.skills[i];
        const form = ranged[s.delivery];
        return [
          s.name,
          tr(form ?? s.delivery),

          t("威力", "威力", "Power") + " " + s.power,
          t("射程档", "射程檔", "Range tier") + " " + s.range,
        ].join(" · ");
      }),
    );
    row(slot + " · " + tr("技能进化"), pair.map(b => {
      const key = b.supports?.[i]?.[0];
      return key ? tr(supportNames[key]?.[0] ?? key) : t("原招", "原招", "Base");
    }));
    row(slot + " · " + tr("附加效果"), pair.map(b => {
      const key = b.skills[i].effect;
      return tr(effects[key]?.[0] ?? key);
    }));
  });
  for (let i = 0; i < Math.max(current.rules?.length ?? 0, next.rules?.length ?? 0); i++) {
    row(
      t("战术", "戰術", "Rule") + " " + (i + 1),
      pair.map((b) => {
        const r = b.rules?.[i];
        return r
          ? tr(conditions[r.when]) + " → " + tr(actionLabel(r.action))
          : "—";
      }),
    );
  }
  const changes = rows.filter(([, a, b]) => a !== b);
  return (
    <section
      style={{ overflowWrap: "anywhere", fontSize: 14, lineHeight: 1.55 }}
    >
      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          flexWrap: "wrap",
        }}
      >
        <strong>
          {t("改动", "改動", "Changes")} · {changes.length}
        </strong>
        <input
          type="checkbox"
          style={{ width: 16, height: 16, marginInlineStart: "auto" }}
          checked={all}
          onChange={(e) => showAll(e.target.checked)}
        />
        {t("显示全部", "顯示全部", "Show all")}
      </label>
      {(all || changes.length > 0) && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "minmax(0,1fr) minmax(0,1fr)",
            gap: "4px 12px",
            marginTop: 8,
          }}
        >
          <strong>{versions ? "Build " + versions[0] : t("当前", "目前", "Current")}</strong>
          <strong style={{ color: "#88f2dc" }}>
            {versions ? "Build " + versions[1] + " · " + t("当前", "目前", "Current") : t("草稿", "草稿", "Draft")}
          </strong>
          {(all ? rows : changes).map(([label, a, b]) => (
            <div key={label} style={{ display: "contents" }}>
              <div
                style={{
                  gridColumn: "1/-1",
                  borderTop: "1px solid #484667",
                  paddingTop: 5,
                  color: "#c6c4e2",
                }}
              >
                {label}
              </div>
              <span>{a}</span>
              <span style={{ color: a === b ? "inherit" : "#88f2dc" }}>
                {b}
              </span>
            </div>
          ))}
        </div>
      )}
      {!versions && <Trial key={JSON.stringify(pair)} current={current} next={next} />}
    </section>
  );
}

function Trial({ current, next }: Props) {
  const [busy, run] = useState(false);
  const [progress, setProgress] = useState(0);
  const [failed, fail] = useState(false);
  const [results, finish] = useState<ReturnType<typeof empty>[]>([]);
  useEffect(() => {
    if (!busy) return;
    let i = 0;
    const scores = [empty(), empty()];
    const timer = setInterval(() => {
      try {
        const index = Math.floor(i / 2),
          side = i % 2,
          enemy = presets[index];
        [current, next].forEach((fighter, j) => {
          const match = simulate(
            side ? [enemy, fighter] : [fighter, enemy],
            1731 + index,
            false,
            undefined,
            index % arenas.length,
          );
          const score = scores[j],
            win = Number(match.winner === side);
          score.wins += win;
          score.opponents[index] += win;
          score.draws += Number(match.winner === -1);
          score.damage += match.report.counts[side].reduce(
            (sum, v) => sum + v.damage,
            0,
          );
          score.ticks += match.t;
        });
        setProgress(++i);
        if (i === total) {
          clearInterval(timer);
          finish(scores);
          run(false);
        }
      } catch {
        clearInterval(timer);
        fail(true);
        run(false);
      }
    }, 16);
    return () => clearInterval(timer);
  }, [busy]); // Trial remounts when either build changes.
  const names = [t("当前", "目前", "Current"), t("草稿", "草稿", "Draft")];
  const delta = results.length
    ? ((results[1].wins - results[0].wins) * 100) / total
    : 0;
  return (
    <div className="benchmark" aria-busy={busy}>
      <small>
        {t(
          "预设对手互换站位，同地图、同种子。每套场次",
          "預設對手互換站位，同地圖、同種子。每套場次",
          "Same maps and seeds, both sides against presets. Matches per build",
        )}{" "}
        · {total}
      </small>
      <div aria-live="polite">
        {results.length === 2 ? (
          <>
            <strong style={{ color: delta < 0 ? "#ff9ea8" : "#88f2dc" }}>
              {t("模拟胜率变化", "模擬勝率變化", "Win rate change")}{" "}
              {delta > 0 ? "+" : ""}
              {delta.toFixed(1)} {t("个百分点", "個百分點", "pp")}
            </strong>
            <table style={{ tableLayout: "fixed" }}>
              <thead>
                <tr>
                  <th>Build</th>
                  <th>{t("胜率", "勝率", "Win rate")}</th>
                  <th>{t("场均伤害", "場均傷害", "Avg damage")}</th>
                  <th>{t("平均对局时长", "平均對局時長", "Avg duration")}</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r, i) => (
                  <tr key={i}>
                    <td>{names[i]}</td>
                    <td>{((100 * r.wins) / total).toFixed(1)}%</td>
                    <td>{Math.round(r.damage / total)}</td>
                    <td>{(r.ticks / 30 / total).toFixed(1)}s</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <details>
              <summary style={{ cursor: "pointer" }}>
                {t("各对手胜场", "各對手勝場", "Wins by opponent")}
              </summary>
              <table>
                <thead>
                  <tr>
                    <th>{t("对手", "對手", "Opponent")}</th>
                    {names.map((n) => (
                      <th key={n}>{n}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {presets.map((p, i) => (
                    <tr key={i}>
                      <td>{tr(p.name)}</td>
                      {results.map((r, j) => (
                        <td key={j}>{r.opponents[i]}/2</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              {t("平局", "平局", "Draws")} · {results[0].draws} →{" "}
              {results[1].draws}
            </details>
            <small>
              {t(
                "小样本模拟仅供参考，不影响排位。",
                "小樣本模擬僅供參考，不影響排位。",
                "Small sample. No impact on rank.",
              )}
            </small>
          </>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              fail(false);
              setProgress(0);
              run(true);
            }}
          >
            {busy
              ? t("模拟中", "模擬中", "Simulating") +
                " " +
                progress +
                "/" +
                total
              : failed
                ? t(
                    "模拟失败，重试",
                    "模擬失敗，重試",
                    "Simulation failed. Retry",
                  )
                : t("模拟对比", "模擬對比", "Compare builds")}
          </button>
        )}
      </div>
    </div>
  );
}
