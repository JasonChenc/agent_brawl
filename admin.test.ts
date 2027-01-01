import { adminApi } from "./adminApi";
import { campaigns } from "./campaigns";
import { providerRoutes } from "./providerConfig";
import { notices } from "./notices";
import Fastify from "fastify";
import { manageRules } from "./accessRules";
import { derivePassword } from "./adminProof";
import assert from "node:assert/strict";
import { recordScan, scanHealth } from "./atlasHealth";
import { writeQuota } from "./quotaLedger";
import { campaignPreview } from "./campaignPreview";
import { createHash, randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { atlasKeys } from "./atlasService";
import { presets, simulate } from "./engine";
const matchId = randomUUID();
const url = new URL(process.env.TEST_DB_URL!);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.search, "?schema=admin_test");
process.env.TEST_LOCAL = "1";
process.env.ADMIN_ENABLED = "1";
process.env.NOTICES_ENABLED = "1";
process.env.FLAGS_ENABLED = "1";
process.env.CAMPAIGNS_ENABLED = "1";
import { providerConfig, defaultBase, defaultModel } from "./providerConfig";
import { randomBytes } from "node:crypto";
process.env.PROVIDERS_ENABLED = "1";
process.env.IMAGE_MASTER_KEY = randomBytes(32).toString("base64");
process.env.TOKEN_LINK_API_KEY = randomUUID();
const db = new PrismaClient({ datasourceUrl: url.href });
const app = (await import("./server")).default;
const base = await app.listen({ host: "127.0.0.1", port: 0 });
const browser = await chromium.launch({ channel: "chrome" });
const tokens = [randomUUID(), randomUUID()];
const ids = tokens.map(() => randomUUID());
const state = {
  agents: [],
  codes: [],
  fighters: [
    {
      id: "fixture",
      owner: ids[1],
      elo: 1000,
      versions: [{ ...presets[0], name: "FixtureKnight" }],
    },
  ],
  history: [
    {
      id: matchId,
      ids: ["fixture", "bot0"],
      names: ["Fixture", "Bot"],
      versions: [1, 1],
      at: Date.now(),
    },
  ],
};
let inserted = false;
const campaignId = randomUUID();
const reviewId = randomUUID();
const resumeJob = randomUUID();
const fights: string[] = [];
const revisions: number[] = [];
try {
  assert.equal(
    await db.providerRevision.count({ where: { environment: "test" } }),
    0,
  );
  await db.recordKV.create({
    data: { id: "state", data: JSON.parse(JSON.stringify(state)) },
  });
  inserted = true;
  const match = simulate([presets[0], presets[1]], 173);
  await db.recordKV.create({
    data: {
      id: matchId,
      data: JSON.parse(JSON.stringify({ ...match, ...state.history[0] })),
    },
  });
  const replay = await (
    await fetch(base + "/api/v1/matches/" + matchId)
  ).json();
  assert.equal(replay.seed, 173);
  assert.deepEqual(simulate(replay.input, replay.seed).events, match.events);
  for (const [i, id] of ids.entries())
    await db.account.create({
      data: {
        id,
        username: id,
        nickname: "Fixture" + i,
        email: id + "@example.invalid",
        passwordHash: "sensitive",
        salt: "sensitive",
        sessions: {
          create: {
            hash: createHash("sha256").update(tokens[i]).digest("hex"),
            expiresAt: new Date(Date.now() + 600000),
          },
        },
      },
    });
  const get = (path: string, i = 0, headers = {}) =>
    fetch(base + "/api/admin/" + path, {
      headers: { cookie: "brawl=" + tokens[i], ...headers },
    });
  const grant = { accountId: ids[0], role: "root" };
  await db.adminGrant.create({ data: { ...grant, environment: "production" } });
  assert.equal((await get("users")).status, 403);
  await db.adminGrant.create({ data: { ...grant, environment: "test" } });
  assert.equal((await get("users", 1)).status, 403);
  assert.equal(
    (await get("users", 0, { authorization: "Bearer fixture" })).status,
    403,
  );
  assert.equal((await get("audit")).status, 200);
  process.env.ATLAS_PROCESS = "web";
  const workerStatus = async () => (await (await get("jobs")).json()).worker;
  await recordScan(db, "test");
  assert.equal((await workerStatus()).healthy, true);
  assert.equal((await scanHealth(db, "production")).healthy, false);
  await db.recordKV.update({
    where: { id: "atlas-worker:test" },
    data: { data: new Date(0).toISOString() },
  });
  assert.equal((await workerStatus()).healthy, false);
  await db.recordKV.delete({ where: { id: "atlas-worker:test" } });
  assert.deepEqual(await workerStatus(), { last: null, healthy: false });
  delete process.env.ATLAS_PROCESS;
  assert.equal((await get("audit", 1)).status, 403);
  const trace = randomUUID();
  const sample = Array.from({ length: 27 }, () => ({
    actor: ids[0],
    target: trace,
    environment: "test",
    action: "fixture",
    requestId: randomUUID(),
    result: "ok",
  }));
  await db.adminAudit.createMany({
    data: [...sample, { ...sample[0], environment: "production" }],
  });
  const auditPath = "audit?q=" + trace + "&result=ok";
  const initialAudit = await (await get(auditPath)).json();
  assert.equal(initialAudit.rows.length, 25);
  assert.equal(initialAudit.more, true);
  await db.adminAudit.create({
    data: { ...sample[0], requestId: randomUUID() },
  });
  const nextAudit = await (
    await get(auditPath + "&page=1&anchor=" + initialAudit.anchor)
  ).json();
  assert.equal(nextAudit.more, false);
  assert.deepEqual(
    [...initialAudit.rows, ...nextAudit.rows].map((r) => r.requestId).sort(),
    sample.map((r) => r.requestId).sort(),
  );
  assert.equal(
    (await (await get("audit?q=" + sample[0].requestId)).json()).rows.length,
    1,
  );
  assert.equal(
    (await (await get("audit?q=" + trace + "&result=denied")).json()).rows
      .length,
    0,
  );
  assert.equal((await get("audit?result=invalid")).status, 400);
  const noticeId = randomUUID();
  const post = (path: string, i: number, body: any) =>
    fetch(base + "/api/" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: "brawl=" + tokens[i],
      },
      body: JSON.stringify(body),
    });
  const delegation = {
    id: ids[1],
    role: "support",
    grant: true,
    reason: "test",
  };
  assert.equal(
    (await post("admin/grants", 0, { ...delegation, id: ids[0] })).status,
    403,
  );
  const tester = { ...delegation, role: "tester" };
  assert.equal((await post("admin/grants", 0, tester)).status, 200);
  assert.deepEqual((await (await get("identity", 1)).json()).views, ["lab"]);
  assert.equal((await get("users", 1)).status, 403);
  assert.equal((await get("lab", 1)).status, 200);
  assert.equal(
    (await post("admin/grants", 0, { ...tester, grant: false })).status,
    200,
  );
  assert.equal((await post("admin/grants", 0, delegation)).status, 200);
  assert.equal((await get("lab", 1)).status, 403);
  assert.equal((await get("users", 1)).status, 200);
  assert.equal((await get("providers", 1)).status, 403);
  const identity = await (await get("identity", 1)).json();
  assert.deepEqual(identity.views, ["users"]);
  assert.deepEqual(identity.writable, []);
  assert.equal(identity.actor, ids[1]);
  const restricted = await browser.newPage({ locale: "en-US" });
  restricted.setDefaultTimeout(5000);
  await restricted
    .context()
    .addCookies([{ url: base, name: "brawl", value: tokens[1] }]);
  await restricted.goto(base + "/admin");
  await restricted.getByText("Read only", { exact: true }).waitFor();
  assert.equal(
    await restricted.locator("nav").first().locator("button").count(),
    1,
  );
  assert.ok((await restricted.locator("main > header").innerText()).includes(ids[1]));
  assert.equal(
    (await post("admin/grants", 0, { ...delegation, grant: false })).status,
    200,
  );
  assert.equal((await get("users", 1)).status, 403);
  assert.equal((await get("identity", 1)).status, 403);
  await restricted.evaluate(() => window.dispatchEvent(new Event("focus")));
  await restricted.getByRole("alert").waitFor();
  assert.equal(await restricted.locator("nav").count(), 0);
  await restricted.close();
  const cfg = {
    enabled: true,
    base: defaultBase,
    model: defaultModel,
    key: randomUUID(),
    expected: 0,
  };
  assert.equal((await post("admin/providers", 1, cfg)).status, 403);
  assert.equal(
    (
      await post("admin/providers", 0, {
        ...cfg,
        base: "http://localhost/v1/images",
      })
    ).status,
    400,
  );
  assert.equal((await post("admin/providers", 0, cfg)).status, 200);
  revisions.push(1);
  const old = await providerConfig(db);
  assert.ok(old.key === cfg.key);
  assert.equal(
    (
      await post("admin/providers", 0, {
        ...cfg,
        key: randomUUID(),
        expected: 1,
      })
    ).status,
    200,
  );
  revisions.push(2);
  assert.ok(old.key !== (await providerConfig(db)).key);
  assert.ok(!(await (await get("providers")).text()).includes(cfg.key));
  assert.equal(
    (await post("admin/providers", 0, { enabled: false, expected: 2 })).status,
    200,
  );
  revisions.push(3);
  assert.equal(await providerConfig(db), null);
  assert.ok((await providerConfig(db, false, 1))?.key === cfg.key);
  assert.equal(await providerConfig(db, false, 999), null);
  {
    const catalog=Fastify();
    let calls=0;
    providerRoutes(catalog,db,"test",()=>createHash("sha256").update(tokens[0]).digest("hex"), async (url,options)=>{
      calls++;
      assert.equal(url,"https://token-link.net/v1/models");
      assert.equal(options?.redirect,"error");
      assert.ok(new Headers(options?.headers).get("Authorization")==="Bearer "+cfg.key);
      return Response.json({data:[{id:"image-beta"},{id:"image-beta"},{id:"bad name"},{id:"relay/art:free"},{id:cfg.key}]});
    });
    const models=(base:string)=>catalog.inject({method:"POST",url:"/api/admin/providers",payload:{base,key:cfg.key,action:"models"}});
    assert.equal((await models("https://example.invalid/v1/images")).statusCode,400);
    assert.deepEqual((await models(defaultBase)).json(),{models:["image-beta","relay/art:free"]});
    for (const path of ["", "/v1/", "/v1/models", "/v1/images/generations/async"]) {
      assert.deepEqual((await models("https://token-link.net"+path)).json(),{models:["image-beta","relay/art:free"]});
    }
    assert.equal(calls,5);
    await catalog.close();
  }
  const changeProvider = async (
    action: string,
    source: number,
    expected: number,
  ) => post("admin/providers", 0, { action, source, expected });
  assert.equal((await changeProvider("rollback", 2, 3)).status, 200);
  revisions.push(4);
  assert.ok(
    (await providerConfig(db))?.key ===
      (await providerConfig(db, false, 2))?.key,
  );
  assert.equal((await changeProvider("revoke", 2, 3)).status, 409);
  assert.equal((await changeProvider("revoke", 4, 4)).status, 200);
  assert.equal(await providerConfig(db), null);
  assert.equal(await providerConfig(db, false, 2), null);
  assert.equal((await changeProvider("rollback", 2, 4)).status, 409);
  assert.equal((await changeProvider("rollback", 4, 4)).status, 409);
  assert.equal(
    await db.providerRevision.count({
      where: {
        environment: "test",
        keyVersion: 2,
        sealed: "",
        revokedAt: { not: null },
      },
    }),
    2,
  );
  assert.ok((await providerConfig(db, false, 1))?.key === cfg.key);
  const isolated = Fastify();
  const prodActor = () => createHash("sha256").update(tokens[0]).digest("hex");
  adminApi(isolated, db, "production", prodActor);
  campaigns(isolated, db, "production", prodActor);
  providerRoutes(isolated, db, "production", prodActor);
  const productionDraft = randomUUID();
  const isolatedModel = "fixture-" + randomUUID();
  const controls = ["ADMIN_JOB_WRITES", "ADMIN_GRANT_WRITES", "ADMIN_PROVIDER_WRITES", "ADMIN_CAMPAIGN_WRITES"];
  const savedControls = controls.map((k) => process.env[k]);
  const submitProd = async (path: string, payload: any) =>
    (
      await isolated.inject({
        method: "POST",
        url: "/api/admin/" + path,
        payload,
      })
    ).statusCode;
  const proof = randomUUID(),
    salt = randomUUID();
  const beforeNotices = process.env.ADMIN_NOTICE_WRITES;
  const messageId = randomUUID();
  notices(isolated, db, "production", () =>
    createHash("sha256").update(tokens[0]).digest("hex"),
  );
  const message = async (password: string) =>
    (
      await isolated.inject({
        method: "POST",
        url: "/api/admin/notices",
        payload: {
          action: "publish",
          id: messageId,
          recipient: ids[1],
          starts: Date.now() - 100,
          ends: Date.now() + 60000,
          title: { "zh-CN": "测试", "zh-TW": "測試", en: "Test" },
          content: { "zh-CN": "测试", "zh-TW": "測試", en: "Test" },
          password,
        },
      })
    ).statusCode;
  const previous = process.env.ADMIN_FLAG_WRITES;
  manageRules(isolated, db, "production", () =>
    createHash("sha256").update(tokens[0]).digest("hex"),
  );
  const write = async (password: string) =>
    (
      await isolated.inject({
        method: "POST",
        url: "/api/admin/flags",
        payload: {
          feature: "ranked",
          subject: ids[1],
          reason: "fixture",
          version: 0,
          decision: "deny",
          password,
        },
      })
    ).statusCode;
  try {
    delete process.env.ADMIN_FLAG_WRITES;
    assert.equal(await write(proof), 403);
    process.env.ADMIN_FLAG_WRITES = "1";
    assert.equal(await write(proof), 403);
    await db.account.update({
      where: { id: ids[0] },
      data: {
        salt,
        passwordHash: (await derivePassword(proof, salt)).toString("hex"),
      },
    });
    const jobCapacity = {version:0,limit:2,queue:5,reason:"fixture",password:proof};
    delete process.env.ADMIN_JOB_WRITES;
    assert.equal(await submitProd("jobs/capacity",jobCapacity),403);
    process.env.ADMIN_JOB_WRITES="1";
    const snapshot = await db.recordKV.findUniqueOrThrow({where:{id:"state"}});
    assert.equal(await submitProd("jobs/capacity",jobCapacity),200);
    const changed = await db.recordKV.findUniqueOrThrow({where:{id:"state"}});
    assert.deepEqual((changed.data as any).imageCapacity,{limit:2,queue:5,version:1});
    await db.recordKV.update({where:{id:"state"},data:{data:snapshot.data as any}});
    const assignment = { ...delegation, role: "editor", password: proof };
    delete process.env.ADMIN_GRANT_WRITES;
    assert.equal(await submitProd("grants", assignment), 403);
    process.env.ADMIN_GRANT_WRITES = "1";
    assert.equal(await submitProd("grants", {...assignment, password:""}), 403);
    assert.equal(await submitProd("grants", {...assignment, id:ids[0]}), 403);
    assert.equal(await submitProd("grants", {...assignment, role:"tester"}), 400);
    assert.equal(await submitProd("grants", assignment), 200);
    assert.equal(await db.adminGrant.count({where:{environment:"production",accountId:ids[1],role:"editor"}}),1);
    assert.equal(await submitProd("grants", {...assignment, grant:false}), 200);
    assert.equal(await write(""), 403);
    assert.equal(await write(randomUUID()), 403);
    delete process.env.ADMIN_NOTICE_WRITES;
    assert.equal(await message(proof), 403);
    process.env.ADMIN_NOTICE_WRITES = "1";
    const notice = {
      id: messageId, version: 0, recipients: [], starts: Date.now(), ends: Date.now()+60000,
      title: {"zh-CN":"测试","zh-TW":"測試",en:"Test"},
      content: {"zh-CN":"测试","zh-TW":"測試",en:"Test"},
    };
    assert.equal(await submitProd("notices",{...notice,action:"save"}),200);
    assert.equal(await db.announcement.count({where:{id:messageId}}),0);
    assert.equal(await submitProd("notices",{...notice,action:"self",recipient:ids[1]}),200);
    assert.equal((await db.announcement.findUniqueOrThrow({where:{id:messageId}})).recipient,ids[0]);
    await db.announcement.delete({where:{id:messageId}});
    await db.noticeDraft.delete({where:{id:messageId}});
    assert.equal(await message(proof), 200);
    assert.ok(
      !JSON.stringify(
        await db.announcement.findUniqueOrThrow({ where: { id: messageId } }),
      ).includes(proof),
    );
    for (const k of controls) delete process.env[k];
    const draft = {
      id: productionDraft,
      version: 0,
      action: "save",
      rollout: 5,
      budget: 2,
      password: proof,
    };
    assert.equal(await submitProd("campaigns", draft), 403);
    process.env.ADMIN_CAMPAIGN_WRITES = "1";
    assert.equal(await submitProd("campaigns", draft), 200);
    assert.equal(await submitProd("campaigns", {...draft,version:1,password:undefined}),200);
    assert.equal(
      await submitProd("providers", {
        ...cfg,
        model: isolatedModel,
        password: proof,
      }),
      403,
    );
    process.env.ADMIN_PROVIDER_WRITES = "1";
    assert.equal(
      await submitProd("providers", {
        ...cfg,
        model: isolatedModel,
        password: proof,
      }),
      200,
    );
    const stored = await db.providerRevision.findFirstOrThrow({
      where: { environment: "production", version: 1 },
    });
    assert.ok(
      !JSON.stringify(stored).includes(proof) &&
        !stored.sealed.includes(cfg.key),
    );
    assert.equal(
      await submitProd("providers", {
        action: "rollback",
        expected: 1,
        source: 1,
        password: proof,
      }),
      200,
    );
    assert.equal(
      (
        await db.providerRevision.findFirstOrThrow({
          where: { environment: "production", version: 2 },
        })
      ).model,
      isolatedModel,
    );
    assert.equal(await write(proof), 200);
    assert.equal(await write(proof), 409);
    assert.equal(await write(""), 403);
    assert.equal(await write(""), 403);
    assert.equal(await write(proof), 403);
    const audit = await db.adminAudit.findMany({
      where: {
        actor: ids[0],
        action: "admin.verify",
        environment: "production",
      },
    });
    const roleChanges = await db.adminAudit.findMany({
      where: {environment:"production",actor:ids[0],target:ids[1],action:{in:["grant.editor","revoke.editor"]}},
    });
    assert.deepEqual(roleChanges.map(r=>r.action).sort(),["grant.editor","revoke.editor"]);
    const verified = audit.filter(a => a.result === "ok");
    for (const change of roleChanges)
      assert.equal(verified.filter(a => a.requestId === change.requestId).length,1);
    assert.equal(verified.filter(a => !roleChanges.some(r=>r.requestId === a.requestId)).length,7);
    assert.ok(!JSON.stringify(audit).includes(proof));
  } finally {
    if (previous === undefined) delete process.env.ADMIN_FLAG_WRITES;
    else process.env.ADMIN_FLAG_WRITES = previous;
    await db.announcement.deleteMany({ where: { id: messageId } });
    await db.noticeDraft.deleteMany({where:{id:messageId}});
    if (beforeNotices === undefined) delete process.env.ADMIN_NOTICE_WRITES;
    else process.env.ADMIN_NOTICE_WRITES = beforeNotices;
    controls.forEach((k, i) => {
      if (savedControls[i] === undefined) delete process.env[k];
      else process.env[k] = savedControls[i];
    });
    await db.campaignDraft.deleteMany({ where: { id: productionDraft } });
    await db.providerRevision.deleteMany({
      where: {
        environment: "production",
        version: { in: [1, 2] },
        model: isolatedModel,
      },
    });
    await isolated.close();
    await db.account.update({
      where: { id: ids[0] },
      data: { salt: "sensitive", passwordHash: "sensitive" },
    });
    await db.accessRule.deleteMany({
      where: { environment: "production", subject: ids[1] },
    });
  }
  const members = Array.from({ length: 21 }, () => randomUUID());
  await db.account.createMany({
    data: members.map((id) => ({
      id,
      username: id,
      salt: "fixture",
      passwordHash: "fixture",
    })),
  });
  try {
    const preview = {
      batch: "preview",
      feature: "ranked",
      decision: "deny",
      reason: ids[0],
      ids: [...members, members[0]],
    };
    const batch = (b: any, i = 0) => post("admin/flags", i, b);
    assert.equal((await batch(preview, 1)).status, 403);
    assert.equal((await batch({ ...preview, ids: ["*"] })).status, 400);
    const plan = await (await batch(preview)).json();
    assert.equal(plan.targets.length, 21);
    const count = () =>
      db.accessRule.count({ where: { subject: { in: members } } });
    assert.equal(await count(), 0);
    const stale = await (
      await batch({ ...preview, ids: [members[20], members[0]] })
    ).json();
    const apply = { batch: "apply", id: plan.id, cursor: 0 };
    const responses = await Promise.all([batch(apply), batch(apply)]);
    assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await count(), 20);
    assert.equal((await batch({ ...apply, id: stale.id })).status, 409);
    assert.equal(await count(), 20);
    assert.equal(
      (await batch({ ...apply, batch: "stop", cursor: 20 })).status,
      200,
    );
    assert.equal((await batch({ ...apply, cursor: 20 })).status, 409);
    assert.equal(await count(), 20);
  } finally {
    await db.accessRule.deleteMany({ where: { subject: { in: members } } });
    await db.account.deleteMany({ where: { id: { in: members } } });
  }
  const rule = {
    feature: "matches",
    subject: "*",
    reason: ids[0],
    decision: "stop",
    version: 0,
  };
  assert.equal((await post("admin/flags", 1, rule)).status, 403);
  assert.equal((await post("admin/flags", 0, rule)).status, 200);
  assert.equal((await post("admin/flags", 0, rule)).status, 409);
  assert.equal(
    (await post("v1/matches", 1, { fighter: "bot0", opponent: "bot1" })).status,
    403,
  );
  assert.equal((await fetch(base + "/api/v1/matches/" + matchId)).status, 200);
  assert.equal(
    (await post("admin/flags", 0, { ...rule, decision: "inherit", version: 1 }))
      .status,
    200,
  );
  const explain = async () => (await get("flags?q=" + ids[1])).json();
  const { group } = await explain();
  assert.match(group, /^@group:(10|[1-9])$/);
  const updateRule = async (subject: string, decision: string, version = 0) =>
    (await post("admin/flags", 0, { ...rule, subject, decision, version }))
      .status;
  const lock = "@lock:" + ids[1];
  assert.equal(await updateRule("@group:11", "deny"), 400);
  assert.equal(await updateRule(group, "deny"), 200);
  assert.equal((await explain()).effective.ranked.rule.subject, group);
  assert.equal(
    (await post("v1/matches", 1, { fighter: "bot0", opponent: "bot1" })).status,
    403,
  );
  assert.equal(await updateRule(ids[1], "allow"), 200);
  assert.equal((await explain()).effective.matches.blocked, false);
  assert.equal(await updateRule(lock, "allow"), 400);
  assert.equal(await updateRule(lock, "deny"), 200);
  assert.equal((await explain()).effective.challenge.rule.subject, lock);
  assert.deepEqual(
    (await (await get("detail?id=" + ids[1])).json()).restrictions,
    [{ feature: "matches", expiresAt: null }],
  );
  assert.equal(await updateRule("*", "stop", 2), 200);
  assert.equal((await explain()).effective.matches.rule.subject, "*");
  assert.equal(await updateRule("*", "inherit", 3), 200);
  await db.accessRule.updateMany({
    where: { environment: "test", subject: lock, feature: "matches" },
    data: { expiresAt: new Date(0) },
  });
  assert.equal((await explain()).effective.matches.blocked, false);
  assert.equal(await updateRule(group, "inherit", 1), 200);
  assert.equal(await updateRule(ids[1], "inherit", 1), 200);
  const inbox = async (i: number) =>
    (
      await (
        await fetch(base + "/api/v1/notices", {
          headers: { cookie: "brawl=" + tokens[i] },
        })
      ).json()
    ).rows.find((r) => r.id === noticeId);
  const notice = {
    action: "publish",
    id: noticeId,
    destination: "patches",
    pinned: true,
    priority: 2,
    recipient: ids[1],
    starts: Date.now() - 1000,
    ends: Date.now() + 60000,
    title: { "zh-CN": "维护", "zh-TW": "維護", en: "Maintenance" },
    content: { "zh-CN": "测试", "zh-TW": "測試", en: "Test" },
  };
  {
    const editor = {...delegation, role:"editor"};
    assert.equal((await post("admin/grants", 0, editor)).status, 200);
    const id = randomUUID();
    const draft = {...notice, id, action:"save", recipients:[], version:0};
    const send = async body => (await post("admin/notices", 1, body)).status;
    for (const action of ["publish","deliver","stop","withdraw","revise","batchRevise","deliveryPreview"])
      assert.equal(await send({...draft,action}),403);
    assert.equal(await send(draft),200);
    const self = randomUUID();
    assert.equal(await send({...notice,id:self,recipient:ids[0],action:"self"}),200);
    assert.equal((await db.announcement.findUniqueOrThrow({where:{id:self}})).recipient,ids[1]);
    const view = await (await get("notices",1)).json();
    assert.equal(view.canPublish,false);
    assert.deepEqual(view.rows,[]);
    assert.ok(view.publishers.some(p=>p.accountId===ids[0]));
    const transfer = {action:"handoff",id,publisher:ids[0],version:1};
    assert.equal(await send({...transfer,publisher:randomUUID()}),409);
    assert.equal(await send({...transfer,version:2}),409);
    const screen = await browser.newPage({locale:"en-US"});
    screen.setDefaultTimeout(5000);
    await screen.context().addCookies([{url:base,name:"brawl",value:tokens[1]}]);
    await screen.goto(base+"/admin");
    await screen.locator("select[name=publisher]").selectOption(ids[0]);
    assert.equal(await screen.locator("button[value=publish]").count(),0);
    screen.on("dialog",dialog=>dialog.accept());
    await Promise.all([
      screen.waitForResponse(r=>r.url().endsWith("/admin/notices") && r.request().method()==="POST" && r.ok()),
      screen.getByRole("button",{name:"Hand off draft"}).click()
    ]);
    await screen.close();
    assert.equal(await send(transfer),409);
    assert.equal(await send({...draft,version:2}),409);
    assert.equal((await db.noticeDraft.findUniqueOrThrow({where:{id}})).owner,ids[0]);
    assert.equal(await db.adminAudit.count({where:{actor:ids[1],action:"handoff",target:id,reason:ids[0]}}),1);
    await db.noticeDraft.delete({where:{id}});
    await db.announcement.delete({where:{id:self}});
    assert.equal((await post("admin/grants",0,{...editor,grant:false})).status,200);
  }
  assert.equal((await post("admin/notices", 1, notice)).status, 403);
  assert.equal(
    (await post("admin/notices", 0, { ...notice, priority: 3 })).status,
    400,
  );
  for (const en of [undefined, " ", "x".repeat(81), "Bad\nTitle", "{missing}"])
    assert.equal(
      (
        await post("admin/notices", 0, {
          ...notice,
          title: { ...notice.title, en },
        })
      ).status,
      400,
    );
  for (const destination of [
    "https://example.invalid",
    "campaign:unknown",
    "unknown",
  ])
    assert.equal(
      (await post("admin/notices", 0, { ...notice, destination })).status,
      400,
    );
  assert.equal((await post("admin/notices", 0, notice)).status, 200);
  const byStatus = async (status:string) => (await (await get("notices?q="+noticeId+"&filter="+status)).json()).rows;
  assert.equal((await byStatus("live"))[0].status,"live");
  for (const [status, starts, ends, withdrawn] of [
    ["scheduled",60000,120000,false], ["expired",-60000,-1,false], ["withdrawn",-60000,-1,true],
  ] as const) {
    await db.announcement.update({where:{id:noticeId},data:{starts:new Date(Date.now()+starts),ends:new Date(Date.now()+ends),withdrawn}});
    assert.equal((await byStatus(status))[0].status,status);
    assert.equal((await byStatus("live")).length,0);
    if(withdrawn) assert.equal((await byStatus("expired")).length,0);
  }
  await db.announcement.update({where:{id:noticeId},data:{starts:new Date(notice.starts),ends:new Date(notice.ends),withdrawn:false}});
  assert.equal(await inbox(0), undefined);
  assert.equal((await inbox(1)).read, false);
  const reader = await browser.newPage({
    locale: "en-US",
    viewport: { width: 390, height: 844 },
  });
  reader.setDefaultTimeout(6000);
  await reader
    .context()
    .addCookies([{ url: base, name: "brawl", value: tokens[1] }]);
  const observed = ["shown", "opened", "clicked"].map((kind) =>
    reader.waitForResponse(
      (r) =>
        r.url().endsWith("/notices/events") &&
        r.request().postDataJSON().kind === kind,
    ),
  );
  await reader.goto(base);
  await reader.getByRole("button", { name: /Inbox/ }).click();
  await reader
    .locator(".noticeCenter article")
    .getByText("Test", { exact: true })
    .waitFor();
  await Promise.all([
    reader.waitForResponse((r) => r.url().endsWith("/notices/read")),
    reader.getByText("Mark read", { exact: true }).click(),
  ]);
  await reader
    .locator(".noticeCenter article")
    .getByRole("button", { name: "Patch notes" })
    .click();
  await reader.getByRole("dialog", { name: "Patch notes" }).waitFor();
  await Promise.all(observed);
  for (const i of [0, 1])
    await post("v1/notices/events", i, {
      kind: "clicked",
      ids: [noticeId, noticeId],
    });
  const tracked = (await (await get("notices")).json()).rows.find(
    (row) => row.id === noticeId,
  );
  assert.deepEqual(tracked.metrics, { shown: 1, opened: 1, clicked: 1 });
  assert.equal(tracked._count.reads, 1);
  const claimPrompt = async (id: string, i: number) =>
    (await (await post("v1/notices/prompt", i, { id })).json()).shown;
  assert.equal(await claimPrompt(noticeId, 1), false);
  const broadcast = randomUUID();
  try {
    assert.equal(
      (
        await post("admin/notices", 0, {
          ...notice,
          id: broadcast,
          destination: null,
          recipient: null,
        })
      ).status,
      200,
    );
    const where = { id: broadcast };
    const original = await db.announcement.findUniqueOrThrow({ where });
    for (const data of [
      { priority: 1 },
      { withdrawn: true },
      { starts: new Date(Date.now() + 30000) },
      { ends: new Date(Date.now() - 1) },
    ]) {
      await db.announcement.update({ where, data });
      assert.equal(await claimPrompt(broadcast, 0), false);
      const { priority, withdrawn, starts, ends } = original;
      await db.announcement.update({
        where,
        data: { priority, withdrawn, starts, ends },
      });
    }
    assert.deepEqual(
      (
        await Promise.all([
          claimPrompt(broadcast, 0),
          claimPrompt(broadcast, 0),
        ])
      ).sort(),
      [false, true],
    );
    await reader.reload();
    await reader.locator(".urgentPrompt[open]").waitFor();
    await reader.locator(".urgentPrompt button").click();
    assert.equal(
      await db.readState.count({ where: { noticeId: broadcast } }),
      0,
    );
    await Promise.all([
      reader.waitForResponse((r) => r.url().endsWith("/notices/prompt")),
      reader.reload(),
    ]);
    await reader.locator(".urgentBanner").waitFor();
    assert.equal(await reader.locator(".urgentPrompt[open]").count(), 0);
    assert.equal(
      await db.noticePrompt.count({ where: { noticeId: broadcast } }),
      2,
    );
    for (const locale of ["zh-CN", "zh-TW", "en-US"]) {
      const guest = await browser.newPage({ locale });
      await guest.goto(base);
      const banner = guest.locator(".urgentBanner");
      await banner.waitFor({ timeout: 6000 });
      assert.equal(await guest.locator(".urgentPrompt[open]").count(), 0);
      for (const width of [320, 390, 1440]) {
        await guest.setViewportSize({ width, height: 844 });
        await banner.click();
        assert.equal(
          await guest.locator(".urgentPrompt strong").textContent(),
          notice.title[locale === "en-US" ? "en" : locale],
        );
        const popup = guest.locator(".urgentPrompt[open]");
        assert.equal(
          await popup.locator("p").textContent(),
          notice.content[locale === "en-US" ? "en" : locale],
        );
        assert.ok(
          await popup.evaluate(
            (el) =>
              el.scrollWidth <= el.clientWidth &&
              el.getBoundingClientRect().right <= innerWidth,
          ),
        );
        await popup.locator("button").click();
      }
      await guest.close();
    }
  } finally {
    await reader.close();
    await db.noticePrompt.deleteMany({ where: { noticeId: broadcast } });
    await db.announcement.deleteMany({ where: { id: broadcast } });
  }
  assert.equal((await inbox(1)).read, true);
  await post("v1/notices/read", 1, { ids: [noticeId], archive: false });
  assert.equal((await inbox(1)).read, true);
  const correction = {
    action: "revise",
    id: noticeId,
    title: notice.title,
    content: { ...notice.content, en: "Correction" },
  };
  assert.equal(
    (await post("admin/notices", 0, { ...correction, recipient: null })).status,
    400,
  );
  const attempts = await Promise.all([
    post("admin/notices", 0, correction),
    post("admin/notices", 0, correction),
  ]);
  assert.deepEqual(attempts.map((r) => r.status).sort(), [200, 409]);
  const revised = await attempts.find((r) => r.ok)!.json();
  assert.equal(revised.revision, 2);
  assert.equal(await db.readState.count({ where: { noticeId } }), 1);
  const revisionFor = async (i) =>
    (
      await (
        await fetch(base + "/api/v1/notices", {
          headers: { cookie: "brawl=" + tokens[i] },
        })
      ).json()
    ).rows.find((r) => r.id === revised.id);
  assert.equal((await revisionFor(1)).read, false);
  assert.equal((await revisionFor(1)).pinned, true);
  assert.equal((await revisionFor(1)).priority, 2);
  assert.equal(await revisionFor(0), undefined);
  assert.equal(
    (await post("admin/notices", 0, { action: "withdraw", id: revised.id }))
      .status,
    200,
  );
  assert.equal(await revisionFor(1), undefined);
  await db.announcement.delete({ where: { id: revised.id } });
  assert.equal(await inbox(1), undefined);
  await db.readState.deleteMany({ where: { noticeId } });
  await db.announcement.delete({ where: { id: noticeId } });
  const batch = Array.from({ length: 53 }, (_, i) => ({
    priority: i === 1 ? 2 : i === 2 ? 1 : 0,
    pinned: i === 0,
    id: randomUUID(),
    environment: "test",
    recipient: ids[1],
    content: notice.content,
    starts: new Date(Date.now() - 1000),
    ends: new Date(Date.now() + 300000),
  }));
  await db.announcement.createMany({ data: batch.slice(0, 52) });
  const messages = async (query: string, i = 1) =>
    (
      await fetch(base + "/api/v1/notices?" + query, {
        headers: { cookie: "brawl=" + tokens[i] },
      })
    ).json();
  {
    const id = randomUUID(),
      starts = Date.now() - 1000;
    const restricted = {
      ...notice,
      id,
      recipient: null,
      starts,
      ends: Date.now() + 60000,
      existingOnly: true,
    };
    const setDate = (i: number, date: number) =>
      db.account.update({
        where: { id: ids[i] },
        data: { registeredAt: new Date(date) },
      });
    try {
      assert.equal(
        (await post("admin/notices", 0, { ...restricted, recipient: ids[1] }))
          .status,
        400,
      );
      assert.equal((await post("admin/notices", 0, restricted)).status, 200);
      assert.equal((await messages("filter=public")).rows.length, 0);
      assert.equal(
        (await (await fetch(base + "/api/v1/notices")).json()).urgent,
        null,
      );
      await setDate(0, starts - 1);
      await setDate(1, starts);
      assert.equal((await messages("filter=public", 0)).urgent.id, id);
      assert.equal((await messages("filter=public")).unread, 52);
      assert.equal(await claimPrompt(id, 1), false);
      await post("v1/notices/read", 1, { ids: [id], archive: false });
      assert.equal(await db.readState.count({ where: { noticeId: id } }), 0);
      const result = await post("admin/notices", 0, { ...correction, id });
      assert.equal(result.status, 200);
      assert.equal(
        (await messages("filter=public", 0)).urgent.id,
        (await result.json()).id,
      );
      assert.equal((await messages("filter=public")).urgent, null);
    } finally {
      await db.announcement.deleteMany({
        where: { OR: [{ id }, { previousId: id }] },
      });
      await db.account.updateMany({
        where: { id: { in: ids } },
        data: { registeredAt: null },
      });
    }
  }
  const first = await messages("filter=personal");
  assert.equal(first.unread, 52);
  assert.equal(first.rows.length, 50);
  assert.deepEqual(
    first.rows.slice(0, 3).map((r) => r.id),
    batch.slice(0, 3).map((r) => r.id),
  );
  const second = await messages("filter=personal&page=1");
  assert.equal(second.rows.length, 2);
  assert.equal((await messages("filter=personal", 0)).rows.length, 0);
  await db.announcement.create({ data: batch[52] });
  await post("v1/notices/read", 1, { through: first.through });
  const unread = await messages("filter=unread");
  assert.equal(unread.unread, 1);
  assert.equal(unread.rows[0].id, batch[52].id);
  await post("v1/notices/read", 1, { ids: [batch[52].id], archive: true });
  assert.equal((await messages("filter=archive")).rows[0].id, batch[52].id);
  await post("v1/notices/read", 1, {
    ids: [batch[52].id],
    archive: false,
    restore: true,
  });
  assert.equal((await messages("filter=archive")).rows.length, 0);
  await db.readState.deleteMany({ where: { accountId: ids[1] } });
  await db.announcement.deleteMany({ where: { recipient: ids[1] } });
  const publisher = await browser.newPage({
    locale: "en-US",
    viewport: { width: 320, height: 844 },
  });
  publisher.setDefaultTimeout(5000);
  publisher.on("dialog", (d) => d.accept());
  await publisher
    .context()
    .addCookies([{ url: base, name: "brawl", value: tokens[0] }]);
  await publisher.goto(base + "/admin");
  await publisher.getByRole("button", { name: "Announcements" }).click();
  await publisher.locator("[name=scope]").selectOption(group);
  await publisher.locator("[name=scope]").selectOption("existing");
  await publisher.locator(".compose button[value=publish]").waitFor();
  await publisher.locator("[name=scope]").selectOption(group);
  assert.equal(
    await publisher.locator(".compose button[value=publish]").count(),
    0,
  );
  await publisher.locator("[name=scope]").selectOption("campaign");
  await publisher.locator("[name=campaign]").waitFor();
  await publisher.locator("[name=scope]").selectOption("registered");
  await publisher.locator("[name=from]").fill("2026-01-01T00:00");
  await publisher.locator("[name=until]").fill("2027-01-01T00:00");
  await publisher.locator("[name=scope]").selectOption("@rank:白银");
  assert.equal(await publisher.locator("[name=from]").count(), 0);
  await publisher.locator("[name=scope]").selectOption("");
  assert.equal(await publisher.locator("[name=recipient]").count(),0);
  await publisher.locator("[name=scope]").selectOption("accounts");
  const directPublish = publisher.locator(".noticeEditor button[value=publish]");
  assert.equal(await directPublish.count(),0);
  await publisher.locator("[name=recipient]").fill(ids.slice(0,2).join(","));
  assert.equal(await directPublish.count(),0);
  await publisher.locator("[name=recipient]").fill(ids[1]);
  await directPublish.waitFor();
  await publisher.locator("[name=pinned]").check();
  await publisher.locator("[name=priority]").selectOption("2");
  await publisher.locator("[name=ends]").fill("2099-01-01T00:00");
  for (const k of ["zh-CN", "zh-TW", "en"]) {
    await publisher.locator(".noticeEditor [data-language="+k+"]").click();
    await publisher.locator(".noticeEditor input[name=title-" + k + "]").fill("Title-" + k);
    await publisher.locator(".noticeEditor textarea[name=" + k + "]").fill("Fixture-" + k);
    if (k==="zh-CN") {
      await publisher.locator(".noticeEditor button[value=preview]").click();
      assert.equal(await publisher.locator(".noticePreview p").filter({hasText:"Fixture-zh-CN"}).count(),3);
      const posted=publisher.waitForResponse(r=>r.url().endsWith("/api/admin/notices") && r.request().method()==="POST");
      await publisher.locator(".noticeEditor button[value=self]").click();
      const response = await posted;
      assert.equal(response.status(),200);
      const sentId=response.request().postDataJSON().id;
      const savedCopy=await db.announcement.findUniqueOrThrow({where:{id:sentId}});
      assert.deepEqual(savedCopy.content,{"zh-CN":"Fixture-zh-CN","zh-TW":"Fixture-zh-CN",en:"Fixture-zh-CN"});
      assert.equal(savedCopy.recipient,ids[0]);
      await db.announcement.delete({where:{id:sentId}});
      await publisher.locator(".noticeEditor button[value=self]:enabled").waitFor();
    }
  }
  await publisher.locator(".compose button[value=preview]").click();
  await publisher
    .locator(".compose p")
    .filter({ hasText: "Fixture-zh-TW" })
    .waitFor();
  await publisher.locator(".compose button[value=publish]").click();
  const published = publisher.locator("article").filter({ hasText: ids[1] });
  await published.getByText("Pinned · Urgent").waitFor();
  await published.getByText("Title-en", { exact: true }).waitFor();
  await published
    .locator("p")
    .filter({ hasText: /^Fixture-en$/ })
    .waitFor();
  assert.ok(
    await publisher.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await published
    .getByRole("button", { name: "Withdraw", exact: true })
    .click();
  await published.getByText("Withdrawn", { exact: true }).waitFor();
  await publisher
    .getByRole("button", { name: "View last action in audit log" })
    .click();
  await publisher.locator("article").filter({ hasText: "withdraw" }).waitFor();
  assert.equal(await publisher.locator("article").count(), 1);
  await publisher.close();
  const sendNotice = async (body) =>
    (await post("admin/notices", 0, body)).status;
  const selfId = randomUUID();
  assert.equal(
    await sendNotice({ ...notice, id: selfId, action: "self" }),
    200,
  );
  assert.equal(
    (await db.announcement.findUniqueOrThrow({ where: { id: selfId } }))
      .recipient,
    ids[0],
  );
  await db.announcement.delete({ where: { id: selfId } });
  const recipients = Array.from({ length: 51 }, () => randomUUID());
  await db.account.createMany({
    data: recipients.map((id) => ({
      id,
      username: id,
      nickname: id,
      passwordHash: "fixture",
      salt: "fixture",
    })),
  });
  {
    const id = randomUUID(),
      event = randomUUID();
    const draft = {
      ...notice,
      starts: Date.now() - 1000,
      ends: Date.now() + 60000,
      id,
      action: "save",
      recipients: [],
      version: 0,
      audience: "@campaign:" + event,
    };
    const next = { id, version: 1, action: "deliver" };
    const preview = async () =>
      (
        await post("admin/notices", 0, { ...next, action: "deliveryPreview" })
      ).json();
    const receipt = (accountId: string) => ({
      matchId: randomUUID(),
      campaignId: event,
      accountId,
      opponent: ids[0],
      day: "2027-01-01",
    });
    const end = new Date(draft.ends);
    await db.campaign.create({
      data: {
        id: event,
        environment: "test",
        starts: new Date(draft.starts),
        ends: end,
        deadline: end,
        budget: 51,
      },
    });
    try {
      assert.equal(await sendNotice({ ...draft, audience: "@group:11" }), 400);
      for (const [i, time] of [1000, 2000].entries())
        await db.account.update({
          where: { id: recipients[i] },
          data: { registeredAt: new Date(time) },
        });
      for (const audience of [
        "@registered:2000:1000",
        "@rank:青铜",
        "@rank:未知",
      ])
        assert.equal(await sendNotice({ ...draft, audience }), 400);
      for (const [audience, expected] of [
        ["@rank:白银", ids[1]],
        ["@registered:1000:2000", recipients[0]],
      ]) {
        assert.equal(await sendNotice({ ...draft, audience }), 200);
        assert.equal((await preview()).count, 1);
        assert.deepEqual(
          (await db.noticeDraft.delete({ where: { id } })).recipients,
          [expected],
        );
      }
      assert.equal(await sendNotice({ ...draft, audience: group }), 200);
      assert.ok((await preview()).count > 0);
      await db.noticeDraft.delete({ where: { id } });
      assert.equal(await sendNotice(draft), 400);
      await db.eventReceipt.createMany({
        data: recipients.slice(0, 50).map(receipt),
      });
      assert.equal(await sendNotice(draft), 200);
      const first = await preview();
      assert.equal(first.count, 50);
      assert.ok(first.sample.every((s: string) => s.length === 8));
      await db.eventReceipt.create({ data: receipt(recipients[50]) });
      assert.equal(
        await sendNotice({ ...next, snapshot: first.snapshot }),
        409,
      );
      assert.equal(await db.announcement.count({ where: { batchId: id } }), 0);
      const current = await preview();
      assert.equal(current.count, 51);
      assert.equal(
        await sendNotice({ ...next, snapshot: current.snapshot }),
        200,
      );
      await db.eventReceipt.deleteMany({ where: { campaignId: event } });
      assert.equal(await sendNotice({ ...next, version: 2 }), 200);
      assert.deepEqual(
        (await db.announcement.findMany({ where: { batchId: id } }))
          .map((r) => r.recipient)
          .sort(),
        [...recipients].sort(),
      );
    } finally {
      await db.announcement.deleteMany({ where: { batchId: id } });
      await db.noticeDraft.deleteMany({ where: { id } });
      await db.eventReceipt.deleteMany({ where: { campaignId: event } });
      await db.campaign.delete({ where: { id: event } });
    }
  }
  for (const stop of [false, true]) {
    const id = randomUUID();
    const draft = {
      ...notice,
      id,
      action: "save",
      version: 0,
      recipients: [...recipients, recipients[0]],
    };
    assert.equal(
      await sendNotice({ ...draft, recipients: [randomUUID()] }),
      400,
    );
    assert.equal(
      await sendNotice({
        ...draft,
        content: { ...notice.content, en: "{missing}" },
      }),
      400,
    );
    assert.equal(await sendNotice(draft), 200);
    assert.equal(await sendNotice(draft), 409);
    if (stop)
      await db.$executeRaw`UPDATE "NoticeDraft" SET "title" = NULL WHERE "id" = ${id}`;
    const next = { id, version: 1, action: "deliver" };
    assert.deepEqual(
      (await Promise.all([sendNotice(next), sendNotice(next)])).sort(),
      [200, 409],
    );
    const where = { batchId: id };
    assert.equal(await db.announcement.count({ where }), 50);
    const original = await db.announcement.findMany({ where });
    for (const row of original)
      assert.deepEqual(row.title, stop ? null : notice.title);
    const preview = {
      id: original[0].id,
      action: "batchPreview",
      title: { ...notice.title, en: "Updated maintenance" },
      content: { ...notice.content, en: "Revised" },
    };
    const inspect = async () =>
      (await post("admin/notices", 0, preview)).json();
    const stalePreview = await inspect();
    assert.equal(stalePreview.remaining, 1);
    assert.equal(
      await sendNotice({ action: "withdraw", id: original[1].id }),
      200,
    );
    const replace = {
      ...preview,
      action: "batchRevise",
      snapshot: stalePreview.snapshot,
    };
    assert.equal(await sendNotice(replace), 409);
    const fresh = await inspect();
    assert.equal(fresh.count, 49);
    replace.snapshot = fresh.snapshot;
    assert.equal(await sendNotice({ ...replace, title: notice.title }), 409);
    assert.deepEqual(
      (await Promise.all([sendNotice(replace), sendNotice(replace)])).sort(),
      [200, 409],
    );
    assert.equal(
      await db.announcement.count({
        where: { ...where, withdrawn: false, revision: 2 },
      }),
      49,
    );
    assert.equal(
      await db.announcement.count({
        where: { ...where, withdrawn: false, recipient: original[1].recipient },
      }),
      0,
    );
    assert.equal(
      await sendNotice({
        ...next,
        version: 3,
        action: stop ? "stop" : "deliver",
      }),
      200,
    );
    assert.equal(await sendNotice({ ...next, version: 3 }), 409);
    assert.equal(await db.announcement.count({ where }), stop ? 50 : 51);
    const last = await db.announcement.findFirst({
      where: { ...where, recipient: recipients[50] },
    });
    assert.equal((last?.content as any)?.en, stop ? undefined : "Revised");
    assert.deepEqual(last?.title, stop ? undefined : preview.title);
    const summary = (await (await get("notices")).json()).batches.find(
      (b) => b.id === id,
    );
    assert.equal(summary.target, 51);
    assert.equal(summary.sent, stop ? 50 : 51);
    await db.announcement.deleteMany({
      where: { id: { in: original.map((r) => r.id) } },
    });
    await db.announcement.deleteMany({ where });
    await db.noticeDraft.delete({ where: { id } });
  }
  await db.account.deleteMany({ where: { id: { in: recipients } } });
  await db.announcement.deleteMany({ where: { recipient: ids[1] } });
  assert.equal((await get("users?filter=invalid")).status,400);
  assert.equal((await (await get("users?filter=unnamed&q=Fixture1")).json()).rows.length,0);
  assert.equal((await (await get("users?filter=named&q=Fixture1")).json()).rows.length,1);
  {
    const original=(await db.recordKV.findUniqueOrThrow({where:{id:"state"}})).data as any;
    const older={...state.history[0],ids:["other","fixture"],names:["Target","Fixture"],winner:1,mode:"排位赛",at:1000};
    const history=[...Array.from({length:26},(_,i)=>({...state.history[0],id:randomUUID(),at:2000+i})),older];
    const lookup=async (params:string)=>(await get("detail?id="+ids[1]+"&"+params)).json();
    try {
      await db.recordKV.update({where:{id:"state"},data:{data:{...original,history}}});
      const filtered=await lookup("q=target&from=1000&until=2000&fighter=fixture&mode=排位赛&outcome=win");
      assert.equal(filtered.matchCount,1);
      assert.equal(filtered.matches[0].side,1);
      assert.equal((await lookup("q=fixture")).matchCount,0);
      assert.equal((await lookup("until=1000")).matchCount,0);
      assert.equal((await lookup("page=1")).matches.length,2);
      assert.equal((await get("detail?id="+ids[1]+"&until=1000&from=1000")).status,400);
    } finally {
      await db.recordKV.update({where:{id:"state"},data:{data:original}});
    }
  }
  const list = await (await get("users?q=Fixture1")).json();
  assert.deepEqual(list.rows, [{ id: ids[1], nickname: "Fixture1", username: ids[1], providerName: null }]);
  assert.deepEqual(
    (await (await get("users?q=knight")).json()).rows,
    list.rows,
  );
  const email = ids[1] + "@example.invalid";
  assert.equal((await post("admin/users/email", 1, { email })).status, 403);
  assert.deepEqual(
    (
      await (
        await post("admin/users/email", 0, { email: email.toUpperCase() })
      ).json()
    ).rows,
    list.rows,
  );
  assert.deepEqual(
    (
      await (
        await post("admin/users/email", 0, { email: email.slice(1) })
      ).json()
    ).rows,
    [],
  );
  for (const locale of ["zh-CN", "zh-TW", "en-US"]) {
    const page = await browser.newPage({ locale });
    await page.route("**/api/admin/reports?*", async route => {
      const response = await route.fetch();
      await route.fulfill({json:{...await response.json(),releaseAlerts:[
        {version:901,total:15,released:3,job:"fixture-job",last:new Date().toISOString()},
      ]}});
    });
    await page.route("**/api/admin/providers?*", async route => {
      const response = await route.fetch();
      await route.fulfill({json:{...await response.json(),environment:"production"}});
    });
    page.setDefaultTimeout(4000);
    await page
      .context()
      .addCookies([{ url: base, name: "brawl", value: tokens[0] }]);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(base + "/admin");
      await page.locator(".row").first().waitFor();
      if (process.env.ADMIN_SHOTS && locale === "zh-CN") await page.screenshot({path:process.env.ADMIN_SHOTS+"/console"+width+".png"});
      await page.getByText("Fixture1", { exact: false }).first().click();
      assert.equal(
        await page.locator("a").getAttribute("href"),
        "/?match=" + matchId,
      );
      await page
        .locator("summary")
        .filter({ hasText: "Build" })
        .first()
        .click();
      const reader=page.locator(".buildReader:visible").first();
      await reader.locator("input").fill("name");
      assert.ok(await reader.locator("tbody tr").count()>0);
      await reader.locator("summary").click();
      assert.equal(JSON.parse(await reader.locator("pre").innerText()).name,"FixtureKnight");
      await page.locator(".compensation summary").click();
      await page.locator(".compensation input[name=ticket]").fill("test-001");
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.locator(".labCopies button").last().click();
      await page.locator(".replaySearch input[name=opponent]").fill("Bot");
      await page.locator(".replaySearch button[type=submit]").click();
      await page.locator(".matchList a").waitFor();
      for (let i = 1; i < 10; i++) {
        await page.locator("nav").first().locator("button").nth(i).click();
        await page.locator("header b").waitFor();
        if (i === 2) {
          const editor=page.locator(".noticeEditor");
          await editor.waitFor();
          assert.ok(await editor.evaluate(el=>el.scrollWidth<=el.clientWidth));
          const tabs = editor.locator(".copyLanguages button");
          assert.equal(await tabs.count(), 3);
          const readable = async (index:number) => {
            const colors = await tabs.nth(index).evaluate(el => {
              const css=getComputedStyle(el);
              return [css.color,css.backgroundColor];
            });
              const luminance = (rgb:string) => rgb.match(/\d+/g)!.slice(0,3).reduce((sum,c,i)=>{
                const v=Number(c)/255;
                return sum + [0.2126,0.7152,0.0722][i]*(v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4);
              },0);
            const [fg,bg]=colors.map(luminance);
            const ratio=(Math.max(fg,bg)+0.05)/(Math.min(fg,bg)+0.05);
            assert.ok(ratio>=4.5, "Language button contrast "+ratio);
          };
          for (const index of [1,2,0]) {
            await tabs.nth(index).hover();
            await readable(index);
            await tabs.nth(index).click();
            await readable(index);
          }
          await page.mouse.move(0,0);
          for (const index of [1,2,0]) {
            await tabs.nth((index+2)%3).focus();
            if(index===0) await tabs.nth(1).press("Shift+Tab");
            else await page.keyboard.press("Tab");
            assert.ok(await tabs.nth(index).evaluate(el=>el.matches(":focus-visible")));
            await readable(index);
          }
          await tabs.nth(1).hover();
          if(process.env.ADMIN_SHOTS && locale==="zh-CN") await editor.screenshot({path:process.env.ADMIN_SHOTS+"/notice"+width+".png"});
        }
        if (i === 7) {
          const alert = page.locator(".releaseAlerts");
          await alert.waitFor();
          assert.ok(await alert.evaluate(el=>el.scrollWidth<=el.clientWidth));
          const lookup = page.waitForRequest(req=>req.url().includes("/api/admin/ledger?q=fixture-job"));
          await alert.locator("button").click();
          await lookup;
        }
        if (i === 4) {
          await page.route("**/api/admin/providers",route=>route.request().method()==="POST"
            ? route.fulfill({json:{models:["image-blue","image-gold"]}}):route.continue());
          await page.locator("input[name=key]").fill("test-only-value");
          await page.locator("form.compose button[type=button]").first().click();
          await page.locator("select[name=model]").selectOption("image-blue");
          await page.locator("input[name=key]").fill("changed-value");
          assert.equal(await page.locator("select[name=model]").count(),0);
          const modal = page.locator("dialog.adminProof");
          assert.equal(await modal.isVisible(),false);
          page.once("dialog", d=>d.accept());
          await page.locator("form.compose button[type=button]").last().click();
          await modal.waitFor();
          assert.ok(await modal.evaluate(el=>el.scrollWidth<=el.clientWidth));
          await modal.locator("input").fill("fixture");
          await page.keyboard.press("Escape");
          await modal.waitFor({state:"hidden"});
          assert.equal(await modal.locator("input").inputValue(),"");
          assert.equal(await page.locator("input[name=key]").inputValue(),"changed-value");
          await page.locator("input[name=base]").fill("https://another.invalid/v1");
          assert.equal(await page.locator("input[name=key]").inputValue(),"");
          await page.unroute("**/api/admin/providers");
        }
        if (i === 5) {
          const theme = page.locator("select[name=theme]");
          await theme.selectOption("checkin");
          assert.equal(
            await page.locator("input[name=goal]").inputValue(),
            "2",
          );
        }
        if (i === 9) {
          const lab = page.locator(".battleLab");
          const snapshot = () =>
            db.recordKV.findUniqueOrThrow({ where: { id: "state" } });
          const before = await snapshot();
          assert.equal(await lab.locator("[name=right]").inputValue(), "copy");
          await lab.locator("fieldset button").last().click();
          await lab.locator("output").waitFor();
          const cloneMatch = simulate(
            [presets[0], state.fighters[0].versions[0]],
            173,
            true,
            undefined,
            0,
          );
          assert.ok(
            (await lab.locator("article p").innerText()).endsWith(
              cloneMatch.hp.join(" / "),
            ),
          );
          await lab.locator("fieldset button").first().click();
          assert.equal(await lab.locator("[name=right]").inputValue(), "1");
          await lab.locator("[name=count]").fill("2");
          await lab.locator("fieldset button").click();
          await lab
            .locator("article select:first-child option")
            .nth(1)
            .waitFor({ state: "attached" });
          const matches = [173, 174].map((seed) =>
            simulate([presets[0], presets[1]], seed, true, undefined, 0),
          );
          const counts = [0, -1, 1].map(
            (w) => matches.filter((m) => m.winner === w).length,
          );
          assert.ok(
            (await lab.locator("output").innerText()).endsWith(
              counts.join(" / "),
            ),
          );
          const hit = matches[0].events.find((e) => e.type === "hit")!;
          await lab
            .locator("article select")
            .last()
            .selectOption(String(hit.t));
          assert.equal(
            await lab.locator("input[type=range]").inputValue(),
            String(hit.t),
          );
          assert.ok(await lab.locator("svg path").first().getAttribute("d"));
          assert.ok(
            (await lab.locator("svg").textContent())!.includes(
              "−" + hit.damage,
            ),
          );
          await lab.locator("article select").first().selectOption("1");
          assert.equal(
            await lab.locator("input[type=range]").inputValue(),
            "0",
          );
          assert.ok(
            (await lab.locator("article p").innerText()).endsWith(
              matches[1].hp.join(" / "),
            ),
          );
          await lab.locator("[name=seed]").fill("175");
          assert.equal(await lab.locator("output").count(), 0);
          assert.deepEqual(await snapshot(), before);
        }
        if (i === 3) {
          const batchPanel = page.locator(".batchRules");
          await batchPanel.locator("summary").click();
          await batchPanel.locator("textarea").fill(ids.join("\n"));
          await batchPanel.locator("input[name=reason]").fill("fixture");
          await batchPanel.locator("form button").click();
          await batchPanel.locator("section button").last().click();
          await batchPanel.locator("output").waitFor();
          assert.ok(
            await page.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          );
          await page.locator("input[name=q]").fill(ids[1]);
          await page.locator("input[name=q]").press("Enter");
          await page.locator("h2").filter({ hasText: ids[1] }).waitFor();
          await page.locator("select:not([name])").selectOption(lock);
          await page.locator("article select[name=decision]").first().waitFor();
          assert.equal(await page.locator('option[value="allow"]').count(), 0);
          assert.equal(await page.locator("article p").count(), 8);
        }
        assert.equal(await page.getByRole("alert").count(), 0);
        assert.ok(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          locale + " " + width + " tab " + i,
        );
      }
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    await page.close();
  }
  const compensation = {
    accountId: ids[1],
    ticket: "test-001",
    reason: "fixture",
  };
  const grantCredit = (i = 0, body = compensation) =>
    post("admin/compensation", i, body);
  assert.equal((await grantCredit(1)).status, 403);
  assert.equal(
    (await grantCredit(0, { ...compensation, accountId: ids[0] })).status,
    403,
  );
  assert.equal(
    (await grantCredit(0, { ...compensation, ticket: "" })).status,
    400,
  );
  const receipts = await Promise.all([
    grantCredit(),
    grantCredit(0, { ...compensation, ticket: "TEST-001" }),
  ]);
  assert.deepEqual(
    (await Promise.all(receipts.map((r) => r.json())))
      .map((r) => r.duplicate)
      .sort(),
    [false, true],
  );
  const credited: any = (
    await db.recordKV.findUniqueOrThrow({ where: { id: "state" } })
  ).data;
  assert.equal(credited.imageAccounts[ids[1]].bonus, 1);
  assert.equal(
    await db.quotaLedger.count({
      where: { accountId: ids[1], action: "compensation" },
    }),
    1,
  );
  assert.equal(
    await db.adminAudit.count({
      where: { actor: ids[0], target: ids[1], action: "quota.compensation" },
    }),
    1,
  );
  assert.equal(
    await db.announcement.count({
      where: {
        recipient: ids[1],
        content: {
          path: ["en"],
          equals:
            "Compensation received. One image generation credit was added.",
        },
      },
    }),
    1,
  );
  const fixture = JSON.parse(
    JSON.stringify({
      agents: [],
      codes: [],
      history: [],
      fighters: [0, 1, 2, 3].map((i) => ({
        id: "arena" + i,
        owner: i ? randomUUID() : ids[1],
        elo: 1000,
        versions: [presets[i]],
      })),
    }),
  );
  await db.recordKV.update({ where: { id: "state" }, data: { data: fixture } });
  const publish = {
    id: campaignId,
    start: Date.now() - 500,
    budget: 1,
    version: 0,
  };
  assert.equal(
    (await post("admin/campaigns", 0, { ...publish, theme: "unknown" })).status,
    400,
  );
  for (const goal of [0, 51, 1.5, "3"])
    assert.equal(
      (await post("admin/campaigns", 0, { ...publish, goal })).status,
      400,
    );
  for (const [theme, map, weather] of [
    ["sakura", 9, "细雨"],
    ["mist", 13, "大雾"],
  ]) {
    assert.equal(
      (
        await post("admin/campaigns", 0, {
          ...publish,
          theme,
          goal: theme === "mist" ? 1 : 5,
        })
      ).status,
      200,
    );
    const response = await post("v1/matches", 1, {
      fighter: "arena0",
      opponent: "arena1",
      campaignId,
      map: 0,
    });
    assert.equal(response.status, 200);
    const match = await response.json();
    fights.push(match.id);
    assert.equal(match.map, map);
    assert.equal(match.weather, weather);
    const stats = (await (await get("reports")).json()).events.find(
      (r) => r.id === campaignId,
    );
    assert.equal(stats.qualified, theme === "mist" ? 1 : 0);
    assert.equal(
      campaignPreview(stats, Date.now(), 1, false).reward,
      theme === "mist" ? "可领取" : "未达标",
    );
    if (theme === "sakura")
      assert.equal(
        (await post("v1/campaigns/claim", 1, { id: campaignId })).status,
        409,
      );
    await db.announcement.deleteMany({
      where: { recipient: ids[1], destination: "campaign:" + campaignId },
    });
    await db.eventReceipt.deleteMany({ where: { campaignId } });
    await db.campaignRevision.deleteMany({ where: { campaignId } });
    await db.campaign.delete({ where: { id: campaignId } });
  }
  assert.equal((await post("admin/campaigns", 0, publish)).status, 200);
  const daily = randomUUID();
  const dailyConfig = { ...publish, id: daily, theme: "checkin", goal: 2 };
  const sign = () => post("v1/campaigns/checkin", 1, { id: daily });
  try {
    assert.equal(
      (await post("admin/campaigns", 0, { ...dailyConfig, goal: 3 })).status,
      400,
    );
    assert.equal((await post("admin/campaigns", 0, dailyConfig)).status, 200);
    assert.equal(
      (await post("v1/campaigns/checkin", 1, { id: campaignId })).status,
      409,
    );
    assert.equal(
      (
        await post("v1/matches", 1, {
          fighter: "arena0",
          opponent: "arena1",
          campaignId: daily,
        })
      ).status,
      409,
    );
    const where = { campaignId: daily };
    for (const locale of ["en-US", "zh-CN", "zh-TW"]) {
      const screen = await browser.newPage({ locale });
      try {
        screen.setDefaultTimeout(6000);
        await screen
          .context()
          .addCookies([{ url: base, name: "brawl", value: tokens[1] }]);
        await screen.goto(base);
        const card = screen.locator("#campaign-" + daily);
        if (locale === "en-US") await card.locator("button").click();
        await card.locator("button:disabled").waitFor();
        assert.match(
          await card.getByRole("timer").innerText(),
          /\d{2}:\d{2}:\d{2}/,
        );
        for (const width of [320, 390, 1440]) {
          await screen.setViewportSize({ width, height: 844 });
          assert.ok(
            await card.evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
          );
        }
      } finally {
        await screen.close();
      }
    }
    assert.equal(await db.eventReceipt.count({ where }), 1);
    await db.campaign.update({ where: { id: daily }, data: { paused: true } });
    assert.equal((await sign()).status, 409);
    await db.campaign.update({ where: { id: daily }, data: { paused: false } });
    await db.eventReceipt.updateMany({
      where,
      data: { day: "2020-01-01", matchId: randomUUID() },
    });
    const results = await Promise.all([sign(), sign()]);
    assert.deepEqual(
      results.map((r) => r.status),
      [200, 200],
    );
    assert.equal(await db.eventReceipt.count({ where }), 2);
    assert.equal(
      await db.announcement.count({
        where: { destination: "campaign:" + daily },
      }),
      1,
    );
  } finally {
    await db.announcement.deleteMany({
      where: { destination: "campaign:" + daily },
    });
    await db.eventReceipt.deleteMany({ where: { campaignId: daily } });
    await db.campaignRevision.deleteMany({ where: { campaignId: daily } });
    await db.campaign.deleteMany({ where: { id: daily } });
  }
  const scheduled = JSON.parse(
    JSON.stringify(
      await db.campaign.findUniqueOrThrow({ where: { id: campaignId } }),
    ),
  );
  assert.equal(
    Date.parse(scheduled.ends) - Date.parse(scheduled.starts),
    48 * 3600000,
  );
  assert.equal(
    Date.parse(scheduled.deadline) - Date.parse(scheduled.ends),
    24 * 3600000,
  );
  for (const bad of [
    { durationHours: 5 },
    { durationHours: 721 },
    { claimHours: 25 },
    { claimHours: -1 },
    { durationHours: 6.5 },
  ]) {
    assert.equal(
      (
        await post("admin/campaigns", 0, {
          ...publish,
          id: randomUUID(),
          ...bad,
        })
      ).status,
      400,
    );
  }
  const overlap = await post("admin/campaigns", 0, {
    ...publish,
    id: randomUUID(),
    start: Date.parse(scheduled.ends) - 1,
  });
  assert.equal(overlap.status, 409);
  assert.equal((await overlap.json()).error, "schedule");
  const calendar = async (from: number, to: number) =>
    get("campaigns?q=" + from + "," + to);
  const end = Date.parse(scheduled.ends),
    deadline = Date.parse(scheduled.deadline);
  assert.equal(
    (await (await calendar(end, deadline)).json()).rows[0].id,
    campaignId,
  );
  assert.equal(
    (await (await calendar(deadline, deadline + 1)).json()).rows.length,
    0,
  );
  assert.equal((await calendar(end, end)).status, 400);
  assert.equal(
    campaignPreview(scheduled, publish.start - 1, 3, false).reward,
    "不可领取",
  );
  assert.equal(
    campaignPreview(scheduled, publish.start, 2, false).reward,
    "未达标",
  );
  assert.equal(
    campaignPreview(scheduled, Date.parse(scheduled.ends), 3, false).reward,
    "可领取",
  );
  assert.equal(
    campaignPreview(scheduled, Date.parse(scheduled.deadline), 3, false).phase,
    "已归档",
  );
  assert.equal(
    campaignPreview({ ...scheduled, grants: 1 }, publish.start, 3, false)
      .reward,
    "奖励已领完",
  );
  assert.equal(
    campaignPreview(scheduled, publish.start, 3, true).reward,
    "已领取",
  );
  await db.campaign.update({ where: { id: campaignId }, data: { rollout: 0 } });
  const beforeRejected = await db.recordKV.count();
  assert.equal(
    (
      await post("v1/matches", 1, {
        fighter: "arena0",
        opponent: "arena1",
        campaignId,
      })
    ).status,
    409,
  );
  assert.equal(await db.eventReceipt.count({ where: { campaignId } }), 0);
  assert.equal(await db.recordKV.count(), beforeRejected);
  await db.campaign.update({
    where: { id: campaignId },
    data: { rollout: 100 },
  });
  for (const i of [1, 1, 2, 3]) {
    const response = await post("v1/matches", 1, {
      fighter: "arena0",
      opponent: "arena" + i,
      campaignId,
    });
    const match = await response.json();
    assert.equal(response.status, 200, match.error);
    fights.push(match.id);
    assert.equal(match.weather, "雷雨");
    assert.equal(match.mode, "指定挑战 · 非排位");
  }
  assert.equal(await db.eventReceipt.count({ where: { campaignId } }), 3);
  const claim = () => post("v1/campaigns/claim", 1, { id: campaignId });
  const player = await browser.newPage({ locale: "en-US" });
  player.setDefaultTimeout(6000);
  await player
    .context()
    .addCookies([{ url: base, name: "brawl", value: tokens[1] }]);
  await player.goto(base);
  const card = player.locator("#campaign-" + campaignId);
  await card.waitFor();
  await player.getByRole("button", { name: /Inbox/ }).click();
  await player.getByRole("button", { name: "View event", exact: true }).click();
  assert.ok(await card.evaluate((el) => document.activeElement === el));
  assert.equal(await db.rewardGrant.count({ where: { campaignId } }), 0);
  await player.close();
  assert.equal(
    (
      await post("admin/campaigns", 0, {
        id: campaignId,
        version: 1,
        paused: true,
      })
    ).status,
    200,
  );
  assert.equal((await claim()).status, 409);
  assert.equal(
    (
      await post("admin/campaigns", 0, {
        id: campaignId,
        version: 2,
        paused: false,
      })
    ).status,
    200,
  );
  assert.deepEqual(
    (await Promise.all([claim(), claim()])).map((r) => r.status),
    [200, 200],
  );
  const rewardState = () =>
    db.recordKV.findUniqueOrThrow({
      where: { id: "state" },
      select: { revision: true },
    });
  const grantedState = await rewardState();
  const revise = (version: number, change: object) =>
    post("admin/campaigns", 0, { id: campaignId, version, ...change });
  assert.equal((await revise(3, { budget: 5 })).status, 200);
  assert.equal((await revise(3, { rollback: 1 })).status, 409);
  assert.equal((await revise(4, { rollback: 1 })).status, 200);
  const restored = await db.campaign.findUniqueOrThrow({
    where: { id: campaignId },
  });
  assert.equal(restored.budget, 1);
  assert.equal(restored.version, 5);
  assert.equal(restored.grants, 1);
  assert.equal(restored.rollout, 100);
  assert.equal(await db.campaignRevision.count({ where: { campaignId } }), 5);
  const visible = async (i: number) =>
    (
      await (
        await fetch(base + "/api/v1/campaigns", {
          headers: { cookie: "brawl=" + tokens[i] },
        })
      ).json()
    ).some((row) => row.id === campaignId);
  assert.equal(await visible(0), true);
  assert.equal((await revise(5, { rollout: 101 })).status, 400);
  assert.equal((await revise(5, { rollout: 0 })).status, 200);
  assert.equal(await visible(0), false);
  assert.equal(await visible(1), true);
  assert.equal((await revise(6, { rollback: 5 })).status, 200);
  assert.equal(await visible(0), true);
  assert.equal((await claim()).status, 200);
  assert.equal(await db.eventReceipt.count({ where: { campaignId } }), 3);
  assert.equal(await db.rewardGrant.count({ where: { campaignId } }), 1);
  assert.deepEqual(await rewardState(), grantedState);
  const rewardEntries = await (
    await get("ledger?q=campaign:" + campaignId)
  ).json();
  assert.equal(rewardEntries.rows.length, 1);
  assert.equal(rewardEntries.rows[0].action, "campaign");
  assert.equal(rewardEntries.rows[0].delta, 1);
  assert.equal(rewardEntries.rows[0].accountId, ids[1]);
  assert.equal(
    await db.announcement.count({
      where: {
        recipient: ids[1],
        content: {
          path: ["en"],
          equals:
            "Event reward received. One image generation credit was added.",
        },
      },
    }),
    1,
  );
  const rewards = "rewards?id=" + campaignId + "&q=";
  assert.equal((await get(rewards + ids[1], 1)).status, 403);
  const receipt = await (await get(rewards + ids[1])).json();
  assert.equal(receipt.total, 3);
  assert.ok(receipt.grant.createdAt);
  assert.deepEqual(await (await get(rewards + ids[0])).json(), {
    total: 0,
    rows: [],
    grant: null,
  });
  const saved: any = (await db.recordKV.findUnique({ where: { id: "state" } }))
    .data;
  assert.equal(saved.imageAccounts[ids[1]].bonus, 1);
  assert.ok(saved.fighters.every((f) => f.elo === 1000));
  assert.equal((await (await get("reports")).json()).rows.length, 0);
  assert.equal((await (await get("jobs")).json()).rows[0].remaining, 11);
  const job = randomUUID();
  const capacity = { limit: 0, version: 0, reason: "fixture" };
  assert.equal((await post("admin/jobs/capacity", 1, capacity)).status, 403);
  assert.equal(
    (await post("admin/jobs/capacity", 0, { ...capacity, limit: -1 })).status,
    400,
  );
  assert.deepEqual(
    (
      await Promise.all(
        [0, 1].map(() => post("admin/jobs/capacity", 0, capacity)),
      )
    )
      .map((r) => r.status)
      .sort(),
    [200, 409],
  );
  assert.deepEqual((await (await get("jobs")).json()).capacity, {
    limit: 0,
    queue: 0,
    version: 1,
  });
  saved.imageCapacity = { limit: 0, version: 1 };
  Object.assign(saved.imageAccounts[ids[1]], {
    job,
    checkpoint: { lease: 0 },
    draftId: "fixture",
  });
  await db.recordKV.update({ where: { id: "state" }, data: { data: saved } });
  const release = { accountId: ids[1], job, reason: "fixture" };
  const summary = async () => (await get("reports")).json();
  assert.equal((await summary()).review, 1);
  assert.equal((await (await get("jobs?q=review")).json()).rows[0].job, job);
  assert.equal((await get("reports", 1)).status, 403);
  assert.equal((await post("admin/jobs/reconcile", 1, release)).status, 403);
  assert.equal((await post("admin/jobs/reconcile", 0, release)).status, 200);
  assert.equal((await post("admin/jobs/reconcile", 0, release)).status, 409);
  assert.equal((await summary()).review, 0);
  assert.equal((await (await get("jobs")).json()).rows[0].remaining, 11);
  saved.agents = [
    { owner: ids[1], draft: { id: "recover", config: presets[0] } },
  ];
  Object.assign(saved.imageAccounts[ids[1]], {
    job: resumeJob,
    draftId: "recover",
    providerVersion: 1,
    checkpoint: {
      worker: "old",
      lease: 0,
      params: { target: "all", description: "", weapon: "" },
      config: presets[0],
      main: "base",
      editing: true,
      variant: "forms",
    },
  });
  await db.recordKV.update({ where: { id: "state" }, data: { data: saved } });
  const usage = (await (await get("providers")).json()).usage;
  assert.ok(usage.some(row=>row.version===1 && row.running===1 && row.queued===0));
  const worker = () =>
    new Promise<string>((resolve, reject) => {
      const child = spawn(
        process.execPath,
        ["--import", "tsx", "atlasRecovery.test.ts"],
        {
          windowsHide: true,
          env: {
            ...process.env,
            RECOVERY_ACCOUNT: ids[1],
            RECOVERY_EXPECTED: cfg.key,
          },
        },
      );
      let output = "";
      child.stdout.on("data", (v) => (output += v));
      child.stderr.pipe(process.stderr);
      child.on("error", reject);
      child.on("exit", (code) =>
        code ? reject(Error("Recovery process failed")) : resolve(output),
      );
    });
  const events = (await Promise.all([worker(), worker()])).join("");
  assert.equal(events.match(/GET base/g)?.length, 1);
  assert.equal(events.match(/GET forms/g)?.length, 1);
  const recovered: any = (
    await db.recordKV.findUniqueOrThrow({ where: { id: "state" } })
  ).data;
  assert.equal(recovered.imageAccounts[ids[1]].used, 1);
  const details = await (await get("detail?id=" + ids[1])).json();
  assert.equal(details.quota.used, 1);
  assert.equal(details.rewards[0].campaignId, campaignId);
  assert.ok(!JSON.stringify(details).includes(email));
  assert.equal(recovered.agents[0].draft.config.atlas, resumeJob);
  assert.equal(
    await db.recordKV.count({ where: { id: { in: atlasKeys(resumeJob) } } }),
    10,
  );
  const ledger = await (await get("ledger?q=" + resumeJob)).json();
  assert.equal(
    await db.battleDay.count({
      where: { environment: "test", accountId: ids[1] },
    }),
    1,
  );
  const dayAgo = (n: number) =>
    new Date(Math.floor(Date.now() / 86400000) * 86400000 - n * 86400000);
  await db.battleDay.createMany({
    data: [
      ...[10, 9, 3].map((n) => ({
        environment: "test",
        day: dayAgo(n),
        accountId: ids[0],
      })),
      { environment: "test", day: dayAgo(10), accountId: ids[1] },
      { environment: "production", day: dayAgo(9), accountId: ids[1] },
    ],
  });
  const report = await summary();
  const cohort = report.activity.find(
    (r) => r.day.slice(0, 10) === dayAgo(10).toISOString().slice(0, 10),
  );
  assert.deepEqual([cohort.active, cohort.next, cohort.week], [2, 1, 1]);
  assert.equal(report.activity[0].next, null);
  const funnel = report.events.find((r) => r.id === campaignId);
  assert.deepEqual(
    [funnel.games, funnel.participants, funnel.qualified, funnel.claimed],
    [3, 1, 1, 1],
  );
  await db.eventReceipt.create({
    data: {
      matchId: randomUUID(),
      campaignId,
      accountId: ids[0],
      opponent: ids[1],
      day: "2027-01-01",
    },
  });
  const expanded = (await summary()).events.find((r) => r.id === campaignId);
  assert.deepEqual(
    [
      expanded.games,
      expanded.participants,
      expanded.qualified,
      expanded.claimed,
    ],
    [4, 2, 1, 1],
  );
  assert.equal(report.completed, 2);
  assert.equal(report.released, 1);
  assert.deepEqual(report.releaseAlerts, []);
  const quotaSample = Array.from({length: 16}, (_, i) => ({
    environment:"test", accountId:ids[0], job:randomUUID(), version:901,
    action:i < 3 ? "release" : "settle", delta:i < 3 ? 0 : -1,
    createdAt:new Date(Date.now() - 60000 + i * 100),
  }));
  await db.quotaLedger.createMany({data:quotaSample});
  assert.deepEqual((await summary()).releaseAlerts, []);
  await db.quotaLedger.updateMany({
    where:{job:quotaSample[15].job}, data:{createdAt:new Date(Date.now()-3700000)},
  });
  const alerts = (await summary()).releaseAlerts;
  assert.deepEqual(alerts,[{version:901,total:15,released:3,job:quotaSample[2].job,last:quotaSample[2].createdAt.toISOString()}]);
  assert.equal((await (await get("ledger?q="+alerts[0].job)).json()).rows[0].action,"release");
  await db.quotaLedger.deleteMany({where:{accountId:ids[0],job:{in:quotaSample.map(r=>r.job)}}});
  assert.ok(report.firstOutcome <= report.at);
  assert.equal(report.ranked, 0);
  const rankedFixture = Array.from({ length: 3 }, (_, i) => ({
    ...state.history[0],
    mode: "排位赛",
    winner: [0, -1, 1][i],
    versions: [i === 2 ? 1 : 2, 1],
    at: Date.now() - i * 1000,
  }));
  await db.recordKV.update({
    where: { id: "state" },
    data: {
      data: { ...recovered, history: [...rankedFixture, ...recovered.history] },
    },
  });
  const rankedReport = await summary();
  assert.equal(rankedReport.ranked, 3);
  assert.equal(rankedReport.since, rankedFixture[2].at);
  assert.deepEqual(
    rankedReport.rows
      .filter((r) => r.id === "fixture")
      .map((r) => [r.version, r.wins, r.games]),
    [
      [2, 1, 2],
      [1, 0, 1],
    ],
  );
  await db.recordKV.update({
    where: { id: "state" },
    data: { data: recovered },
  });
  assert.equal(ledger.rows.length, 1);
  assert.equal(ledger.rows[0].delta, -1);
  assert.equal(ledger.rows[0].version, 1);
  const notifications = async (i = 1) =>
    (await messages("filter=personal", i)).rows.map((r) => r.content);
  const results = await notifications();
  assert.equal(
    results.filter((c) => c["zh-CN"].startsWith("生图完成")).length,
    1,
  );
  assert.equal(
    results.filter((c) => c["zh-CN"].startsWith("生图任务未完成")).length,
    1,
  );
  assert.ok(results.every((c) => c.en && c["zh-TW"]));
  assert.equal((await notifications(0)).length, 0);
  const refund = {
    accountId: ids[1],
    job: resumeJob,
    action: "refund" as const,
    version: 1,
    delta: 1,
  };
  await assert.rejects(
    db.$transaction(async (tx) => {
      await writeQuota(tx, "test", refund);
      throw Error("rollback fixture");
    }),
    /rollback fixture/,
  );
  assert.equal((await notifications()).length, results.length);
  await db.$transaction((tx) => writeQuota(tx, "test", refund));
  assert.equal(
    (await notifications()).filter((c) => c["zh-CN"].startsWith("已退回"))
      .length,
    1,
  );
  await db.$transaction((tx) =>
    writeQuota(tx, "test", {
      ...refund,
      action: "reserve",
      job: randomUUID(),
      delta: 0,
    }),
  );
  assert.equal((await notifications()).length, results.length + 1);
  assert.equal(
    (await (await get("ledger?q=" + job)).json()).rows[0].action,
    "release",
  );
  const queuedJob = randomUUID();
  Object.assign(recovered.imageAccounts[ids[1]], {
    job: queuedJob,
    checkpoint: { queued: true, lease: 0 },
  });
  await db.recordKV.update({
    where: { id: "state" },
    data: { data: recovered },
  });
  const queueState = await (await get("jobs")).json();
  assert.equal(queueState.waiting, 1);
  assert.equal(queueState.occupied, 0);
  const cancel = { ...release, job: queuedJob };
  assert.equal((await post("admin/jobs/reconcile", 0, cancel)).status, 409);
  assert.equal((await post("admin/jobs/cancel", 1, cancel)).status, 403);
  assert.deepEqual(
    (await Promise.all([0, 1].map(() => post("admin/jobs/cancel", 0, cancel))))
      .map((r) => r.status)
      .sort(),
    [200, 409],
  );
  assert.equal(
    await db.quotaLedger.count({
      where: { job: queuedJob, action: "release" },
    }),
    1,
  );
  assert.equal((await (await get("jobs")).json()).waiting, 0);
  process.env.CAMPAIGN_DUAL_REVIEW = "1";
  const plan = {
    durationHours: 12,
    claimHours: 4,
    goal: 6,
    theme: "sakura",
    id: reviewId,
    start: Date.now() + 7 * 86400000,
    budget: 25,
    rollout: 15,
    version: 0,
  };
  const review = async (
    i: number,
    action: string,
    version: number,
    extra = {},
  ) =>
    (
      await post("admin/campaigns", i, {
        id: reviewId,
        action,
        version,
        ...extra,
      })
    ).status;
  assert.equal((await post("admin/campaigns", 0, plan)).status, 403);
  assert.equal(await review(0, "save", 0, plan), 200);
  assert.equal(await review(0, "submit", 1), 200);
  assert.equal(await review(0, "approve", 2), 409);
  assert.equal(await review(1, "approve", 2), 403);
  await db.adminGrant.create({
    data: { accountId: ids[1], role: "root", environment: "test" },
  });
  const queue = await (await get("campaigns", 1)).json();
  assert.ok(
    queue.dual &&
      queue.drafts.some((d) => d.id === reviewId && d.status === "pending"),
  );
  assert.equal(await review(1, "approve", 2, { budget: 100 }), 400);
  async function checkReviewLayout(change = false) {
    for (const [locale, tab, approve] of [
      ["zh-CN", "活动", change ? "批准变更" : "批准并发布"],
      ["zh-TW", "活動", change ? "批准變更" : "批准並發佈"],
      ["en-US", "Events", change ? "Approve change" : "Approve and publish"],
    ]) {
      const screen = await browser.newPage({ locale });
      screen.setDefaultTimeout(5000);
      await screen
        .context()
        .addCookies([{ url: base, name: "brawl", value: tokens[1] }]);
      await screen.goto(base + "/admin");
      await screen.getByRole("button", { name: tab, exact: true }).click();
      const button = screen.getByRole("button", { name: approve, exact: true });
      await button.waitFor();
      await screen.locator(".calendar summary").click();
      await screen.locator(".calendar .days").waitFor();
      for (const width of [320, 390, 1440]) {
        await screen.setViewportSize({ width, height: 844 });
        await button.click({ trial: true });
        assert.ok(
          await screen.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
      }
      await screen.close();
    }
  }
  await checkReviewLayout();
  assert.equal(await review(0, "save", 2, { ...plan, version: 2 }), 409);
  assert.equal(await review(1, "reject", 2), 200);
  assert.equal(
    await review(0, "save", 3, { ...plan, budget: 26, version: 3 }),
    200,
  );
  assert.equal(await review(0, "submit", 4), 200);
  assert.equal(await review(1, "approve", 2), 409);
  assert.deepEqual(
    (
      await Promise.all([review(1, "approve", 5), review(1, "approve", 5)])
    ).sort(),
    [200, 409],
  );
  const approved = await db.campaign.findUniqueOrThrow({
    where: { id: reviewId },
    include: { revisions: true },
  });
  assert.equal(approved.budget, 26);
  assert.equal(approved.theme, "sakura");
  assert.equal(approved.goal, 6);
  assert.equal(+approved.ends - +approved.starts, 12 * 3600000);
  assert.equal(+approved.deadline - +approved.ends, 4 * 3600000);
  assert.equal(approved.rollout, 15);
  assert.equal(+approved.starts, plan.start);
  assert.equal(approved.revisions.length, 1);
  assert.equal(approved.revisions[0].actor, ids[1]);
  assert.equal(
    await db.adminAudit.count({
      where: { target: reviewId, action: "campaign.draft.approve" },
    }),
    1,
  );
  const change = async (version: number, fields: object) =>
    (await post("admin/campaigns", 0, { id: reviewId, version, ...fields }))
      .status;
  const pending = async () =>
    (
      await db.campaignChange.findUniqueOrThrow({
        where: { campaignId: reviewId },
      })
    ).id;
  const decide = async (id: string, action = "acceptChange", i = 1) =>
    (await post("admin/campaigns", i, { action, id })).status;
  const live = () => db.campaign.findUniqueOrThrow({ where: { id: reviewId } });
  assert.equal(await change(1, { budget: 40 }), 200);
  const request = await pending();
  await checkReviewLayout(true);
  assert.equal((await live()).budget, 26);
  assert.equal(await change(1, { budget: 80 }), 409);
  assert.equal(await decide(request, "acceptChange", 0), 409);
  assert.equal(
    (
      await post("admin/campaigns", 1, {
        id: request,
        action: "acceptChange",
        budget: 99,
      })
    ).status,
    400,
  );
  assert.deepEqual(
    (await Promise.all([decide(request), decide(request)])).sort(),
    [200, 409],
  );
  assert.equal((await live()).budget, 40);
  assert.equal(await change(2, { rollout: 90 }), 200);
  const stale = await pending();
  assert.equal(await change(2, { paused: true }), 200);
  assert.equal((await live()).paused, true);
  assert.equal(await decide(stale), 409);
  assert.equal(await change(3, { paused: false }), 200);
  assert.equal(await decide(await pending(), "rejectChange"), 200);
  assert.equal((await live()).paused, true);
  assert.equal(await change(3, { rollback: 1 }), 200);
  assert.equal(await decide(await pending(), "cancelChange", 0), 200);
  assert.equal(await change(3, { rollback: 1 }), 200);
  assert.equal(await decide(await pending()), 200);
  assert.equal((await live()).budget, 26);
  assert.equal((await live()).paused, false);
  assert.equal((await live()).version, 4);
  console.log("Admin checks and PostgreSQL recovery passed");
} finally {
  await browser.close();
  await app.close();
  await db.quotaLedger.deleteMany({ where: { accountId: { in: ids } } });
  await db.recordKV.deleteMany({ where: { id: { in: atlasKeys(resumeJob) } } });
  await db.rewardGrant.deleteMany({ where: { campaignId } });
  await db.eventReceipt.deleteMany({ where: { campaignId } });
  await db.campaignRevision.deleteMany({ where: { campaignId } });
  await db.campaign.deleteMany({ where: { id: campaignId } });
  await db.campaignChange.deleteMany({ where: { campaignId: reviewId } });
  await db.campaignRevision.deleteMany({ where: { campaignId: reviewId } });
  await db.campaign.deleteMany({ where: { id: reviewId } });
  await db.campaignDraft.deleteMany({ where: { id: reviewId } });
  await db.recordKV.deleteMany({ where: { id: { in: fights } } });
  if (inserted)
    await db.providerRevision.deleteMany({
      where: { environment: "test", version: { in: revisions } },
    });
  await db.ruleBatch.deleteMany({
    where: { actor: ids[0], environment: "test" },
  });
  await db.accessRule.deleteMany({
    where: {
      environment: "test",
      feature: "matches",
      reason: ids[0],
    },
  });
  await db.readState.deleteMany({ where: { accountId: { in: ids } } });
  await db.announcement.deleteMany({ where: { recipient: ids[1] } });
  if (inserted)
    await db.recordKV.deleteMany({ where: { id: { in: ["state", matchId] } } });
  await db.adminGrant.deleteMany({ where: { accountId: { in: ids } } });
  await db.battleDay.deleteMany({ where: { accountId: { in: ids } } });
  await db.account.deleteMany({ where: { id: { in: ids } } });
  await db.$disconnect();
}
