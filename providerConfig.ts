import { imageBase } from "./providerAddress";
const modelId = /^[-.\w/:+]{1,160}$/;
import { verifyAdmin, productionProviders } from "./adminProof";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import type { FastifyInstance } from "fastify";
export const defaultBase = "https://token-link.net/v1/images";
export const defaultModel = "gpt-image-2.6-sunburst";
function approved(base: string) {
  return (
    typeof base === "string" &&
    /^https:\/\/(?:[a-z0-9-]+\.)+[a-z]{2,}(?::[0-9]+)?(?:\/[a-zA-Z0-9_-]+)*\/v1\/images$/.test(base) &&
    [
      defaultBase,
      ...(process.env.IMAGE_APPROVED_BASES || "").split(",").filter(Boolean).map(imageBase),
    ].includes(base)
  );
}
function master() {
  const key = Buffer.from(process.env.IMAGE_MASTER_KEY || "", "base64");
  if (key.length !== 32) throw Error("missing master");
  return key;
}
export async function providerConfig(
  db?: PrismaClient,
  demo = false,
  pinned?: number,
  environment = process.env.NODE_ENV === "production" ? "production" : "test",
) {
  if (demo) return null;

  if (db && process.env.PROVIDERS_ENABLED === "1" && pinned !== 0) {
    const row = await db.providerRevision.findFirst({
      where: { environment, version: pinned },
      orderBy: { version: "desc" },
    });
    if (row) {
      const { base, version, model } = row;
      if (!row.enabled || row.revokedAt || !approved(base)) return null;
      try {
        const bytes = Buffer.from(row.sealed, "base64");
        const decipher = createDecipheriv(
          "aes-256-gcm",
          master(),
          bytes.subarray(0, 12),
        );
        decipher.setAAD(
          Buffer.from(JSON.stringify([environment, version, base, model])),
        );
        decipher.setAuthTag(bytes.subarray(12, 28));
        const key = Buffer.concat([
          decipher.update(bytes.subarray(28)),
          decipher.final(),
        ]).toString();
        return { base, model, key, version };
      } catch {
        return null;
      }
    }
  }
  if (pinned) return null;
  const key = process.env.TOKEN_LINK_API_KEY;
  return key
    ? { base: defaultBase, model: defaultModel, key, version: 0 }
    : null;
}
export function providerRoutes(
  app: FastifyInstance,
  db: PrismaClient,
  environment: string,
  hash: (s?: string) => string,
  fetchModels: typeof fetch = fetch,
) {
  app.post("/api/admin/providers", async (req, res) => {
    if (
      (environment !== "test" && !productionProviders(environment)) ||
      req.headers.authorization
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
          role: { in: ["root", "service"] },
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      }))
    )
      return res.code(403).send({});
    if (environment === "production" && (req.body as any)?.action !== "models") {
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
    const body = (req.body as any) || {};
    const { expected, action, source } = body;
    let { base, model, key, enabled } = body;
    if (typeof base === "string") base = imageBase(base);
    if (typeof key === "string") key = key.trim().replace(/^Bearer\s+/i, "");
    if (action === "models") {
      res.header("Cache-Control","no-store");
      if(process.env.ADMIN_ENABLED!=="1" || process.env.PROVIDERS_ENABLED!=="1" ||
         !approved(base))
        return res.code(400).send({error:"base"});
      if(typeof key!=="string" || !/^\S{8,1024}$/.test(key))
        return res.code(400).send({error:"key"});
      let error = "network";
      const audit={actor,environment,action:"provider.models",requestId:req.id};
      try {
        const response=await fetchModels(base.replace(/\/images$/, "/models"),{
          headers:{Authorization:"Bearer "+key,Accept:"application/json"},
          redirect:"error",signal:AbortSignal.timeout(8000),
        });
        if (!response.ok || !response.body) {
          error = [401, 403].includes(response.status) ? "key" :
            response.status === 429 ? "limit" : response.status === 404 ? "endpoint" : "network";
          await response.body?.cancel();
          throw Error();
        }
        error = "format";
        const reader=response.body.getReader();
        const chunks:Uint8Array[]=[];
        let size=0;
        for (;;) {
          const {done,value}=await reader.read();
          if(done) break;
          if((size+=value.length)>2_000_000){await reader.cancel();throw Error();}
          chunks.push(value);
        }
        const body=JSON.parse(Buffer.concat(chunks).toString("utf8"));
        const list=body?.data?.models ?? body?.data ?? body?.models ?? body;
        if(!Array.isArray(list)) throw Error();
        const models=[...new Set(list.map(v=>typeof v==="string"?v:v?.id)
          .filter(v=>typeof v==="string" && modelId.test(v) && !v.includes(key)))].sort();
        if (!models.length) { error = "empty"; throw Error(); }
        await db.adminAudit.create({data:{...audit,result:"ok"}});
        return {models};
      } catch {
        await db.adminAudit.create({data:{...audit,result:"denied"}});
        return res.code(502).send({error});
      }
    }
    let keyVersion = expected + 1;
    if (action !== undefined) {
      if (
        !["revoke", "rollback"].includes(action) ||
        !Number.isSafeInteger(source) ||
        source < 1 ||
        !Number.isSafeInteger(expected) ||
        source > expected ||
        Object.keys(body).some(
          (k) => !["action", "source", "expected"].includes(k),
        )
      )
        return res.code(400).send({});
      const origin = await db.providerRevision.findFirst({
        where: { environment, version: source, enabled: true, revokedAt: null },
        select: { keyVersion: true },
      });
      if (!origin) return res.code(409).send({});
      keyVersion = origin.keyVersion ?? source;
      if (action === "revoke") {
        try {
          await db.$transaction(
            async (tx) => {
              const latest = await tx.providerRevision.findFirst({
                where: { environment },
                orderBy: { version: "desc" },
                select: { version: true },
              });
              if (latest?.version !== expected) throw Error("stale");
              const result = await tx.providerRevision.updateMany({
                where: {
                  environment,
                  enabled: true,
                  revokedAt: null,
                  OR: [{ version: keyVersion }, { keyVersion }],
                },
                data: { sealed: "", revokedAt: new Date() },
              });
              if (!result.count) throw Error("stale");
              await tx.adminAudit.create({
                data: {
                  environment,
                  actor,
                  action: "provider.revoke",
                  target: String(keyVersion),
                  result: "ok",
                  requestId: req.id,
                },
              });
            },
            { isolationLevel: "Serializable" },
          );
          return { revoked: true };
        } catch {
          return res.code(409).send({});
        }
      }
      const config = await providerConfig(db, false, source, environment);
      if (!config) return res.code(409).send({});
      ({ base, model, key } = config);
      enabled = true;
    }
    if (
      typeof enabled !== "boolean" ||
      !Number.isSafeInteger(expected) ||
      expected < 0 ||
      (enabled &&
        (!approved(base) ||
          typeof model !== "string" ||
          !modelId.test(model) ||
          typeof key !== "string" ||
          !/^\S{8,1024}$/.test(key)))
    )
      return res.code(400).send({});
    const previous = await db.providerRevision.findFirst({
      where: { environment },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    if ((previous?.version ?? 0) !== expected) return res.code(409).send({});
    const version = expected + 1;
    let sealed = "";
    if (enabled) {
      try {
        const iv = randomBytes(12);
        const cipher = createCipheriv("aes-256-gcm", master(), iv);
        cipher.setAAD(
          Buffer.from(JSON.stringify([environment, version, base, model])),
        );
        const ciphertext = Buffer.concat([cipher.update(key), cipher.final()]);
        sealed = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
          "base64",
        );
      } catch {
        return res.code(503).send({});
      }
    }
    try {
      await db.$transaction(
        async (tx) => {
          if (action === "rollback")
            await tx.providerRevision.findFirstOrThrow({
              where: {
                environment,
                version: source,
                revokedAt: null,
                enabled: true,
              },
              select: { version: true },
            });
          await tx.providerRevision.create({
            data: {
              keyVersion: enabled ? keyVersion : null,
              environment,
              version,
              base: enabled ? base : "",
              model: enabled ? model : "",
              sealed,
              enabled,
            },
          });
          await tx.adminAudit.create({
            data: {
              environment,
              actor,
              action:
                action === "rollback"
                  ? "provider.rollback"
                  : enabled
                    ? "provider.publish"
                    : "provider.stop",
              reason: action === "rollback" ? "v" + source : null,
              target: String(version),
              result: "ok",
              requestId: req.id,
            },
          });
        },
        { isolationLevel: "Serializable" },
      );
    } catch {
      return res.code(409).send({});
    }
    return { version, enabled };
  });
}
