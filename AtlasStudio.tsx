import AgentLaunch from "./AgentLaunch";
import { tr, language } from "./i18n";

import { useEffect, useState, useRef } from "react";
import { basicMode } from "./engine";
import { sprite } from "./pixel";
import { playerImage, shortWeapon } from "./playerAtlas";
import { atlasPose, atlasEffect, skillPreview } from "./atlasMotion";
function Animation({ f }: any) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [mode, select] = useState(0);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    let id = 0;
    const start = performance.now();
    function draw(now: number) {
      const time = ((now - start) * 0.03) % 48,
        slot = mode === 1 ? 3 : mode - 2;
      const action =
        mode >= 1 && mode <= 4 && time < 30 ? { j: slot, t: 0, end: 30 } : null;
      if(slot>=0 && slot<3){
        c.clearRect(0,0,640,300);
        skillPreview(c,f,slot,time/36,640,300);
        id=requestAnimationFrame(draw);
        return;
      }
      const body = atlasPose(
        {
          action,
          time: time * 1.5,
          moving: false,
          reaction: 0,
          won: mode === 5,
          outro: mode >= 5 ? Math.max(.01,time) : 0,
        },
        f,
      );
      c.clearRect(0, 0, 640, 300);
      c.drawImage(body, action && !(slot===3 && basicMode(f).contact) ? -30 : 120, -60, 400, 400);
      if (action) {
        const melee=slot===3 && basicMode(f).contact;
        atlasEffect(c,slot,time/30,melee?265:365+time*4,145,melee?170:238,f);
      }
      id = requestAnimationFrame(draw);
    }
    draw(start);
    return () => cancelAnimationFrame(id);
  }, [mode, f.atlas, f.fxFlip, f.fxAuto, f.calibration, f.basicMode, f.skills.map(s=>s.delivery).join(",")]);
  return (
    <div>
      <canvas
        width={640}
        height={300}
        ref={ref}
        style={{ width: "100%", imageRendering:"auto", maxWidth: 640, margin: "auto" }}
      />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
        {[
          tr("待机"),
          tr("普攻"),
          ...f.skills.map((s) => s.name),
          tr("胜利"),
          tr("失败"),
        ].map((label, i) => (
          <button
            key={i}
            aria-pressed={mode === i}
            onClick={() => select(i)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
export function AtlasStudio({ preview, original, d, api, refresh, lock, download }: any) {
  const [status, set] = useState<any>({}),
    [error, say] = useState(""),
    [description, describe] = useState(d.redraw && !d.artReceipt ? "" : d.config.appearance || d.config.bio),
    [title, setTitle] = useState(d.config.weaponTitle || ""),
    [weapon, equip] = useState(d.config.weaponName || ""),
    [target, choose] = useState("all"),
    [ref, upload] = useState(""),
    [reading, setReading] = useState(false);
  const [before, compare] = useState(false);
  const [reviewUntil,watch]=useState(0);
  const atlas = d.config.atlas;
  const path = "drafts/" + d.id + "/atlas";
  useEffect(() => {
    let closed = false,
      timer;
    async function poll() {
      try {
        const next = await api(path);
        if (closed) return;
        set(next);
        lock(next.busy);
        if (!next.busy && next.atlas !== atlas) await refresh();
        else if(next.busy || (next.reviewable && reviewUntil>Date.now()))
          timer = setTimeout(poll, 2500);
      } catch (e) {
        if (!closed) {
          say(e.message);
          lock(false);
        }
      }
    }
    poll();
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, [d.id, status.submitted, atlas,reviewUntil]);
  async function generate() {
    lock(true);
    say("");
    set({ ...status, busy: true });
    try {
      await api(path, { target, description, weaponTitle:title.trim(), weapon:d.redraw || target==="skills" ? "" : weapon, ref: ref.split(",")[1] || "" });
      set({ ...status, busy: true, submitted: Date.now() });
    } catch (e) {
      lock(false);
      say(e.message);
      set({ ...status, busy: false });
    }
  }

  return (
    <section
      className="reviewGroup atelier"
    >
      <h3>
        {tr("角色画室 · 剩余")} {status.remaining} / 10
      </h3>
      <small>
        {d.redraw ? tr("重新绘制人物动作、普攻和三招特效。配点、武器类型、射程和技能设定保持不变。每次成功消耗 1 次。") : tr(
          "人物直接持武器。远程普攻使用一技能前两帧，缩小至 50%，近战只播放动作。每次重绘成功消耗 1 次。",
        )}
      </small>
      {status.failure && !status.busy && <p role="alert">{status.failure.cell
        ? tr("Agent 已报告第 {cell} 格素材错误，已撤销本次生成并退回 1 次。").replace("{cell}",String(status.failure.cell))
        : tr(status.failure.reason==="grid" ? "图集排版或透明背景有误，未扣次数。" : "生成失败，未扣次数。")} {tr("请重新生成一次。")}</p>}
      <div className="atelierGrid">
        {playerImage(d.config) && (
          <div className="atelierStage">
            {original && <div className="atelierModes">
              <button aria-pressed={before} onClick={()=>compare(true)}>{tr("当前外观")}</button>
              <button aria-pressed={!before} onClick={()=>compare(false)}>{tr("草稿外观")}</button>
            </div>}
            {before && original && !playerImage(original) ? <img width="220" src={sprite(original).toDataURL()} alt={tr("当前外观")}/> :
              <Animation f={before && original ? original : preview}/>}
          </div>
        )}
        <div className="atelierTools">
      {status.reviewable && atlas && <div>
        <small>{tr("若发现错格、缺图或动作被切断，可交给 Agent 检查。确认错误后将撤销本次生成并退回次数。")}</small>
        <AgentLaunch key={atlas} label={tr("检查图集")} copyLabel={tr("复制检查指令")} disabled={status.busy} prompt={async()=>{
          const {code}=await api("drafts/"+d.id+"/art-review",{atlas});
          watch(Date.now()+900000);
          return tr("请在 15 分钟内 GET {url}，使用 Authorization: Bearer {code}。仅访问同源素材，按返回说明检查实际图像。仅确定客观错误时 POST 错格退回本次生成，提醒玩家重新生成。正常或不能读图请勿提交。不得发布、生成或分享授权码。")
            .replace("{url}",location.origin+"/api/v1/art-review").replace("{code}",code);
        }}/>
      </div>}
      {atlas && (
        <details><summary>{tr("下载 4K 原图")}</summary><div style={{ display: "grid", gap: 8 }}>
          {status.expires > Date.now() ? (
            <>
              <button
                onClick={() => download(atlas).catch((e) => say(e.message))}
              >
                {tr("下载 4K 原图")}
              </button>
              <small>
                {tr(
                  "每账号暂存最新一张 4K 原图，最长 24 小时，空间不足可能提前清理。到期时间",
                )}{" "}
                {new Date(status.expires).toLocaleString(language)}
              </small>
            </>
          ) : (
            <small>{tr("原图已清理或未保存，仍可使用切好的图集。")}</small>
          )}
        </div></details>
      )}
        <fieldset
          disabled={status.busy}
          style={{
            display: "grid",
            gap: 10,
            minWidth: 0,
            border: 0,
            padding: 0,
          }}
        >
          {d.redraw && <small>{[d.config.weaponName,...d.config.skills.map(s=>s.name)].filter(Boolean).join(" · ")}</small>}
          {d.config.atlas && !playerImage(d.config) && <small>{tr("旧版角色请全部重绘后再发布。")}</small>}
          {!d.redraw && playerImage(d.config) && (
            <select value={target} onChange={(e) => choose(e.target.value)}>
              {[
                tr("全部重绘"),
                tr("重绘人物（含装备）"),
                tr("只改三招特效"),
              ].map((v, i) => (
                <option key={i} value={["all", "body", "skills"][i]}>
                  {v}
                </option>
              ))}
            </select>
          )}
          <strong>{tr(d.redraw?"重绘提示词":"造型与技能描述")}</strong>
          <textarea
            aria-label={tr(d.redraw?"重绘提示词":"造型与技能描述")}
            style={{ width: "100%", minHeight: 80 }}
            maxLength={380}
            placeholder={tr("描述造型、服饰、动作和技能特效的视觉风格")}
            value={description}
            onChange={(e) => describe(e.target.value)}
          />
          {!d.redraw && target!=="skills" && <>
          <strong>{tr("武器简称")}</strong>
          <input aria-label={tr("武器简称")} maxLength={10} value={title}
            placeholder={shortWeapon(weapon) || tr("专属武器")} onChange={e=>setTitle(e.target.value)}/>
          <strong>{tr("手持装备或徒手")}</strong>
          <input
            aria-label={tr("手持装备或徒手")}
            maxLength={80}
            placeholder={tr("武器外形与配色，留空自由设计")}
            value={weapon}
            onChange={(e) => equip(e.target.value)}
          /></>}
          <strong>{tr("上传参考图（可选）")}</strong>
          <small>
            {tr(
              "PNG、JPEG 或 WebP，最大 2 MB · 推荐正侧背三视图，生成时发送给 Token Link。请勿上传敏感信息。",
            )}
          </small>
          <input
            type="file" aria-label={tr("上传参考图")} disabled={reading}
            style={{ maxWidth: "100%" }}
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];

              say("");
              if (!file) return;
              e.target.value = "";
              if (!["image/png","image/jpeg","image/webp"].includes(file.type) || !file.size) return say(tr("请选择有效的 PNG、JPEG 或 WebP 图片"));
              if (file.size > 2097152) {
                say(tr("请上传 2 MB 以内的图片"));
                return;
              }
              const reader = new FileReader();
              setReading(true);
              reader.onload = () => upload(String(reader.result));
              reader.onerror = () => say(tr("读取参考图失败，请重新选择"));
              reader.onloadend = () => setReading(false);
              reader.readAsDataURL(file);
            }}
          />
          {ref && <div style={{display:"flex",alignItems:"center",gap:12}}>
            <img src={ref} alt={tr("参考图预览")} width={88} height={88} style={{objectFit:"contain"}} onError={()=>{upload("");say(tr("参考图无法显示，请重新选择"))}}/>
            <button type="button" onClick={()=>{upload("");say("")}}>{tr("移除参考图")}</button>
          </div>}
          {status.enabled === false && <small role="status">{tr("生图服务暂未启用，可编辑提示词和选择参考图，暂时无法生成。离开页面后输入不会保存。")}</small>}
          <button disabled={reading || !status.enabled || !status.remaining} onClick={generate}>
            {status.queued ? tr("排队中，可稍后返回工作室") : status.busy && status.otherDraft ? tr("其他草稿正在生成") : status.busy
              ? tr("正在生成，可稍后返回工作室…")
              : tr("生成预览 · 1 次")}
          </button>
        </fieldset>
      {d.config.atlas && playerImage(d.config) && (
        <a
          href={"/api/v1/atlas/" + d.config.atlas}
          target="_blank"
          rel="noreferrer"
        >
          {tr("查看完整 6 × 6 图集")}
        </a>
      )}
      {d.config.atlas && !playerImage(d.config) && (
        <small>{tr("图集未加载，请刷新后查看预览。")}</small>
      )}
      <small role="status">
        {tr(error) ||
          (!status.busy && !status.failure && status.failed
            ? tr("生成失败，未扣次数。请检查描述或参考图。")
            : "")}
      </small>
        </div>
      </div>
    </section>
  );
}


