import { scrypt, timingSafeEqual } from "node:crypto";
import type { PrismaClient } from "@prisma/client";

export function derivePassword(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (err, key) => (err ? reject(err) : resolve(key)),
    ),
  );
}
export const productionFlags = (environment: string) =>
  environment === "production" && process.env.ADMIN_FLAG_WRITES === "1";

export async function verifyAdmin(
  db: PrismaClient,
  actor: string,
  environment: string,
  requestId: string,
  password: unknown,
) {
  const scope = { environment, actor, action: "admin.verify" };
  const audit = await db
    .$transaction(
      async (tx) => {
        const recent = await tx.adminAudit.count({
          where: {
            ...scope,
            result: "denied",
            createdAt: { gte: new Date(Date.now() - 300000) },
          },
        });
        if (recent >= 5) return null;
        return tx.adminAudit.create({
          data: { ...scope, requestId, result: "denied" },
        });
      },
      { isolationLevel: "Serializable" },
    )
    .catch((e) => {
      if (e.code === "P2034") return null;
      throw e;
    });
  if (
    !audit ||
    typeof password !== "string" ||
    !password ||
    password.length > 1024
  )
    return false;
  const user = await db.account.findUnique({
    where: { id: actor },
    select: { salt: true, passwordHash: true },
  });
  if (!user?.salt || !/^[a-f0-9]{128}$/.test(user.passwordHash)) return false;
  const key = await derivePassword(password, user.salt);
  if (!timingSafeEqual(key, Buffer.from(user.passwordHash, "hex")))
    return false;
  await db.adminAudit.update({
    where: { id: audit.id },
    data: { result: "ok" },
  });
  return true;
}

export const productionNotices = (environment: string) =>
  environment === "production" && process.env.ADMIN_NOTICE_WRITES === "1";

export const productionCampaigns = (environment: string) =>
  environment === "production" && process.env.ADMIN_CAMPAIGN_WRITES === "1";
export const productionProviders = (environment: string) =>
  environment === "production" && process.env.ADMIN_PROVIDER_WRITES === "1";
