import type { PrismaClient } from "@prisma/client";

export async function recordScan(db: PrismaClient, environment: string) {
  const id = "atlas-worker:" + environment;
  await db.$executeRaw`
    INSERT INTO "RecordKV" (id,data) VALUES (${id},to_jsonb(clock_timestamp()))
    ON CONFLICT (id) DO UPDATE SET data=to_jsonb(clock_timestamp())`;
}

export async function scanHealth(db: PrismaClient, environment: string) {
  const id = "atlas-worker:" + environment;
  const [row] = await db.$queryRaw<{ last: string; healthy: boolean }[]>`
    SELECT data #>> '{}' AS last,
      (data #>> '{}')::timestamptz >= clock_timestamp()-interval '30 seconds' AS healthy
    FROM "RecordKV" WHERE id=${id}`;
  return row ?? { last: null, healthy: false };
}
