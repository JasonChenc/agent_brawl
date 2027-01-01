import { honors } from "./career";
import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { tr, language } from "./i18n";
import { skyline } from "./skyline";
import { fighterCycle } from "./pixel";
import { rankArt } from "./rankArt";
import { arenas } from "./maps";
import { detailSheet, artReady } from "./sharedArt";
import { museOf } from "./muses";
import { atlas } from "./museArt";
import { companion } from "./companion";

function name(f) {
  return /^bot[0-5]$/.test(f.id) ? tr(f.config.name) : f.config.name;
}

async function render(players, match, map, url) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 1080;
  const c = canvas.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  const bg = new Image();
  bg.src = skyline();
  const portraits = await Promise.all(players.map(async f => {
    const m = museOf(f.config);
    if (!m) return null;
    const img = new Image();
    img.src = m.portrait;
    try { await img.decode(); return img; }
    catch { await atlas(m).decode(); return null; }
  }));
  if (players.some(f => f.outfit >= 0)) {
    await Promise.allSettled([detailSheet("rankset").decode(),detailSheet("circles").decode()]);
  }
  await Promise.all([bg.decode(), artReady]);
  c.fillStyle = "#15162d";
  c.fillRect(0, 0, 960, 1080);
  c.drawImage(bg, 0, 125, 960, 372);
  const gold = "#ffcf72",
    white = "#fff5df",
    mist = "#bacefa";
  function label(text, x, y, size, color = white, width = 860) {
    c.textAlign = "center";
    c.font = "900 " + size + "px system-ui,sans-serif";
    c.fillStyle = "#161029";
    c.fillText(text, x, y + 5, width);
    c.fillStyle = color;
    c.fillText(text, x, y, width);
  }
  label("PIX BRAWL", 480, 88, 64, gold);
  players.forEach((f, i) => {
    const x = match ? 240 + i * 480 : 480;
    c.save();
    c.translate(x, 350);
    c.scale(i ? -4 : 4, 4);
    rankArt(c, f.outfit ?? -1, 0.4);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "high";
    c.drawImage(portraits[i] ?? fighterCycle(f.config)(12), -36, -34,72,72);
    if (f.pet >= 0) c.drawImage(companion(f.pet, 12), -56, 3, 32, 32);
    c.restore();
    if (match?.winner === i) {
      // Pixel crown inside the winning portrait, away from names and QR quiet zone.
      c.fillStyle = gold;
      ["100010001", "110111011", "111111111", "011111110", "000000000", "011111110"]
        .forEach((row,y) => [...row].forEach((bit,col) => {
          if (bit === "1") c.fillRect(x - 36 + col*8, 144 + y*8, 8, 8);
        }));
    }
    if(honors[f.honor]) label("✦ "+tr(honors[f.honor]),x,513,26,gold,390);
    label(name(f), x, 575, 52, match?.winner === i ? gold : white, match ? 405 : 820);
  });
  if (match) label("VS", 480, 373, 64, gold);
  label(
    match
      ? match.winner < 0
        ? tr("平局")
        : name(players[match.winner]) + tr(" 获胜")
      : tr("好友擂台"),
    480,
    688,
    70,
    gold,
  );
  label(
    tr(arenas[map].name) +
      "   /   " +
      (match ? (match.t / 30).toFixed(1) + "s" : tr("不计排位")),
    480,
    760,
    36,
    mist,
  );
  c.fillStyle = gold;
  c.fillRect(56, 815, 848, 5);
  label(tr(match ? "扫码看回放" : "扫码应战"), 345, 939, 48, white, 510);
  label(location.host, 345, 1004, 34, mist, 510);
  const { size, data } = QRCode.create(url).modules;
  const scale = Math.floor(224 / (size + 8)),
    side = scale * (size + 8),
    x = 792 - Math.floor(side / 2),
    y = 949 - Math.floor(side / 2);
  c.fillStyle = "white";
  c.fillRect(x, y, side, side);
  c.fillStyle = "#101025";
  data.forEach((v, i) => {
    if (v)
      c.fillRect(
        x + (4 + (i % size)) * scale,
        y + (4 + Math.floor(i / size)) * scale,
        scale,
        scale,
      );
  });
  return canvas.toDataURL();
}

export function ShareCard({ fighter, match, map, copy }) {
  const [image, setImage] = useState(""),
    [failed, fail] = useState(false);
  const url = new URL("/", location.origin);
  if (match) url.searchParams.set("match", match.id);
  else {
    url.searchParams.set("duel", fighter.id);
    url.searchParams.set("map", String(map));
  }
  const link = new URL("/api/v1/invite", location.origin);
  link.search = url.search;
  link.searchParams.set("lang", language);
  const href = match ? url.href : link.href;
  const inviteTitle = match ? "" : name(fighter) + " · " + tr("好友擂台");
  const description = match ? "" : tr(arenas[map].name) + " · " + tr("不计排位") + " · " + tr("接受挑战");
  const [manual, setManual] = useState("");
  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({title: inviteTitle, text: inviteTitle + "\n" + description, url: href});
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    const text = inviteTitle + "\n" + description + "\n" + href;
    try { await copy(text); } catch { setManual(text); }
  }
  const title = tr(match ? "战绩海报" : "挑战邀请卡");
  useEffect(() => {
    let live = true;
    const players = match
      ? match.input.map((config, i) => ({
          config,
          id: match.ids[i],
          honor: match.honors?.[i],
          outfit: match.outfits?.[i],
          pet: match.pets?.[i],
        }))
      : [fighter];
    render(players, match, match?.map ?? map, href)
      .then((src) => {
        if (live) setImage(src);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [fighter, match, map, href, language]);
  return (
    <div className="duelCard">
      <h2>{title}</h2>
      {image && <img src={image} alt={title} />}
      <div>
        {!match && <button className="yellow" onClick={share}>{tr("直接分享")}</button>}
        <button
          className={match ? "yellow" : ""}
          onClick={() => copy(href).catch(() => fail(true))}
        >
          {tr(match ? "复制回放链接" : "复制挑战链接")}
        </button>
        {image && (
          <a
            download={match ? "PixBrawl-result.png" : "PixBrawl-duel.png"}
            href={image}
          >
            {tr("保存图片")}
          </a>
        )}
      </div>
      {manual && <textarea readOnly aria-label={title} value={manual} onFocus={e=>e.target.select()} />}
      {failed && (
        <input
          aria-label={title}
          readOnly
          value={href}
          onFocus={(e) => e.target.select()}
        />
      )}
    </div>
  );
}
