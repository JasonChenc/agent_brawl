import {
  verifyAdmin,
  productionProviders,
  productionCampaigns,
  productionFlags,
  productionNotices,
} from "./adminProof";
import { writeQuota } from "./quotaLedger";
import { scanHealth } from "./atlasHealth";
import type { FastifyInstance } from "fastify";
import type { PrismaClient } from "@prisma/client";
import { features, flagGroup, isGroup, explainRules } from "./accessRules";
function adminAccount(a) {
  return a && { ...a, username: /[:@]/.test(a.username) ? null : a.username };
}
export function adminApi(
  app: FastifyInstance,
  db: PrismaClient,
  environment: string,
  sessionHash: (cookie?: string) => string,
) {
  const jobsEnabled = () => environment === "test" ||
    (environment === "production" && process.env.ADMIN_ENABLED === "1" &&
      process.env.ADMIN_JOB_WRITES === "1");
  const grantsEnabled = () => environment === "test" ||
    (environment === "production" && process.env.ADMIN_GRANT_WRITES === "1");
  const compensationEnabled = () =>
    environment === "test" ||
    (environment === "production" &&
      process.env.ADMIN_COMPENSATION_WRITES === "1");
  app.post("/api/admin/compensation", async (req, reply) => {
    if (!compensationEnabled() || req.headers.authorization)
      return reply.code(403).send({});
    const actor = (
      await db.session.findFirst({
        where: {
          hash: sessionHash(req.headers.cookie),
          expiresAt: { gt: new Date() },
        },
        select: { accountId: true },
      })
    )?.accountId;
    const { accountId, ticket, reason, password } = (req.body as any) || {};
    if (
      !actor ||
      actor === accountId ||
      !(await db.adminGrant.findFirst({
        where: {
          accountId: actor,
          environment,
          role: "root",
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      }))
    )
      return reply.code(403).send({});
    if (
      typeof ticket !== "string" ||
      !/^[A-Za-z0-9_-]{1,64}$/.test(ticket) ||
      typeof reason !== "string" ||
      !reason.trim() ||
      reason.length > 160 ||
      typeof accountId !== "string" ||
      Object.hasOwn(Object.prototype, accountId) ||
      !(await db.account.findUnique({
        where: { id: accountId },
        select: { id: true },
      }))
    )
      return reply.code(400).send({});
    if (
      environment === "production" &&
      !(await verifyAdmin(db, actor, environment, req.id, password))
    )
      return reply.code(403).send({});
    const job = "compensation:" + ticket.toUpperCase();
    return db.$transaction(async (tx) => {
      const [row] = await tx.$queryRaw<
        { data: any }[]
      >`SELECT data FROM "RecordKV" WHERE id='state' FOR UPDATE`;
      if (
        await tx.quotaLedger.findFirst({
          where: { environment, accountId, job, action: "compensation" },
        })
      )
        return { duplicate: true };
      const state = row.data;
      const account = ((state.imageAccounts ??= {})[accountId] ??= { used: 0 });
      account.bonus = (account.bonus ?? 0) + 1;
      await tx.recordKV.update({
        where: { id: "state" },
        data: { data: state, revision: { increment: 1 } },
      });
      await writeQuota(tx, environment, {
        accountId,
        job,
        action: "compensation",
        version: 0,
        delta: 1,
      });
      await tx.adminAudit.create({
        data: {
          environment,
          actor,
          action: "quota.compensation",
          target: accountId,
          reason: job + " · " + reason,
          result: "ok",
          requestId: req.id,
        },
      });
      return { duplicate: false };
    });
  });
  app.get("/admin", (_, reply) => reply.redirect("/admin.html"));
  app.post("/api/admin/users/email", async (req, reply) => {
    reply.header("Cache-Control", "private, no-store");
    const hash = sessionHash(req.headers.cookie);
    const actor =
      hash && !req.headers.authorization
        ? (
            await db.session.findFirst({
              where: { hash, expiresAt: { gt: new Date() } },
              select: { accountId: true },
            })
          )?.accountId
        : undefined;
    const allowed =
      actor &&
      (await db.adminGrant.findFirst({
        where: {
          accountId: actor,
          environment,
          role: "root",
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      }));
    await db.adminAudit.create({
      data: {
        actor,
        environment,
        action: "users.email",
        result: allowed ? "allowed" : "denied",
        requestId: req.id,
      },
    });
    if (!allowed) return reply.code(403).send({});
    const email = (req.body as any)?.email;
    if (
      typeof email !== "string" ||
      email.length > 254 ||
      !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
    )
      return reply.code(400).send({});
    const row = await db.account.findUnique({
      where: { email: email.toLowerCase() },
      select: { id: true, nickname: true, username: true, providerName: true },
    });
    return { environment, rows: row ? [adminAccount(row)] : [] };
  });
  app.post("/api/admin/jobs/:operation", async (req, reply) => {
    const { operation } = req.params as { operation: string };
    if (!["capacity", "reconcile", "cancel"].includes(operation))
      return reply.code(404).send({});
    const { limit, version, queue = 0 } = (req.body as any) || {};
    const { accountId, job, reason } = (req.body as any) || {};
    if (!jobsEnabled() || req.headers.authorization)
      return reply.code(403).send({});
    if (
      (operation === "capacity"
        ? !Number.isSafeInteger(limit) ||
          limit < 0 ||
          limit > 32 ||
          !Number.isSafeInteger(queue) ||
          queue < 0 ||
          queue > 100 ||
          !Number.isSafeInteger(version) ||
          version < 0
        : typeof accountId !== "string" || typeof job !== "string" || !job) ||
      typeof reason !== "string" ||
      !reason.trim() ||
      reason.length > 160
    )
      return reply.code(400).send({});
    const session = await db.session.findFirst({
      where: {
        hash: sessionHash(req.headers.cookie),
        expiresAt: { gt: new Date() },
      },
      select: { accountId: true },
    });
    const actor = session?.accountId;
    if (
      !actor ||
      !(await db.adminGrant.findFirst({
        where: {
          environment,
          accountId: actor,
          role: { in: ["service", "root"] },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      }))
    )
      return reply.code(403).send({});
    if (environment === "production" &&
        !(await verifyAdmin(db, actor, environment, req.id, (req.body as any)?.password)))
      return reply.code(403).send({});
    const ok = await db.$transaction(async (tx) => {
      const row = await tx.recordKV.findUnique({ where: { id: "state" } });
      const state: any = row?.data;
      if (operation === "capacity") {
        if (!state || (state.imageCapacity?.version ?? 0) !== version)
          return false;
        const before = state.imageCapacity?.limit ?? 3;
        state.imageCapacity = { limit, queue, version: version + 1 };
        const updated = await tx.recordKV.updateMany({
          where: { id: "state", revision: row.revision },
          data: { data: state, revision: { increment: 1 } },
        });
        if (!updated.count) return false;
        await tx.adminAudit.create({
          data: {
            environment,
            actor,
            action: "job.capacity",
            target: before + " → " + limit + " / " + queue,
            reason,
            result: "ok",
            requestId: req.id,
          },
        });
        return true;
      }
      const account = state?.imageAccounts?.[accountId];
      if (
        !account ||
        account.job !== job ||
        !account.checkpoint ||
        (operation === "cancel"
          ? !account.checkpoint.queued
          : account.checkpoint.queued ||
            !(account.checkpoint.lease <= Date.now()))
      )
        return false;
      account.failed = account.draftId;
      account.job = null;
      delete account.checkpoint;
      const result = await tx.recordKV.updateMany({
        where: { id: "state", revision: row.revision },
        data: { data: state, revision: { increment: 1 } },
      });
      if (!result.count) return false;
      await writeQuota(tx, environment, {
        accountId,
        job,
        version: account.providerVersion ?? 0,
        action: "release",
        delta: 0,
      });
      await tx.adminAudit.create({
        data: {
          environment,
          actor,
          action: operation === "cancel" ? "job.cancel" : "job.release",
          target: job,
          reason,
          result: "ok",
          requestId: req.id,
        },
      });
      return true;
    });
    return ok ? { ok } : reply.code(409).send({});
  });
  app.post("/api/admin/grants", async (req, reply) => {
    const hash = sessionHash(req.headers.cookie);
    if (!hash || req.headers.authorization || !grantsEnabled())
      return reply.code(403).send({});
    const { id, role, grant, expires, reason } = (req.body as any) || {};
    let verified: string | undefined;
    if (environment === "production") {
      if (role === "tester") return reply.code(400).send({});
      const session = await db.session.findFirst({
        where: { hash, expiresAt: { gt: new Date() } },
        select: { accountId: true },
      });
      verified = session?.accountId;
      if (!verified || verified === id ||
          !(await db.adminGrant.findFirst({
            where: { environment, accountId: verified, role: "root", expiresAt: null },
          })) ||
          !(await verifyAdmin(db, verified, environment, req.id, (req.body as any)?.password)))
        return reply.code(403).send({});
    }
    const expiresAt = expires ? new Date(expires) : null;
    if (
      typeof id !== "string" ||
      !["root", "support", "service", "audit", "publisher", "editor", "tester"].includes(
        role,
      ) ||
      typeof grant !== "boolean" ||
      typeof reason !== "string" ||
      !reason.trim() ||
      reason.length > 160 ||
      (expiresAt && (!(expiresAt > new Date()) || role === "root"))
    )
      return reply.code(400).send({});
    return db.$transaction(
      async (tx) => {
        const actor = (
          await tx.session.findFirst({
            where: { hash, expiresAt: { gt: new Date() } },
            select: { accountId: true },
          })
        )?.accountId;
        if (
          !actor ||
          (verified && verified !== actor) ||
          actor === id ||
          !(await tx.adminGrant.findFirst({
            where: {
              accountId: actor,
              role: "root",
              environment,
              expiresAt: null,
            },
          }))
        )
          return reply.code(403).send({});
        const key = { environment, accountId: id, role };
        if (!(await tx.account.count({ where: { id } })))
          return reply.code(404).send({});
        if (grant) {
          if (await tx.adminGrant.count({ where: key }))
            return reply.code(409).send({});
          await tx.adminGrant.create({ data: { ...key, expiresAt } });
        } else {
          if (!(await tx.adminGrant.deleteMany({ where: key })).count)
            return reply.code(409).send({});
        }
        await tx.adminAudit.create({
          data: {
            actor,
            environment,
            action: (grant ? "grant." : "revoke.") + role,
            target: id,
            requestId: req.id,
            result: "ok",
            reason,
          },
        });
        return { ok: true };
      },
      { isolationLevel: "Serializable" },
    );
  });
  app.get<{
    Params: { view: string };
    Querystring: {
      q?: string;
      id?: string;
      page?: string;
      from?: string;
      until?: string;
      mode?: string;
      fighter?: string;
      outcome?: string;
      filter?: string;
      result?: string;
      anchor?: string;
    };
  }>("/api/admin/:view", async (req, reply) => {
    reply.header("Cache-Control", "private, no-store");
    const { view } = req.params,
      { q = "", id, page = "0", filter = "" } = req.query;
    if (
      ![
        "users",
        "identity",
        "detail",
        "audit",
        "notices",
        "flags",
        "providers",
        "campaigns",
        "rewards",
        "reports",
        "lab",
        "jobs",
        "ledger",
      ].includes(view) ||
      typeof q !== "string" ||
      q.length > 80 ||
      typeof filter !== "string" ||
      (filter && !({
        users:["named","unnamed"], jobs:["running","review","queued","failed","idle"],
        ledger:["reserve","release","settle","refund","campaign","compensation"],
        notices:["personal","public","withdrawn","scheduled","live","expired"],reports:["wins","games"]
      }[view]?.includes(filter))) ||
      typeof page !== "string" ||
      !/^\d{1,5}$/.test(page) ||
      ((view === "detail" || view === "rewards") &&
        (typeof id !== "string" || !/^[-\w]{1,64}$/.test(id)))
    )
      return reply.code(400).send({});
    const hash = sessionHash(req.headers.cookie);
    const actor =
      hash && !req.headers.authorization
        ? (
            await db.session.findFirst({
              where: { hash, expiresAt: { gt: new Date() } },
              select: { accountId: true },
            })
          )?.accountId
        : undefined;
    const required: Record<string, string> = {
      users: "support",
      detail: "support",
      audit: "audit",
      notices: "publisher",
      providers: "service",
      jobs: "service",
      ledger: "service",
      flags: "root",
      campaigns: "root",
      reports: "root",
      lab: "tester",
      rewards: "root",
    };
    const roles = actor
      ? await db.adminGrant.findMany({
          where: {
            accountId: actor,
            environment,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          select: { role: true, expiresAt: true },
          orderBy: { role: "asc" },
        })
      : [];
    const root = roles.find((r) => r.role === "root");
    const access = (v: string) =>
      root || roles.find((r) => r.role === required[v] || (v === "notices" && r.role === "editor"));
    const allowed =
      view === "lab" && environment !== "test"
        ? false
        : view === "identity"
          ? roles.find(
              (r) =>
                (Object.values(required).includes(r.role) || r.role === "editor") &&
                (environment === "test" || r.role !== "tester"),
            )
          : access(view);
    await db.adminAudit.create({
      data: {
        environment,
        actor,
        action: view,
        target: view === "detail" || view === "rewards" ? id : null,
        result: allowed ? "allowed" : "denied",
        requestId: req.id,
      },
    });
    if (!allowed) return reply.code(403).send({});
    if (view === "identity") {
      const views = Object.keys(required).filter(
        (v) =>
          (v !== "lab" || environment === "test") &&
          !["detail", "rewards"].includes(v) &&
          access(v),
      );
      const writes: Record<string, boolean> = {
        users: !!root,
        notices: process.env.NOTICES_ENABLED === "1",
        flags: process.env.FLAGS_ENABLED === "1",
        providers: process.env.PROVIDERS_ENABLED === "1",
        campaigns: process.env.CAMPAIGNS_ENABLED === "1",
        jobs: true,
      };
      const self = await db.account.findUnique({where:{id:actor},select:{username:true,nickname:true,providerName:true}});
      return {
        self: adminAccount(self),
        actor,
        environment,
        roles,
        views,
        serverTime: Date.now(),
        writable: views.filter(
          (v) =>
            writes[v] &&
            (environment === "test" ||
              (v === "jobs" && jobsEnabled()) ||
              (v === "providers" && productionProviders(environment)) ||
              (v === "campaigns" && productionCampaigns(environment)) ||
              (v === "users" && (compensationEnabled() || grantsEnabled())) ||
              (v === "notices" && productionNotices(environment)) ||
              (v === "flags" && productionFlags(environment))),
        ),
      };
    }
    if (view === "lab") return { environment, rows: [] };
    const paging = { take: 25, skip: Number(page) * 25 };
    if (view === "rewards") {
      if (
        !q.trim() ||
        !(await db.campaign.findFirst({ where: { id, environment } }))
      )
        return reply.code(404).send({});
      const where = { campaignId: id!, accountId: q.trim() };
      const [total, rows, grant] = await db.$transaction([
        db.eventReceipt.count({ where }),
        db.eventReceipt.findMany({
          where,
          select: { day: true, matchId: true },
          orderBy: [{ day: "desc" }, { matchId: "asc" }],
          ...paging,
        }),
        db.rewardGrant.findUnique({
          where: { campaignId_accountId: where },
          select: { createdAt: true },
        }),
      ]);
      return { total, rows, grant };
    }
    if (view === "ledger")
      return {
        environment,
        rows: await db.quotaLedger.findMany({
          where: {
            environment,
            ...(filter ? {action:filter} : {}),
            ...(q ? { OR: [{ job: q }, { accountId: q }] } : {}),
          },
          orderBy: [{ createdAt: "desc" }, { job: "desc" }],
          ...paging,
        }),
      };
    if (view === "jobs" || view === "reports") {
      const [snapshot] = await db.$queryRaw<
        Array<{
          revision: number;
          accounts: any;
          history: any[];
          capacity: { limit: number; version: number };
        }>
      >`
        SELECT revision, data->'imageAccounts' AS accounts,data->'imageCapacity' AS capacity,
          CASE WHEN ${view === "reports"} THEN data->'history' END AS history
        FROM "RecordKV" WHERE id='state'`;
      const s = {
        imageAccounts: snapshot?.accounts,
        history: snapshot?.history,
      };
      const jobs = Object.entries(s.imageAccounts ?? {})
        .map(([accountId, a]: [string, any]) => ({
          accountId,
          version: a.providerVersion,
          start: a.start,
          running: !!a.job && !a.checkpoint?.queued,
          queued: !!a.job && !!a.checkpoint?.queued,
          review:
            !!a.job &&
            !!a.checkpoint &&
            !a.checkpoint.queued &&
            a.checkpoint.lease <= Date.now(),
          job: a.job,
          failed: !!a.failed,
          used: a.used ?? 0,
          remaining: 10 + (a.bonus || 0) - (a.used ?? 0),
        }))
        .sort((a, b) => (b.start || 0) - (a.start || 0));
      if (view === "jobs") {
        const filtered = jobs.filter(
          (j) =>
            (!filter || (filter === "idle" ? !j.job && !j.failed : j[filter])) &&
            (!q || (q === "review" ? j.review : j.job?.includes(q) || j.accountId.includes(q))),
        );
        return {
          environment,
          writable: jobsEnabled(),
          capacity: snapshot?.capacity ?? { limit: 3, version: 0 },
          worker:
            process.env.ATLAS_PROCESS === "web"
              ? await scanHealth(db, environment)
              : null,
          waiting: jobs.filter((j) => j.queued).length,
          occupied: jobs.filter(
            (j) =>
              j.running &&
              (s.imageAccounts[j.accountId].checkpoint ||
                Date.now() - j.start < 1260000),
          ).length,
          rows: filtered.slice(paging.skip, paging.skip + 25),
        };
      }
      const at = Date.now();
      const events = await db.$queryRaw`
        SELECT c.*, p.participants, p.qualified, p.games, g.claimed
        FROM (SELECT id, starts, ends, deadline, paused, budget, grants,goal
              FROM "Campaign" WHERE environment=${environment}
              ORDER BY starts DESC,id LIMIT 25 OFFSET ${paging.skip}) c
        CROSS JOIN LATERAL (
          SELECT count(*)::int participants,
            (count(*) FILTER (WHERE n>=c.goal))::int qualified,
            coalesce(sum(n),0)::int games
          FROM (SELECT count(*) n FROM "EventReceipt" WHERE "campaignId"=c.id GROUP BY "accountId") entries
        ) p
        CROSS JOIN LATERAL (
          SELECT count(*)::int claimed FROM "RewardGrant" WHERE "campaignId"=c.id
        ) g ORDER BY c.starts DESC,c.id`;
      const releaseAlerts = await db.$queryRaw<Array<{
        version: number; total: number; released: number; job: string; last: Date;
      }>>`
        SELECT version, count(*)::int AS total,
          count(*) FILTER (WHERE action = 'release')::int AS released,
          (array_agg(job ORDER BY "createdAt" DESC, job DESC)
            FILTER (WHERE action = 'release'))[1] AS job,
          max("createdAt") FILTER (WHERE action = 'release') AS last
        FROM "QuotaLedger"
        WHERE environment = ${environment} AND action IN ('settle','release')
          AND "createdAt" BETWEEN (${new Date(at - 3600000)}::timestamptz AT TIME ZONE 'UTC') AND (${new Date(at)}::timestamptz AT TIME ZONE 'UTC')
        GROUP BY version
        HAVING count(*) FILTER (WHERE action = 'release') >= 3
          AND count(*) FILTER (WHERE action = 'release') * 5 >= count(*)
        ORDER BY last DESC, version DESC LIMIT 10`;
      const outcomes = await db.quotaLedger.groupBy({
        by: ["action"],
        where: {
          environment,
          action: { in: ["settle", "release"] },
          createdAt: { gte: new Date(at - 86400000), lte: new Date(at) },
        },
        _count: true,
        _min: { createdAt: true },
      });
      const released =
        outcomes.find((r) => r.action === "release")?._count ?? 0;
      const completed = outcomes.reduce((n, r) => n + r._count, 0);
      const today = new Date(at).toISOString().slice(0, 10);
      const activity = await db.$queryRaw`
        SELECT d.day, count(*)::int AS active,
          CASE WHEN d.day+1 < ${today}::date THEN count(n.day)::int END AS next,
          CASE WHEN d.day+7 < ${today}::date THEN count(w.day)::int END AS week
        FROM "BattleDay" d
        LEFT JOIN "BattleDay" n ON n.environment=d.environment AND n."accountId"=d."accountId" AND n.day=d.day+1
        LEFT JOIN "BattleDay" w ON w.environment=d.environment AND w."accountId"=d."accountId" AND w.day=d.day+7
        WHERE d.environment=${environment} AND d.day BETWEEN ${today}::date-13 AND ${today}::date
        GROUP BY d.day ORDER BY d.day DESC`;
      const firstBattle = await db.battleDay.findFirst({
        where: { environment },
        orderBy: { day: "asc" },
        select: { day: true },
      });
      const ranked = (s.history ?? []).filter((m) => m.mode === "排位赛");
      const stats = new Map<
        string,
        {
          name: string;
          id: string;
          version: number;
          games: number;
          wins: number;
        }
      >();
      for (const match of ranked) {
        match.ids.forEach((id, i) => {
          const version = match.versions?.[i] ?? 0,
            key = id + "@" + version;
          const row = stats.get(key) ?? {
            name: match.names[i],
            id,
            version,
            games: 0,
            wins: 0,
          };
          row.games++;
          if (match.winner === i) row.wins++;
          stats.set(key, row);
        });
      }
      return {
        environment,
        at,
        ranked: ranked.length,
        activity,
        firstBattle: firstBattle?.day ?? null,
        events,
        since: ranked.at(-1)?.at,
        review: jobs.filter((j) => j.review).length,
        completed,
        released,
        releaseAlerts,
        firstOutcome: completed
          ? Math.min(...outcomes.map((r) => +r._min.createdAt!))
          : null,
        revision: snapshot?.revision,
        active: jobs.filter((j) => j.running).length,
        failed: jobs.filter((j) => j.failed).length,
        rows: [...stats.values()]
          .filter(r=>!q || r.name.toLowerCase().includes(q.toLowerCase()) || r.id.includes(q))
          .sort(
            (a, b) =>
              (filter === "wins" ? b.wins / b.games - a.wins / a.games : 0) ||
              b.games - a.games ||
              a.id.localeCompare(b.id) ||
              b.version - a.version,
          )
          .slice(paging.skip, paging.skip + 25),
      };
    }
    if (view === "campaigns" && q) {
      if (!/^\d{13},\d{13}$/.test(q)) return reply.code(400).send({});
      const [from, to] = q.split(",").map(Number);
      if (to <= from || to - from > 32 * 86400000)
        return reply.code(400).send({});
      return {
        environment,
        rows: await db.campaign.findMany({
          where: {
            environment,
            starts: { lt: new Date(to) },
            deadline: { gt: new Date(from) },
          },
          select: {
            id: true,
            theme: true,
            starts: true,
            ends: true,
            deadline: true,
            paused: true,
          },
          orderBy: { starts: "asc" },
        }),
      };
    }
    if (view === "campaigns")
      return {
        environment,
        actor,
        dual: process.env.CAMPAIGN_DUAL_REVIEW === "1",
        drafts:
          (environment === "test" || productionCampaigns(environment)) &&
          process.env.CAMPAIGNS_ENABLED === "1"
            ? await db.campaignDraft.findMany({
                where: {
                  environment,
                  OR: [
                    { status: "pending" },
                    { owner: actor, status: "draft" },
                  ],
                },
                orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
                ...paging,
              })
            : [],
        enabled:
          (environment === "test" || productionCampaigns(environment)) &&
          process.env.CAMPAIGNS_ENABLED === "1",
        rows: await db.campaign.findMany({
          include: {
            change: true,
            revisions: { orderBy: { version: "desc" }, take: 25 },
          },
          where: { environment },
          orderBy: { starts: "desc" },
          ...paging,
        }),
      };
    if (view === "providers")
      return {
        usage: await db.$queryRaw`
          SELECT COALESCE((a->>'providerVersion')::int, 0) AS version,
            count(*) FILTER (WHERE NOT queued)::int AS running,
            count(*) FILTER (WHERE queued)::int AS queued
          FROM "RecordKV" s, jsonb_each(s.data->'imageAccounts') AS jobs(k,a),
            LATERAL (SELECT COALESCE(a#>>'{checkpoint,queued}', 'false') = 'true' AS queued) flags
          WHERE s.id='state' AND a->>'job' IS NOT NULL
          GROUP BY 1 ORDER BY 1 DESC`,
        environment,
        latest:
          (
            await db.providerRevision.findFirst({
              where: { environment },
              orderBy: { version: "desc" },
              select: { version: true },
            })
          )?.version ?? 0,
        writable: environment === "test" || productionProviders(environment),
        enabled: process.env.PROVIDERS_ENABLED === "1",
        rows:
          process.env.PROVIDERS_ENABLED === "1"
            ? await db.providerRevision.findMany({
                where: { environment },
                select: {
                  base: true,
                  keyVersion: true,
                  revokedAt: true,
                  model: true,
                  enabled: true,
                  version: true,
                  createdAt: true,
                },
                orderBy: { version: "desc" },
                ...paging,
              })
            : [],
      };
    if (view === "flags") {
      const enabled = process.env.FLAGS_ENABLED === "1";
      const subject = q || "*";
      const user =
        subject === "*" || isGroup(subject)
          ? ""
          : subject.replace(/^@lock:/, "");
      if (
        user &&
        !(await db.account.findUnique({
          where: { id: user },
          select: { id: true },
        }))
      )
        return reply.code(404).send({});
      const group = user ? flagGroup(user) : null;
      const rules = enabled
        ? await db.accessRule.findMany({
            where: {
              environment,
              subject: {
                in: group ? ["*", group, user, "@lock:" + user] : [subject],
              },
            },
            orderBy: { feature: "asc" },
          })
        : [];
      return {
        environment,
        features,
        writable:
          enabled && (environment === "test" || productionFlags(environment)),
        enabled,
        group,
        user,
        effective: user ? explainRules(rules, user) : null,
        rows: rules.filter((r) => r.subject === subject),
      };
    }
    if (view === "notices") {
      const now = new Date();
      const canPublish = roles.some(r => ["root", "publisher"].includes(r.role));
      const rows = canPublish &&
        process.env.NOTICES_ENABLED === "1"
          ? await db.announcement.findMany({
              where: { environment,
                ...(filter === "scheduled" ? {withdrawn:false,starts:{gt:now}} :
                    filter === "live" ? {withdrawn:false,starts:{lte:now},ends:{gt:now}} :
                    filter === "expired" ? {withdrawn:false,ends:{lte:now}} :
                    filter === "withdrawn" ? {withdrawn:true} :
                    filter === "public" ? {recipient:null} :
                    filter === "personal" ? {recipient:{not:null}} : {}),
                ...(q ? {OR:[{recipient:q},{id:q},{batchId:q}]} : {}),
              },
              orderBy: [{ createdAt: "desc" }, { id: "desc" }],
              ...paging,
              include: { _count: { select: { reads: true } } },
            })
          : [];
      const batchIds = [
        ...new Set(
          rows.flatMap((r) => (r.batchId && r.recipient ? [r.batchId] : [])),
        ),
      ];
      const batches = batchIds.length
        ? await db.$queryRaw`
        SELECT d.id, cardinality(d.recipients) AS target, d.sent,
          count(DISTINCT e."accountId") FILTER (WHERE e.kind='shown')::int AS shown,
          count(DISTINCT e."accountId") FILTER (WHERE e.kind='opened')::int AS opened,
          count(DISTINCT e."accountId") FILTER (WHERE e.kind='clicked')::int AS clicked,
          count(DISTINCT r."accountId")::int AS reads
        FROM "NoticeDraft" d
        JOIN "Announcement" a ON a."batchId"=d.id AND a.environment=d.environment
        LEFT JOIN "NoticeEvent" e ON e."noticeId"=a.id
        LEFT JOIN "ReadState" r ON r."noticeId"=a.id
        WHERE d.environment=${environment} AND d.id=ANY(${batchIds}::text[])
        GROUP BY d.id ORDER BY d."updatedAt" DESC,d.id`
        : [];
      const counts = rows.length
        ? await db.noticeEvent.groupBy({
            by: ["noticeId", "kind"],
            where: { noticeId: { in: rows.map((r) => r.id) } },
            _count: true,
          })
        : [];
      return {
        canPublish,
        publishers: !canPublish && process.env.NOTICES_ENABLED === "1"
          ? await db.adminGrant.findMany({
              where: {environment, role: {in:["root","publisher"]},
                OR: [{expiresAt:null},{expiresAt:{gt:new Date()}}]},
              distinct:["accountId"],
              select:{accountId:true,account:{select:{nickname:true}}},
            }) : [],
        drafts:
          process.env.NOTICES_ENABLED === "1"
            ? await db.noticeDraft.findMany({
                where: { environment, owner: actor, closed: false, ...(!canPublish && {sent:0}) },
                orderBy: { updatedAt: "desc" },
                ...paging,
              })
            : [],
        batches,
        population: await db.account.count(),
        environment,
        writable: environment === "test" || productionNotices(environment),
        enabled: process.env.NOTICES_ENABLED === "1",
        rows: rows.map((r) => ({
          ...r,
          status: r.withdrawn ? "withdrawn" : r.ends <= now ? "expired" : r.starts > now ? "scheduled" : "live",
          metrics: Object.fromEntries(
            counts
              .filter((c) => c.noticeId === r.id)
              .map((c) => [c.kind, c._count]),
          ),
        })),
      };
    }
    if (view === "audit") {
      const { result = "", anchor = "" } = req.query;
      if (
        !["", "ok", "denied", "allowed"].includes(result) ||
        typeof anchor !== "string" ||
        anchor.length > 64
      )
        return reply.code(400).send({});
      const first = anchor
        ? await db.adminAudit.findFirst({
            where: { environment, id: anchor },
            select: { createdAt: true, id: true },
          })
        : null;
      if (anchor && !first) return reply.code(400).send({});
      const rows = await db.adminAudit.findMany({
        where: {
          environment,
          result: result || undefined,
          AND: [
            ...(first
              ? [
                  {
                    OR: [
                      { createdAt: { lt: first.createdAt } },
                      { createdAt: first.createdAt, id: { lte: first.id } },
                    ],
                  },
                ]
              : []),
            ...(q
              ? [
                  {
                    OR: [
                      { id: q },
                      { actor: q },
                      { target: q },
                      { target: "@lock:" + q },
                      { requestId: q },
                      { action: q },
                    ],
                  },
                ]
              : []),
          ],
        },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        skip: paging.skip,
        take: 26,
      });
      return {
        environment,
        rows: rows.slice(0, 25),
        more: rows.length > 25,
        anchor: anchor || rows[0]?.id,
      };
    }
    const select = { id: true, nickname: true, username: true, providerName: true };
    if (view === "users") {
      const rows = q || filter
          ? await db.$queryRaw<any[]>`
          SELECT a.id, a.nickname, a.username, a."providerName" FROM "Account" a
          WHERE (${filter} = '' OR (${filter} = 'named') = (coalesce(a.nickname,'') <> ''))
          AND (${q} = '' OR a.id = ${q} OR a.username = ${q}
             OR (strpos(a.username,':')=0 AND strpos(a.username,'@')=0 AND strpos(lower(a.username),lower(${q}))>0)
             OR strpos(lower(a.nickname),lower(${q})) > 0
             OR a.id IN (
               SELECT f->>'owner' FROM "RecordKV" r
               CROSS JOIN LATERAL jsonb_array_elements(r.data->'fighters') f
               WHERE r.id='state' AND strpos(lower(f->'versions'->-1->>'name'),lower(${q})) > 0
             ))
          ORDER BY a.id LIMIT 25 OFFSET ${paging.skip}
        `
          : await db.account.findMany({
              select,
              orderBy: { id: "asc" },
              ...paging,
            });
      return { environment, rows: rows.map(adminAccount) };
    }
    const account = await db.account.findUnique({ where: { id }, select });
    if (!account) return reply.code(404).send({});
    const state: any = (
      await db.recordKV.findUnique({
        where: { id: "state" },
        select: { data: true },
      })
    )?.data;
    const fighters = (state?.fighters ?? [])
      .filter((f) => f.owner === id)
      .map(({ id, elo, versions }) => ({ id, elo, versions }));
    const ids = new Set(fighters.map((f) => f.id));
    const {from="",until="",mode="",fighter="",outcome=""}=req.query;
    if (![from,until].every(v=>typeof v==="string" && (!v || /^\d{1,15}$/.test(v))) ||
        (from && until && Number(from)>=Number(until)) ||
        typeof mode!=="string" || mode.length>80 ||
        typeof fighter!=="string" || fighter.length>80 ||
        !["","win","loss","draw"].includes(outcome)) return reply.code(400).send({});
    const modes=new Set<string>();
    const history=(state?.history ?? []).flatMap(m=>{
      if(!Array.isArray(m.ids) || m.ids.length!==2) return [];
      const side=m.ids.findIndex(fid=>ids.has(fid) && (!fighter || fid===fighter));
      if(side<0) return [];
      const opponent=1-side;
      if(m.mode) modes.add(m.mode);
      const result=m.winner===-1?"draw":m.winner===side?"win":m.winner===opponent?"loss":"";
      if((from && !(m.at>=Number(from))) || (until && !(m.at<Number(until))) ||
         (mode && m.mode!==mode) || (outcome && outcome!==result) ||
         (q && m.ids[opponent]!==q && !String(m.names?.[opponent]??"").toLowerCase().includes(q.toLowerCase()))) return [];
      return [{id:m.id,names:m.names,versions:m.versions,at:m.at,map:m.map,mode:m.mode,side,result}];
    }).sort((a,b)=>b.at-a.at);
    const matches=history.slice(paging.skip,paging.skip+25);
    const grants =
      allowed.role === "root"
        ? await db.adminGrant.findMany({
            where: { environment, accountId: id },
            select: { role: true, expiresAt: true },
          })
        : undefined;
    const image = state?.imageAccounts?.[id];
    const now = new Date();
    const restrictions =
      process.env.FLAGS_ENABLED === "1"
        ? await db.accessRule.findMany({
            where: {
              environment,
              subject: { in: [id, "@lock:" + id] },
              decision: "deny",
              OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
            },
            select: { feature: true, expiresAt: true },
          })
        : [];
    const rewards =
      await db.$queryRaw`SELECT g."campaignId",g."createdAt" FROM "RewardGrant" g JOIN "Campaign" c ON c.id=g."campaignId" WHERE g."accountId"=${id} AND c.environment=${environment} ORDER BY g."createdAt" DESC LIMIT 10`;
    return {
      environment,
      account: adminAccount(account),
      quota: {
        used: image?.used ?? 0,
        bonus: image?.bonus ?? 0,
        remaining: 10 + (image?.bonus ?? 0) - (image?.used ?? 0),
      },
      rewards,
      restrictions,
      fighters,
      matches,
      matchCount:history.length,
      modes:[...modes],
      grants,
      canCompensate: !!grants && actor !== id && compensationEnabled(),
      canGrant: !!grants && actor !== id && grantsEnabled(),
    };
  });
}
