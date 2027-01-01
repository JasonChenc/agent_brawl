import { useState, useEffect, useRef } from "react";
import { tr, language } from "./i18n";
import { themeFor } from "./campaignThemes";
export function CampaignCard({ canFight, fight }) {
  const [items, set] = useState<any[]>([]);
  const [error, fail] = useState(false);
  const [now, tick] = useState(Date.now);
  const offset = useRef(0);
  const sequence = useRef(0);
  async function load() {
    if (document.hidden) return;
    const request = ++sequence.current;
    try {
      const res = await fetch("/api/v1/campaigns");
      const rows = res.ok ? await res.json() : [];
      if (request !== sequence.current) return;
      offset.current = (rows[0]?.serverTime ?? Date.now()) - Date.now();
      tick(Date.now() + offset.current);
      set(rows);
    } catch {
      if (request === sequence.current) set([]);
    }
  }
  useEffect(() => {
    void load();
    const timer = setInterval(load, 60000);
    document.addEventListener("visibilitychange", load);
    return () => {
      sequence.current++;
      document.removeEventListener("visibilitychange", load);
      clearInterval(timer);
    };
  }, []);
  useEffect(() => {
    if (!items.length) return;
    const timer = setInterval(() => {
      if (!document.hidden) tick(Date.now() + offset.current);
    }, 1000);
    return () => clearInterval(timer);
  }, [items.length]);
  async function claim(id: string, action = "claim") {
    try {
      const res = await fetch("/api/v1/campaigns/" + action, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id }),
      });
      fail(!res.ok);
      await load();
    } catch {
      fail(true);
    }
  }
  return (
    <>
      {items.map((c) => {
        const ends = Date.parse(c.ends),
          deadline = Date.parse(c.deadline);
        if (now >= deadline) return null;
        const active = c.active && now < ends;
        const remaining = Math.ceil(((active ? ends : deadline) - now) / 1000);
        const countdown = [
          Math.floor(remaining / 3600),
          Math.floor(remaining / 60) % 60,
          remaining % 60,
        ]
          .map((n) => String(n).padStart(2, "0"))
          .join(":");
        const checked =
          c.checkedToday &&
          Math.floor(now / 86400000) ===
            Math.floor((c.serverTime ?? now) / 86400000);
        return (
          <article
            id={"campaign-" + c.id}
            tabIndex={-1}
            key={c.id}
            className="stormCard"
          >
            <strong>
              {tr(themeFor(c.theme)?.title ?? "活动")} ·{" "}
              {Math.min(c.progress, c.goal ?? 3)}/{c.goal ?? 3}
            </strong>
            <p>
              {c.theme === "checkin"
                ? tr("每天签到一次，UTC 零点重置，达标可领取一次生图机会。")
                : tr(
                    "指定玩家挑战，每名对手每天计一次，达标可领取一次生图机会。",
                  )}
            </p>
            <div role="timer">
              {tr(active ? "活动剩余时间" : "领奖剩余时间")} {countdown}
            </div>
            <small>
              {tr("结束时间")} {new Date(c.ends).toLocaleString(language)} ·{" "}
              {tr("领奖截止")} {new Date(c.deadline).toLocaleString(language)}
            </small>
            <div>
              {c.claimed ? (
                tr("已领取")
              ) : !c.available ? (
                tr("奖励已领完")
              ) : c.progress >= (c.goal ?? 3) ? (
                <button onClick={() => claim(c.id)}>{tr("领取奖励")}</button>
              ) : active && c.theme === "checkin" ? (
                <button
                  disabled={checked}
                  onClick={() => claim(c.id, "checkin")}
                >
                  {tr(checked ? "今日已签到" : "签到")}
                </button>
              ) : active ? (
                <button disabled={!canFight} onClick={() => fight(c.id)}>
                  {tr(canFight ? "参加挑战" : "请先选择自己的战士和其他玩家")}
                </button>
              ) : (
                tr("已结束")
              )}
            </div>
            {error && <p>{tr("活动不可用")}</p>}
          </article>
        );
      })}
    </>
  );
}
