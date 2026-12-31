import { access } from "./atlasAccess";
import { originals } from "./atlasOriginals";
import { group } from "./calibration";
import { randomUUID } from "node:crypto";
import { atlasPrompt, requestAtlas, reference } from "./atlasProvider";
import { packAtlas } from "./atlasPack";
import sharp from "sharp";
export function atlasService({
  app,
  run,
  check,
  db,
  read,
  write,
  test,
  demo,
}: any) {
  const enabled = !!process.env.TOKEN_LINK_API_KEY && !demo;
  const raw = originals(
    test ? ".local/test-originals" : ".local/atlas-originals",
  );
  if (!test) {
    const clean = () => {
      try {
        raw.clean();
      } catch {
        console.warn("original cache cleanup failed");
      }
    };
    clean();
    const timer = setInterval(clean, 600000);
    timer.unref();
    app.addHook("onClose", async () => {
      clearInterval(timer);
    });
  }
  const cache = new Map();
  const load = async (id: string) =>
    Buffer.from(
      (db
        ? (await db.recordKV.findUnique({ where: { id: "atlas:" + id } }))?.data
        : test
          ? cache.get(id)
          : read("atlas:" + id)
      )?.image || "",
      "base64",
    );
  app.get("/api/v1/atlas/:id", async (req: any, res: any) => {
    const id = req.params.id;
    check(/^[a-f0-9-]{36}$/.test(id), "图集不存在", 404);
    const data = await load(id);
    check(data.length, "图集不存在", 404);
    return res
      .header("Cache-Control", "public,max-age=31536000,immutable")
      .type("image/webp")
      .send(data);
  });
  function draft(s: any, user: string, id: string) {
    return [...s.agents, ...s.fighters].find(
      (a) => a.owner === user && a.draft?.id === id,
    )?.draft;
  }
  const pending = (a: any) => a?.job && Date.now() - a.start < 660000;
  function status(s: any, user: string, id: string) {
    const a = s.imageAccounts?.[user];
    return {
      enabled,
      calibration: draft(s, user, id)?.config.calibration,
      expires: raw.expires(user, draft(s, user, id)?.config.atlas),
      canCalibrate: true,
      remaining: 10 - (a?.used || 0),
      busy: !!pending(a),
      failed: a?.failed === id,
      atlas: draft(s, user, id)?.config.atlas,
    };
  }
  let running = 0;
  async function handle(user: string, id: string, b: any, submit: boolean) {
    check(user);
    if (!submit)
      return run(false, (s) => {
        check(draft(s, user, id), "草稿不可用", 404);
        return status(s, user, id);
      });
    check(enabled, "暂未启用角色生图", 503);
    check(running < 3, "画室繁忙，请稍后再试", 429);
    const { description, weapon, target, ref } = b;
    check(
      Object.keys(b).every((k) =>
        ["description", "weapon", "target", "ref"].includes(k),
      ) &&
        ["all", "body", "weapon", "skills"].includes(target) &&
        typeof description === "string" &&
        description.length <= 380 &&
        typeof weapon === "string" &&
        weapon.length <= 80 &&
        (!ref || (typeof ref === "string" && ref.length <= 2800000)),
      "请检查描述或参考图",
      400,
    );
    running++;
    try {
      const job = randomUUID();
      const config = await run(true, (s) => {
        const d = draft(s, user, id);
        check(
          d && !d.optimization && (!d.config.atlas ? target === "all" : true),
          "草稿不可用",
          409,
        );
        const a = ((s.imageAccounts ??= {})[user] ??= { used: 0 });
        check(!pending(a), "已有生成任务", 409);
        check(a.used < 10, "本账号的 10 次机会已用完", 429);
        a.attempts = (a.attempts || []).filter(
          (t: number) => Date.now() - t < 3600000,
        );
        check(a.attempts.length < 15, "生成请求过多，请稍后再试", 429);
        a.attempts.push(Date.now());
        Object.assign(a, { job, start: Date.now(), failed: null, task: null });
        delete d.calibrationGrant;
        return d.config;
      });
      async function work() {
        let success = false,
          original: Buffer;
        try {
          const old = target === "all" ? undefined : await load(config.atlas);
          const refs = [];
          if (old) refs.push(await sharp(old).png().toBuffer());
          if (ref) refs.push(await reference(Buffer.from(ref, "base64")));
          const raw = await requestAtlas(
            atlasPrompt(
              config,
              description || config.bio,
              weapon || config.weaponName || "infer",
              target,
              ref ? 1 : 0,
            ),
            refs,
            async (task) => {
              await run(true, (s) => {
                const a = s.imageAccounts[user];
                if (a.job === job) a.task = task;
                return {};
              });
            },
          );
          const image = (await packAtlas(raw, target, old)).toString("base64");
          if (db)
            await db.recordKV.create({
              data: { id: "atlas:" + job, data: { image } },
            });
          else if (test) cache.set(job, { image });
          else write("atlas:" + job, { image });
          original = raw;
          success = true;
        } catch (e) {
          console.warn("atlas generation failed", job, (e as Error).name);
        }
        const saved = await run(true, (s) => {
          const a = s.imageAccounts[user],
            d = draft(s, user, id);
          if(success)(s.unpublished??=[]).push(job)
          if (a.job !== job) return {};
          a.job = null;
          if (success && d) {
            a.used++;
            {
              d.config.atlas = job;
              if (d.config.calibration) {
                const keep = d.config.calibration.filter((v) =>
                  target === "body"
                    ? group(v.frame) !== 0
                    : target === "weapon"
                      ? group(v.frame) === 0 || group(v.frame) > 2
                      : target === "skills"
                        ? group(v.frame) < 3
                        : false,
                );
                if (keep.length) d.config.calibration = keep;
                else delete d.config.calibration;
              }
              if (description && target === "all")
                d.config.appearance = description;
              if (weapon && ["all", "weapon"].includes(target))
                d.config.weaponName = weapon;
            }
          } else a.failed = id;
          return { ok: success && !!d };
        });
        if (saved.ok)
          try {
            raw.save(user, job, original);
          } catch {
            console.warn("original cache unavailable");
          }
      }
      void work()
        .catch(() => console.warn("atlas save failed", job))
        .finally(() => running--);
      return { busy: true, enabled };
    } catch (e) {
      running--;
      throw e;
    }
  }
  return {
    handle,
    pending,
    raw,
    authorize: access({ app, run, draft, pending, raw, check }),
  };
}
