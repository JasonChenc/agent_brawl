import {compatible,isSelf,selfKeys,extrasFor,selfEffects} from "./selfSkills";
import {validSupports,supportSchema,optionsFor} from "./supports";
import {creationDelivery,skillFamilies,slotForms,validForms,originalForms} from "./engine";
import {shortBlade} from "./calibration";
import {muses,isMuse,wingProgress} from "./muses";
import {museBots,museConfigs} from "./engine";
import {discover} from "./secretRules";
import { builds, buildsFor, selfLinks, specs } from "./builds";
import { codeMail, languageOf, translate } from "./locale";
import nodemailer from "nodemailer";
import { oauth, providers } from "./oauth";
import { readableRules, readableInput, labeledCounts } from "./analysis-data";
import { skillLabels, skillActions } from "./controls";
import { equippedPet,hasPartner,pets,seasonAt,weatherFor,weatherPool,encounters,encounterFor,secretCount } from "./world";
import { arenas } from "./maps";
import { frameLevel, badges,honors, syncRankGear, recordRank, award, career, candidates, ranks, rank } from "./career";
import { weekly, signals, omens, plans, strategy } from "./arena";
import { ronin, gilded } from "./costume";
import { parts, artSchema, artLimits } from "./engine";
import Fastify from "fastify";
import serve from "@fastify/static";
import { PrismaClient } from "@prisma/client";
import { randomBytes, timingSafeEqual } from "node:crypto";
import { createHash, randomUUID, randomInt } from "node:crypto";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  renameSync,
  mkdirSync,
} from "node:fs";
import { resolve } from "node:path";
import {
  cooldowns,
  guardStyles,
  basicConfig,
  develop,
  baseStats,
  effects,
  trial,
  posture,
  kits,
  equip,
  critical,
  schema,
  validNew,
  baseDelivery,
  extraEffects,
  catalog,
  compile,
  presets,
  specialize,
  focuses,
  simulate,
} from "./engine";
const env = process.env,
  prod = env.NODE_ENV === "production",
  demo = prod && env.BRAWL_DEMO === "1",
  test = env.TEST_LOCAL === "1" && !prod;
const db = test
  ? env.TEST_DB_URL
    ? new PrismaClient({ datasourceUrl: env.TEST_DB_URL })
    : null
  : env.DATABASE_URL
    ? new PrismaClient()
    : null;

if (demo && db) throw Error("Use the full stack for persistent accounts");
if (prod && !demo && !db) throw Error("Production requires database");
const app = Fastify({ bodyLimit: 262144, requestIdHeader:false, genReqId:()=>randomUUID() });
import { derivePassword as derive } from "./adminProof";
import { blocked, manageRules } from "./accessRules";
const environment = prod ? "production" : "test";
import {campaigns,creditMatch} from "./campaigns";
import {themeFor} from "./campaignThemes";
const eventDB = env.CAMPAIGNS_ENABLED==="1" ? db : null;
if(eventDB)campaigns(app,eventDB,environment,sessionHash);
const flagDB = env.FLAGS_ENABLED === "1" ? db : null;
if (flagDB && env.ADMIN_ENABLED === "1") manageRules(app, flagDB, environment, sessionHash);
async function activeRules() {
  return flagDB ? flagDB.accessRule.findMany({where:{environment,decision:{not:"inherit"}}}) : [];
}
app.addHook("onClose", async () => {
  await db?.$disconnect();
});
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const initial = { fighters: [], codes: [], agents: [], history: [] };
let memory: any = initial;
if (!demo && !test && !db) mkdirSync(".local", { recursive: true });
function file(id: string) {
  return ".local/" + digest(id) + ".json";
}
function read(id: string) {
  return existsSync(file(id))
    ? JSON.parse(readFileSync(file(id), "utf8"))
    : null;
}
function write(id: string, data: any) {
  writeFileSync(file(id) + ".tmp", JSON.stringify(data));
  renameSync(file(id) + ".tmp", file(id));
}
import {unlinkSync} from "node:fs"
// Track only newly generated, unpublished assets. Published versions can be referenced by archived replays.
function unusedDrafts(s:any){
 if(!s.unpublished)return []
 const ids=new Set([...s.agents,...s.fighters].flatMap(a=>[a.draft?.config.atlas,a.draft?.artReceipt?.previous?.atlas]))
 const published=new Set(s.fighters.flatMap(f=>f.versions.map(v=>v.atlas)))
 const unused=s.unpublished.filter(id=>!ids.has(id)&&!published.has(id))
 s.unpublished=s.unpublished.filter(id=>ids.has(id)&&!published.has(id))
 return unused
}
const replays = new Map();
import {flushQuota} from "./quotaLedger"
async function run(mut: boolean, fn: (s: any) => any) {
  if (db)
    return db.$transaction(async (tx) => {
      const table = tx.recordKV;
      const state = mut
        ? await table.upsert({
            where: { id: "state" },
            create: { id: "state", data: initial },
            update: { revision: { increment: 1 } },
          })
        : await table.findUnique({ where: { id: "state" } });
      const s = state?.data ?? structuredClone(initial),
        out = fn(s);
      if (mut) {
        if(!s||typeof s!=="object"||Array.isArray(s))throw Error("Invalid saved state")
        await flushQuota(tx,s,environment)
        const unused=unusedDrafts(s)
        if(unused.length)await table.deleteMany({where:{id:{in:unused.flatMap(id=>atlasKeys(id))}}})
        if (out.frames) await table.create({ data: { id: out.id, data: out } });
        if(eventDB&&out.frames&&out.campaignId)await creditMatch(tx,s,out,environment);
        if(env.ADMIN_ENABLED==="1" && out.frames && out.ids?.[0] && Array.isArray(s.fighters)){
          const accountId=s.fighters.find(f=>f.id===out.ids[0])?.owner;
          if(accountId)await tx.battleDay.createMany({
            data:[{environment,accountId,day:new Date(out.at)}],skipDuplicates:true
          });
        }
        await table.update({ where: { id: "state" }, data: { data: s } });
      }
      return out;
    });
  const s = structuredClone(test || demo ? memory : (read("state") ?? initial)),
    out = fn(s);
  if (mut) {
    if (out.frames) {
      if (demo || test) {
        replays.set(out.id, out);
        if (demo && replays.size > 50)
          replays.delete(replays.keys().next().value);
      } else write(out.id, out);
    }
    if (test || demo) memory = s;
    else {
      const unused=unusedDrafts(s)
      write("state",s)
      for(const id of unused)for(const key of atlasKeys(id))try{unlinkSync(file(key))}catch{}
    }
  }
  return out;
}
function check(ok: any, msg = "没有操作权限", status = 403) {
  if (!ok) throw Object.assign(Error(msg), { statusCode: status });
}
app.setErrorHandler((e: any, req, res) => {
  res
    .status(e.statusCode || 500)
    .send({ error: translate(e.statusCode ? e.message : "服务器错误", languageOf(req.headers["accept-language"])) });
});
app.addHook("onRequest", async (req, reply) => {
  if(req.url.startsWith("/api/admin/")) reply.header("X-Request-Id",req.id);
  if (
    req.method === "POST" &&
    (req.headers.cookie || req.url.startsWith("/api/v1/auth/"))
  ) {
    check(
      !req.headers["sec-fetch-site"] ||
        ["same-origin", "none"].includes(String(req.headers["sec-fetch-site"])),
      "跨站请求",
      403,
    );
    check(
      req.headers["content-type"]?.split(";")[0] === "application/json",
      "需要 JSON",
      415,
    );
  }
});
import {atlasService,atlasKeys} from "./atlasService";
const workerOnly=env.ATLAS_PROCESS==="worker";
const external=env.ATLAS_PROCESS==="web";
if((workerOnly||external)&&!db)throw Error("Separate atlas processes require PostgreSQL");
const studio=atlasService({app,run,check,db,read,write,test,demo,external,workerOnly})
const routes: any = {};
const field = { type: "string" };
function route(method: "GET" | "POST", path: string, handler: any, body?: any) {
  const p = "/api/v1/" + path;
  routes[p.replace(":id", "{id}")] = {
    [method.toLowerCase()]: {
      parameters: path.includes(":id")
        ? [{ name: "id", in: "path", required: true, schema: field }]
        : [],
      ...(body
        ? {
            requestBody: {
              required: true,
              content: { "application/json": { schema: body } },
            },
          }
        : {}),
      responses: {
        200: { description: "JSON result" },
        default: { description: "error" },
      },
    },
  };
  app.route({
    method,
    url: p,
    ...(path==="drafts/:id/atlas"?{bodyLimit:2900000}:{}),
    handler: async (req, res) => {
      res.header("Cache-Control", "no-store");
      const token = req.headers.authorization?.replace(/^Bearer /, "") || "";
      let user = "";
      if (token.startsWith("art_")) {
        check(path === "art/current" || path === "art/patch");
      } else if (token && !token.startsWith("ab_")) {
        if (
          (test && ["one", "two"].includes(token)) ||
          (!db && !prod && token === "local")
        )
          user = token;
        check(user, "登录已失效", 401);
      } else if (!token && db && (!test || eventDB)) {
        const hash = sessionHash(req.headers.cookie);
        if (hash)
          user =
            (
              await db.session.findFirst({
                where: { hash, expiresAt: { gt: new Date() } },
                select: { accountId: true },
              })
            )?.accountId || "";
      }
      const args = {
        b: req.body ?? {},
        id: (req.params as any).id,
        user,
        token,
      };
      const rules = method==="POST" ? await activeRules() : [];
      function enforce(feature:string, owner=user) {
        check(!blocked(rules,"maintenance",owner) && !blocked(rules,feature,owner),"该功能暂不可用",403);
      }
      if (method==="POST" && path==="drafts/:id/atlas") enforce("generate");
      if(path==="originals/:id"){
        check(user)
        const file=studio.raw.open(user,args.id)
        check(file,"原图已过期或不可用",404)
        return res.header("Content-Disposition","attachment; filename=atlas-4096.png").type("image/png").send(file)
      }
      if(path==="drafts/:id/art-review"){
        check(user);
        return studio.authorize(user,args.id,args.b);
      }
      if(path==="drafts/:id/atlas"){
        check(user && (method==="GET" || req.headers["content-type"]?.split(";")[0]==="application/json"))
        return studio.handle(user,args.id,args.b,method==="POST")
      }
      if (path.startsWith("matches/:id")) {
        check(/^[a-f0-9-]{36}$/.test(args.id), "无效对局", 404);
        const m = db
          ? (await db.recordKV.findUnique({ where: { id: args.id } }))?.data
          : test || demo
            ? replays.get(args.id)
            : read(args.id);
        check(m, "对局不存在", 404);
        return handler({ ...args, m });
      }
      const campaignTheme=path==="matches"&&method==="POST"&&eventDB&&typeof (req.body as any)?.campaignId==="string"
        ? (await eventDB.campaign.findFirst({where:{environment,id:(req.body as any).campaignId},select:{theme:true}}))?.theme:undefined;
      return run(method === "POST", (s) => {
        const agent = token.startsWith("ab_")
          ? s.agents.find((a: any) => a.hash === digest(token))
          : null;
        if (token.startsWith("ab_")) check(agent, "凭据已撤销", 401);
        if (rules.length) {
          const feature = path==="matches" ? "matches" :
            ["codes","agents/bind"].includes(path) ? "bind" :
            path.includes("optimization") ? "research" :
            path==="fighters" ? "create" : "maintenance";
          enforce(feature,agent?.owner||user);
        }
        const owns = (f: any) =>
          !!f && (agent ? agent.id === f.agent : !!user && user === f.owner);
        // Reconstruct prior post-match scores from newest-first ranked history once.
        const missing = new Map<string, any>();
        for (const f of s.fighters)
          if (f.unlockedTier === undefined) {
            f.unlockedTier = -1;
            missing.set(f.id, { f, score: f.elo });
          }
        if (missing.size)
          for (const h of s.history) {
            if (h.mode !== "排位赛") continue;
            h.ids.forEach((id, i) => {
              const entry = missing.get(id);
              if (!entry) return;
              entry.f.unlockedTier = Math.max(
                entry.f.unlockedTier,
                ranks.indexOf(rank(entry.score)),
              );
              entry.score += i ? h.delta : -h.delta;
            });
          }
        const rebuild = new Map<string, any>();
        for (const f of s.fighters) {
          syncRankGear(f);
          if (!f.rankedStats) {
            rebuild.set(f.id, f);
            f.rankedStats = { games: 0, wins: 0, run: 0, streak: 0 };
          }
        }
        if (rebuild.size)
          for (let n = s.history.length - 1; n >= 0; n--) {
            const h = s.history[n];
            if (h.mode !== "排位赛") continue;
            h.ids.forEach((id, i) => {
              const f = rebuild.get(id);
              if (f) recordRank(f, h.winner === i);
            });
          }
        for (const f of s.fighters)
          if (!f.botWins)
            f.botWins = [
              ...new Set(
                s.history
                  .filter(
                    (h) =>
                      h.ids[0] === f.id &&
                      h.winner === 0 &&
                      /^bot[0-5]$/.test(h.ids[1]),
                  )
                  .map((h) => h.ids[1]),
              ),
            ];
        const list = s.fighters.map((f: any) => ({
          id: f.id,
          elo: f.elo,
          rank: rank(f.elo),
          unlockedTier: f.unlockedTier,
          outfit: f.outfit ?? -1,
          botWins: f.botWins, museWins:f.museWins??[], musePartners:f.museWins??[],
          pins: f.career?.pins ?? [],
          pet: equippedPet(f),
          frame: f.career?.frame ?? -1,
          frameDays: f.career?.stats?.days ?? 0,
          glowDay: f.career?.daily?.done ? f.career.daily.day : undefined,
          ...(owns(f) ? { daily: career(f).daily } : {}),
          style: f.career?.style,
          honor: f.career?.equippedTitle,
          secret: f.secret ?? -1,
          ...(owns(f) ? {secrets:f.secrets ?? {}} : {}),
          persona: f.career?.persona,
          ...(owns(f) ? { titles:f.career?.titles ?? [], earned:Object.keys(f.career?.earned??{}), stats:f.career?.stats??{} } : {}),
          ...(owns(f) ? { inbox: f.inbox ?? [] } : {}),
          v: f.versions.length,
          config: f.versions.at(-1),
          mine: owns(f),
        }));
        const fighter = (id: string) =>
          s.fighters.find((f: any) => f.id === id);
        return handler({ ...args, s, owns, list, fighter, agent, enforce,campaignTheme });
      });
    },
  });
}
const post = (p: string, properties: any, h: any) =>
  route(
    "POST",
    p,
    h,
    properties === schema || p==="fighters" || p==="fighters/validate" ? properties : { type: "object", properties },
  );
const get = (p: string, h: any) => route("GET", p, h);

const mail = !!(
  env.SMTP_HOST &&
  env.SMTP_USER &&
  env.SMTP_PASS &&
  env.SMTP_FROM
);
function publicName(a: {
  id: string;
  username: string;
  nickname?: string;
  providerName?: string;
}) {
  return (
    a.nickname ||
    (a.username.startsWith("github:")
      ? a.providerName
      : !a.username.includes(":")
        ? a.username
        : null) ||
    "玩家" + digest(a.id).slice(0, 6)
  );
}
async function creators(fighters: any[]) {
  const ids = [...new Set(fighters.map((f) => f.owner as string))];
  if (!db || test)
    return new Map(ids.map((id) => [id, id === "local" ? "本地用户" : id]));
  const rows = await db.account.findMany({
    where: { id: { in: ids } },
    select: { id: true, username: true, nickname: true, providerName: true },
  });
  return new Map(rows.map((a) => [a.id, publicName(a)]));
}
get("config", async ({ user }) => ({
  displayName: user ? (await creators([{ owner: user }])).get(user) : undefined,
  mail,
  providers,
  site: providers.length ? env.SITE_URL : undefined,
  loggedIn: !!user,
  notices: !!db && env.NOTICES_ENABLED === "1",
  campaigns: !!eventDB,
  imageStudio: !!(await providerConfig(db,demo)),
  local: test || (!db && !prod),
  demo,
}));
const cookieName = prod ? "__Host-brawl" : "brawl";
function sessionHash(cookie = "") {
  const value = cookie
    .split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
  return value ? digest(value) : "";
}
const lifetime = 14 * 86400;
function cookieValue(value: string) {
  return (
    cookieName +
    "=" +
    value +
    "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
    (value ? lifetime : 0) +
    (prod ? "; Secure" : "")
  );
}
if (db && !test) {
  async function login(accountId: string, cookie: string) {
    const value = randomBytes(32).toString("hex");
    await db.$transaction([
      db.session.deleteMany({
        where: {
          OR: [
            { expiresAt: { lte: new Date() } },
            { hash: sessionHash(cookie) },
          ],
        },
      }),
      db.session.create({
        data: {
          hash: digest(value),
          accountId,
          expiresAt: new Date(Date.now() + lifetime * 1000),
        },
      }),
    ]);
    return cookieValue(value);
  }
  oauth(app, db, login);
  const transport = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: Number(env.SMTP_PORT || 587),
    secure: env.SMTP_PORT === "465",
    requireTLS: true,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  const attempts = new Map<string, number>();
  setInterval(() => attempts.clear(), 60000).unref();
  let busy = 0;
  app.post("/api/v1/auth/logout", async (req, res) => {
    const hash = sessionHash(req.headers.cookie);
    if (hash) await db.session.deleteMany({ where: { hash } });
    res.header("Set-Cookie", cookieValue(""));
    return { ok: true };
  });

  function limit(key: string, max: number) {
    const count = attempts.get(key) || 0;
    check(count < max, "操作过于频繁，请稍后再试", 429);
    attempts.set(key, count + 1);
  }
  async function account(cookie: string) {
    const session = await db.session.findFirst({
      where: { hash: sessionHash(cookie), expiresAt: { gt: new Date() } },
      include: { account: true },
    });
    check(session, "请重新登录", 401);
    return session.account;
  }
  app.get("/api/v1/auth/account", async (req, res) => {
    res.header("Cache-Control", "no-store");
    const a = await account(req.headers.cookie);
    return {
      admin: env.ADMIN_ENABLED === "1" && !!(await db.adminGrant.findFirst({
        where: {accountId:a.id,environment,role:{in:["root","service","publisher","editor","support","audit",...(!prod?["tester"]:[])]},
          OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]},
        select:{role:true},
      })),
      username: a.username,
      email: a.email,
      providerName: a.providerName,
      displayName: publicName(a),
    };
  });
  app.post("/api/v1/auth/nickname", { bodyLimit: 1024 }, async (req) => {
    const a = await account(req.headers.cookie);
    const raw = (req.body as any)?.nickname;
    const nickname =
      typeof raw === "string" ? raw.normalize("NFKC").trim() : "";
    check(
      /^[\p{L}\p{N}_-][\p{L}\p{N}\p{M}_ .-]{0,38}$/u.test(nickname),
      "昵称限 1–39 个文字、数字、空格、点、短横线或下划线",
      400,
    );
    await db.account.update({ where: { id: a.id }, data: { nickname } });
    return { ok: true };
  });
  const emailCode = () => String(randomInt(1_000_000)).padStart(6, "0");
  const validEmail = (email: string) =>
    email.length <= 254 && /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email);
  const identifier = (value: string) =>
    validEmail(value) ? { email: value } : { username: value };
  app.post("/api/v1/auth/signup-code", { bodyLimit: 2048 }, async (req, res) => {
    check(!blocked(await activeRules(),"register"),"该功能暂不可用",403);
    res.header("Cache-Control", "no-store");
    check(mail, "邮件服务未配置", 503);
    const email = String((req.body as any)?.email || "").trim().toLowerCase();
    check(validEmail(email), "请填写有效邮箱", 400);
    limit("signup:" + req.ip, 20);
    limit("send:" + email, 3);
    check(!await db.account.findUnique({ where: { email } }), "邮箱已绑定，请登录或找回密码", 409);
    const code = emailCode();
    const data = {
      challenge: digest("signup:" + email + ":" + code),
      expires: new Date(Date.now() + 600000),
    };
    await db.registrationCode.deleteMany({ where: { expires: { lte: new Date() } } });
    await db.registrationCode.upsert({ where: { email }, create: { email, ...data }, update: data });
    try {
      await transport.sendMail({
        from: env.SMTP_FROM, to: email, ...codeMail(req.headers["accept-language"], "创建账号", code),
      });
    } catch {
      await db.registrationCode.deleteMany({ where: { email, challenge: data.challenge } });
      check(false, "验证码发送失败，请稍后重试", 503);
    }
    return { ok: true };
  });
  for (const action of ["bind", "verify", "forgot"]) {
    app.post(
      "/api/v1/auth/" + action,
      { bodyLimit: 2048 },
      async (req, res) => {
        res.header("Cache-Control", "no-store");
        const body = req.body as any;
        const forgot = action === "forgot";
        const username = String(body?.username || "")
          .normalize("NFKC")
          .trim()
          .toLowerCase();
        const user = forgot
          ? await db.account.findUnique({ where: identifier(username) })
          : await account(req.headers.cookie);
        limit("action:" + action + ":" + req.ip, 40);
        limit(
          action + ":" + (user?.id || username),
          action === "verify" ? 6 : 2,
        );
        if (forgot && !user?.email) return { ok: true };
        check(user?.passwordHash, "请使用第三方账号登录");
        check(mail, "邮件服务未配置", 503);
        const email = forgot
          ? user.email
          : String(body.email || "")
              .trim()
              .toLowerCase();
        check(
          validEmail(email),
          "请填写有效邮箱",
          400,
        );
        if (action === "verify") {
          const result = await db.account.updateMany({
            where: {
              id: user.id,
              challenge: digest("bind:" + email + ":" + body.code),
              expires: { gt: new Date() },
            },
            data: { email, recovery: null, challenge: null, expires: null },
          }).catch((e) => {
            check(e.code !== "P2002", "邮箱已被使用", 409);
            throw e;
          });
          check(result.count, "验证码错误或已过期", 400);
          return { ok: true };
        }
        limit("send:" + email, 3);
        const code = emailCode();
        await db.account.update({
          where: { id: user.id },
          data: {
            challenge: digest(
              (forgot ? "reset:" : "bind:") + email + ":" + code,
            ),
            expires: new Date(Date.now() + 600000),
          },
        });
        const sending = transport.sendMail({
          from: env.SMTP_FROM,
          to: email,
          ...codeMail(req.headers["accept-language"], forgot ? "重置密码" : "绑定邮箱", code),
        });
        if (forgot)
          void sending.catch(() =>
            console.error("Reset email delivery failed"),
          );
        else await sending;
        return { ok: true };
      },
    );
  }
  for (const action of ["register", "login", "reset", "change"]) {
    app.post(
      "/api/v1/auth/" + action,
      { bodyLimit: 2048 },
      async (req, res) => {
        res.header("Cache-Control", "no-store");
        const body = req.body as any;
        if (action==="register") check(!blocked(await activeRules(),"register"),"该功能暂不可用",403);
        const username =
          typeof body?.username === "string"
            ? body.username.normalize("NFKC").trim().toLowerCase()
            : "";
        const password = body?.password;
        check(
          ((action === "login" || action === "reset") && validEmail(username)) ||
            /^[\p{L}\p{N}_-]{2,24}$/u.test(username),
          "用户名需为 2–24 个文字、数字、下划线或短横线",
          400,
        );
        check(
          typeof password === "string" &&
            password.length >= 8 &&
            password.length <= 128,
          "密码需为 8–128 位",
          400,
        );
        for (const [key, max] of [
          ["user:" + username, 8],
          ["ip:" + req.ip, 120],
        ] as const) {
          const count = attempts.get(key) || 0;
          check(count < max, "尝试过多，请一分钟后再试", 429);
          attempts.set(key, count + 1);
        }
        check(busy < 3, "登录繁忙，请稍后再试", 429);
        busy++;
        try {
          const existing = await db.account.findUnique({ where: identifier(username) });
          const email = String(body.email || "").trim().toLowerCase();
          const challenge = digest("signup:" + email + ":" + String(body.code || "").trim());
          if (action === "register") {
            check(mail, "邮件服务未配置", 503);
            check(validEmail(email), "请填写有效邮箱", 400);
            check(!existing, "用户名已被使用", 409);
            limit("verify-signup:" + email, 6);
            const record = await db.registrationCode.findUnique({ where: { email } });
            check(record?.challenge === challenge && record.expires > new Date(), "验证码错误或已过期", 400);
          }
          const changing = action === "reset" || action === "change";
          const salt = changing
            ? randomBytes(16).toString("hex")
            : (existing?.salt ?? randomBytes(16).toString("hex"));
          const key = await derive(password, salt);
          if (changing) {
            check(existing, "验证失败", 400);
            let proof: any;
            if (action === "change") {
              const current = await account(req.headers.cookie);
              check(
                current.id === existing.id &&
                  typeof body.old === "string" &&
                  timingSafeEqual(
                    await derive(body.old, current.salt),
                    Buffer.from(current.passwordHash, "hex"),
                  ),
                "原密码错误",
                400,
              );
              proof = { passwordHash: current.passwordHash };
            } else {
              const code = String(body.code || "").trim();
              // Only pre-email accounts can redeem a previously issued code.
              // Check email again on write so a concurrent bind invalidates it.
              proof = existing.email
                ? {
                    email: existing.email,
                    challenge: digest("reset:" + existing.email + ":" + code),
                    expires: { gt: new Date() },
                  }
                : { email: null, recovery: digest(code) };
            }
            await db.$transaction(async (tx) => {
              const result = await tx.account.updateMany({
                where: { id: existing.id, ...proof },
                data: {
                  salt,
                  passwordHash: key.toString("hex"),
                  recovery: null,
                  challenge: null,
                  expires: null,
                },
              });
              check(result.count, "验证码错误或已过期", 400);
              await tx.session.deleteMany({
                where: { accountId: existing.id },
              });
            });
            return { ok: true };
          }
          let accountId: string;
          if (action === "register") {
            try {
              accountId = await db.$transaction(async (tx) => {
                const used = await tx.registrationCode.deleteMany({
                  where: { email, challenge, expires: { gt: new Date() } },
                });
                check(used.count, "验证码错误或已过期", 400);
                const created = await tx.account.create({
                  data: { username, email, salt, passwordHash: key.toString("hex"), registeredAt: new Date() },
                });
                return created.id;
              });
            } catch (e) {
              check(e.code !== "P2002", "用户名或邮箱已被使用", 409);
              throw e;
            }
          } else {
            check(
              existing &&
                timingSafeEqual(key, Buffer.from(existing.passwordHash, "hex")),
              "账号或密码错误",
              401,
            );
            accountId = existing.id;
          }
          res.header("Set-Cookie", await login(accountId, req.headers.cookie));
          return { ok: true };
        } finally {
          busy--;
        }
      },
    );
  }
}

get("catalog", () => {
  const { attacks, effect: costs, ...rest } = catalog;
  return {
    ...rest,
    effect: Object.fromEntries(Object.keys(effects).filter(k=>!Object.hasOwn(selfEffects,k)).map((k) => [k, costs[k]])),
    extraEffects: { root: extraEffects.root },
    delivery: creationDelivery, slotForms, skillFamilies, minAttackSkills:1,selfSkills:Object.fromEntries(selfKeys.map(k=>[k,extrasFor(k)])),
    presets: presets.map(basicConfig),
  };
});
const creationSchema={...schema,properties:{...schema.properties,explicitSkills:{type:"array",items:{type:"boolean"},minItems:3,maxItems:3}}};
get("schema", () => creationSchema);
get("muses",()=>muses);
get("art/templates", () => ({ ronin, gilded }));
get("art/parts", () => ({
  parts,
  canvas: 72,
  ...artLimits,
  schema: artSchema,
}));
post("art/validate", { art: artSchema }, ({ b }) => {
  check(b.art, "需要 art", 400);
  validate({ ...presets[0], art: b.art });
  return { ok: true };
});
function appearanceTarget(s, fid, user) {
  const f = s.fighters.find(x => x.id === fid);
  const holder = f
    ? s.agents.find(a => a.id === f.agent) ?? f
    : s.agents.find(a => a.draft?.fid === fid);
  check(user && holder?.owner === user && (!f || f.owner === user));
  check(!holder.draft || holder.draft.fid === fid, "草稿已变化", 409);
  const current = holder.draft ?? { fid, id: String(f.versions.length), config: f.versions.at(-1) };
  return { holder, current, v: f?.versions.length ?? 0 };
}

post("fighters/:id/illustrate",{},({s,user,id})=>{
 const {holder,current,v}=appearanceTarget(s,id,user)
 check(v&&!holder.draft,"请先处理工作室已有草稿",409)
 const result=stage(holder,structuredClone(current.config),id)
 holder.draft.redraw=v
 holder.draft.tree=false
 return result
})
post("fighters/:id/polish", {v:{type:"integer",minimum:1}}, ({s,user,id,b})=>{
  const {holder,current,v}=appearanceTarget(s,id,user);
  check(!holder.draft && v===b.v && !current.config.polished,"请刷新后查看当前版本或草稿",409);
  return stage(holder,{...current.config,polished:true},id);
});
post("fighters/:id/appearance-code", {}, ({ s, user, id }) => {
  const { holder, current, v } = appearanceTarget(s, id, user);
  const code = "art_" + randomUUID();
  const base = current.id;
  s.appearances = (s.appearances ?? []).filter(c => c.until > Date.now() && c.fid !== id);
  s.appearances.push({ hash: digest(code), fid: id, user, holder: holder.id, base, v, until: Date.now() + 600000 });
  return { code, fid: id, base };
});

function appearanceAccess({ s, token, agent }) {
  if (token.startsWith("art_")) {
    const hash = digest(token);
    const grant = s.appearances?.find(c => c.hash === hash && c.until > Date.now());
    check(grant, "外观码过期或已使用，请重新授权");
    const { holder, current, v } = appearanceTarget(s, grant.fid, grant.user);
    check(holder.id === grant.holder && v === grant.v && current.id === grant.base,
      "版本或草稿已变化，请重新授权", 409);
    return { holder, current, grant };
  }
  check(agent);
  const f = s.fighters.find(x => x.agent === agent.id);
  const current = agent.draft ?? (f && {
    fid: f.id, config: f.versions.at(-1), id: String(f.versions.length),
  });
  return { holder: agent, current, grant: null };
}

get("art/current", args => {
  const { current, grant } = appearanceAccess(args);
  if (!grant) return current ?? {};
  const { fid, id, config } = current;
  return { fid, id, config };
});
post(
  "art/patch",
  {
    base: field,
    fid: field,
    weaponTint:schema.properties.weaponTint,
    palette:{type:"array",minItems:1,maxItems:3,items:{type:"object",additionalProperties:false,required:["slot"],properties:{slot:{type:"integer",minimum:0,maximum:2},tint:schema.properties.skills.items.properties.tint,accent:schema.properties.skills.items.properties.accent}}},
    changes: {type:"array",minItems:1,maxItems:parts.length,items:{
      type:"object",required:["part","commands"],additionalProperties:false,
      properties:{part:{enum:parts},grid:{enum:artLimits.grids},commands:{...artSchema.properties.layers.items.properties.commands,minItems:0}}
    }},
    part: { enum: parts },
    grid: { enum: artLimits.grids },
    commands: {
      ...artSchema.properties.layers.items.properties.commands,
      minItems: 0,
    },
  },
  (args) => {
    const { s, b } = args;
    const { holder, current, grant } = appearanceAccess(args);
    if (grant || b.fid !== undefined) check(b.fid === current?.fid);
    if (grant) check(Object.keys(b).every(k => ["fid","base","part","commands","grid","changes","palette","weaponTint"].includes(k)),
      "只能修改外观", 400);
    if (b.palette !== undefined) {
      check(Array.isArray(b.palette) && b.palette.length > 0 && b.palette.length <= 3 &&
        b.palette.every(p => p && [0,1,2].includes(p.slot) &&
          (p.tint !== undefined || p.accent !== undefined) &&
          Object.keys(p).every(k => k === "slot" || (["tint","accent"].includes(k) &&
            typeof p[k] === "string" && /^#[0-9a-f]{6}$/i.test(p[k])))),
        "技能配色无效", 400);
    }
    check(
      current && current.id === b.base,
      "版本已变化，请重新读取 art/current",
      409,
    );
    const single = b.part!==undefined || b.commands!==undefined;
    const changes = b.changes ?? (single ? [b] : []);
    check(!(single && b.changes) && Array.isArray(changes) &&
      (changes.length || b.palette?.length || b.weaponTint) && changes.length<=parts.length &&
      changes.every(c=>c && parts.includes(c.part) && Array.isArray(c.commands)) &&
      new Set(changes.map(c=>c.part)).size===changes.length,
      "每个部件只能修改一次，请提供绘图指令数组",400);
    const layers = [...(current.config.art?.layers ?? [])];
    for (const {part,commands,grid} of changes) {
      const index = layers.findIndex(l=>l.part===part);
      if (index>=0) layers.splice(index,1);
      if (commands.length) layers.push({part,commands,...(grid?{grid}:{})});
    }
    const config = { ...current.config };
    if(b.weaponTint) config.weaponTint=b.weaponTint;
    if(b.palette){
      config.skills=config.skills.map((skill,i)=>{
        const update=b.palette.find(v=>v.slot===i);
        if(!update)return skill;
        const {slot,...colors}=update;
        return {...skill,...colors};
      });
    }
    if (layers.length) config.art = { layers };
    else delete config.art;
    const result = stage(holder, config, current.fid);
    if (current.optimization) holder.draft.optimization = current.optimization;
    if (grant) s.appearances = s.appearances.filter(c => c !== grant);
    return result;
  },
);
get("rules", () => ({
  hp: 1500,
  points: 80,
  max: [80, 80, 80, 80, 80, 80],
  focuses,
  defense: { threshold: 20, extraPerPoint: 0.34 },
  budget: catalog.budget,
  tick: 30,
  critical,
  posture,
  cooldowns,
  guardStyles,
  version: 29,
  arenas,
}));
get("fighters", ({ list }) => list);
get("defense-reports", ({ list }) => list.filter(f => f.mine && f.inbox?.length));
get("challenge-ids", ({ list }) => list.flatMap(f => f.mine ? f.inbox.map(h => h.id) : []));
get("leaderboard", async ({ list, s }) => {
  const names = await creators(s.fighters);
  return list
    .map((x, i) => ({
      ...x,
      creator: names.get(s.fighters[i].owner) ?? "玩家",
    }))
    .sort((a, b) => b.elo - a.elo);
});
get("fighters/:id", async ({ fighter, id, s }) => {
  const f = fighter(id);
  check(f, "找不到战士", 404);
  return {
    unlockedTier: f.unlockedTier,
    pet: equippedPet(f),
    outfit: f.outfit ?? -1,
    botWins: f.botWins, museWins:f.museWins??[], musePartners:f.museWins??[],
    creator: (await creators([f])).get(f.owner) ?? "玩家",
    career: career(f),
    versions: f.versions,
    history: s.history.filter((h) => h.ids.includes(id)),
  };
});
post("fighters/:id/secrets", {
  equip:{type:"integer",minimum:-1,maximum:secretCount-1},
  seen:{type:"array",items:{type:"integer"},maxItems:secretCount}
},({user,id,fighter,b})=>{
  const f=fighter(id);
  check(user && f?.owner===user);
  const owned=(k:number)=>Number.isInteger(k)&&k>=0&&k<secretCount&&!!f.secrets?.[k];
  const {equip,seen=[]}=b;
  check(Array.isArray(seen)&&seen.length<=secretCount&&seen.every(owned)&&
    (equip===undefined||equip===-1||owned(equip)),"秘藏未解锁",400);
  for(const k of seen) f.secrets[k].seen=true;
  if(equip!==undefined)f.secret=equip;
  return {secret:f.secret??-1,secrets:f.secrets??{}};
});
post("fighters/:id/honor", { honor:{type:"integer",minimum:-1,maximum:honors.length-1} },
  ({user,id,fighter,b})=>{
    const f=fighter(id);
    check(user && f?.owner===user);
    check(b.honor===-1 || f.career?.titles?.includes(b.honor),"称号未解锁",400);
    if(f.career) f.career.equippedTitle=b.honor<0?undefined:b.honor;
    return {honor:f.career?.equippedTitle};
  });
post(
  "fighters/:id/pet",
  { pet: { type: "integer", minimum: -1, maximum: pets.length - 1 } },
  ({ user, id, fighter, b }) => {
    const f = fighter(id);
    check(user && f?.owner === user);
    check(Number.isInteger(b.pet) && (b.pet === -1 ||
      hasPartner(f,b.pet)), "伙伴未解锁", 400);
    f.pet = b.pet;
    return { pet: f.pet };
  },
);
post(
  "fighters/:id/outfit",
  { tier: { type: "integer" } },
  ({ user, id, fighter, b }) => {
    const f = fighter(id);
    check(user && f?.owner === user);
    check(
      Number.isInteger(b.tier) &&
        b.tier >= -1 &&
        (b.tier <= f.unlockedTier || (b.tier === 8 && wingProgress(f)>=6)),
      "尚未解锁该外观",
      400,
    );
    f.outfit = b.tier;
    return { outfit: f.outfit };
  },
);
get("arena", () => ({ encounters,
  weatherPools: arenas.map((_,id)=>[0,1,2,3].map(s=>[...new Set(weatherPool(id,s))])),
  omens, weekly: weekly(Date.now()), plans }));
post(
  "fighters/:id/honors",
  {
    pins: { type: "array", maxItems: 3, uniqueItems: true, items: field },
  },
  ({ id, b, user, fighter }) => {
    const f = fighter(id);
    check(user && f?.owner === user);
    const c = f.career;
    check(
      c &&
        Array.isArray(b.pins) &&
        b.pins.length <= 3 &&
        new Set(b.pins).size === b.pins.length &&
        b.pins.every(
          (k) => typeof k === "string" && Object.hasOwn(c.earned, k),
        ),
      "只能佩戴最多三枚不同的已获得徽章",
      400,
    );
    c.pins = b.pins;
    return career(f);
  },
);
post("fighters/:id/frame",{frame:{type:"integer",minimum:-1,maximum:5}},({id,user,fighter,b})=>{
  const f=fighter(id);
  check(user && f?.owner===user);
  check(Number.isInteger(b.frame) && b.frame>=-1 && b.frame<=frameLevel(f.career?.stats?.days),"头像框未解锁",400);
  const c=f.career??={stats:{},earned:{},pins:[],rivals:{},recent:[]};
  c.frame=b.frame;
  return career(f);
});
post("fighters/:id/read", {}, ({ id, user, fighter }) => {
  const f = fighter(id);
  check(user && f?.owner === user);
  f.inbox = [];
  return { ok: true };
});
post(
  "fighters/:id/train",
  {
    versions: {
      type: "array",
      items: { type: "integer", minimum: 1 },
      maxItems: 3,
    },
    plan: { enum: Object.keys(plans) },
  },
  ({ id, owns, b, fighter }) => {
    const f = fighter(id);
    check(owns(f));
    const versions = b.versions ?? [f.versions.length];
    check(
      Array.isArray(versions) &&
        versions.length > 0 &&
        versions.length <= 3 &&
        versions.every(
          (v) => Number.isInteger(v) && v > 0 && v <= f.versions.length,
        ) &&
        (!b.plan || Object.hasOwn(plans, b.plan)),
      "最多比较三个已有版本",
      400,
    );
    return versions.map((v) => {
      const config = strategy(f.versions[v - 1], b.plan);
      let wins = 0,
        draws = 0,
        ticks = 0;
      const scores = museConfigs.map((op, i) => {
        let score = 0;
        for (let k = 0; k < 20; k++) {
          const side = k % 2,
            m = simulate(
              side ? [op, config] : [config, op],
              (i * 20 + k + 1) * 7919,
              false,
            );
          ticks += m.t;
          if (m.winner === side) {
            wins++;
            score++;
          } else if (m.winner < 0) {
            draws++;
            score += 0.5;
          }
        }
        return score * 5;
      });
      return {
        v,
        wins,
        draws,
        games: museBots.length*20,
        seconds: +(ticks / (600*museBots.length)).toFixed(1),
        scores,
      };
    });
  },
);
get("me", ({ user, s }) => {
  check(user);
  return s.agents.filter((a) => a.owner === user).map((a) => a.id);
});
post(
  "fighters/:id/delete",
  { confirm: field },
  ({ s, user, id, b, fighter }) => {
    const f = fighter(id);
    check(user && f && f.owner === user);
    check(b.confirm === id, "请确认删除角色", 400);
    s.fighters = s.fighters.filter((x) => x.id !== id);
    s.agents = s.agents.filter((x) => x.id !== f.agent);
    return { deleted: id };
  },
);
post(
  "fighters/:id/optimization-code",
  { match: field, matches: { type: "array", items: field, maxItems: 30 }, goal: field, locks: { type: "array", items: field } },
  ({ user, s, id, b, fighter }) => {
    const f = fighter(id);
    check(user && f?.owner === user);
    const { matches = [b.match], goal = "", locks = [] } = b;
    check(Array.isArray(matches) && matches.length > 0 && matches.length <= 30 &&
      matches[0] === b.match && new Set(matches).size === matches.length &&
      typeof goal === "string" && goal.length <= 500 &&
      Array.isArray(locks) && locks.length < 3 && locks.every(k => ["points","tree","rules"].includes(k)),
      "请选择 1 至 30 场对局，并至少保留一项可调整内容", 400);
    const missing = new Set(matches);
    for (const h of s.history) {
      if (missing.has(h.id) && h.ids.includes(id)) missing.delete(h.id);
      if (!missing.size) break;
    }
    check(!missing.size, "请选择该角色参与的联网对局", 400);
    const agent = s.agents.find((a) => a.id === f.agent);
    check(!f.draft && !agent?.draft, "请先处理工作室已有草稿", 409);
    const code = randomUUID();
    s.optimizations = (s.optimizations ?? []).filter(
      (c) => c.until > Date.now() && c.id !== id,
    );
    s.optimizations.push({
      hash: digest(code),
      id,
      user,
      match: b.match, matches, goal, locks,
      v: f.versions.length,
      until: Date.now() + 600000,
    });
    return { code, v: f.versions.length };
  },
);
function optimization({ s, b, fighter }) {
  check(typeof b.code === "string", "需要优化码", 400);
  const grant = s.optimizations?.find(
    (c) => c.hash === digest(b.code) && c.until > Date.now(),
  );
  check(grant, "优化码过期或已使用，请重新授权");
  const f = fighter(grant.id);
  check(f && f.owner === grant.user);
  const holder = s.agents.find((a) => a.id === f.agent) ?? f;
  check(
    f.versions.length === grant.v && !holder.draft && !f.draft,
    "版本或草稿已变化，请重新授权",
    409,
  );
  return { grant, f, holder, config: f.versions.at(-1) };
}
post("optimization/context", { code: field }, (args) => {
  const { grant, f, config } = optimization(args);
  const { art, rules, spec: legacySpec, ...base } = config;
  return {
    fighter: f.id,
    v: grant.v,
    match: grant.match,
    matches: grant.matches ?? [grant.match], goal: grant.goal, locks: grant.locks,
    config: { ...base, rules: readableRules(rules) },
    options: {
      allowedBranches:config.skills.map(s=>Object.keys(effects).filter(k=>compatible(s.delivery,k))),
      supports:config.skills.map(s=>optionsFor(s.delivery)),
      branches: Object.fromEntries(Object.entries(effects).map(([k,v])=>[k,v[0]])),
      conditions: schema.properties.rules.items.properties.when.enum,
    },
  };
});
const allocation = schema.properties.points.anyOf[1];
function repoint(config, points) {
  if (points === undefined) return config;
  check(
    Array.isArray(points) &&
      points.length === 6 &&
      points.every((n) => Number.isInteger(n) && n >= 0 && n <= 80) &&
      points.reduce((a, b) => a + b, 0) === 80,
    "请分配全部 80 点，六项均为非负整数",
    400,
  );
  return { ...config, points };
}
const buildFields = {
  fxFlip:schema.properties.fxFlip,fxAuto:schema.properties.fxAuto,

  branches: {type:"array",minItems:3,maxItems:3,items:{enum:Object.keys(effects)}},
  supports:supportSchema,
};
function visualSettings(config,patch){
  const out={...config};
  out.atlasForms=originalForms(config);
  if(config.atlas){
    for(const k of ["fxFlip","fxAuto"])if(patch[k]!==undefined){
      check(Number.isInteger(patch[k])&&patch[k]>=0&&patch[k]<=7,"无效技能树",400);
      out[k]=patch[k];
    }
  }
  return out;
}
function attachSupports(config,patch){
  check(patch.deliveries===undefined,"无效技能树",400);
  if(patch.supports===undefined)return config;
  check(validSupports(config,patch.supports),"无效技能树",400);
  return {...config,supports:patch.supports};
}
function applyTree(config, patch) {
  config=attachSupports(visualSettings(config,patch),patch);
  if (patch.spec !== undefined) {
    check(Number.isInteger(patch.spec) && specs[patch.spec], "无效专精",400);
    config = {...config,spec:patch.spec};
  }
  if(patch.branches===undefined)return config;
  const branches=patch.branches;
  check(Array.isArray(branches)&&branches.length===3&&branches.every(k=>typeof k==="string"&&Object.hasOwn(effects,k)),"无效技能树",400);
  const updated=develop(config,branches);
  return {...config,skills:config.skills.map((skill,i)=>skill.effect===branches[i]?skill:updated.skills[i])};
}
post(
  "optimization/draft",
  {
    code: field,
    reason: field,
    ...buildFields,
    points: allocation,
    guardStyle: schema.properties.guardStyle,
    rules: { type: "array", maxItems: 12, items: { type: "object" } },
  },
  (args) => {
    const { grant, f, holder, config } = optimization(args);
    const { b, s } = args;
    check(
      Object.keys(b).every((k) =>
        ["code", "reason", "rules", "guardStyle", "points", ...Object.keys(buildFields)].includes(k),
      ) &&
        typeof b.reason === "string" &&
        b.reason.trim() &&
        b.reason.length <= 300 &&
        Array.isArray(b.rules) &&
        b.rules.length <= 12 &&
        typeof b.guardStyle === "string" &&
        Object.hasOwn(guardStyles, b.guardStyle),
      "请提交防守风格、最多12条规则和300字以内的理由",
      400,
    );
    const rules = b.rules.map((r) => {
      check(
        r && typeof r.action === "string" && typeof r.when === "string",
        "请提供条件和动作",
        400,
      );
      const action = skillActions[skillLabels.indexOf(r.action)] ?? r.action;
      check(
        [...skillActions, "attack", "chase", "retreat", "dodge"].includes(
          action,
        ),
        "动作请用技能 1、技能 2、技能 3 或合法基础动作",
        400,
      );
      return { when: r.when, action };
    });
    const next = repoint(
      { ...applyTree(config,b), rules, guardStyle: b.guardStyle },
      b.points,
    );
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const sameTree = config.spec === next.spec && same(config.skills, next.skills) &&
      same(config.supports ?? [[],[],[]], next.supports ?? [[],[],[]]);
    check(
      !sameTree ||
        !same(config.points, next.points) ||
        (config.guardStyle ?? "balanced") !== b.guardStyle ||
        JSON.stringify(readableRules(config.rules)) !==
          JSON.stringify(readableRules(rules)),
      "Build 没有变化",
      400,
    );
    const locks = grant.locks ?? [];
    check(
      (!locks.includes("tree") || sameTree) &&
      (!locks.includes("points") || same(config.points, next.points)) &&
      (!locks.includes("rules") || ((config.guardStyle ?? "balanced") === next.guardStyle &&
        same(readableRules(config.rules), readableRules(next.rules)))),
      "草稿改动了锁定项", 400,
    );
    const result = stage(holder, next, f.id);
    holder.draft.optimization = {
      v: grant.v,
      match: grant.match,
      matches: grant.matches ?? [grant.match], goal: grant.goal, locks,
      reason: b.reason,
      skills: config.skills,
      supports: config.supports ?? [[], [], []],
      points: config.points,
      guardStyle: config.guardStyle ?? "balanced",
      rules: config.rules,
    };
    s.optimizations = s.optimizations.filter((c) => c !== grant);
    return { pending: result.pending, v: grant.v + 1 };
  },
);

post("codes", {}, ({ s, user }) => {
  check(user);
  const code = randomUUID();
  s.codes = s.codes.filter((c) => c.until > Date.now() && c.user !== user);
  s.codes.push({
    hash: digest(code),

    user,
    until: Date.now() + 600000,
  });
  return { code };
});
post("agents/bind", { code: field }, ({ s, b }) => {
  check(typeof b.code === "string", "缺少 code", 400);
  const idx = s.codes.findIndex(
    (c) => c.hash === digest(b.code) && c.until > Date.now(),
  );
  check(idx >= 0, "绑定码无效或过期");
  const token = "ab_" + randomUUID(),
    id = randomUUID();
  const binding = s.codes.splice(idx, 1)[0];
  s.agents.push({
    hash: digest(token),
    id,

    owner: binding.user,
  });
  return { token, id };
});
post("agents/:id/revoke", {}, ({ s, user, id }) => {
  check(user && s.agents.some((a) => a.id === id && a.owner === user));
  s.optimizations =
    s.optimizations?.filter(
      (c) => !s.fighters.some((f) => f.agent === id && f.id === c.id),
    ) ?? [];
  s.agents = s.agents.filter((a) => a.id !== id);
  return { ok: true };
});
function validate(c: any) {
  try {
    return compile(c);
  } catch (e: any) {
    throw Object.assign(e, { statusCode: 400 });
  }
}
post(
  "starter",
  {
    name: field,
    focus: { type: "integer", minimum: 0, maximum: 5 },
    template: { type: "integer", minimum: 0, maximum: 5 },
  },
  ({ b }) => {
    check(
      Number.isInteger(b.template) && presets[b.template],
      "template 请选择 0 至 5",
      400,
    );
    check(
      b.focus == null || (Number.isInteger(b.focus) && focuses[b.focus]),
      "focus 请选择 0 至 5",
      400,
    );
    const config = specialize(
      { ...presets[b.template], name: b.name },
      b.focus,
    );
    validate(config);
    return basicConfig(config);
  },
);
function checkNew(b: any,old:any[] = []) {
  if(Array.isArray(b.skills)&&b.skills.length===3)check(!b.skills.every(s=>isSelf(s?.delivery)),"至少需要一个攻击技能",400);
  check(validNew(b), JSON.stringify(validNew.errors), 400);
  check(validForms(b.skills.map(s=>s.delivery)),"技能与槽位不匹配",400);
  validate(develop(b));
  return baseStats(b);
}
// Only new fighters use weapon defaults. Existing versions retain their original atlas mapping.
function prepareCreation(b){
  const flags=b.explicitSkills??[false,false,false];
  delete b.explicitSkills;
  check(Array.isArray(flags)&&flags.length===3&&flags.every(v=>typeof v==="boolean"),"技能与槽位不匹配",400);
  check(b.supports===undefined && b.evolutionArt===undefined,"无效技能树",400);
  return checkNew(b);
}
post("fighters/validate", creationSchema, ({ b }) => prepareCreation(b));
get("originals/:id",()=>({}))

post("drafts/:id/art-review",{atlas:schema.properties.atlas},()=>({}));
get("drafts/:id/atlas",()=>({}));
post("drafts/:id/atlas",{},()=>({}));
get("drafts", ({ user, s }) => {
  check(user);
  return [...s.agents, ...s.fighters]
    .filter((a) => a.owner === user && a.draft)
    .map((a) => a.draft);
});
post(
  "drafts/:id/decide",
  {
    approve: { type: "boolean" },
    fxFlip:schema.properties.fxFlip,fxAuto:schema.properties.fxAuto,
    basicMode:schema.properties.basicMode,

    previewAtlas:schema.properties.atlas,
    preset: { enum: [...builds.map(b=>b.id),...selfLinks.map(([key])=>"self-"+key)] },
    guardStyle: { enum: Object.keys(guardStyles) },
    rules: schema.properties.rules,
    supports:supportSchema,
    spec:{type:"integer",minimum:0,maximum:2},
    branches: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: { enum: Object.keys(effects) },
    },
  },
  ({ s, user, id, b }) => {
    const a = [...s.agents, ...s.fighters].find(
      (a) => a.owner === user && a.draft?.id === id,
    );
    check(user && a && typeof b.approve === "boolean");
    check(!studio.pending(s.imageAccounts?.[user]),"请等待生图完成",409)
    let { config, fid } = a.draft;
    if(b.approve && !a.draft.optimization){
      check(b.previewAtlas===config.atlas,"图集已变化，请刷新",409);
      check(b.basicMode===undefined || b.basicMode===config.basicMode,"画室无法更改普攻方式与射程",409);
    }
    if(b.approve && !a.draft.optimization && config.atlas && !config.basicMode)
      check(false,"请确认普攻方式与射程",400);
    if(b.approve && a.draft.redraw){
      const fighter=s.fighters.find(f=>f.id===fid && f.owner===user);
      check(fighter && fighter.versions.length===a.draft.redraw,"角色版本已变化，请重新绘制",409);
      check(config.atlas && a.draft.artReceipt?.atlas===config.atlas && a.draft.artReceipt.target==="all","请先生成完整图集",409);
      const current=fighter.versions.at(-1);
      current.atlas=config.atlas;current.evolutionArt=config.evolutionArt;current.variantArt=config.variantArt;
      current.atlasForms=config.atlasForms??current.skills.map(s=>s.delivery);
      current.fxFlip=0;current.fxAuto=0;
      current.atlasProjectile=config.atlasProjectile;
      if(config.atlasDash !== undefined) current.atlasDash=config.atlasDash;
      else delete current.atlasDash;
      current.appearance=config.appearance||current.appearance||current.bio;
      delete current.calibration;
      delete a.draft;
      return {id:fid};
    }
    if (b.approve && a.draft.optimization)
      check(
        s.fighters.find((x) => x.id === fid)?.versions.length ===
          a.draft.optimization.v,
        "版本已变化，请重新分析",
        409,
      );
    if (b.approve && a.draft.tree) {
      const preset = buildsFor(config.skills).find(entry=>entry.id===b.preset);
      const branches = b.branches === undefined ? preset?.keys : b.branches;
      check(Array.isArray(branches) && branches.length===3,
        "请为技能 1、2、3 各选一个有效分支",400);
      branches.forEach((key,i)=>{
        check(typeof key==="string" && Object.hasOwn(effects,key) && compatible(config.skills[i].delivery,key),
          ["请重新选择技能 1 的强化","请重新选择技能 2 的强化","请重新选择技能 3 的强化"][i],400);
      });
      config=attachSupports(visualSettings(config,b),b);
      if (b.guardStyle !== undefined) {
        check(
          typeof b.guardStyle === "string" &&
            Object.hasOwn(guardStyles, b.guardStyle),
          "请选择有效的防守风格",
          400,
        );
        config = { ...config, guardStyle: b.guardStyle };
      }
      if (b.rules !== undefined) config = { ...config, rules: b.rules };
      config = develop(b.spec===undefined?config:{...config,spec:b.spec}, branches);
      validate(config);
    }
    const optimized = a.draft.optimization;
    delete a.draft;
    if (!b.approve) return { rejected: true };
    const f = s.fighters.find((f) => f.id === fid);
    if (f) {
      f.versions.push(config);
      if(optimized) {
        // Same seed, swap sides to avoid granting the mirror victory on initiative alone.
        const seed=1731, original=f.versions[0];
        const beatsOriginal=simulate([config,original],seed,false).winner===0 &&
          simulate([original,config],seed,false).winner===1;
        const matches=optimized.matches??[optimized.match];
        const picked=new Set(matches);
        const rivals=s.history.filter(h=>picked.has(h.id)&&h.winner>=0&&h.ids[h.winner]!==fid)
          .map(h=>h.ids[h.winner]);
        (f.agentBuilds??={})[f.versions.length]={matches,beatsOriginal,rivals};
      }
    }
    else
      s.fighters.push({
        owner: user,
        agent: a.id,
        id: fid,
        elo: 1000,
        unlockedTier: -1,
        versions: [config],
      });
    return { id: fid };
  },
);
function stage(agent, config, fid) {
  const tree = !!config && config.skills?.[0]?.effect === undefined;
  const stats = tree ? checkNew(config,fid?config.skills:[]) : validate(config);
  agent.draft = { config, fid, id: randomUUID(), tree };
  return { pending: true, tree, id: fid, stats };
}
post(
  "fighters/:id/tactics",
  {
    ...buildFields,
    spec: schema.properties.spec,
    points: allocation,
    restore: { type: "integer", minimum: 1 },
    v: { type: "integer", minimum: 1 },
    guardStyle: schema.properties.guardStyle,
    rules: schema.properties.rules,
  },
  ({ user, s, id, b, fighter }) => {
    const f = fighter(id);
    check(user && f && user === f.owner);
    check(
      f.versions.length === b.v,
      "角色已经更新，请重新打开配点与战术面板",
      409,
    );
    check(
      !f.draft && !s.agents.find((a) => a.id === f.agent)?.draft,
      "请先在工作室处理已有草稿，避免覆盖战术",
      409,
    );
    if (b.restore !== undefined) {
      check(
        Number.isInteger(b.restore) && b.restore >= 1 && b.restore < b.v,
        "请选择已有历史方案",
        400,
      );
      const saved = f.versions[b.restore - 1];
      validate(saved);
      f.versions.push(structuredClone(saved));
      return { id, v: f.versions.length };
    }
    check(
      typeof b.guardStyle === "string" &&
        Object.hasOwn(guardStyles, b.guardStyle) &&
        Array.isArray(b.rules) &&
        b.rules.length <= 12,
      "请选择有效防守风格，规则最多 12 条",
      400,
    );
    const config = {
      ...repoint(applyTree(f.versions.at(-1),b), b.points),
      rules: b.rules,
      guardStyle: b.guardStyle,
    };
    validate(config);
    f.versions.push(config);
    return { id, v: f.versions.length };
  },
);
post("fighters/:id/respec", {}, ({ user, s, fighter, id }) => {
  const f = fighter(id);
  check(user && f && f.owner === user);
  const holder = s.agents.find((x) => x.id === f.agent) ?? f;
  check(!holder.draft, "已有待发布草稿，请先处理", 409);
  const config = basicConfig(f.versions.at(-1));
  check(
    validNew(config),
    "旧版招式不支持重新分支，请由 Agent 更新基础招式",
    400,
  );
  return stage(holder, config, id);
});
post("fighters", creationSchema, ({ s, agent, b }) => {
  check(agent);
  check(
    !s.fighters.some((f) => f.agent === agent.id),
    "已有角色，请提交新版本",
    409,
  );
  check(b.variantArt===undefined&&!b.atlasForms&&!b.fxFlip&&!b.fxAuto&&!b.atlas&&!b.calibration&&b.atlasProjectile===undefined&&b.atlasDash===undefined);
  if(!b.basicMode && shortBlade([b.weaponName,b.appearance].join(" ")))b.basicMode="close";
  prepareCreation(b);
  return stage(agent, b, randomUUID());
});
for (const rollback of [false, true])
  post(
    "fighters/:id/" + (rollback ? "rollback" : "versions"),
    rollback ? { v: { type: "integer" } } : schema,
    ({ fighter, id, owns, b, s }) => {
      const f = fighter(id);
      check(owns(f));
      if (!rollback) {
        const old=f.versions.at(-1)
        check(!b.atlas||b.atlas===old.atlas)
        if(old.atlas){
          check(!b.basicMode || b.basicMode===old.basicMode,"已有图集的普攻方式不可更改",409);
          b.atlas=old.atlas;
          if(old.basicMode)b.basicMode=old.basicMode;
        }
        for(const k of ["atlasForms","evolutionArt","variantArt","fxFlip","fxAuto"]){
          delete b[k];
          if(old[k]!==undefined)b[k]=old[k];
        }
        b.atlasForms=originalForms(old);
        delete b.atlasDash
        if(old.atlasDash!==undefined)b.atlasDash=old.atlasDash
        delete b.atlasProjectile
        if(old.atlasProjectile!==undefined)b.atlasProjectile=old.atlasProjectile
        delete b.calibration
        if(old.calibration)b.calibration=old.calibration
        checkNew(b,old.skills);
        check(b.skills.every((s,i)=>s.delivery===old.skills[i].delivery),"技能与槽位不匹配",400);
      }
      const config = rollback ? f.versions[b.v - 1] : b;
      return stage(s.agents.find((a) => a.id === f.agent) ?? f, config, id);
    },
  );
post(
  "matches",
  {
    campaignId: field,
    fighter: field,
    opponent: field,
    friendly: { type: "boolean" },
    season: { type: "integer", minimum: 0, maximum: 3 },
    map: { type: "integer", minimum: 0, maximum: arenas.length - 1 },
    plan: { enum: Object.keys(plans) },
    signal: { enum: [...signals, "weekly"] },
    trialEffect: { enum: Object.keys(effects).filter(k=>!Object.hasOwn(selfEffects,k)) },
    mix: {
      type: "array",
      minItems: 3,
      maxItems: 3,
      items: { enum: Object.keys(baseDelivery) },
    },

    focus: {
      type: "array",
      items: { type: "integer", minimum: -1, maximum: 5 },
    },
  },
  ({ s, b, fighter, owns, enforce,campaignTheme }) => {
    check(
      b.manual === undefined || b.manual === false,
      "手动模式已取消，请刷新后选择战术",
      400,
    );
    const bot = (id: string) => isMuse(id) ? {id,versions:[museBots.find(v=>v.id===id)!.config]} :
      /^bot[0-5]$/.test(id) ? { id, versions: [presets[+id[3]]] } : null;
    const a = bot(b.fighter) || fighter(b.fighter);
    check(a && (!a.owner || owns(a)));
    const pool = s.fighters.filter((f) => f.owner !== a.owner);
    check(
      b.signal === undefined || [...signals, "weekly"].includes(b.signal),
      "请选择已有场地效果",
      400,
    );
    check(
      b.plan === undefined || Object.hasOwn(plans, b.plan),
      "未知战术",
      400,
    );
    const signal = b.signal === "weekly" ? weekly(Date.now()) : b.signal;
    const friendly = b.friendly === true;
    check(!friendly || (b.opponent && !signal), "请选择其他对手或登录", 400);
    const ranked = !!(a.owner && !b.opponent && pool.length && !signal);
    enforce(ranked ? "ranked" : "challenge", a.owner);
    check(
      b.map === undefined || (Number.isInteger(b.map) && !!arenas[b.map]),
      "地图不存在",
      400,
    );
    check(b.season === undefined || (Number.isInteger(b.season) && b.season >= 0 && b.season <= 3), "无效季节", 400);
    const at = Date.now();
    const season = ranked || b.season === undefined ? seasonAt(at) : b.season;
    const campaignId=b.campaignId;
    if(campaignId)check(eventDB && !ranked && !friendly && !signal && a.owner && b.opponent,"活动不可用",400);
    const theme=themeFor(campaignTheme);
    const map = campaignId?arenas.findIndex(x=>x.name===theme?.map):ranked ? randomInt(arenas.length) : (b.map ?? 0);
    if(campaignId)check(theme&&map>=0,"活动不可用",409);
    check(b.weather === undefined && b.encounter === undefined, "天气与奇遇由系统随机决定", 400);
    const eligible = ranked ? candidates(pool, a, s.history) : pool;
    const other = b.opponent
      ? bot(b.opponent) || fighter(b.opponent)
      : ranked
        ? eligible[randomInt(eligible.length)]
        : bot(museBots.filter(b=>b.id!==a.id)[randomInt(museBots.length-Number(isMuse(a.id)))].id);
    if(campaignId)check(other?.owner&&other.owner!==a.owner,"活动不可用",400);
    check(
      other && a.id !== other.id && (a.owner || !other.owner || friendly),
      "请选择其他对手或登录",
      400,
    );
    check(
      !b.focus ||
        (Array.isArray(b.focus) &&
          b.focus.length === 2 &&
          b.focus.every((k) => Number.isInteger(k) && k >= -1 && k <= 5)),
      "无效配点",
      400,
    );
    check(
      b.kit == null || (!a.owner && Number.isInteger(b.kit) && kits[b.kit]),
      "无效试玩技能",
      400,
    );
    check(
      b.mix === undefined ||
        (!a.owner &&
          !b.kit &&
          Array.isArray(b.mix) &&
          b.mix.length === 3 && b.mix.some(k=>typeof k==="string"&&!isSelf(k)) &&
          b.mix.every(
            (k) => typeof k === "string" && Object.hasOwn(baseDelivery, k),
          )),
      "请选择三种合法的试玩攻击方式",
      400,
    );
    check(
      b.trialEffect === undefined ||
        (!a.owner &&
          !b.mix &&
          !b.kit &&
          typeof b.trialEffect === "string" &&
          Object.hasOwn(effects, b.trialEffect)&&!Object.hasOwn(selfEffects,b.trialEffect)),
      "仅预设战士试玩可更换技能 1 效果",
      400,
    );
    const pair = [a, other],
      input = pair.map((f, i) => isMuse(f.id)?f.versions[0]:
        specialize(
          trial(
            equip(f.versions.at(-1), i ? 0 : b.kit, i ? undefined : b.mix),
            i ? "" : b.trialEffect,
          ),
          a.owner || (friendly && i) ? undefined : b.focus?.[i],
        ),
      ),
      seed = randomInt(4294967296);
    if(!isMuse(a.id))input[0] = strategy(input[0], b.plan);
    const result = simulate(input, seed, true, signal, map);
    const gap = other.elo - a.elo;
    const delta = ranked
      ? Math.round(
          24 *
            ((result.winner < 0 ? 0.5 : 1 - result.winner) -
              1 / (1 + 10 ** ((other.elo - a.elo) / 400))),
        )
      : 0;
    if (ranked) {
      a.elo += delta;
      other.elo -= delta;
    }
    const summary = {
      season,
      ...(campaignId?{campaignId,campaignTheme}:{}),
      weather: campaignId?theme!.weather:weatherFor(map, season, seed),
      encounter: encounterFor(seed),
      pets: pair.map(f => equippedPet(f)),
      outfits: pair.map((f) => f.outfit ?? -1),
      newTiers: pair.map((f) => {
        if (!ranked) return -1;
        const tier = ranks.indexOf(rank(f.elo));
        if (tier <= f.unlockedTier) return -1;
        f.unlockedTier = tier;
        return tier;
      }),
      id: randomUUID(),
      ids: pair.map((f) => f.id),
      versions: pair.map((f) => f.versions.length),
      map,
      names: result.input.map((c) => c.name),
      winner: result.winner,
      at,
      gained: [[], []] as string[][],
      secretGear: pair.map(f=>f.secret??-1),
      discoveries: [[],[]] as number[][],
      honors: pair.map(f => f.career?.equippedTitle ?? null),
      rewards: [[],[]] as string[][],
      mode: friendly ? "好友擂台 · 非排位" : signal
        ? "异象试炼 · " + omens[signal][0] + " · 非排位"
        : ranked
          ? "排位赛"
          : !other.owner
            ? "机器人训练赛 · 非排位"
            : "指定挑战 · 非排位",
      delta,
    };
    if (ranked) {
      const agentRevenge=pair.map((f,i)=>!!f.agentBuilds?.[f.versions.length]?.rivals?.includes(pair[1-i].id));
      const match = { ...summary, ...result, agentRevenge };
      pair.forEach((f,i)=>{
        const book=f.secrets??={};
        for(const k of discover(f,pair[1-i],match,i)){
          if(book[k]) continue;
          book[k]={at,match:summary.id,seen:false};
          summary.discoveries[i].push(k);
        }
      });
      summary.gained = pair.map((f, i) => {
        syncRankGear(f);
        recordRank(f, summary.winner === i);
        const rival = f.career?.rivals?.[pair[1 - i].id];
        if (
          rival?.day === new Date(summary.at).toISOString().slice(0, 10) &&
          rival.count >= 5
        )
          return [];
        const before = f.career?.titles?.length ?? 0;
        const previous = f.career?.style;
        const days = f.career?.stats?.days ?? 0;
        const gained = award(f, pair[1-i], match, i, i ? -gap : gap, summary.at);
        const c = f.career;
        summary.rewards[i] = [
          ...c.titles.slice(before).map(k=>honors[k]),
          ...pets.filter(p=>p.days>days && p.days<=c.stats.days).map(p=>p.name),
          ...(previous!==c.style && c.style ? [c.style] : [])
        ];
        return gained;
      });
      other.inbox = [
        {
          id: summary.id,
          vs: summary.names[0],
          delta: -delta,
          winner: summary.winner,
          gained: summary.gained[1],
        },
        ...(other.inbox ?? []),
      ].slice(0, 30);
    }
    if(!friendly && result.winner===0 && a.owner && !other.owner && isMuse(other.id)){
      const wins=a.museWins??=[];
      if(!wins.includes(other.id)){
        wins.push(other.id);
        summary.rewards[0].push(other.versions[0].name);
      }
      const count=new Set(wins.filter(isMuse)).size;
      const c=a.career??={stats:{},earned:{},pins:[],rivals:{},recent:[]};
      c.stats.museVictories=count;
      for(const b of badges){
        if(b.stat!=="museVictories"||count<b.goal||c.earned[b.id])continue;
        c.earned[b.id]={at,match:summary.id,version:a.versions.length};
        summary.gained[0].push(b.id);
      }
      const titles=c.titles??=[];
      if(count>=6&&!titles.includes(16)){
        titles.push(16);
        summary.rewards[0].push(honors[16]);
      }
      if(count>=muses.length&&!a.secrets?.[28]){
        (a.secrets??={})[28]={at,match:summary.id,seen:false};
        summary.discoveries[0].push(28);
      }
    }
    if (a.owner) s.history.unshift(summary);
    return { ...summary, ...result };
  },
);
get("matches/:id/replay", ({ m }) => m);
get("matches/:id/report", ({ m }) => ({
  ...m.report,
  counts: labeledCounts(m),
  input: readableInput(m),
  ids: m.ids,
  versions: m.versions,
  map: m.map,
  winner: m.winner,
  hp: m.hp,
  t: m.t,
}));
get("matches/:id", ({ m }) => {
  const { frames, events, report, ...info } = m;
  return info;
});
app.get("/api/v1/invite", async (req, reply) => {
  const {duel, map, lang, season} = req.query as Record<string,string>;
  const arena = arenas[Number(map)];
  if (typeof map !== "string" || !arena || !Number.isInteger(Number(map)) || typeof duel !== "string")
    return reply.code(400).send({});
  const fighter = await run(false, s => s.fighters.find(f => f.id === duel)?.versions.at(-1));
  if (!fighter?.name) return reply.redirect("/");
  const language = languageOf(typeof lang === "string" ? lang : "zh-CN");
  const t = (s:string) => translate(s, language);
  const escape = (s:string) => s.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
  const title = escape(fighter.name + " · " + t("好友擂台"));
  const desc = escape([t(arena.name), t("不计排位"), t("接受挑战")].join(" · "));
  const target = "/?" + new URLSearchParams({duel, map:String(Number(map))});
  const destination = target + (typeof season === "string" && /^[0-3]$/.test(season) ? "&season=" + season : "");
  const origin = prod ? "https://pixbrawl.com" : "http://" + req.host;
  const image = escape(origin + (/^[a-f0-9-]{36}$/.test(fighter.atlas)
    ? "/api/v1/atlas/" + fighter.atlas + "/invite.png" : "/invite.png"));
  const metadata = `<title>${title}</title><meta name="description" content="${desc}">
<meta property="og:url" content="${escape(origin + req.url)}"><meta property="og:image:alt" content="${title}">
<meta property="og:site_name" content="PIX BRAWL"><meta property="og:type" content="website">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}">
<link rel="icon" type="image/png" href="${image}"><link rel="apple-touch-icon" href="${image}">
<meta itemprop="image" content="${image}"><meta name="twitter:image" content="${image}">
<meta property="og:image:type" content="image/png"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary">
<style>html{background:#0d1020}</style>`;
  if (env.API_ONLY !== "1" && existsSync("dist/index.html")) {
    const shell = readFileSync("dist/index.html","utf8");
    return reply.type("text/html; charset=utf-8").send(shell.replace(/<link rel="icon"[^>]+>\s*<title>.*?<\/title>/,
      () => metadata + '<script>history.replaceState(null,"",' + JSON.stringify(destination) + ')</script>'));
  }
  return reply.type("text/html; charset=utf-8").send(`<!doctype html><html lang="${language}"><head>
    <meta charset="utf-8">${metadata}<script>location.replace(${JSON.stringify(destination)})</script>
    </head><body><noscript><a href="${escape(destination)}">${escape(title.replaceAll("&amp;","&"))}</a></noscript></body></html>`);
});
app.get("/openapi.json", () => ({
  openapi: "3.1.0",
  info: { title: "Agent Brawl", version: "1" },
  components: {
    securitySchemes: { bearer: { type: "http", scheme: "bearer" } },
  },
  security: [{ bearer: [] }, {}],
  paths: routes,
}));
app.get("/art.md", (_, res) =>
  res.type("text/plain; charset=utf-8").send(readFileSync("art.md")),
);
app.get("/skill.md", (_, res) =>
  res.type("text/plain; charset=utf-8").send(readFileSync("skill.md")),
);
import { adminApi } from "./adminApi";
import {providerConfig,providerRoutes} from "./providerConfig";
if(db && env.ADMIN_ENABLED==="1" && env.PROVIDERS_ENABLED==="1")
  providerRoutes(app,db,environment,sessionHash);
import { notices } from "./notices";
if (db && env.NOTICES_ENABLED === "1")
  notices(app, db, prod ? "production" : "test", sessionHash);
if (db && env.ADMIN_ENABLED === "1")
  adminApi(app, db, prod ? "production" : "test", sessionHash);
app.get("/health/live",()=>({ok:true}));
app.get("/health/ready",async(_,reply)=>{
  try {
    if(db) await db.$queryRaw`SELECT id FROM "RecordKV" LIMIT 1`;
    return {ok:true};
  } catch {
    return reply.code(503).send({ok:false});
  }
});
if (env.API_ONLY!=="1" && existsSync("dist")) await app.register(serve, { root: resolve("dist") });
if (!test && !workerOnly)
  await app.listen({
    port: Number(env.PORT || 3210),
    host: prod ? "0.0.0.0" : "127.0.0.1",
  });
export default app;
export const recoverAtlasJobs = studio.recover;
export const atlasBusy=studio.busy;
import {recordScan} from "./atlasHealth";
export const markAtlasScan=()=>recordScan(db!,environment);
