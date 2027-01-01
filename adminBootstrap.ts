import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
const [environment, accountId] = process.argv.slice(2);
if (
  !accountId ||
  environment !==
    (process.env.NODE_ENV === "production" ? "production" : "test")
)
  throw Error("Expected environment and account ID");
const db = new PrismaClient();
try {
  await db.$transaction(
    async (tx) => {
      if (await tx.adminGrant.count({ where: { environment } }))
        throw Error("Already initialized");
      await tx.adminGrant.create({
        data: { environment, accountId, role: "root" },
      });
      await tx.adminAudit.create({
        data: {
          environment,
          target: accountId,
          action: "bootstrap",
          result: "ok",
          requestId: randomUUID(),
        },
      });
    },
    { isolationLevel: "Serializable" },
  );
} finally {
  await db.$disconnect();
}
