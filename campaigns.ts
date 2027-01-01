import { writeQuota } from "./quotaLedger";
import { verifyAdmin, productionCampaigns } from "./adminProof";
import type { PrismaClient, Prisma } from "@prisma/client";
import { themeFor } from "./campaignThemes";
import { dictionaries } from "./locale";
import { createHash } from "node:crypto";
export function inRollout(id: string, account: string, percent: number) {
  return (
    createHash("sha256")
      .update(id + "|" + account)
      .digest()
      .readUInt32BE(0) %
      100 <
    percent
  );
}
import type { FastifyInstance, FastifyRequest } from "fastify";
export async function creditMatch(
  tx: Prisma.TransactionClient,
  s: any,
  m: any,
  environment: string,
) {
  const accountId = s.fighters.find((f) => f.id === m.ids[0])?.owner,
    opponent = s.fighters.find((f) => f.id === m.ids[1])?.owner;
  if (
    !accountId ||
    !opponent ||
    accountId === opponent ||
    m.delta ||
    m.mode !== "指定挑战 · 非排位"
  )
    throw Error("Invalid challenge");
  const at = new Date(m.at);
  const campaign = await tx.campaign.findFirst({
    where: {
      environment,
      id: m.campaignId,
      theme: m.campaignTheme,
      paused: false,
      starts: { lte: at },
      ends: { gt: at },
    },
  });
  if (
    !campaign ||
    (!inRollout(campaign.id, accountId, campaign.rollout) &&
      !(await tx.eventReceipt.count({
        where: { campaignId: campaign.id, accountId },
      })))
  )
    throw Object.assign(Error("活动不可用"), { statusCode: 409 });
  if (campaign.theme === "checkin") throw Error("Invalid challenge");
  await credit(tx, campaign, accountId, opponent, m.id, at);
}

async function credit(
  tx: Prisma.TransactionClient,
  campaign: import("@prisma/client").Campaign,
  accountId: string,
  opponent: string,
  matchId: string,
  at: Date,
) {
  const { environment } = campaign;
  const where = { accountId, campaignId: campaign.id };
  const result = await tx.eventReceipt.createMany({
    data: [{ ...where, opponent, matchId, day: at.toISOString().slice(0, 10) }],
    skipDuplicates: true,
  });
  if (
    result.count &&
    (await tx.eventReceipt.count({ where })) === campaign.goal
  )
    await tx.announcement.create({
      data: {
        environment,
        recipient: accountId,
        destination: "campaign:" + campaign.id,
        starts: at,
        ends: campaign.deadline,
        content: {
          "zh-CN":
            themeFor(campaign.theme)!.title + "已完成，请前往活动领取奖励。",
          "zh-TW":
            dictionaries["zh-TW"][themeFor(campaign.theme)!.title] +
            "已完成，請前往活動領取獎勵。",
          en:
            dictionaries.en[themeFor(campaign.theme)!.title] +
            " complete. Claim your reward in Events.",
        },
      },
    });
}
export function campaigns(
  app: FastifyInstance,
  db: PrismaClient,
  environment: string,
  hash: (cookie?: string) => string,
) {
  async function user(req: FastifyRequest) {
    if (req.headers.authorization) return;
    return (
      await db.session.findFirst({
        where: {
          hash: hash(req.headers.cookie),
          expiresAt: { gt: new Date() },
        },
        select: { accountId: true },
      })
    )?.accountId;
  }
  app.post("/api/admin/campaigns", async (req, res) => {
    const actor = await user(req);
    if (
      !actor ||
      process.env.ADMIN_ENABLED !== "1" ||
      (environment !== "test" && !productionCampaigns(environment)) ||
      !(await db.adminGrant.findFirst({
        where: {
          environment,
          accountId: actor,
          role: "root",
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      }))
    )
      return res.code(403).send({});
    if (environment === "production" && ((req.body as any)?.action !== "save" || (req.body as any)?.password)) {
      if (
        !(await verifyAdmin(
          db,
          actor,
          environment,
          req.id,
          (req.body as any)?.password,
        ))
      )
        return res.code(403).send({});
      delete (req.body as any).password;
    }
    const { id, version, paused, start, budget, rollback, rollout, action } =
      (req.body as any) || {};
    const theme = (req.body as any)?.theme ?? "storm";
    const {
      goal = 3,
      durationHours = 48,
      claimHours = 24,
    } = (req.body as any) || {};
    if (
      !Number.isInteger(durationHours) ||
      durationHours < 6 ||
      durationHours > 720 ||
      !Number.isInteger(claimHours) ||
      claimHours < 0 ||
      claimHours > 24 ||
      (version &&
        action !== "save" &&
        ["durationHours", "claimHours"].some((k) =>
          Object.hasOwn(req.body as object, k),
        ))
    )
      return res.code(400).send({});
    if (
      !Number.isSafeInteger(goal) ||
      goal < 1 ||
      goal > 50 ||
      (theme === "checkin" && goal > Math.ceil(durationHours / 24)) ||
      (version &&
        action !== "save" &&
        Object.hasOwn(req.body as object, "goal"))
    )
      return res.code(400).send({});
    if (typeof theme !== "string" || !themeFor(theme))
      return res.code(400).send({});
    const dual = process.env.CAMPAIGN_DUAL_REVIEW === "1";
    if (
      action === "acceptChange" ||
      action === "rejectChange" ||
      action === "cancelChange"
    ) {
      if (
        typeof id !== "string" ||
        Object.keys(req.body as object).some(
          (k) => !["action", "id"].includes(k),
        )
      )
        return res.code(400).send({});
      try {
        return await db.$transaction(
          async (tx) => {
            const change = await tx.campaignChange.findFirstOrThrow({
              where: { id, campaign: { environment } },
            });
            const {
              campaignId,
              version,
              budget,
              paused,
              rollout,
              source,
              owner,
            } = change;
            if ((actor === owner) !== (action === "cancelChange"))
              throw Error("reviewer");
            if (action === "acceptChange") {
              await tx.adminGrant.findFirstOrThrow({
                where: {
                  accountId: owner,
                  environment,
                  role: "root",
                  OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
                },
              });
              const updated = await tx.campaign.update({
                where: {
                  id: campaignId,
                  environment,
                  version,
                  grants: { lte: budget },
                },
                data: { budget, paused, rollout, version: { increment: 1 } },
              });
              const { starts, ends, deadline } = updated;
              await tx.campaignRevision.create({
                data: {
                  campaignId,
                  version: updated.version,
                  starts,
                  ends,
                  deadline,
                  budget,
                  paused,
                  rollout,
                  source,
                  actor,
                },
              });
            }
            await tx.campaignChange.delete({ where: { id } });
            await tx.adminAudit.create({
              data: {
                actor,
                environment,
                action: "campaign." + action,
                target: campaignId,
                reason: id,
                result: "ok",
                requestId: req.id,
              },
            });
            return { ok: true };
          },
          { isolationLevel: "Serializable" },
        );
      } catch {
        return res.code(409).send({});
      }
    }
    if (action !== undefined) {
      if (
        typeof id !== "string" ||
        !/^[-a-f0-9]{36}$/.test(id) ||
        !Number.isSafeInteger(version) ||
        version < 0 ||
        !["save", "submit", "approve", "reject", "cancel"].includes(action)
      )
        return res.code(400).send({});
      const starts = start == null ? null : new Date(start);
      if (
        action === "save"
          ? !Number.isSafeInteger(budget) ||
            budget < 1 ||
            budget > 10000 ||
            !Number.isSafeInteger(rollout) ||
            rollout < 0 ||
            rollout > 100 ||
            (starts &&
              !(+starts > Date.now() && +starts < Date.now() + 31536000000))
          : Object.keys(req.body as object).some(
              (k) => !["action", "version", "id"].includes(k),
            )
      )
        return res.code(400).send({});
      try {
        return await db.$transaction(
          async (tx) => {
            const where = { id, environment, version };
            if (action === "save") {
              const data = {
                starts,
                budget,
                rollout,
                theme,
                goal,
                durationHours,
                claimHours,
              };
              if (version)
                await tx.campaignDraft.update({
                  where: { ...where, owner: actor, status: "draft" },
                  data: { ...data, version: { increment: 1 } },
                });
              else
                await tx.campaignDraft.create({
                  data: { ...data, id, environment, owner: actor },
                });
            } else {
              const draft = await tx.campaignDraft.findFirstOrThrow({ where });
              const review = action === "approve" || action === "reject";
              if (
                review
                  ? draft.status !== "pending" ||
                    (dual && actor === draft.owner)
                  : draft.owner !== actor ||
                    !(action === "cancel"
                      ? ["draft", "pending"].includes(draft.status)
                      : draft.status === "draft")
              )
                throw Error("invalid transition");
              if (action === "approve" || action === "submit") {
                const starts = draft.starts ?? new Date();
                const ends = new Date(+starts + draft.durationHours * 3600000);
                if (
                  (draft.starts && +starts <= Date.now()) ||
                  (await tx.campaign.count({
                    where: {
                      environment,
                      theme:
                        draft.theme === "checkin"
                          ? "checkin"
                          : { not: "checkin" },
                      starts: { lt: ends },
                      ends: { gt: starts },
                    },
                  }))
                )
                  throw Error("schedule");
                if (action === "approve") {
                  if (!themeFor(draft.theme)) throw Error("theme");
                  const config = {
                    starts,
                    ends,
                    deadline: new Date(+ends + draft.claimHours * 3600000),
                    budget: draft.budget,
                    rollout: draft.rollout,
                  };
                  await tx.campaign.create({
                    data: {
                      id,
                      environment,
                      theme: draft.theme,
                      goal: draft.goal,
                      ...config,
                      revisions: {
                        create: { ...config, actor, version: 1, paused: false },
                      },
                    },
                  });
                }
              }
              await tx.campaignDraft.update({
                where: { ...where, status: draft.status },
                data: {
                  status:
                    action === "submit"
                      ? "pending"
                      : action === "approve"
                        ? "published"
                        : action === "reject"
                          ? "draft"
                          : "cancelled",
                  version: { increment: 1 },
                  reviewer: review ? actor : null,
                },
              });
            }
            await tx.adminAudit.create({
              data: {
                environment,
                actor,
                action: "campaign.draft." + action,
                target: id,
                result: "ok",
                requestId: req.id,
                reason: "v" + (version + 1),
              },
            });
            return { id, version: version + 1 };
          },
          { isolationLevel: "Serializable" },
        );
      } catch (e) {
        return res
          .code(409)
          .send(e.message === "schedule" ? { error: "schedule" } : {});
      }
    }
    if (dual && !version) return res.code(403).send({});
    const starts = new Date(start);
    if (
      typeof id !== "string" ||
      !/^[-a-f0-9]{36}$/.test(id) ||
      !Number.isSafeInteger(version) ||
      version < 0 ||
      (rollout !== undefined &&
        (!Number.isSafeInteger(rollout) || rollout < 0 || rollout > 100)) ||
      (!version
        ? !(
            Number.isSafeInteger(budget) &&
            budget > 0 &&
            budget <= 10000 &&
            +starts > Date.now() - 60000 &&
            +starts < Date.now() + 31536000000
          )
        : [paused, budget, rollback, rollout].filter((v) => v !== undefined)
            .length !== 1 ||
          (paused !== undefined && typeof paused !== "boolean") ||
          (budget !== undefined &&
            (!Number.isSafeInteger(budget) || budget < 1 || budget > 10000)) ||
          (rollback !== undefined &&
            (!Number.isSafeInteger(rollback) ||
              rollback < 1 ||
              rollback >= version))) ||
      (!version && (paused !== undefined || rollback !== undefined))
    )
      return res.code(400).send({});
    try {
      await db.$transaction(
        async (tx) => {
          const snapshot = async (
            operator: string | null,
            source: number | null,
          ) => {
            const { version, paused, budget, starts, ends, deadline, rollout } =
              await tx.campaign.findFirstOrThrow({
                where: { id, environment },
              });
            await tx.campaignRevision.create({
              data: {
                campaignId: id,
                rollout,
                version,
                paused,
                budget,
                starts,
                ends,
                deadline,
                actor: operator,
                source,
              },
            });
          };
          if (version) {
            const current = await tx.campaign.findFirstOrThrow({
              where: { id, environment, version },
            });
            if (
              !(await tx.campaignRevision.count({
                where: { campaignId: id, version },
              }))
            )
              await snapshot(null, null);
            const prior = rollback
              ? await tx.campaignRevision.findUniqueOrThrow({
                  where: {
                    campaignId_version: { campaignId: id, version: rollback },
                  },
                })
              : null;
            const nextBudget = prior?.budget ?? budget ?? current.budget;
            if (nextBudget < current.grants) throw Error("budget");
            const config = {
              paused: prior?.paused ?? paused ?? current.paused,
              budget: nextBudget,
              rollout: prior?.rollout ?? rollout ?? current.rollout,
            };
            if (dual && paused !== true) {
              const change = await tx.campaignChange.create({
                data: {
                  campaignId: id,
                  owner: actor,
                  version,
                  ...config,
                  source: rollback ?? null,
                },
              });
              await tx.adminAudit.create({
                data: {
                  actor,
                  environment,
                  action: "campaign.requestChange",
                  target: id,
                  reason: JSON.stringify({
                    id: change.id,
                    version,
                    ...config,
                    rollback,
                  }),
                  result: "ok",
                  requestId: req.id,
                },
              });
              return;
            }
            const pending = await tx.campaignChange.findUnique({
              where: { campaignId: id },
            });
            if (pending) {
              await tx.campaignChange.delete({ where: { id: pending.id } });
              await tx.adminAudit.create({
                data: {
                  actor,
                  environment,
                  action: "campaign.invalidateChange",
                  target: id,
                  reason: pending.id,
                  result: "ok",
                  requestId: req.id,
                },
              });
            }
            const result = await tx.campaign.updateMany({
              where: { id, environment, version },
              data: {
                ...config,
                version: { increment: 1 },
              },
            });
            if (!result.count) throw Error("stale");
          } else {
            if (await tx.campaignDraft.findUnique({ where: { id } }))
              throw Error("reserved");
            const ends = new Date(+starts + durationHours * 3600000);
            if (
              await tx.campaign.count({
                where: {
                  environment,
                  theme: theme === "checkin" ? "checkin" : { not: "checkin" },
                  starts: { lt: ends },
                  ends: { gt: starts },
                },
              })
            )
              throw Error("overlap");
            await tx.campaign.create({
              data: {
                environment,
                id,
                starts,
                ends,
                deadline: new Date(+ends + claimHours * 3600000),
                theme,
                goal,
                rollout: rollout ?? 100,
                budget,
              },
            });
          }
          await snapshot(actor, rollback ?? null);
          await tx.adminAudit.create({
            data: {
              actor,
              environment,
              action: rollback
                ? "campaign.rollback"
                : version && rollout !== undefined
                  ? "campaign.rollout"
                  : version && budget
                    ? "campaign.budget"
                    : version
                      ? paused
                        ? "campaign.pause"
                        : "campaign.resume"
                      : "campaign.publish",
              target: id,
              reason: rollback
                ? "v" + version + " → v" + rollback
                : rollout !== undefined
                  ? rollout + "%"
                  : null,
              result: "ok",
              requestId: req.id,
            },
          });
        },
        { isolationLevel: "Serializable" },
      );
      return { ok: true };
    } catch (e) {
      return res
        .code(409)
        .send(e.message === "overlap" ? { error: "schedule" } : {});
    }
  });
  app.get("/api/v1/campaigns", async (req, res) => {
    res.header("Cache-Control", "private, no-store");
    const accountId = await user(req);
    if (!accountId) return [];
    const now = new Date();
    const rows = await db.campaign.findMany({
      where: {
        environment,
        starts: { lte: now },
        deadline: { gt: now },
        paused: false,
      },
      orderBy: { starts: "desc" },
      take: 5,
    });
    const cards = await Promise.all(
      rows.map(async (row) => {
        const where = { accountId, campaignId: row.id };
        const progress = await db.eventReceipt.count({ where });
        if (!progress && !inRollout(row.id, accountId, row.rollout))
          return null;
        return {
          id: row.id,
          theme: row.theme,
          goal: row.goal,
          ends: row.ends,
          deadline: row.deadline,
          serverTime: +now,
          active: row.ends > now,
          checkedToday:
            row.theme === "checkin" &&
            !!(await db.eventReceipt.count({
              where: { ...where, day: now.toISOString().slice(0, 10) },
            })),
          progress,
          claimed: !!(await db.rewardGrant.count({ where })),
          available: row.budget > row.grants,
        };
      }),
    );
    return cards.filter(Boolean);
  });
  app.post("/api/v1/campaigns/checkin", async (req, res) => {
    const accountId = await user(req),
      id = (req.body as any)?.id;
    if (!accountId || typeof id !== "string") return res.code(403).send({});
    const accepted = await db.$transaction(async (tx) => {
      const now = new Date();
      const campaign = await tx.campaign.findFirst({
        where: {
          id,
          environment,
          theme: "checkin",
          paused: false,
          starts: { lte: now },
          ends: { gt: now },
        },
      });
      if (!campaign) return false;
      const progress = await tx.eventReceipt.count({
        where: { accountId, campaignId: id },
      });
      if (!progress && !inRollout(id, accountId, campaign.rollout))
        return false;
      if (progress < campaign.goal)
        await credit(
          tx,
          campaign,
          accountId,
          "@checkin",
          "checkin:" +
            createHash("sha256")
              .update(
                JSON.stringify([id, accountId, now.toISOString().slice(0, 10)]),
              )
              .digest("hex"),
          now,
        );
      return true;
    });
    return accepted ? { ok: true } : res.code(409).send({});
  });
  app.post("/api/v1/campaigns/claim", async (req, res) => {
    const accountId = await user(req),
      campaignId = (req.body as any)?.id;
    if (!accountId || typeof campaignId !== "string")
      return res.code(403).send({});
    try {
      return await db.$transaction(async (tx) => {
        const [state] = await tx.$queryRaw<
          { data: any }[]
        >`SELECT data FROM "RecordKV" WHERE id='state' FOR UPDATE`;
        const where = { accountId, campaignId };
        const c = await tx.campaign.findFirst({
          where: { id: campaignId, environment },
        });
        if (!c) throw Error("unavailable");
        if (await tx.rewardGrant.count({ where })) return { claimed: true };
        if ((await tx.eventReceipt.count({ where })) < c.goal)
          throw Error("progress");
        const updated = await tx.campaign.updateMany({
          where: {
            environment,
            id: campaignId,
            paused: false,
            starts: { lte: new Date() },
            deadline: { gt: new Date() },
            grants: { lt: c.budget },
          },
          data: { grants: { increment: 1 } },
        });
        if (!updated.count) throw Error("unavailable");
        const s: any = state.data;
        const account = ((s.imageAccounts ??= {})[accountId] ??= { used: 0 });
        account.bonus = (account.bonus || 0) + 1;
        await tx.rewardGrant.create({ data: where });
        await writeQuota(tx, environment, {
          accountId,
          job: "campaign:" + campaignId,
          version: c.version,
          action: "campaign",
          delta: 1,
        });
        await tx.recordKV.update({
          where: { id: "state" },
          data: { data: s, revision: { increment: 1 } },
        });
        return { claimed: true };
      });
    } catch {
      return res.code(409).send({});
    }
  });
}
