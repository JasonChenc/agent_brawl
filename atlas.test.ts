import assert from "node:assert/strict";
import sharp from "sharp";
import { packAtlas } from "./atlasPack";
import { atlasService } from "./atlasService";
import { presets } from "./engine";
// Offline contract test. No network or paid provider calls.
const sprite = async (background: string) =>
  sharp({
    create: { width: 4096, height: 4096, channels: 4, background: "#00000000" },
  })
    .composite(
      Array.from({ length: 49 }, (_, i) => ({
        input: {
          create: { width: 180, height: 230, channels: 4 as const, background },
        },
        left: 200 + (i % 7) * 585,
        top: 160 + Math.floor(i / 7) * 585,
      })),
    )
    .png()
    .toBuffer();
const first = await sprite("#ff0000"),
  second = await sprite("#00ff00");
const base = await packAtlas(first);
for (const part of ["weapon", "skills", "body"]) {
  const result = await packAtlas(second, part, base);
  const data = await sharp(result).raw().toBuffer();
  for (let i = 0; i < 49; i++) {
    const group = i < 21 ? "body" : i < 25 ? "weapon" : "skills";
    const offset =
      ((Math.floor(i / 7) * 320 + (i < 21 ? 260 : 160)) * 2240 +
        (i % 7) * 320 +
        160) *
      4;
    assert.equal(data[offset + 1], part === group ? 255 : 0);
    assert.equal(data[offset], part === group ? 0 : 255);
  }
}
const orig = global.fetch;
const key = process.env.TOKEN_LINK_API_KEY;
try {
  process.env.TOKEN_LINK_API_KEY = "test-only";
  let calls = 0;
  global.fetch = async (url, opts) => {
    assert.equal(
      String(url),
      "https://token-link.net/v1/images/generations/async",
    );
    assert.equal(JSON.parse(String(opts.body)).size, "4096x4096");
    calls++;
    return Response.json({ data: [{ b64_json: first.toString("base64") }] });
  };
  const state: any = {
    agents: [
      { owner: "one", draft: { id: "d", config: { ...presets[0] } } },
    ],
    fighters: [],
    imageAccounts: { one: { used: 9 } },
  };
  const service = atlasService({
    app: { get() {} },
    test: true,
    run: async (_, fn) => fn(state),
    check: (ok, msg) => {
      if (!ok) throw Error(msg);
    },
  });
  const payload = { target: "all", weapon: "玉笔", description: "墨浪" };
  const send = (user = "one", body: any = payload) =>
    service.handle(user, "d", body, true);
  await assert.rejects(send("two"));
  await assert.rejects(send("one", { ...payload, prompt: "raw" }));
  await send();
  await assert.rejects(send(), /已有/);
  for (let i = 0; i < 150 && state.imageAccounts.one.job; i++)
    await new Promise((r) => setTimeout(r, 100));
  assert.ok(state.agents[0].draft.config.atlas);
  await assert.rejects(send(), /用完/);
  assert.equal(calls, 1);
  console.log("Atlas pack, ownership, quota and concurrent submission passed");
} finally {
  global.fetch = orig;
  if (key) process.env.TOKEN_LINK_API_KEY = key;
  else delete process.env.TOKEN_LINK_API_KEY;
}

import { originals } from "./atlasOriginals";
import { randomUUID } from "node:crypto";
import { mkdtempSync, utimesSync, readdirSync, rmdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = mkdtempSync(join(tmpdir(), "brawl-test-"));
const store = originals(dir, 10, 60000);
const a = randomUUID(),
  b = randomUUID();
store.save("one", a, Buffer.alloc(4));
assert(!store.expires("two", a));
store.save("one", b, Buffer.alloc(4));
assert(!store.expires("one", a));
assert(store.expires("one", b));
store.save("two", a, Buffer.alloc(8));
assert(!store.expires("one", b));
assert.equal(readdirSync(dir).length, 1);
utimesSync(join(dir, readdirSync(dir)[0]), 1, 1);
assert(!store.open("two", a));
store.clean();
rmdirSync(dir);
console.log(
  "Original owner isolation, replacement, capacity and expiry passed",
);
