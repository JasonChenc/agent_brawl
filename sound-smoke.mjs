import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({locale:"zh-CN"});
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(6500);
  await p.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (...args) {
      if (this instanceof DynamicsCompressorNode) {
        window.meter = this.context.createAnalyser();
        connect.call(this, window.meter);
      }
      return connect.apply(this, args);
    };
    window.peak = () => {
      if (!window.meter) return 0;
      const samples = new Float32Array(window.meter.fftSize);
      window.meter.getFloatTimeDomainData(samples);
      return Math.max(...samples.map(Math.abs));
    };
  });
  const checkAudio = async () => {
    await p.waitForFunction(() => window.peak() > 0.03);
  };
  const checkQuiet = async () => {
    await p.waitForTimeout(350);
    assert.equal(await p.evaluate(() => window.peak()), 0);
  };
  await p.goto("http://127.0.0.1:3210/");
  await p.getByText("立即试玩", { exact: true }).click();
  await p.getByRole("button", { name: /开始 Agent 对战/ }).click();
  await p.waitForURL("**/?match=*");
  await checkAudio();
  await p.getByLabel("静音", { exact: true }).click();
  await checkQuiet();
  await p.reload();
  await p.getByLabel("开启音效").click();
  await checkAudio();
  await p.getByTitle("播放或暂停").click();
  await checkQuiet();
  await p.getByLabel("回放进度").press("Home");
  await checkQuiet();
  await p.getByTitle("播放或暂停").click();
  await checkAudio();
  assert.deepEqual(errors, []);
  console.log(
    "Audio signal, mute persistence, seek, pause and replay OK",
  );
} finally {
  await browser.close();
}
