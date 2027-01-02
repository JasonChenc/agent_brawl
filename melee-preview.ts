import { arenaProjection } from "./maps";
import { chromium } from "playwright";
import { presets, simulate } from "./engine";
import fs from "node:fs";
const b = await chromium.launch({ channel: "chrome" });
try {
  const page = await b.newPage({ viewport: { width: 1300, height: 920 } });
  page.on("pageerror", console.log);
  let m: any;
  await page.route("**/api/v1/matches/check/replay", (route) =>
    route.fulfill({ json: m }),
  );
  const frames = [];
  for (const i of [0, 1, 5]) {
    const f = presets[i];
    m = simulate(
      [
        { ...f, rules: [{ when: "always", action: "attack" }] },
        { ...presets[2], rules: [{ when: "always", action: "chase" }] },
      ],
      42,
    );
    m.id = "check";
    m.mode = "训练";
    const e = m.events.find((v) => v.type === "cast" && v.i === 0);
    await page.goto("http://127.0.0.1:3210/?match=check");
    await page.getByText("训练", { exact: true }).waitFor();
    await page.waitForTimeout(400);
    await page.getByTitle("播放或暂停").click();
    for (const t of [e.t + 1, e.end - 1, e.end, e.end + 2]) {
      await page.locator(".controls input").evaluate((el: any, t) => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        ).set.call(el, t);
        el.dispatchEvent(new Event("input", { bubbles: true }));
      }, t);
      await page.waitForTimeout(100);
      frames.push(
        await page.locator("canvas").evaluate((canvas: any, [x, y]) => {
          let d = document.createElement("canvas");
          d.width = 236;
          d.height = 166;
          d.getContext("2d").drawImage(
            canvas,
            Math.round(77 - x),
            Math.round(121 - y),
          );
          return d.toDataURL();
        }, [m.frames[t][0][0], arenaProjection(m.map).y(m.frames[t][0][1])]),
      );
    }
  }
  const data = await page.evaluate(async (frames) => {
    let d = document.createElement("canvas");
    d.width = 948;
    d.height = 501;
    let ctx = d.getContext("2d");
    for (const [i, url] of frames.entries()) {
      let im = new Image();
      im.src = url;
      await im.decode();
      ctx.drawImage(im, (i % 4) * 237, Math.floor(i / 4) * 167);
    }
    return d.toDataURL();
  }, frames);
  fs.writeFileSync(
    process.argv[2] + ".png",
    Buffer.from(data.split(",")[1], "base64"),
  );
} finally {
  await b.close();
}
