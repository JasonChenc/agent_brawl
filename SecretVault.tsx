import { standingBounds, fitPose, playerImage } from "./playerAtlas";
import { detailSheet } from "./sharedArt";
import React, { useState } from "react";
import { language } from "./i18n";
import { secrets } from "./secrets";
import { SecretIcon } from "./SecretIcon";
import { drawGear, secretIconUrl, relicImage, gearArt, hasSecretDamage, secretDigits, paintPopup } from "./secretFx";
import { museOf } from "./muses";
import { atlas, museFrame } from "./museArt";
import { preloadRelic } from "./relicAnimation";
import { sprite, fighterCycle } from "./pixel";
import "./secretVault.css";

type Entry = { at: number; match: string; seen: boolean };
type Props = {
  embedded?: boolean;
  scene: string;
  fighter: {
    config: Parameters<typeof fighterCycle>[0];
    id?: string;
    name?: string;
    secrets?: Record<number, Entry>;
    secret?: number;
    outfit?: number;
  };
  reveal: boolean;
  ack: (ids: number[]) => Promise<unknown>;
  equip: (id: number) => Promise<unknown>;
};
const t = (cn: string, tw: string, en: string) =>
  language === "en" ? en : language === "zh-TW" ? tw : cn;
const serial = (id: number) => "#" + String(id + 1).padStart(2, "0");
const group = (i: number) => (i < 10 ? 1 : i < 16 ? 2 : i < 22 || i >= 29 ? 3 : 4);

async function poster(id: number, owner: string, date: string, share: boolean) {
  const item = secrets[id];
  const icon = new Image();
  icon.src = secretIconUrl(id);
  await icon.decode();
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
  c.drawImage(icon, 280, 248, 340, 340);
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

function SecretPreview({ fighter, id }: { fighter: Props["fighter"]; id: number }) {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.setTransform(2, 0, 0, 2, 0, 0);
    const cycle = fighterCycle(fighter.config);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const muse = museOf(fighter.config);
    const icon = relicImage(id);
    const sample = hasSecretDamage(id) ? secretDigits(id, "−128", false, "") : null;
    const start = performance.now();
    let frame = 0, last = -1;
    function paint(now: number) {
      const tick = reduced.matches ? 12 : Math.floor((now - start) * .03);
      if (tick !== last) {
        last = tick;
        c.clearRect(0, 0, 352, 328);
        c.save();
        c.translate(176, 272);
        c.scale(2, 2);
        c.imageSmoothingEnabled = true;
        c.imageSmoothingQuality = "high";
        const phase = tick % 180;
        const moving = phase>=48 && phase<82;
        const attack = phase>=82 && phase<96;
        const body = muse ? museFrame(fighter.config, id===3 ? attack ? 3 : moving ? 1 : 0 : 0, tick * .32)
          : id===3 && attack ? sprite(fighter.config,phase<88?3:4)
          : cycle(tick, id === 5 || id === 17 || (id===3 && moving));
        const rest = standingBounds(muse ? museFrame(fighter.config,0,0) : sprite(fighter.config,0,"body"));
        const pose = !muse && playerImage(fighter.config) ? fitPose(rest,142,84,128) : null;
        const span = pose?.size ?? (muse ? 124 : 96);
        const top = pose?.top ?? (muse ? -116 : -85);
        const axis = pose?.axis ?? rest.axis*span;
        drawGear(c, id, fighter.outfit ?? -1, tick, body, !!muse, {
          moving, attack, bodySize:span, bodyTop:top,
          victory:phase>=120 && phase<165 ? phase-120 : undefined,
        }, {x:axis,feet:(rest.top+rest.height)*span+top,height:rest.height*span});
        c.drawImage(body,pose?.left ?? -span/2,top,span,span);
        const age = tick % 45;
        if (sample && age < 23) {
          c.translate(29, -91 - age * .85);
          c.globalAlpha = Math.min(1, (23 - age) / 7);
          paintPopup(c, sample, 26, age);
        }
        c.restore();
      }
      if (!reduced.matches) frame = requestAnimationFrame(paint);
    }
    function restart() {
      cancelAnimationFrame(frame);
      paint(performance.now());
    }
    function refresh() {
      last = -1;
      restart();
    }
    let active = true;
    void preloadRelic(id).then(()=>{if(active && reduced.matches) refresh()});
    const sheets = [icon,detailSheet("particles"),...gearArt(id)];
    if (fighter.outfit >= 0) sheets.push(detailSheet("rankset"),detailSheet("circles"));
    sheets.forEach(image => image.addEventListener("load", refresh));
    restart();
    // The first paint registers museFrame's atlas callback before our static redraw.
    const source = muse && atlas(muse);
    source?.addEventListener("load", refresh);
    reduced.addEventListener("change", restart);
    return () => {
      cancelAnimationFrame(frame);
      active = false;
      source?.removeEventListener("load", refresh);
      sheets.forEach(image => image.removeEventListener("load", refresh));
      reduced.removeEventListener("change", restart);
    };
  }, [fighter.config, fighter.outfit, id]);
  return <canvas ref={ref} width={704} height={656} className="sv-preview"
    aria-label={t("穿戴预览", "穿戴預覽", "Wear preview") + " · " + secrets[id].reward} />;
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
  React.useEffect(() => {
    for (const key of Object.keys(entries)) void preloadRelic(Number(key));
  }, [entries]);
  const fresh = owned.filter((i) => !entries[i].seen && !read.includes(i));
  const [selected, select] = useState(fresh[0] ?? owned[0] ?? 0);
  const [showIcon, setShowIcon] = useState(reveal);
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
                setShowIcon(false);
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
                  setShowIcon(false);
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
            style={{backgroundImage: "linear-gradient(#100e2433 20%,#100e2466 64%,#09091eee),url("+scene+")"}}>
            {opening && Array.from({ length: 20 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: 8 + ((i * 37) % 84) + "%",
                  top: 8 + ((i * i * 7) % 80) + "%",
                  animationDelay: i * 0.064 + "s",
                }}
              />
            ))}
            {entry && !showIcon ? (
              <SecretPreview fighter={fighter} id={id} />
            ) : entry ? (
              <div className="sv-prize">
                <SecretIcon id={id} size={85} />
              </div>
            ) : (
              <img className="sv-lock" src="/shared/hd/secrets/fx0.webp" alt="" />
            )}
            {opening && showIcon && (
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
            {entry && <button type="button" className="sv-switch" onClick={() => setShowIcon(!showIcon)}>
              {showIcon ? t("穿戴预览", "穿戴預覽", "Try on") : t("查看图标", "查看圖示", "View icon")}
            </button>}
            {!opening && <b>{entry ? item.name : "???"}</b>}
          </div>
          {opening && <strong>{item.name}</strong>}
          <strong>
            {serial(id)} · {groups[group(id)]} {entry && " · " + item.rarity}
          </strong>
          <small>{entry ? item.condition : item.hint}</small>
          {entry && (
            <>
              <strong>{item.reward}{hasSecretDamage(id) && !showIcon &&
                t(" · 伤害数字示例", " · 傷害數字示例", " · Sample damage")}</strong>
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
                        setShowIcon(fresh.length > 1 && opening);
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
                  className="sv-equip" aria-pressed={worn}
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
