import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({locale:"zh-CN", viewport: { width: 1280, height: 950 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await p.goto("http://127.0.0.1:3210/");
  await p.waitForTimeout(1200);
  assert.equal(await p.locator(".stage").count(), 0);
  await p.locator(".lineup button").nth(2).click();
  await p.locator("#setup").click();
  await p.locator(".rivals button").last().click();
  assert.equal(
    await p
      .locator(".lineup [aria-pressed=true]")
      .innerText()
      .then((s) => s.includes("星巫")),
    true,
  );
  await p.locator(".trialOptions summary").first().click();
  await p.screenshot({ path: "desktop.png" });
  await p.locator(".experiment select").first().selectOption("0");
  await p.locator(".experiment select").last().selectOption("1");
  await p.getByText(/试换技能 1 效果/).click();
  await p.locator(".effectList button").filter({ hasText: "定身" }).click();
  await p.getByText("开始对战").click({ timeout: 3000 });
  await p.getByRole("button", { name: /开始 Agent 对战/ }).click();
  await p.waitForURL("**/?match=*", { timeout: 4000 });
  assert.equal(
    (
      await (
        await fetch(
          "http://127.0.0.1:3210/api/v1/matches/" +
            new URL(p.url()).searchParams.get("match"),
        )
      ).json()
    ).input[0].skills[0].effect,
    "root",
  );
  const played = await (
    await fetch(
      "http://127.0.0.1:3210/api/v1/matches/" +
        new URL(p.url()).searchParams.get("match"),
    )
  ).json();
  assert.deepEqual(played.ids, ["bot2", "bot5"]);
  assert.equal(await p.locator(".posture").count(), 2);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(700);
  await p.screenshot({ path: "mobile.png" });
  await p.getByText("战报", { exact: true }).click({ timeout: 2000 });
  assert(await p.getByText(/战斗复盘/).isVisible());
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
