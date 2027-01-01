import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@prisma/client";

const url = new URL(process.env.TEST_DB_URL);
assert.equal(url.hostname, "127.0.0.1");
assert.equal(url.search, "?schema=admin_test");
const schema = "rehearsal_" + randomUUID().replaceAll("-", "");
url.searchParams.set("schema", schema);
const db = new PrismaClient({ datasourceUrl: url.href });
function push(path) {
  execFileSync(process.execPath, ["node_modules/prisma/build/index.js",
    "db","push","--skip-generate","--schema",path], {
    env: {...process.env, DATABASE_URL:url.href}, stdio:"inherit"
  });
}
try {
  push("deploy/legacy.prisma");
  const state = {id:"state",data:{history:[{seed:173}]},revision:17,image:null};
  await db.recordKV.create({data:state});
  await db.$executeRaw`INSERT INTO "Account" (id,username,salt,"passwordHash") VALUES ('fixture','legacy','fixture','fixture')`;
  push("prisma/schema.prisma");
  assert.deepEqual(await db.recordKV.findUniqueOrThrow({where:{id:"state"}}),state);
  assert.equal((await db.account.findUniqueOrThrow({where:{id:"fixture"}})).registeredAt,null);
  await db.adminGrant.create({data:{accountId:"fixture",environment:"test",role:"tester"}});
  // The old service only accesses legacy columns. Keep all new tables intact.
  await db.$executeRaw`UPDATE "RecordKV" SET revision=revision+1 WHERE id='state' AND revision=17`;
  await db.$executeRaw`INSERT INTO "Account" (id,username,salt,"passwordHash") VALUES ('rollback','old-client','fixture','fixture')`;
  push("prisma/schema.prisma");
  assert.deepEqual(await db.recordKV.findUniqueOrThrow({where:{id:"state"}}),{...state,revision:18});
  assert.equal(await db.account.count(),2);
  assert.equal(await db.adminGrant.count(),1);
  console.log("Upgrade, legacy writes and re-upgrade passed");
} finally {
  await db.$executeRawUnsafe('DROP SCHEMA IF EXISTS "' + schema + '" CASCADE');
  await db.$disconnect();
}
