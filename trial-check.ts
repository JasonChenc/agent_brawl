import assert from "node:assert/strict";
import { presets } from "./engine";
import { imprint } from "./imprint";
import { chromium } from "playwright";
for (const f of presets)
  for (let i = 0; i < 100; i++)
    assert.notEqual(
      imprint(f, JSON.stringify({ roll: i })).key,
      f.skills[0].effect,
    );
for (const raw of [
  '{"roll":-1}',
  '{"roll":100}',
  '{"roll":1,"extra":0}',
  "null",
])
  assert.throws(() => imprint(presets[0], raw));
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(5000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  for (const width of [1366, 1024, 768, 390, 320]) {
    await p.setViewportSize({ width, height: width < 500 ? 844 : 768 });
    await p.goto("http://127.0.0.1:3210/");
    const create = p.getByRole("button", { name: "用 Agent 创建战士" });
    await create.waitFor();
    await p.evaluate(() => document.fonts.ready);
    assert(
      await create.evaluate((b) => {
        const r = b.getBoundingClientRect(),
          a = document.querySelector(".duelist").getBoundingClientRect();
        return (
          r.bottom <= innerHeight &&
          r.right <= innerWidth &&
          (r.right <= a.left || r.top >= a.bottom) &&
          document.documentElement.scrollWidth <= innerWidth
        );
      }),
      String(width),
    );
    if (width === 1366 || width === 390)
      await p.screenshot({ path: "lobby-" + width + ".png" });
    await create.click();
    await p.getByText("和 Agent 一起设计战士").waitFor();
    await p.getByRole("button", { name: "竞技场", exact: true }).click();
    await p.getByRole("button", { name: "立即试玩" }).click();
    assert.equal(await p.getByText(/试炼|异象/).count(), 0);
    assert.equal(await p.locator(".modePick button").count(), 2);
  }
  await p.getByRole("button", { name: /开始 Agent 对战/ }).click();
  await p.waitForURL("**/?match=*");
  const replay = p.url();
  for (const target of [".logo", ".links button:first-child"]) {
    await p.locator(".stage").waitFor();
    await p.locator(target).click();
    await p.locator(".lobby").waitFor();
    assert.equal(new URL(p.url()).search, "");
    await p.reload();
    await p.locator(".lobby").waitFor();
    assert.equal(await p.locator(".stage").count(), 0);
    await p.goto(replay);
  }
  await p.locator(".stage").waitFor();
  assert.deepEqual(errors, []);
  console.log("Lobby OK");
} finally {
  await b.close();
}
