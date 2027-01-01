import { verifyAdmin, productionNotices } from "./adminProof";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { createHash } from "node:crypto";
import { ranks, thresholds } from "./career";
import { flagGroup, isGroup } from "./accessRules";
import type { Prisma } from "@prisma/client";

async function members(
  tx: Prisma.TransactionClient,
  environment: string,
  audience: string,
) {
  const period = /^@registered:(\d{1,13}):(\d{1,13})$/.exec(audience);
  if (period) {
    const from = new Date(Number(period[1])),
      until = new Date(Number(period[2]));
    if (!(from < until)) return [];
    return (
      await tx.account.findMany({
        where: { registeredAt: { gte: from, lt: until } },
        select: { id: true },
        orderBy: { id: "asc" },
        take: 1001,
      })
    ).map((r) => r.id);
  }
  if (audience.startsWith("@rank:")) {
    const i = ranks.indexOf(audience.slice(6));
    if (i < 0) return [];
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT DISTINCT a.id FROM "RecordKV" r
      CROSS JOIN LATERAL jsonb_array_elements(r.data->'fighters') f
      JOIN "Account" a ON a.id=f->>'owner'
      WHERE r.id='state' AND jsonb_typeof(f->'elo')='number'
        AND f->'elo' >= to_jsonb(${thresholds[i - 1] ?? Number.MIN_SAFE_INTEGER}::bigint)
        AND f->'elo' < to_jsonb(${thresholds[i] ?? Number.MAX_SAFE_INTEGER}::bigint)
      ORDER BY a.id LIMIT 1001`;
    return rows.map((r) => r.id);
  }
  if (isGroup(audience)) {
    const result: string[] = [];
    let cursor: string | undefined;
    while (result.length <= 1000) {
      const rows: { id: string }[] = await tx.account.findMany({
        where: cursor ? { id: { gt: cursor } } : {},
        select: { id: true },
        orderBy: { id: "asc" },
        take: 1000,
      });
      for (const { id } of rows)
        if (flagGroup(id) === audience) result.push(id);
      if (rows.length < 1000) break;
      cursor = rows[rows.length - 1].id;
    }
    return result;
  }
  const campaignId = audience.slice(10);
  if (
    !audience.startsWith("@campaign:") ||
    !campaignId ||
    audience.length > 100 ||
    !(await tx.campaign.findFirst({
      where: { id: campaignId, environment },
      select: { id: true },
    }))
  )
    return [];
  const rows = await tx.eventReceipt.groupBy({
    by: ["accountId"],
    where: { campaignId },
    orderBy: { accountId: "asc" },
    take: 1001,
  });
  if (rows.length > 1000) return rows.map((r) => r.accountId);
  return (
    await tx.account.findMany({
      where: { id: { in: rows.map((r) => r.accountId) } },
      select: { id: true },
      orderBy: { id: "asc" },
    })
  ).map((r) => r.id);
}
import type { PrismaClient } from "@prisma/client";
function validTranslation(value: unknown, limit: number, singleLine = false) {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    Object.keys(value).length !== 3
  )
    return false;
  const fields = value as Record<string, string>;
  const tokens = (s: string) =>
    JSON.stringify((s.match(/\{\w+\}/g) || []).sort());
  return ["zh-CN", "zh-TW", "en"].every((k) => {
    const text = fields[k];
    return (
      typeof text === "string" &&
      !!text.trim() &&
      text.length <= limit &&
      (!singleLine || !/[\r\n]/.test(text)) &&
      tokens(text) === tokens(fields["zh-CN"])
    );
  });
}
export function notices(
  app: FastifyInstance,
  db: PrismaClient,
  environment: string,
  hash: (cookie?: string) => string,
) {
  async function user(req: FastifyRequest) {
    if (req.headers.authorization) return;
    return await db.session.findFirst({
      where: {
        hash: hash(req.headers.cookie),
        expiresAt: { gt: new Date() },
      },
      select: { accountId: true, account: { select: { registeredAt: true } } },
    });
  }
  function visible(
    viewer: Awaited<ReturnType<typeof user>>,
    through = new Date(),
  ) {
    const now = new Date();
    return {
      environment,
      withdrawn: false,
      starts: { lte: through },
      createdAt: { lte: through },
      ends: { gt: now },
      OR: [
        { recipient: null, registeredBefore: null },
        ...(viewer?.account.registeredAt
          ? [
              {
                recipient: null,
                registeredBefore: { gt: viewer.account.registeredAt },
              },
            ]
          : []),
        ...(viewer ? [{ recipient: viewer.accountId }] : []),
      ],
    };
  }
  app.get<{ Querystring: { page?: string; filter?: string } }>(
    "/api/v1/notices",
    async (req, res) => {
      res.header("Cache-Control", "private, no-store");
      const viewer = await user(req);
      const accountId = viewer?.accountId;
      const { page = "0", filter = "all" } = req.query;
      if (
        typeof page !== "string" ||
        !/^\d{1,5}$/.test(page) ||
        !["all", "unread", "public", "personal", "archive"].includes(filter)
      )
        return res.code(400).send({});
      const through = new Date();
      const base = visible(viewer, through);
      const unreadWhere = {
        ...base,
        reads: { none: { accountId: accountId || "" } },
      };
      if ((req.query as any).summary === "ids") {
        const fresh = await db.announcement.findMany({
          where: unreadWhere, select: { id: true },
          orderBy: [{ starts: "desc" }, { id: "desc" }], take: 100,
        });
        return { signed: !!viewer, ids: fresh.map(r => r.id) };
      }
      const [unread, rows, urgent] = await db.$transaction(
        [
          db.announcement.count({ where: unreadWhere }),
          db.announcement.findMany({
            where: {
              ...base,
              ...(filter === "personal"
                ? { recipient: accountId || "__guest__" }
                : filter === "public"
                  ? { recipient: null }
                  : {}),
              ...(accountId
                ? {
                    reads:
                      filter === "archive"
                        ? { some: { accountId, archived: true } }
                        : filter === "unread"
                          ? { none: { accountId } }
                          : { none: { accountId, archived: true } },
                  }
                : filter === "archive"
                  ? { id: { in: [] } }
                  : {}),
            },
            select: {
              id: true,
              destination: true,
              title: true,
              content: true,
              pinned: true,
              priority: true,
              starts: true,
              recipient: true,
              reads: {
                where: { accountId: accountId || "" },
                select: { archived: true },
              },
            },
            orderBy: [
              { pinned: "desc" },
              { priority: "desc" },
              { starts: "desc" },
              { id: "desc" },
            ],
            skip: Number(page) * 50,
            take: 51,
          }),
          db.announcement.findFirst({
            where: { ...base, recipient: null, priority: 2 },
            orderBy: [{ pinned: "desc" }, { starts: "desc" }, { id: "desc" }],
            select: {
              id: true,
              destination: true,
              title: true,
              content: true,
              ends: true,
              reads: {
                where: { accountId: accountId || "" },
                select: { archived: true },
              },
            },
          }),
        ],
        { isolationLevel: "RepeatableRead" },
      );
      return {
        signed: !!accountId,
        urgent: urgent
          ? {
              id: urgent.id,
              destination: urgent.destination,
              title: urgent.title,
              content: urgent.content,
              ends: urgent.ends,
              prompt: !!accountId && !urgent.reads.length,
            }
          : null,
        through,
        unread,
        more: rows.length > 50,
        rows: rows
          .slice(0, 50)
          .map(
            ({
              id,
              destination,
              title,
              content,
              starts,
              recipient,
              reads,
              pinned,
              priority,
            }) => ({
              pinned,
              priority,
              id,
              destination,
              title,
              content,
              starts,
              personal: !!recipient,
              read: !!reads.length,
            }),
          ),
      };
    },
  );
  app.post("/api/v1/notices/events", async (req, res) => {
    const viewer = await user(req);
    if (!viewer) return res.code(403).send({});
    const { ids, kind } = (req.body as any) ?? {};
    if (
      !["shown", "opened", "clicked"].includes(kind) ||
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 50 ||
      ids.some((id) => typeof id !== "string" || id.length > 128)
    )
      return res.code(400).send({});
    await db.$transaction(async (tx) => {
      const rows = await tx.announcement.findMany({
        where: {
          ...visible(viewer),
          id: { in: ids },
          ...(kind === "clicked" ? { destination: { not: null } } : {}),
        },
        select: { id: true },
      });
      if (rows.length)
        await tx.noticeEvent.createMany({
          data: rows.map(({ id }) => ({
            noticeId: id,
            accountId: viewer.accountId,
            kind,
          })),
          skipDuplicates: true,
        });
    });
    return { ok: true };
  });
  app.post("/api/v1/notices/prompt", async (req, res) => {
    const viewer = await user(req);
    const accountId = viewer?.accountId;
    if (!accountId) return res.code(403).send({});
    const id = (req.body as any)?.id;
    if (typeof id !== "string") return res.code(400).send({});
    const shown = await db.$transaction(async (tx) => {
      const row = await tx.announcement.findFirst({
        where: {
          ...visible(viewer),
          id,
          recipient: null,
          priority: 2,
          reads: { none: { accountId } },
        },
        select: { id: true },
      });
      if (!row) return false;
      return !!(
        await tx.noticePrompt.createMany({
          data: [{ accountId, noticeId: id }],
          skipDuplicates: true,
        })
      ).count;
    });
    return { shown };
  });
  app.post("/api/v1/notices/read", async (req, res) => {
    const viewer = await user(req);
    const accountId = viewer?.accountId;
    if (!accountId) return res.code(403).send({});
    const { ids, archive, through, restore } = (req.body as any) || {};
    if (through !== undefined) {
      const at = new Date(through);
      if (typeof through !== "string" || !(+at > 0 && +at <= Date.now()))
        return res.code(400).send({});
      return db.$transaction(async (tx) => {
        const notices = await tx.announcement.findMany({
          where: { ...visible(viewer, at), reads: { none: { accountId } } },
          select: { id: true },
        });
        for (let i = 0; i < notices.length; i += 500)
          await tx.readState.createMany({
            data: notices
              .slice(i, i + 500)
              .map((n) => ({ noticeId: n.id, accountId })),
            skipDuplicates: true,
          });
        return { ok: true };
      });
    }
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 50 ||
      ids.some((v) => typeof v !== "string") ||
      typeof archive !== "boolean"
    )
      return res.code(400).send({});
    return db.$transaction(async (tx) => {
      const valid = await tx.announcement.findMany({
        where: { ...visible(viewer), id: { in: ids } },
        select: { id: true },
      });
      await tx.readState.createMany({
        data: valid.map(({ id }) => ({
          noticeId: id,
          accountId,
          archived: archive,
        })),
        skipDuplicates: true,
      });
      if (archive || restore === true)
        await tx.readState.updateMany({
          where: { accountId, noticeId: { in: valid.map((v) => v.id) } },
          data: { archived: archive },
        });
      return { ok: true };
    });
  });
  app.post("/api/admin/notices", async (req, res) => {
    const actor = (await user(req))?.accountId;
    if (
      !actor ||
      process.env.ADMIN_ENABLED !== "1" ||
      (environment !== "test" && !productionNotices(environment)) ||
      !(await db.adminGrant.findFirst({
        where: {
          accountId: actor,
          environment,
          role: { in: ["save","self","handoff"].includes((req.body as any)?.action)
            ? ["root","publisher","editor"] : ["root","publisher"] },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      }))
    )
      return res.code(403).send({});
    if (
      environment === "production" &&
      !["batchPreview", "deliveryPreview", "save", "self"].includes((req.body as any)?.action)
    ) {
      const password = (req.body as any)?.password;
      if (!(await verifyAdmin(db, actor, environment, req.id, password)))
        return res.code(403).send({});
      delete (req.body as any).password;
    }
    const {
      action,
      id,
      recipient,
      title,
      content,
      starts,
      ends,
      version,
      recipients,
      audience = null,
      existingOnly = false,
      destination = null,
      pinned = false,
      priority = 0,
    } = (req.body as any) || {};
    if (
      typeof existingOnly !== "boolean" ||
      (existingOnly &&
        !(
          (action === "publish" && recipient === null) ||
          (action === "save" &&
            !audience &&
            Array.isArray(recipients) &&
            !recipients.length)
        )) ||
      (destination !== null && destination !== "patches") ||
      typeof pinned !== "boolean" ||
      !Number.isInteger(priority) ||
      priority < 0 ||
      priority > 2 ||
      typeof id !== "string" ||
      !/^[-a-f0-9]{36}$/.test(id) ||
      ![
        "publish",
        "withdraw",
        "handoff",
        "save",
        "self",
        "deliver",
        "deliveryPreview",
        "stop",
        "revise",
        "batchPreview",
        "batchRevise",
      ].includes(action)
    )
      return res.code(400).send({});
    if (
      audience !== null &&
      (typeof audience !== "string" || !audience || action !== "save")
    )
      return res.code(400).send({});
    if (action === "handoff") {
      const publisher = (req.body as any).publisher;
      if (typeof publisher !== "string" || !publisher || publisher === actor ||
          !Number.isSafeInteger(version) || version < 1) return res.code(400).send({});
      try {
        await db.$transaction(async tx => {
          const active = {environment, OR:[{expiresAt:null},{expiresAt:{gt:new Date()}}]};
          await tx.adminGrant.findFirstOrThrow({where:{...active, accountId:publisher, role:{in:["root","publisher"]}}});
          await tx.adminGrant.findFirstOrThrow({where:{...active, accountId:actor, role:{in:["root","publisher","editor"]}}});
          await tx.noticeDraft.update({
            where:{id,environment,owner:actor,version,closed:false,sent:0,ends:{gt:new Date()}},
            data:{owner:publisher,version:{increment:1}},
          });
          await tx.adminAudit.create({data:{actor,environment,action,target:id,reason:publisher,result:"ok",requestId:req.id}});
        }, {isolationLevel:"Serializable"});
        return {ok:true};
      } catch {
        return res.code(409).send({});
      }
    }
    const audit = db.adminAudit.create({
      data: {
        actor,
        environment,
        action,
        target: id,
        result: "ok",
        requestId: req.id,
      },
    });
    if (action === "withdraw") {
      try {
        await db.$transaction([
          db.announcement.update({
            where: { environment, id, withdrawn: false },
            data: { withdrawn: true },
          }),
          audit,
        ]);
      } catch {
        return res.code(409).send({});
      }
      return { ok: true };
    }
    if (
      action === "deliver" ||
      action === "deliveryPreview" ||
      action === "stop"
    ) {
      if (!Number.isSafeInteger(version) || version < 1)
        return res.code(400).send({});
      try {
        return await db.$transaction(async (tx) => {
          const where = {
            id,
            environment,
            owner: actor,
            version,
            closed: false,
          };
          const draft = await tx.noticeDraft.findFirstOrThrow({ where });
          if (action !== "stop" && draft.audience && !draft.sent) {
            const ids = await members(tx, environment, draft.audience);
            if (!ids.length || ids.length > 1000)
              throw Error("invalid audience");
            const snapshot = createHash("sha256")
              .update(JSON.stringify([id, version, ids]))
              .digest("hex");
            if (action === "deliveryPreview")
              return {
                snapshot,
                count: ids.length,
                sample: ids.slice(0, 3).map((x) => "••••" + x.slice(-4)),
              };
            if (
              (req.body as any).snapshot !== snapshot ||
              draft.starts > new Date()
            )
              throw Error("preview again");
            draft.recipients = ids;
          } else if (
            action === "deliveryPreview" ||
            (draft.audience && !draft.recipients.length && action === "deliver")
          )
            throw Error("invalid preview");
          const targets = draft.recipients.length
            ? draft.recipients.slice(draft.sent, draft.sent + 50)
            : [null];
          const send = action === "deliver";
          if (send && draft.ends <= new Date()) throw Error("expired");
          const sent = draft.sent + (send ? targets.length : 0);
          const closed = !send || sent >= draft.recipients.length;
          const changed = await tx.noticeDraft.updateMany({
            where,
            data: {
              sent,
              closed,
              recipients: draft.recipients,
              version: { increment: 1 },
            },
          });
          if (!changed.count) throw Error("stale");
          if (send)
            await tx.announcement.createMany({
              data: targets.map((recipient) => ({
                environment,
                recipient,
                batchId: id,
                registeredBefore: draft.existingOnly ? draft.starts : null,
                starts: draft.starts,
                ends: draft.ends,
                destination: draft.destination,
                title: draft.title ?? undefined,
                content: draft.content as any,
                pinned: draft.pinned,
                priority: draft.priority,
              })),
            });
          await tx.adminAudit.create({
            data: {
              actor,
              environment,
              action,
              target: id,
              result: "ok",
              requestId: req.id,
              reason: String(sent),
            },
          });
          return { sent, closed };
        });
      } catch {
        return res.code(409).send({});
      }
    }
    const batch = action === "batchPreview" || action === "batchRevise";
    const revision =
      action === "revise" || batch
        ? await db.announcement.findFirst({
            where: { id, environment, withdrawn: false },
          })
        : null;
    if (action === "revise" || batch) {
      if (!revision) return res.code(409).send({});
      if (
        Object.keys(req.body as object).some(
          (k) =>
            ![
              "action",
              "id",
              "title",
              "content",
              ...(batch ? ["snapshot"] : []),
            ].includes(k),
        )
      )
        return res.code(400).send({});
    }
    const start = revision?.starts ?? new Date(starts),
      end = revision?.ends ?? new Date(ends);
    if (
      !(start < end && end > new Date()) ||
      !validTranslation(title, 80, true) ||
      !validTranslation(content, 2000) ||
      !(
        action === "revise" ||
        batch ||
        action === "save" ||
        action === "self" ||
        recipient === null ||
        (typeof recipient === "string" &&
          !!(await db.account.findUnique({
            where: { id: recipient },
            select: { id: true },
          })))
      )
    )
      return res.code(400).send({});
    if (revision) {
      try {
        return await db.$transaction(async (tx) => {
          const now = new Date();
          if (batch) {
            const batchId = revision.batchId;
            if (!batchId || !revision.recipient) throw Error("not targeted");
            const draft = await tx.noticeDraft.findFirstOrThrow({
              where: { id: batchId, environment },
            });
            const where = {
              environment,
              batchId,
              withdrawn: false,
              ends: { gt: now },
              recipient: { not: null },
            };
            const rows = await tx.announcement.findMany({
              where,
              select: {
                id: true,
                recipient: true,
                revision: true,
                destination: true,
                pinned: true,
                priority: true,
                starts: true,
                ends: true,
              },
              orderBy: { id: "asc" },
            });
            if (!rows.some((r) => r.id === id)) throw Error("stale");
            const remaining = draft.closed
              ? 0
              : draft.recipients.length - draft.sent;
            const snapshot = createHash("sha256")
              .update(JSON.stringify([draft.version, rows, title, content]))
              .digest("hex");
            if (action === "batchPreview")
              return { snapshot, count: rows.length, remaining };
            if (snapshot !== (req.body as any).snapshot) throw Error("stale");
            await tx.noticeDraft.update({
              where: { id: batchId, environment, version: draft.version },
              data: { title, content, version: { increment: 1 } },
            });
            const changed = await tx.announcement.updateMany({
              where: { ...where, id: { in: rows.map((r) => r.id) } },
              data: { withdrawn: true, batchId: null },
            });
            if (changed.count !== rows.length) throw Error("stale");
            await tx.announcement.createMany({
              data: rows.map((r) => ({
                environment,
                batchId,
                previousId: r.id,
                revision: r.revision + 1,
                destination: r.destination,
                pinned: r.pinned,
                priority: r.priority,
                recipient: r.recipient,
                title,
                content,
                starts: r.starts > now ? r.starts : now,
                ends: r.ends,
              })),
            });
            await tx.adminAudit.create({
              data: {
                actor,
                environment,
                action,
                target: batchId,
                result: "ok",
                reason: JSON.stringify({ count: rows.length, remaining }),
                requestId: req.id,
              },
            });
            return { count: rows.length, remaining };
          }
          await tx.announcement.update({
            where: { id, environment, withdrawn: false, ends: { gt: now } },
            data: { withdrawn: true, batchId: null },
          });
          const updated = await tx.announcement.create({
            data: {
              environment,
              previousId: id,
              batchId: revision.batchId,
              revision: revision.revision + 1,
              registeredBefore: revision.registeredBefore,
              destination: revision.destination,
              pinned: revision.pinned,
              priority: revision.priority,
              recipient: revision.recipient,
              title,
              content,
              starts: start > now ? start : now,
              ends: end,
            },
          });
          await tx.adminAudit.create({
            data: {
              actor,
              environment,
              action,
              target: updated.id,
              reason: id,
              result: "ok",
              requestId: req.id,
            },
          });
          return { id: updated.id, revision: updated.revision };
        });
      } catch {
        return res.code(409).send({});
      }
    }
    if (action === "save") {
      if (
        !Number.isSafeInteger(version) ||
        version < 0 ||
        !Array.isArray(recipients) ||
        recipients.length > 1000 ||
        recipients.some((id) => typeof id !== "string" || !id.trim())
      )
        return res.code(400).send({});
      if (audience && recipients.length) return res.code(400).send({});
      const unique = audience
        ? await members(db, environment, audience)
        : [...new Set<string>(recipients)];
      if (audience && (!unique.length || unique.length > 1000))
        return res.code(400).send({});
      if (
        unique.length &&
        (await db.account.count({ where: { id: { in: unique } } })) !==
          unique.length
      )
        return res.code(400).send({});
      const data = {
        destination,
        title,
        content,
        starts: start,
        ends: end,
        existingOnly,
        recipients: unique,
        audience,
        pinned,
        priority,
      };
      try {
        await db.$transaction([
          version
            ? db.noticeDraft.update({
                where: {
                  id,
                  owner: actor,
                  environment,
                  version,
                  closed: false,
                  sent: 0,
                },
                data: { ...data, version: { increment: 1 } },
              })
            : db.noticeDraft.create({
                data: { ...data, id, environment, owner: actor },
              }),
          audit,
        ]);
        return { id, version: version + 1 };
      } catch {
        return res.code(409).send({});
      }
    }
    await db.$transaction([
      db.announcement.create({
        data: {
          id,
          environment,
          recipient: action === "self" ? actor : recipient,
          registeredBefore: existingOnly ? start : null,
          destination,
          starts: action === "self" ? new Date() : start,
          pinned,
          priority,
          ends: end,
          title,
          content,
        },
      }),
      audit,
    ]);
    return { ok: true };
  });
}
