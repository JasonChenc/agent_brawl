import { tr, language } from "./i18n";
import AgentLaunch from "./AgentLaunch";
import { useEffect, useState, useRef } from "react";
import { playerImage } from "./playerAtlas";
import { atlasPose, atlasEffect } from "./atlasMotion";
function Animation({ f }: any) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [mode, select] = useState(1);
  useEffect(() => {
    const c = ref.current!.getContext("2d")!;
    let id = 0;
    const start = performance.now();
    function draw(now: number) {
      const time = ((now - start) * 0.03) % 48,
        slot = mode === 1 ? 3 : mode - 2;
      const action =
        mode >= 1 && mode <= 4 && time < 30 ? { j: slot, t: 0, end: 30 } : null;
      const body = atlasPose(
        {
          action,
          time: time * 1.5,
          moving: false,
          reaction: 0,
          won: mode === 5,
          outro: mode >= 5 ? time : 0,
        },
        f,
      );
      c.clearRect(0, 0, 640, 300);
      c.drawImage(body, action ? -30 : 120, -60, 400, 400);
      if (action) atlasEffect(c, slot, time / 30, 365 + time * 4, 145, 238, f);
      id = requestAnimationFrame(draw);
    }
    draw(start);
    return () => cancelAnimationFrame(id);
  }, [mode, f.atlas, f.calibration]);
  return (
    <div>
      <canvas
        width={640}
        height={300}
        ref={ref}
        style={{ width: "100%", maxWidth: 410, margin: "auto" }}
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
            className={mode === i ? "on" : ""}
            onClick={() => select(i)}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
export function AtlasStudio({ d, api, refresh, lock, download }: any) {
  const [status, set] = useState<any>({}),
    [error, say] = useState(""),
    [description, describe] = useState(d.config.appearance || d.config.bio),
    [weapon, equip] = useState(d.config.weaponName || ""),
    [target, choose] = useState("all"),
    [ref, upload] = useState("");
  const [waiting, wait] = useState(0);
  const adjust = "drafts/" + d.id + "/calibration";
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
        if (
          !next.busy &&
          (next.atlas !== atlas ||
            JSON.stringify(next.calibration) !==
              JSON.stringify(d.config.calibration))
        ) {
          wait(0);
          await refresh();
        } else if (next.busy || waiting > Date.now())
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
  }, [d.id, status.submitted, atlas, d.config.calibration, waiting]);
  async function generate() {
    lock(true);
    say("");
    set({ ...status, busy: true });
    try {
      await api(path, { target, description, weapon, ref });
      set({ ...status, busy: true, submitted: Date.now() });
    } catch (e) {
      lock(false);
      say(e.message);
      set({ ...status, busy: false });
    }
  }
  if (!status.enabled && !(atlas && status.canCalibrate)) return null;
  return (
    <section
      className="reviewGroup"
      style={{ display: "grid", gap: 10, minWidth: 0 }}
    >
      <h3>
        {tr("角色画室 · 剩余")} {status.remaining} / 10
      </h3>
      <small>
        {tr(
          "人物、武器和三招特效一起生成，成功消耗 1 次。单独修改一项也消耗 1 次。发布前可预览。",
        )}
      </small>
      {playerImage(d.config) && <Animation f={d.config} />}
      {atlas && status.canCalibrate && (
        <div style={{ display: "grid", gap: 8 }}>
          {status.expires > Date.now() ? (
            <>
              <button
                onClick={() => download(atlas).catch((e) => say(e.message))}
              >
                {tr("下载 4K 原图")}
              </button>
              <small>
                {tr(
                  "仅保留最新原图，空间不足可能提前清理。局部修改仅提供该次输出。到期时间",
                )}{" "}
                {new Date(status.expires).toLocaleString(language)}
              </small>
            </>
          ) : (
            <small>{tr("原图已清理或未保存，仍可使用切好的图集。")}</small>
          )}
          <small>
            {tr(
              "校准不消耗次数。授权后 Agent 可读取本草稿图集及可用原图，15 分钟内可提交一次。发布由你确认。",
            )}
          </small>
          <AgentLaunch
            key={atlas + JSON.stringify(d.config.calibration)}
            disabled={status.busy}
            label={tr("Agent 校准")}
            copyLabel={tr("复制校准指令")}
            prompt={async () => {
              const { code } = await api(adjust, { atlas });
              wait(Date.now() + 900000);
              if (language === "en")
                return (
                  "Use Authorization: Bearer " +
                  code +
                  " only at " +
                  location.origin +
                  "/api/v1/calibration. GET instructions and same-origin assets. Check alignment, grip, skills and duplicate frames. POST one adjustment within 15 minutes. Draft only. Never publish, generate or share the code. Stop if images are inaccessible."
                );
              if (language === "zh-TW")
                return (
                  "僅在 " +
                  location.origin +
                  "/api/v1/calibration 使用 Authorization: Bearer " +
                  code +
                  "。GET 說明與同源素材，檢查對齊、握持、技能和重複影格。15 分鐘內 POST 一次校準，只修改草稿，不得發布、生成或分享授權碼。無法讀取圖片時請停止。"
                );
              return (
                "仅在 " +
                location.origin +
                "/api/v1/calibration 使用 Authorization: Bearer " +
                code +
                " 。15 分钟内 GET 获取说明、帧参数和图片路径，仅访问同源素材。检查人物对齐、握持点、技能和重复帧。按说明 POST 一次校准参数，仅修改草稿，不要生成、发布或转发授权码。无法读取图片时停止。"
              );
            }}
          />
          {d.config.calibration && (
            <button
              disabled={status.busy}
              onClick={async () => {
                await api(adjust, { atlas, reset: true });
                wait(0);
                await refresh();
              }}
            >
              {tr("恢复默认校准")}
            </button>
          )}
        </div>
      )}
      {status.enabled && (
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
          {d.config.atlas && (
            <select value={target} onChange={(e) => choose(e.target.value)}>
              {[
                tr("全部重绘"),
                tr("只改人物"),
                tr("只改武器和普攻"),
                tr("只改三招特效"),
              ].map((v, i) => (
                <option key={i} value={["all", "body", "weapon", "skills"][i]}>
                  {v}
                </option>
              ))}
            </select>
          )}
          <textarea
            aria-label={tr("造型与技能描述")}
            style={{ width: "100%", minHeight: 80 }}
            maxLength={380}
            placeholder={tr("造型、服饰、技能颜色与动态，留空自由设计")}
            value={description}
            onChange={(e) => describe(e.target.value)}
          />
          <input
            aria-label={tr("武器描述")}
            maxLength={80}
            placeholder={tr("武器外形与配色，留空自由设计")}
            value={weapon}
            onChange={(e) => equip(e.target.value)}
          />
          <small>
            {tr(
              "可选参考图 · 推荐正侧背三视图，生成时发送给 Token Link。请勿上传敏感信息。",
            )}
          </small>
          <input
            type="file"
            style={{ maxWidth: "100%" }}
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => {
              const file = e.target.files?.[0];
              upload("");
              say("");
              if (!file) return;
              if (file.size > 2097152) {
                say(tr("请上传 2 MB 以内的图片"));
                e.target.value = "";
                return;
              }
              const reader = new FileReader();
              reader.onload = () => upload(String(reader.result).split(",")[1]);
              reader.readAsDataURL(file);
            }}
          />
          <button disabled={!status.remaining} onClick={generate}>
            {status.busy
              ? tr("正在生成，可稍后返回工作室…")
              : tr("生成预览 · 1 次")}
          </button>
        </fieldset>
      )}
      {d.config.atlas && playerImage(d.config) && (
        <a
          href={"/api/v1/atlas/" + d.config.atlas}
          target="_blank"
          rel="noreferrer"
        >
          {tr("查看完整 7 × 7 图集")}
        </a>
      )}
      {d.config.atlas && !playerImage(d.config) && (
        <small>{tr("图集未加载，请刷新后查看预览。")}</small>
      )}
      <small role="status">
        {error ||
          (!status.busy && status.failed
            ? tr("生成失败，未扣次数。请检查描述或参考图。")
            : "")}
      </small>
    </section>
  );
}
