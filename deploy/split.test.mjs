import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "playwright";
process.env.NODE_ENV = "test";
process.env.TEST_LOCAL = "1";
process.env.API_ONLY = "1";
delete process.env.TEST_DB_URL;
delete process.env.DATABASE_URL;
const { default: app } = await import("../server.ts");
assert(!existsSync("release/game/admin.html"));
assert(!existsSync("release/admin/index.html"));
const browser = await chromium.launch({ channel: "chrome" });
try {
  const origin = await app.listen({ host: "127.0.0.1", port: 0 });
  for (const path of ["/", "/admin.html"])
    assert.equal((await fetch(origin + path)).status, 404);
  for (const path of [
    "/health/live",
    "/health/ready",
    "/skill.md",
    "/art.md",
    "/openapi.json",
  ])
    assert.equal((await fetch(origin + path)).status, 200, path);
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [prefix, root, entry] of [
    ["/", "game", "index.html"],
    ["/admin/", "admin", "admin.html"],
  ]) {
    const html = readFileSync("release/" + root + "/" + entry, "utf8");
    const files = new Map([[prefix, entry]]);
    for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
      const name = new URL(path, origin).pathname;
      if (name === "/arena.svg" && root === "game")
        assert(existsSync("release/game/arena.svg"));
      else assert(name.startsWith(prefix + "assets/"), path);
      files.set(name, name.slice(prefix.length));
    }
    assert(files.size > 1);
    if (root === "admin") {
      for (const name of (await import("node:fs")).readdirSync("release/admin/assets"))
        files.set(prefix + "assets/" + name, "assets/" + name);
      await page.route(origin + "/api/admin/identity", route => route.fulfill({
        json: { actor: "fixture", environment: "test", roles: [{role:"tester"}], views:["lab"], writable:[], serverTime:Date.now() }
      }));
      await page.route(origin + "/api/admin/lab?**", route => route.fulfill({json:{environment:"test", rows:[]}}));
    }
    await page.route(origin + prefix + "**", (route) => {
      const file = files.get(new URL(route.request().url()).pathname);
      return file
        ? route.fulfill({ path: resolve("release", root, file) })
        : route.fallback();
    });
    await page.goto(origin + prefix);
    await page
      .locator("#root > *")
      .first()
      .waitFor({ state: "attached", timeout: 8000 });
    if (root === "admin") {
      await page.locator(".battleLab fieldset button").click({timeout:8000});
      await page.locator(".battleLab svg").waitFor({timeout:8000});
    }
  }
  assert.deepEqual(errors, []);
  console.log("Split entries and API-only probes passed");
} finally {
  await browser.close();
  await app.close();
}
