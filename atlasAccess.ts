import { createHash, randomUUID } from "node:crypto";
import {recordQuota} from "./quotaLedger";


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
      check(d.artReceipt?.atlas===b.atlas,"只能检查最新生成的草稿",409);
      const code="review_"+randomUUID();
      d.artGrant={hash:hash(code),expires:Date.now()+900000,atlas:b.atlas};
      return {code};
    });
  }
  function verify(req:any, write=false){
    const key=hash((req.headers.authorization||"").replace(/^Bearer /,""));
    return run(write,s=>{
      const owner=[...s.agents,...s.fighters].find(a=>a.draft?.artGrant?.hash===key);
      const d=owner?.draft, g=d?.artGrant, receipt=d?.artReceipt;
      const account=s.imageAccounts?.[owner?.owner];
      check(g && g.expires>Date.now() && receipt?.atlas===g.atlas &&
        d.config.atlas===g.atlas && account && !pending(account),"授权已失效",403);
      if(!write)return {user:owner.owner,atlas:g.atlas,projectile:!!d.config.atlasProjectile,
        target:receipt.target,dashRows:[0,1,2].filter(i=>d.config.atlasDash & (1<<i)).map(i=>i+4),weapon:d.config.weaponName,skills:d.config.skills.map(s=>s.name)};
      const {atlas,reason,cell}=req.body??{};
      check(atlas===g.atlas && ["grid","crop","missing","wrong"].includes(reason) &&
        Number.isInteger(cell) && cell>=1 && cell<=36 &&
        (receipt.target==="all" || (cell<=18?"body":"skills")===receipt.target),"请注明本次生成的错误格",400);
      check(account.used>0 && s.unpublished?.includes(atlas),"该图已结算",409);
      for(const k of ["atlas","appearance","weaponName","weaponTitle","basicMode","atlasProjectile","atlasDash","atlasForms","evolutionArt","variantArt","fxFlip","fxAuto"]){
        if(receipt.previous[k]===undefined)delete d.config[k];
        else d.config[k]=receipt.previous[k];
      }
      recordQuota(s,owner.owner,atlas,"refund",account.providerVersion)
      account.used--;
      d.artFailure={reason,cell,target:receipt.target};
      delete d.artReceipt;
      delete d.artGrant;
      return {refunded:true,remaining:10+(account.bonus||0)-account.used};
    });
  }
  app.get("/api/v1/art-review",async(req,res)=>{
    res.header("Cache-Control","no-store");
    const {user,...info}=await verify(req);
    return {...info,packed:"/api/v1/atlas/"+info.atlas,
      original:raw.expires(user,info.atlas)?"/api/v1/art-review/original":null,
      instructions:"核对 6×6 透明图集，按行从 1 到 36。前 18 格人物，projectile 为真时第 19、20 格需兼作普攻弹体。第 19–36 格三招各六帧，dashRows 中的行应是完整人物突进动作，远程普攻的两格除外。只检查本次 target 范围，body 前18，skills 后18，all 全部。确认客观错误才 POST 当前地址 JSON {atlas,cell,reason}，reason 取 grid 格数错、crop 切断、missing 缺图、wrong 内容错位。提交会撤销本次生成并退一次。正常或无法判断请勿提交。"};
  });
  app.get("/api/v1/art-review/original", async (req, res) => {
    const { user, atlas } = await verify(req);
    const stream = raw.open(user, atlas);
    check(stream, "原图已过期", 404);
    return res
      .header("Cache-Control", "no-store")
      .type("image/png")
      .send(stream);
  });
  app.post?.("/api/v1/art-review", { bodyLimit: 16384 }, (req) =>
    verify(req, true),
  );
  return authorize;
}
