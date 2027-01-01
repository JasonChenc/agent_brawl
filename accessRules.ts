import { verifyAdmin, productionFlags } from "./adminProof";
import type { AccessRule, PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
import { createHash } from "node:crypto";
export const features = [
  "maintenance",
  "register",
  "matches",
  "ranked",
  "challenge",
  "generate",
  "bind",
  "research",
  "create",
];
export function flagGroup(user: string) {
  return (
    "@group:" +
    (1 + (createHash("sha256").update(user).digest().readUInt32BE(0) % 10))
  );
}
export const isGroup = (subject: string) => /^@group:(10|[1-9])$/.test(subject);
export function resolveRule(
  rules: AccessRule[],
  feature: string,
  user?: string,
  now = Date.now(),
) {
  const rows = rules.filter(
    (r) =>
      r.feature === feature &&
      r.decision !== "inherit" &&
      (!r.expiresAt || +r.expiresAt > now),
  );
  const global = rows.find((r) => r.subject === "*");
  const scopes =
    user && feature !== "register"
      ? ["@lock:" + user, user, flagGroup(user), "*"]
      : ["*"];
  const rule =
    global?.decision === "stop"
      ? global
      : scopes.map((s) => rows.find((r) => r.subject === s)).find(Boolean);
  return {
    blocked: rule?.decision === "stop" || rule?.decision === "deny",
    feature,
    rule,
  };
}
export function blocked(rules: AccessRule[], feature: string, user?: string) {
  return resolveRule(rules, feature, user).blocked;
}
export function explainRules(rules: AccessRule[], user: string) {
  const now = Date.now();
  return Object.fromEntries(
    features.map((feature) => {
      const checks =
        feature === "register"
          ? [feature]
          : [
              ...new Set([
                "maintenance",
                ...(["ranked", "challenge"].includes(feature)
                  ? ["matches"]
                  : []),
                feature,
              ]),
            ];
      const results = checks.map((k) => resolveRule(rules, k, user, now));
      return [feature, results.find((r) => r.blocked) ?? results.at(-1)];
    }),
  );
}
export function manageRules(
  app: FastifyInstance,
  db: PrismaClient,
  environment: string,
  hash: (cookie?: string) => string,
) {
  app.post("/api/admin/flags", async (req, res) => {
    if (
      req.headers.authorization ||
      (environment !== "test" && !productionFlags(environment))
    )
      return res.code(403).send({});
    const actor = (
      await db.session.findFirst({
        where: {
          hash: hash(req.headers.cookie),
          expiresAt: { gt: new Date() },
        },
        select: { accountId: true },
      })
    )?.accountId;
    if (
      !actor ||
      !(await db.adminGrant.findFirst({
        where: {
          accountId: actor,
          environment,
          role: "root",
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      }))
    )
      return res.code(403).send({});
    const b = req.body as any;
    if (b?.batch !== undefined) {
      if (environment !== "test") return res.code(403).send({});
      const owner = { environment, actor };
      const audit = { ...owner, requestId: req.id, result: "ok" };
      if (b.batch === "preview") {
        const { feature, decision, reason, ids } = b;
        const expiresAt = b.expires ? new Date(b.expires) : null;
        if (
          !Array.isArray(ids) ||
          !ids.length ||
          ids.length > 200 ||
          ids.some(
            (id) =>
              typeof id !== "string" ||
              !id ||
              id.length > 128 ||
              id.startsWith("@") ||
              id === "*",
          ) ||
          !features.includes(feature) ||
          feature === "register" ||
          !["allow", "deny", "inherit"].includes(decision) ||
          typeof reason !== "string" ||
          !reason.trim() ||
          reason.length > 200 ||
          (expiresAt && !(expiresAt > new Date()))
        )
          return res.code(400).send({});
        const unique = [...new Set<string>(ids)];
        const users = await db.account.findMany({
          where: { id: { in: unique } },
          select: { id: true },
        });
        if (users.length !== unique.length) return res.code(400).send({});
        const rules = await db.accessRule.findMany({
          where: { environment, feature, subject: { in: unique } },
        });
        const targets = unique.map((subject) => {
          const rule = rules.find((r) => r.subject === subject);
          return {
            subject,
            version: rule?.version ?? 0,
            previous: rule?.decision ?? "inherit",
          };
        });
        return db.$transaction(async (tx) => {
          const plan = await tx.ruleBatch.create({
            data: {
              ...owner,
              feature,
              decision,
              reason,
              expiresAt,
              targets,
              validUntil: new Date(Date.now() + 600000),
            },
          });
          await tx.adminAudit.create({
            data: {
              ...audit,
              action: "batch.preview",
              target: plan.id,
              reason,
            },
          });
          return plan;
        });
      }
      if (
        !["apply", "stop"].includes(b.batch) ||
        typeof b.id !== "string" ||
        !Number.isSafeInteger(b.cursor)
      )
        return res.code(400).send({});
      try {
        return await db.$transaction(async (tx) => {
          const where = {
            ...owner,
            id: b.id,
            cursor: b.cursor,
            closed: false,
            validUntil: { gt: new Date() },
          };
          const plan = await tx.ruleBatch.findFirst({ where });
          if (
            !plan ||
            (b.batch === "apply" &&
              plan.expiresAt &&
              plan.expiresAt <= new Date())
          )
            throw Error("stale");
          const targets = plan.targets as {
            subject: string;
            version: number;
          }[];
          const part =
            b.batch === "stop"
              ? []
              : targets.slice(plan.cursor, plan.cursor + 20);
          const cursor = plan.cursor + part.length;
          const closed = b.batch === "stop" || cursor === targets.length;
          if (
            !(
              await tx.ruleBatch.updateMany({ where, data: { cursor, closed } })
            ).count
          )
            throw Error("stale");
          if (
            part.length !==
            (await tx.account.count({
              where: { id: { in: part.map((p) => p.subject) } },
            }))
          )
            throw Error("stale");
          const { feature, decision, reason, expiresAt } = plan;
          for (const { subject, version } of part) {
            const key = { environment, feature, subject };
            const values = { decision, reason, expiresAt };
            if (!version)
              await tx.accessRule.create({ data: { ...key, ...values } });
            else if (
              !(
                await tx.accessRule.updateMany({
                  where: { ...key, version },
                  data: { ...values, version: { increment: 1 } },
                })
              ).count
            )
              throw Error("stale");
          }
          await tx.adminAudit.createMany({
            data: [
              { ...audit, action: "batch." + b.batch, target: plan.id, reason },
              ...part.map(({ subject }) => ({
                ...audit,
                action: feature + "." + decision,
                target: subject,
                reason,
              })),
            ],
          });
          return { ...plan, cursor, closed };
        });
      } catch (e) {
        if (e.message === "stale" || ["P2002", "P2034"].includes(e.code))
          return res.code(409).send({});
        throw e;
      }
    }
    const { feature, subject, reason, decision, version, expires } =
      (req.body as any) || {};
    const expiresAt = expires ? new Date(expires) : null;
    const lock = typeof subject === "string" && subject.startsWith("@lock:");
    if (
      !features.includes(feature) ||
      typeof subject !== "string" ||
      (lock && decision === "allow") ||
      (subject.startsWith("@") && !lock && !isGroup(subject)) ||
      ![
        "allow",
        "deny",
        "inherit",
        ...(subject === "*" ? ["stop"] : []),
      ].includes(decision) ||
      !Number.isSafeInteger(version) ||
      version < 0 ||
      typeof reason !== "string" ||
      !reason.trim() ||
      reason.length > 200 ||
      (expiresAt && !(expiresAt > new Date())) ||
      (subject !== "*" &&
        (feature === "register" ||
          (!isGroup(subject) &&
            !(await db.account.findUnique({
              where: { id: lock ? subject.slice(6) : subject },
              select: { id: true },
            })))))
    )
      return res.code(400).send({});
    if (
      environment === "production" &&
      !(await verifyAdmin(db, actor, environment, req.id, b.password))
    )
      return res.code(403).send({});
    const key = { environment, feature, subject },
      values = { reason, decision, expiresAt };
    try {
      return await db.$transaction(async (tx) => {
        if (version === 0)
          await tx.accessRule.create({ data: { ...key, ...values } });
        else if (
          !(
            await tx.accessRule.updateMany({
              where: { ...key, version },
              data: { ...values, version: { increment: 1 } },
            })
          ).count
        )
          throw Object.assign(Error(), { code: "CONFLICT" });
        await tx.adminAudit.create({
          data: {
            environment,
            actor,
            target: subject,
            action: feature + "." + decision,
            reason,
            result: "ok",
            requestId: req.id,
          },
        });
        return { ok: true };
      });
    } catch (e) {
      if (["P2002", "CONFLICT"].includes(e.code)) return res.code(409).send({});
      throw e;
    }
  });
}
