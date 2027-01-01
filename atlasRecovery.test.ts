import assert from "node:assert/strict";
import sharp from "sharp";
import { PrismaClient } from "@prisma/client";
const url = new URL(process.env.TEST_DB_URL!);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.search, "?schema=admin_test");
assert.equal(process.env.TEST_LOCAL, "1");
const owner = process.env.RECOVERY_ACCOUNT!;
assert.ok(owner && process.env.RECOVERY_EXPECTED);
global.fetch = async (url, opts) => {
  assert.equal(opts.method, "GET");
  assert.ok(
    new Headers(opts.headers).get("authorization") ===
      "Bearer " + process.env.RECOVERY_EXPECTED,
  );
  const name = String(url).split("/").at(-1);
  assert.ok(["base", "forms"].includes(name));
  console.log("GET " + name);
  const alt = name === "forms";
  const image = await sharp({
    create: { width: 4096, height: 4096, channels: 4, background: "#00000000" },
  })
    .composite(
      Array.from({ length: 36 }, (_, i) => ({
        input: {
          create: {
            width: 180,
            height: alt ? 165 : 230,
            channels: 4 as const,
            background: "#ff8040",
          },
        },
        left: alt ? 400 + (i % 4) * 1024 : 200 + (i % 6) * 682,
        top: alt
          ? 120 + Math.floor(i / 4) * 455
          : 160 + Math.floor(i / 6) * 682,
      })),
    )
    .png()
    .toBuffer();
  return Response.json({
    status: "completed",
    data: [{ b64_json: image.toString("base64") }],
  });
};
const db = new PrismaClient({ datasourceUrl: url.href });
process.argv.push("--once");
try {
  await import("./atlasWorker");
  for (let i = 0; i < 150; i++) {
    const state: any = (
      await db.recordKV.findUniqueOrThrow({ where: { id: "state" } })
    ).data;
    if (!state.imageAccounts[owner].job) break;
    await new Promise((r) => setTimeout(r, 100));
  }
} finally {
  await db.$disconnect();
}
