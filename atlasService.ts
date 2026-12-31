import {planVariants} from "./variantForms";
import {baseDelivery} from "./engine";
import {access} from "./atlasAccess";
import { originals } from "./atlasOriginals";
import { randomUUID } from "node:crypto";
import { variantPrompt,variantReference,atlasPrompt, requestAtlas, reference } from "./atlasProvider";
import { packVariants,packAtlas } from "./atlasPack";
import sharp from "sharp";
export function atlasKeys(id:string){
  const key="atlas:"+id;
  return [key,...Array.from({length:9},(_,n)=>key+":"+n)];
}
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
  async function load(id:string,index=-1){
    const key=atlasKeys(id)[index+1];
    const row=db?await db.recordKV.findUnique({where:{id:key}}):test?cache.get(key):read(key);
    return row?.image instanceof Uint8Array?Buffer.from(row.image):Buffer.from(row?.data?.image??row?.image??"","base64");
  }
  app.get("/api/v1/atlas/:id/variant/:index",async(req:any,res:any)=>{
    const {id,index}=req.params;
    check(/^[a-f0-9-]{36}$/.test(id)&&/^[0-8]$/.test(index),"图集不存在",404);
    const bytes=await load(id,Number(index));
    check(bytes.length,"图集不存在",404);
    return res.header("Cache-Control","public,max-age=31536000,immutable").type("image/webp").send(bytes);
  });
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
  const pending = (a: any) => a?.job && Date.now() - a.start < 1260000;
  function status(s: any, user: string, id: string) {
    const a = s.imageAccounts?.[user];
    return {
      enabled,
      expires: raw.expires(user, draft(s, user, id)?.config.atlas),
      remaining: 10 - (a?.used || 0),
      busy: !!pending(a),
      failed: a?.failed === id,
      reviewable: !!draft(s,user,id)?.artReceipt,
      failure: draft(s,user,id)?.artFailure,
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
    const { description, weapon, weaponTitle, target, ref } = b;
    check(
      Object.keys(b).every((k) =>
        ["description", "weapon", "weaponTitle", "deliveries", "target", "ref"].includes(k),
      ) &&
        ["all", "body", "skills"].includes(target) &&
        (b.deliveries === undefined || (Array.isArray(b.deliveries) && b.deliveries.length === 3 &&
          b.deliveries.every(k => typeof k === "string" && Object.hasOwn(baseDelivery,k)))) &&
        typeof description === "string" &&
        description.length <= 380 &&
        typeof weapon === "string" &&
        weapon.length <= 80 &&
        (weaponTitle === undefined || (typeof weaponTitle === "string" && weaponTitle.length <= 10)) &&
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
        if(d.redraw)check(target==="all" && (!weapon || weapon===d.config.weaponName),"重新绘制仅支持整套素材，武器类型已锁定",400);
        const a = ((s.imageAccounts ??= {})[user] ??= { used: 0 });
        check(!pending(a), "已有生成任务", 409);
        check(a.used < 10, "本账号的 10 次机会已用完", 429);
        a.attempts = (a.attempts || []).filter(
          (t: number) => Date.now() - t < 3600000,
        );
        check(a.attempts.length < 15, "生成请求过多，请稍后再试", 429);
        a.attempts.push(Date.now());
        Object.assign(a, { job, start: Date.now(), failed: null, task: null });
        delete d.artGrant;
        delete d.artFailure;
        // Equipped moves and old clients' preview selections cannot redefine the original art.
        const skills=d.config.skills.map((skill,i)=>({
          ...skill,delivery:d.config.atlasForms?.[i]??skill.delivery
        }));
        return {...d.config,skills,redraw:!!d.redraw,basicMode:d.config.basicMode||"cast"};
      });
      async function work() {
        let failure="provider", success = false,
          original: Buffer;
        try {
          const old = target === "all" ? undefined : await load(config.atlas);
          const refs = [];
          if (old && (await sharp(old).metadata()).width!==3072) throw Error("format");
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
          const packed=await packAtlas(raw,target,old);
          const art={...config,variantPlan:planVariants(config.skills),atlasForms:config.skills.map(s=>s.delivery)};
          const variants=target==="body"
            ? config.variantArt?await Promise.all(Array.from({length:9},(_,i)=>load(config.atlas,i))):[]
            : await packVariants(await requestAtlas(variantPrompt(art),
                [await variantReference(packed,["shot","cast"].includes(config.basicMode))],
                async task=>{await run(true,s=>{
                  const a=s.imageAccounts[user];
                  if(a.job!==job)throw Error("expired");
                  a.task=task;return {};
                })}));
          if(variants.some(v=>!v.length))throw Error("tile");
          const keys=atlasKeys(job);
          const data=[packed,...variants].map((image,i)=>({id:keys[i],image,data:{}}));
          if(db)await db.recordKV.createMany({data});
          else for(const {id,image} of data){
            if(test)cache.set(id,{image});
            else write(id,{image:image.toString("base64")});
          }
          original = raw;
          success = true;
        } catch (e) {
          if(["tile","format"].includes((e as Error).message))failure="grid";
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
              const {atlas,appearance,weaponName,weaponTitle,basicMode,atlasProjectile,atlasDash,atlasForms,variantArt,variantPlan,fxFlip,fxAuto}=d.config;
              d.artReceipt={atlas:job,target,previous:JSON.parse(JSON.stringify({atlas,appearance,weaponName,weaponTitle,basicMode,atlasProjectile,atlasDash,atlasForms,variantArt,variantPlan,fxFlip,fxAuto}))};
              if(target!=="skills"){
                d.config.basicMode=config.basicMode;
                d.config.atlasProjectile=["shot","cast"].includes(config.basicMode);
              }
              if (target !== "body") {
                d.config.variantArt=true;
                d.config.variantPlan=planVariants(config.skills);
                d.config.atlasForms=config.skills.map(s=>s.delivery);
                d.config.fxFlip=0;d.config.fxAuto=0;
                d.config.atlasDash = config.skills.reduce((mask,s,i) =>
                  s.delivery === "dash" ? mask | (1 << i) : mask, 0);
              }
              d.config.atlas = job;
              delete d.config.calibration;
              if (description && target !== "skills")
                d.config.appearance = description;
              if (!d.redraw && target !== "skills") {
                if (weapon) d.config.weaponName = weapon;
                if (b.weaponTitle !== undefined) {
                  if (b.weaponTitle.trim()) d.config.weaponTitle = b.weaponTitle.trim();
                  else delete d.config.weaponTitle;
                }
              }
            }
          } else {a.failed=id;if(d)d.artFailure={reason:failure,target}}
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
    authorize:access({app,run,draft,pending,raw,check}),
    handle,
    pending,
    raw,
  };
}
