import { honors } from "./career";
import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { tr, language } from "./i18n";
import { mapPreview } from "./atmosphere";
import { playerImage, playerTile, preloadAtlases, standingBounds, fitPose } from "./playerAtlas";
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

async function render(players, match, map, season, url) {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 1080;
  const c = canvas.getContext("2d")!;
  c.imageSmoothingEnabled = false;
  const banner = new Image();
  banner.src = "/shared/arena/challenge.webp";
  const decoration = banner.decode().then(()=>banner,()=>null);
  const bg = new Image();
  bg.src = mapPreview(map,season) || mapPreview(map,1);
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
  await Promise.all([
    bg.decode(), artReady,
    preloadAtlases(players.map(({config}) => ({atlas:config.atlas}))),
  ]);
  c.fillStyle = "#15162d";
  c.fillRect(0, 0, 960, 1080);
  const crop = Math.min(bg.height,bg.width*372/960);
  const width = crop*960/372;
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = "high";
  c.drawImage(bg,(bg.width-width)/2,(bg.height-crop)/2,width,crop,0,125,960,372);
  const gold = "#ffcf72",
    white = "#fff5df",
    mist = "#bacefa";
  const family = getComputedStyle(document.body).fontFamily;
  function label(text, x, y, size, color = white, width = 860) {
    c.textAlign = "center";
    c.font = "700 " + size + "px " + family;
    c.fillStyle = "#161029";
    c.fillText(text, x, y + 5, width);
    c.fillStyle = color;
    c.fillText(text, x, y, width);
  }
  const crest = await decoration;
  if (crest) c.drawImage(crest, 65, 0, 830, 126);
  label("PIX BRAWL", 480, 80, 50, gold, 400);
  // Keep the ornamental frame outside the code and its quiet zone.
  c.strokeStyle = "#926f47";
  c.lineWidth = 3;
  c.strokeRect(15,15,930,1050);
  for (const x of [15,945]) for (const y of [15,1065]) {
    c.save();
    c.translate(x,y);
    c.scale(x===15?1:-1,y===15?1:-1);
    c.fillStyle=gold;
    c.fillRect(-3,-3,36,6);
    c.fillRect(-3,-3,6,36);
    c.fillRect(8,8,8,8);
    c.restore();
  }
  players.forEach((f, i) => {
    const x = match ? 240 + i * 480 : 480;
    c.save();
    c.translate(x, 350);
    c.scale(i ? -4 : 4, 4);

    const sheet = playerImage(f.config);
    c.imageSmoothingEnabled = !!portraits[i] || !!sheet;
    c.imageSmoothingQuality = "high";
    // Export the standing tile directly, without relying on a cached animation canvas.
    if (sheet && !portraits[i]) {
      const tile=document.createElement("canvas");
      tile.width=tile.height=512;
      playerTile(tile.getContext("2d")!,sheet,0,256,256,512,f.config);
      const b=standingBounds(tile);
      const pose=fitPose(b,match?89:108,match?58:65,110);
      const feet=31;
      rankArt(c,f.outfit ?? -1,.4,1,undefined,{x:pose.axis,feet,height:b.height*pose.size});
      c.fillStyle="#09091c88";
      c.beginPath();
      c.ellipse(pose.axis,feet,15,2.4,0,0,Math.PI*2);
      c.fill();
      c.drawImage(tile,pose.left,feet+pose.top,pose.size,pose.size);
    } else {
      rankArt(c,f.outfit ?? -1,.4);
      c.drawImage(portraits[i] ?? fighterCycle(f.config)(12), -36, -34, 72, 72);
    }
    c.imageSmoothingEnabled = true;
    if (f.pet >= 0) c.drawImage(companion(f.pet, 12), -60, 3, 32, 32);
    c.restore();
    if (match?.winner === i) {
      // Pixel crown inside the winning portrait, away from names and QR quiet zone.
      c.fillStyle = gold;
      ["100010001", "110111011", "111111111", "011111110", "000000000", "011111110"]
        .forEach((row,y) => [...row].forEach((bit,col) => {
          if (bit === "1") c.fillRect(x - 36 + col*8, 144 + y*8, 8, 8);
        }));
    }
    const honor = honors[f.honor];
    if (honor) label("✦ " + tr(honor), x, 538, 28, gold, 410);
    label(name(f), x, honor ? 600 : 574, 52, match?.winner === i ? gold : white, match ? 405 : 820);
  });
  if (match) label("VS", 480, 373, 64, gold);
  label(
    match
      ? match.winner < 0
        ? tr("平局")
        : name(players[match.winner]) + tr(" 获胜")
      : tr("好友擂台"),
    480,
    692,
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

export function ShareCard({ fighter, match, map, season, copy }) {
  const [image, setImage] = useState(""),
    [failed, fail] = useState(false);
  const url = new URL("/", location.origin);
  if (match) url.searchParams.set("match", match.id);
  else {
    url.searchParams.set("duel", fighter.id);
    url.searchParams.set("map", String(map));
    url.searchParams.set("season", String(season));
  }
  const link = new URL("/api/v1/invite", location.origin);
  link.search = url.search;
  link.searchParams.set("lang", language);
  const href = match ? url.href : link.href;
  const inviteTitle = match ? "" : name(fighter) + " · " + tr("好友擂台");
  const description = match ? "" : tr(arenas[map].name) + " · " + tr("不计排位") + " · " + tr("接受挑战");
  const [manual, setManual] = useState("");
  const [hint, setHint] = useState("");
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    if (!image || match) return;
    let live = true;
    fetch(image).then(r=>r.blob()).then(blob=>{
      if (live) setFile(new File([blob],"PixBrawl.png",{type:"image/png"}));
    }).catch(()=>{});
    return () => {live = false;};
  },[image,match]);
  async function copyImage() {
    if (!file) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({"image/png":file})]);
      setHint(tr("邀请图已复制，请粘贴到微信。"));
    } catch {
      setHint(tr("请保存图片后发送给好友。"));
    }
  }
  async function sendImage() {
    if (!file) return;
    try { await navigator.share({files:[file]}); }
    catch { setHint(tr("请保存图片后发送给好友。")); }
  }
  async function share() {
    setHint("");
    setManual("");
    if (navigator.share) {
      try {
        await navigator.share({title: inviteTitle, text: inviteTitle + "\n" + description, url: href});
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") {
          setHint(tr("分享未完成，可复制邀请图或链接。"));
          return;
        }
      }
    }
    if (file && navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
      try {
        await navigator.clipboard.write([new ClipboardItem({"image/png":file})]);
        setHint(tr("邀请图已复制，请粘贴到微信。"));
        return;
      } catch { /* Clipboard may allow plain text only. */ }
    }
    const text = inviteTitle + "\n" + description + "\n" + href;
    try { await copy(text); setHint(tr("邀请内容已复制，请粘贴到微信。")); } catch { setManual(text); setHint(tr("分享未完成，可复制邀请图或链接。")); }
  }
  const title = tr(match ? "战绩海报" : "挑战邀请卡");
  useEffect(() => {
    let live = true;
    setFile(null);
    setImage("");
    fail(false);
    const players = match
      ? match.input.map((config, i) => ({
          config,
          id: match.ids[i],
          honor: match.honors?.[i],
          outfit: match.outfits?.[i],
          pet: match.pets?.[i],
        }))
      : [fighter];
    render(players, match, match?.map ?? map, match?.season ?? season, href)
      .then((src) => {
        if (live) setImage(src);
      })
      .catch(() => {
        if (live) fail(true);
      });
    return () => {
      live = false;
    };
  }, [fighter, match, map, season, href, language]);
  return (
    <div className="duelCard">
      <h2>{title}</h2>
      {image && <img src={image} alt={title} />}
      <div>
        {!match && <button className="yellow directShare" onClick={share}>{tr("直接分享")}</button>}
        <button
          className={match ? "yellow" : ""}
          onClick={() => copy(href).catch(() => fail(true))}
        >
          {tr(match ? "复制回放链接" : "复制挑战链接")}
        </button>
        {file && <button onClick={copyImage}>{tr("复制邀请图")}</button>}
        {file && navigator.canShare?.({files:[file]}) && <button onClick={sendImage}>{tr("分享图片")}</button>}
        {image && (
          <a
            download={match ? "PixBrawl-result.png" : "PixBrawl-duel.png"}
            href={image}
          >
            {tr("保存图片")}
          </a>
        )}
      </div>
      {hint && <p role="status">{hint}</p>}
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
