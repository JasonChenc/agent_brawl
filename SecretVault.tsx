import React, { useState } from "react";
import { language } from "./i18n";
import { secrets } from "./secrets";
import { SecretIcon } from "./SecretIcon";
import { secretArt } from "./secretFx";
import "./secretVault.css";

type Entry = { at: number; match: string; seen: boolean };
type Props = {
  embedded?: boolean;
  scene: string;
  fighter: {
    id?: string;
    name?: string;
    secrets?: Record<number, Entry>;
    secret?: number;
  };
  reveal: boolean;
  ack: (ids: number[]) => Promise<unknown>;
  equip: (id: number) => Promise<unknown>;
};
const t = (cn: string, tw: string, en: string) =>
  language === "en" ? en : language === "zh-TW" ? tw : cn;
const serial = (id: number) => "#" + String(id + 1).padStart(2, "0");
const group = (i: number) => (i < 10 ? 1 : i < 16 ? 2 : i < 22 ? 3 : 4);

async function poster(id: number, owner: string, date: string, share: boolean) {
  const item = secrets[id],
    art = secretArt[id];
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 1120;
  const c = canvas.getContext("2d")!;
  const sky = c.createRadialGradient(450, 420, 40, 450, 420, 600);
  sky.addColorStop(0, "#48417b");
  sky.addColorStop(1, "#0c1025");
  c.fillStyle = sky;
  c.fillRect(0, 0, 900, 1120);
  c.strokeStyle = "#988057";
  c.lineWidth = 3;
  c.strokeRect(32, 32, 836, 1056);
  for (let i = 0; i < 95; i++) {
    const x = 54 + ((i * 307) % 790),
      y = 190 + ((i * i * 13) % 470);
    c.fillStyle = i % 5 ? "#adaafa80" : "#ffeaa6";
    c.fillRect(x, y, 4, 4);
    if (i % 9 === 0) {
      c.fillRect(x - 7, y, 18, 4);
      c.fillRect(x, y - 7, 4, 18);
    }
  }
  c.save();
  c.translate(280, 248);
  c.scale(20, 20);
  art.paths.forEach((p, i) => {
    if (p) {
      c.fillStyle = art.colors[i];
      c.fill(new Path2D(p));
    }
  });
  c.restore();
  c.textAlign = "center";
  function line(text: string, y: number, size: number, color = "#ffe19a") {
    c.font = "bold " + size + "px system-ui,sans-serif";
    c.fillStyle = color;
    c.fillText(text, 450, y, 770);
  }
  line("PIX BRAWL   /   " + serial(id), 116, 36);
  line(item.rarity, 184, 26, "#d3ceff");
  line(item.name, 692, 60, "#fff");
  line(item.reward, 763, 38);
  line(owner, 890, 42, "#fff");
  line(date, 948, 28, "#babee4");
  line("PIXBRAWL.COM", 1040, 24);
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject())),
  );
  const file = new File([blob], "PixBrawl-" + (id + 1) + ".png", {
    type: "image/png",
  });
  if (share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ title: item.name, files: [file] });
    return true;
  }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  return false;
}

export default function SecretVault(props: Props) {
  return (
    <Vault
      key={(props.fighter.id ?? props.fighter.name ?? "") + "-" + props.reveal}
      {...props}
    />
  );
}
function Vault({ embedded, scene, fighter, reveal, ack, equip }: Props) {
  const entries = fighter.secrets ?? {};
  const ids = secrets.map((_, i) => i);
  const owned = ids
    .filter((i) => entries[i])
    .sort((a, b) => entries[b].at - entries[a].at);
  const [read, setRead] = useState<number[]>([]);
  const fresh = owned.filter((i) => !entries[i].seen && !read.includes(i));
  const [selected, select] = useState(fresh[0] ?? owned[0] ?? 0);
  const [filter, filterBy] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, say] = useState("");
  const opening = reveal && fresh.length > 0;
  const id = opening ? fresh[0] : selected;
  const item = secrets[id],
    entry = entries[id],
    worn = fighter.secret === id;
  const date = entry ? new Date(entry.at).toLocaleDateString(language) : "";
  const groups = [
    t("全部", "全部", "All"),
    t("战斗", "戰鬥", "Battle"),
    t("伙伴", "夥伴", "Pets"),
    t("天候", "天候", "Weather"),
    "Agent",
  ];
  const list = (g: number) => ids.filter((i) => !g || group(i) === g);
  async function run(action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    say("");
    try {
      await action();
    } catch (e) {
      if ((e as Error)?.name !== "AbortError")
        say(
          t(
            "操作失败，请重试",
            "操作失敗，請重試",
            "Action failed. Try again.",
          ),
        );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={embedded ? "sv" : "vault sv"}>
      {!embedded && <h2>
        {opening ? t("发现新秘藏", "發現新秘藏", "Secret discovered") : t("秘藏图鉴", "秘藏圖鑑", "Secret vault")}{" "}
        <small>{opening ? t("待揭晓 ", "待揭曉 ", "New ") + fresh.length : owned.length + " / " + ids.length}</small>
      </h2>}
      <div className="vaultBody">
        {!opening && <div className="sv-list">
        <div className="sv-tabs">
          {groups.map((g, i) => (
            <button
              type="button"
              disabled={busy}
              key={g}
              aria-pressed={i === filter}
              onClick={() => {
                filterBy(i);
                say("");
                const options = list(i);
                select(options.find((n) => entries[n]) ?? options[0]);
              }}
            >
              {g}
            </button>
          ))}
        </div>
          <div className="vaultGrid sv-grid" key={filter}>
            {list(filter).map((i) => (
              <button
                type="button"
                key={i}
                disabled={busy}
                aria-pressed={i === id}
                onClick={() => {
                  select(i);
                  say("");
                }}
              >
                {entries[i] ? <SecretIcon id={i} size={34} /> : <span aria-hidden="true">◇</span>}
                <span>{entries[i] ? secrets[i].name : groups[group(i)] + " " + serial(i)}</span>
                {fresh.includes(i) ? (
                  <em>!</em>
                ) : (
                  fighter.secret === i && <em>✓</em>
                )}
              </button>
            ))}
          </div>
        </div>}
        <div className="vaultView sv-view" aria-live="polite">
          <div className={"vaultScene sv-stage" + (opening ? " sv-open" : "")} key={id}
            style={{backgroundImage: "linear-gradient(#100e2440,#100e24bb),url("+scene+")"}}>
            {Array.from({ length: 20 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: 8 + ((i * 37) % 84) + "%",
                  top: 8 + ((i * i * 7) % 80) + "%",
                  animationDelay: i * 0.064 + "s",
                }}
              />
            ))}
            {entry ? (
              <div className="sv-prize">
                <SecretIcon id={id} size={85} />
              </div>
            ) : (
              <svg aria-hidden="true" className="sv-lock" viewBox="0 0 16 16" shapeRendering="crispEdges">
                <path fill="#191630" d="M5 1h6v1h2v4h2v9H1V6h2V2h2z"/>
                <path fill="#d8dcff" d="M5 2h6v1h1v4h-2V4H6v3H4V3h1z"/>
                <path fill="#a56839" d="M2 7h12v7H2z"/>
                <path fill="#ffce72" d="M2 7h12v5H2z"/>
                <path fill="#fff1b5" d="M2 7h12v1H2z"/>
                <path fill="#38223c" d="M7 8h2v3H7zm0 3h2v2H7z"/>
              </svg>
            )}
            {opening && (
              <svg
                className="sv-chest"
                viewBox="0 0 32 24"
                shapeRendering="crispEdges"
                aria-hidden="true"
              >
                <g className="sv-lid">
                  <path fill="#241831" d="M1 12V5h2V3h3V1h20v2h3v2h2v7Z" />
                  <path fill="#b44837" d="M3 10V5h3V3h20v2h3v5Z" />
                  <path
                    fill="#ffcd59"
                    d="M6 3h3v7H6zm17 0h3v7h-3zM3 8h26v2H3z"
                  />
                  <path fill="#fff2ad" d="M7 3h18v1H7z" />
                </g>
                <path fill="#241831" d="M1 10h30v12H1z" />
                <path fill="#9a3836" d="M3 12h26v8H3z" />
                <path
                  fill="#f8a943"
                  d="M3 12h26v2H3zm3 2h3v6H6zm17 0h3v6h-3zM3 19h26v1H3z"
                />
                <path fill="#fff29f" d="M3 11h26v1H3zm10 1h6v5h-6z" />
                <path fill="#542738" d="M15 13h2v3h-2z" />
              </svg>
            )}
            {!opening && <b>{entry ? item.name : "???"}</b>}
          </div>
          {opening && <strong>{item.name}</strong>}
          <strong>
            {serial(id)} · {groups[group(id)]} {entry && " · " + item.rarity}
          </strong>
          <small>{entry ? item.condition : item.hint}</small>
          {entry && (
            <>
              <strong>{item.reward}</strong>
              <p>
                {date}{" "}
                {entry.match && (
                  <a
                    href={"/?match=" + encodeURIComponent(entry.match)}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {t("战斗回放", "戰鬥回放", "Replay")} ↗
                  </a>
                )}
              </p>
              <div className="sv-actions">
                {fresh.includes(id) && (
                  <button
                    type="button"
                    className="yellow sv-primary"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await ack([id]);
                        setRead((prev) => [...prev, id]);
                        select(id);
                      })
                    }
                  >
                    {opening && fresh.length > 1
                      ? t("下一件", "下一件", "Next")
                      : t("收下", "收下", "Claim")}
                  </button>
                )}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => run(() => equip(worn ? -1 : id))}
                >
                  {worn
                    ? t("卸下", "卸下", "Unequip")
                    : t("佩戴", "佩戴", "Equip")}
                </button>
                {[false, true].map((share) => (
                  <button
                    type="button"
                    disabled={busy}
                    key={String(share)}
                    onClick={() =>
                      run(async () => {
                        const sent = await poster(
                          id,
                          fighter.name ?? "",
                          date,
                          share,
                        );
                        if (share && !sent)
                          say(
                            t(
                              "设备不支持直接分享，已下载海报",
                              "裝置不支援直接分享，已下載海報",
                              "Sharing unavailable. Poster downloaded.",
                            ),
                          );
                      })
                    }
                  >
                    {share
                      ? t("分享", "分享", "Share")
                      : t("下载海报", "下載海報", "Save poster")}
                  </button>
                ))}
              </div>
            </>
          )}
          {message && <p role="status">{message}</p>}
        </div>
      </div>
    </div>
  );
}
