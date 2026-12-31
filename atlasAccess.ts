import { createHash, randomUUID } from "node:crypto";
import { validFrames } from "./calibration";
import { grips } from "./playerAtlas";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export function access({ app, run, draft, pending, raw, check }: any) {
  function authorize(user: string, id: string, b: any) {
    return run(true, (s) => {
      const d = draft(s, user, id);
      check(
        d &&
          !d.optimization &&
          d.config.atlas &&
          d.config.atlas === b.atlas &&
          !pending(s.imageAccounts?.[user]),
        "请刷新草稿",
        409,
      );
      delete d.calibrationGrant;
      if (b.reset === true) {
        delete d.config.calibration;
        return { reset: true };
      }
      const code = "cal_" + randomUUID();
      d.calibrationGrant = {
        hash: hash(code),
        expires: Date.now() + 900000,
        atlas: b.atlas,
      };
      return { code };
    });
  }
  function verify(req: any, write = false) {
    const key = hash((req.headers.authorization || "").replace(/^Bearer /, ""));
    return run(write, (s) => {
      const a = [...s.agents, ...s.fighters].find(
        (a) => a.draft?.calibrationGrant?.hash === key,
      );
      const d = a?.draft,
        g = d?.calibrationGrant;
      check(
        g &&
          g.expires > Date.now() &&
          g.atlas === d.config.atlas &&
          !pending(s.imageAccounts?.[a.owner]),
        "授权已失效",
        403,
      );
      if (write) {
        const b = req.body;
        check(
          b &&
            Object.keys(b).every((k) => k === "frames" || k === "atlas") &&
            b.atlas === g.atlas &&
            validFrames(b.frames),
          "校准参数无效",
          400,
        );
        const merged = new Map(
          (d.config.calibration || []).map((x) => [x.frame, x]),
        );
        for (const frame of b.frames) merged.set(frame.frame, frame);
        d.config.calibration = [...merged.values()];
        delete d.calibrationGrant;
        return { pending: true };
      }
      return {
        user: a.owner,
        atlas: g.atlas,
        frames: d.config.calibration || [],
      };
    });
  }
  app.get("/api/v1/calibration", async (req, res) => {
    res.header("Cache-Control", "no-store");
    const { user, atlas, frames } = await verify(req);
    return {
      atlas,
      frames,
      grips,
      packed: "/api/v1/atlas/" + atlas,
      original: raw.expires(user, atlas)
        ? "/api/v1/calibration/original"
        : null,
      instructions:
        "7×7 行优先，编号 0–20 人物、21–22 武器、23–24 普攻、25–27 三招首帧、28–48 三招各七帧。仅对切好图集逐格校准，原图仅供对照。POST 当前地址 JSON {atlas,frames:[{frame:0,crop:[0,0,320,320],offset:[0,0],scale:100,grip:[0,10],angle:-115,weaponScale:100}]}。每个调整项替换对应帧原参数。除 frame 外均可选，整数。source 同组替换帧号。crop 为格内左上 x,y,宽,高，最小 16，居中显示。offset 为格内像素偏移 ±120，scale 50–160%。人物 0–18 的 grip 相对 98×98 角色中心 ±60，angle 角度 ±360，weaponScale 40–180%，默认值见 grips。仅成功一次，禁止发布。",
    };
  });
  app.get("/api/v1/calibration/original", async (req, res) => {
    const { user, atlas } = await verify(req);
    const stream = raw.open(user, atlas);
    check(stream, "原图已过期", 404);
    return res
      .header("Cache-Control", "no-store")
      .type("image/png")
      .send(stream);
  });
  app.post?.("/api/v1/calibration", { bodyLimit: 16384 }, (req) =>
    verify(req, true),
  );
  return authorize;
}
