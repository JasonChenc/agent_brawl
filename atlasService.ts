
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
import {providerConfig} from "./providerConfig";
import {recordQuota} from "./quotaLedger";
import {scanHealth} from "./atlasHealth";
export function atlasService({
  app,
  run,
  check,
  db,
  read,
  write,
  test,
  demo,
  external=false,
  workerOnly=false,
}: any) {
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
  app.get("/api/v1/atlas/:id/invite.png", async (req: any, res: any) => {
    const {id} = req.params;
    check(/^[a-f0-9-]{36}$/.test(id), "图集不存在", 404);
    const data = await load(id);
    if (!data.length) return res.redirect("/invite.png");
    const portrait = await sharp(data)
      .extract({left:0, top:0, width:512, height:512})
      .resize(320,320).flatten({background:"#17162c"}).png().toBuffer();
    return res.header("Cache-Control","public,max-age=86400").type("image/png").send(portrait);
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
  const pending = (a: any) => a?.job && (!!a.checkpoint || Date.now() - a.start < 1260000);
  function status(s: any, user: string, id: string,enabled:boolean) {
    const a = s.imageAccounts?.[user];
    return {
      enabled,
      expires: raw.expires(user, draft(s, user, id)?.config.atlas),
      remaining: 10 + (a?.bonus || 0) - (a?.used || 0),
      busy: !!pending(a),
      queued: !!a?.checkpoint?.queued,
      otherDraft: !!pending(a) && !!a.draftId && a.draftId!==id,
      failed: a?.failed === id,
      reviewable: !!draft(s,user,id)?.artReceipt,
      failure: draft(s,user,id)?.artFailure,
      atlas: draft(s, user, id)?.config.atlas,
    };
  }
  let running = 0;
  async function handle(user: string, id: string, b: any, submit: boolean,resume?:any) {
    check(user);
    const provider=await providerConfig(db,demo,resume?.providerVersion),enabled=!!provider;
    if (!submit)
      return run(false, (s) => {
        check(draft(s, user, id), "草稿不可用", 404);
        return status(s, user, id,enabled);
      });
    check(enabled, "暂未启用角色生图", 503);
    const localFull=running>=3;
    if(resume)check(!localFull,"画室繁忙，请稍后再试",429);
    const { description, weapon, weaponTitle, target, ref } = b;
    if(external&&db&&!ref&&!resume)
      check((await scanHealth(db,process.env.NODE_ENV==="production"?"production":"test")).healthy,"画室繁忙，请稍后再试",429);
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
      const job = resume?.job??randomUUID();
      const worker=randomUUID()
      let queued=false;
      const config = await run(true, (s) => {
        const d = draft(s, user, id);
        check(
          d && !d.optimization && (!d.config.atlas ? target === "all" : true),
          "草稿不可用",
          409,
        );
        if(d.redraw)check(target==="all" && (!weapon || weapon===d.config.weaponName),"重新绘制仅支持整套素材，武器类型已锁定",400);
        const a = ((s.imageAccounts ??= {})[user] ??= { used: 0 });
        const limit=s.imageCapacity?.limit??3;
        const accounts=Object.values<any>(s.imageAccounts).filter(pending);
        const waiting=accounts.filter(x=>x.checkpoint?.queued).sort((x,y)=>x.start-y.start||x.job.localeCompare(y.job));
        const full=localFull||accounts.length-waiting.length>=limit;
        if(resume){
          check(a.job===job&&a.checkpoint?.worker===resume.checkpoint.worker&&(a.checkpoint?.main||a.checkpoint?.queued)&&(!a.checkpoint.editing||a.checkpoint.variant),"任务已变化",409)
          if(a.checkpoint.queued){
            const first=waiting.find(x=>!resume.deferred?.has(x.job));
            check(!full&&first?.job===job,"画室繁忙，请稍后再试",429);
            delete a.checkpoint.queued;
          }
          a.checkpoint.worker=worker
          a.checkpoint.lease=Date.now()+1260000
          return a.checkpoint.config
        }
        check(!pending(a), "已有生成任务", 409);
        // All workers reserve against the same locked state before submitting upstream.
        const dispatch=external&&!ref;
        queued=dispatch||full||waiting.length>0;
        const available=Math.max(0,limit-(accounts.length-waiting.length));
        check(!queued||(!ref&&(db||test)&&limit>0&&waiting.length<(s.imageCapacity?.queue??0)+(dispatch?available:0)), "画室繁忙，请稍后再试", 429);
        check(a.used < 10 + (a.bonus || 0), "本账号的 10 次机会已用完", 429);
        a.attempts = (a.attempts || []).filter(
          (t: number) => Date.now() - t < 3600000,
        );
        check(a.attempts.length < 15, "生成请求过多，请稍后再试", 429);
        a.attempts.push(Date.now());
        recordQuota(s,user,job,"reserve",provider.version)
        Object.assign(a, { job, providerVersion:provider.version,draftId:id, start: Date.now(), failed: null, task: null });
        delete d.artGrant;
        delete d.artFailure;
        // Equipped moves and old clients' preview selections cannot redefine the original art.
        const skills=d.config.skills.map((skill,i)=>({
          ...skill,delivery:skill.delivery
        }));
        const config={...d.config,skills,redraw:!!d.redraw,basicMode:d.config.basicMode||"cast"};
        if(db||test)a.checkpoint={worker,config,lease:Date.now()+1260000,queued,params:{target,weapon,weaponTitle,description}}
        return config;
      });
      if(queued){running--;return {busy:true,queued:true,enabled}}
      async function work() {
        let failure="provider", success = false,uncertain=false,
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
                if(a.job!==job||a.checkpoint&&a.checkpoint.worker!==worker)throw Error("expired")
                if(a.checkpoint)a.checkpoint.main=task
                a.task = task;
                return {};
              });
            },
            provider,
            resume?.checkpoint.main,
          );
          const packed=await packAtlas(raw,target,old);
          const art={...config,evolutionArt:true,atlasForms:config.skills.map(s=>s.delivery)};
          if(target!=="body"&&!resume?.checkpoint.variant)await run(true,s=>{
            const a=s.imageAccounts[user]
            if(a.job!==job||a.checkpoint&&(a.checkpoint.worker!==worker||a.checkpoint.editing))throw Error("expired")
            if(a.checkpoint)a.checkpoint.editing=true
            return {}
          })
          const variants=target==="body"
            ? config.variantArt?await Promise.all(Array.from({length:9},(_,i)=>load(config.atlas,i))):[]
            : await packVariants(await requestAtlas(variantPrompt(art),
                [await variantReference(packed,["shot","cast"].includes(config.basicMode))],
                async task=>{await run(true,s=>{
                  const a=s.imageAccounts[user];
                  if(a.job!==job||a.checkpoint&&a.checkpoint.worker!==worker)throw Error("expired");
                  if(a.checkpoint)a.checkpoint.variant=task
                  a.task=task;return {};
                })},provider,resume?.checkpoint.variant));
          if(variants.some(v=>!v.length))throw Error("tile");
          const keys=atlasKeys(job);
          const data=[packed,...variants].map((image,i)=>({id:keys[i],image,data:{}}));
          if(db)await db.recordKV.createMany({data,skipDuplicates:true});
          else for(const {id,image} of data){
            if(test)cache.set(id,{image});
            else write(id,{image:image.toString("base64")});
          }
          original = raw;
          success = true;
        } catch (e) {
          uncertain=!!db&&(["AbortError","TimeoutError","TypeError"].includes(e.name)||/^provider (5|408)/.test(e.message))
          if(["tile","format"].includes((e as Error).message))failure="grid";
          console.warn("atlas generation failed", job, (e as Error).name);
        }
        const saved = await run(true, (s) => {
          const a = s.imageAccounts[user],
            d = draft(s, user, id);
          if (a.job !== job||a.checkpoint&&a.checkpoint.worker!==worker) return {};
          if(uncertain&&a.checkpoint){
            a.checkpoint.lease=Date.now()+60000
            return {}
          }
          if(success)(s.unpublished??=[]).push(job)
          delete a.checkpoint
          recordQuota(s,user,job,success&&d?"settle":"release",a.providerVersion)
          a.job = null;
          if (success && d) {
            a.used++;
            {
              const {atlas,appearance,weaponName,weaponTitle,basicMode,atlasProjectile,atlasDash,atlasForms,evolutionArt,variantArt,fxFlip,fxAuto}=d.config;
              d.artReceipt={atlas:job,target,previous:JSON.parse(JSON.stringify({atlas,appearance,weaponName,weaponTitle,basicMode,atlasProjectile,atlasDash,atlasForms,evolutionArt,variantArt,fxFlip,fxAuto}))};
              if(target!=="skills"){
                d.config.basicMode=config.basicMode;
                d.config.atlasProjectile=["shot","cast"].includes(config.basicMode);
              }
              if (target !== "body") {
                d.config.variantArt=true;
                d.config.evolutionArt=true;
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
  async function recover(){
    const {accounts,limit}=await run(false,s=>({accounts:structuredClone(s.imageAccounts??{}),limit:s.imageCapacity?.limit??3}))
    const ordered=Object.entries<any>(accounts).sort(([,a],[,b])=>a.start-b.start||String(a.job).localeCompare(String(b.job)))
    // Poll accepted upstream jobs before allocating any new work.
    for(const [user,a] of ordered){
      const cp=a.checkpoint
      if(!a.job||cp?.queued||!cp?.main||cp.lease>Date.now()||cp.editing&&!cp.variant||running>=3)continue
      try{await handle(user,a.draftId,cp.params,true,a)}catch{console.warn("atlas recovery deferred",a.job)}
    }
    let slots=limit-ordered.filter(([,a])=>pending(a)&&!a.checkpoint?.queued).length;
    const deferred=new Set<string>();
    for(const [user,a] of ordered){
      if(slots<=0||running>=3)break;
      if(!a.job||!a.checkpoint?.queued)continue;
      if(!await providerConfig(db,demo))break;
      try{
        await handle(user,a.draftId,a.checkpoint.params,true,{...a,deferred});
        slots--;
      }catch{
        // Keep the original reservation and retry on the next scan.
        deferred.add(a.job);
        console.warn("queued atlas deferred",a.job);
      }
    }
  }
  if(db&&!test&&!external&&!workerOnly){
    const timer=setInterval(()=>{if(running<3)void recover().catch(()=>console.warn("atlas recovery unavailable"))},60000)
    timer.unref()
    app.addHook("onClose",async()=>{clearInterval(timer)})
  }
  return {
    recover,
    busy:()=>running>0,
    authorize:access({app,run,draft,pending,raw,check}),
    handle,
    pending,
    raw,
  };
}
