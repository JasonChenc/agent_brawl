import assert from "node:assert/strict";
import { chromium } from "playwright";
process.env.TEST_LOCAL = "1";
const app = (await import("./server")).default;
const base = await app.listen({ host: "127.0.0.1", port: 0 });
const browser = await chromium.launch({ channel: "chrome" });
try {
  const alerts = await browser.newPage({locale:"zh-CN"});
  await alerts.addInitScript(() => {
    sessionStorage.setItem("user","one");
    const schedule = window.setInterval.bind(window);
    window.setInterval = ((fn,ms,...args) => schedule(fn,ms===30000||ms===15000?250:ms,...args)) as typeof window.setInterval;
  });
  let incoming = false;
  await alerts.route("**/api/v1/challenge-ids", route => route.fulfill({json:incoming?["old","new"]:["old"]}));
  await alerts.route("**/api/v1/config",async route=>{
    const response=await route.fetch();
    await route.fulfill({response,json:{...await response.json(),notices:true}});
  });
  let messages = ["initial"];
  await alerts.route("**/api/v1/notices**",route=>route.fulfill({json:{signed:true,ids:messages,rows:[],unread:messages.length}}));
  await alerts.goto(base);
  await alerts.getByText("本地用户",{exact:true}).first().waitFor({timeout:5000});
  const originalTitle = await alerts.title();
  await alerts.waitForResponse(r=>r.url().includes("notices?summary=ids"),{timeout:2500});
  assert.equal(await alerts.title(),originalTitle);
  incoming = true;
  await alerts.evaluate(() => {
    Object.defineProperty(document,"hidden",{value:true,configurable:true});
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await alerts.waitForFunction(()=>document.title.includes("新消息"),null,{timeout:5000});
  await alerts.evaluate(() => {
    Object.defineProperty(document,"hidden",{value:false});
    Object.defineProperty(document,"hasFocus",{value(){return true}});
    window.dispatchEvent(new Event("focus"));
  });
  assert.equal(await alerts.title(), originalTitle);
  messages.push("personal");
  await alerts.waitForFunction(()=>document.title.includes("新消息"),null,{timeout:3000});
  await alerts.waitForFunction(()=>!document.title.includes("新消息"),null,{timeout:3000});
  await alerts.waitForFunction(()=>document.title.includes("新消息"),null,{timeout:3000});
  await alerts.close();
  const inbox = await browser.newPage({locale:"zh-CN"});
  inbox.setDefaultTimeout(6000);
  await inbox.route("**/api/v1/config", async route => {
    const response = await route.fetch();
    await route.fulfill({response, json:{...await response.json(), notices:true}});
  });
  await inbox.route("**/api/v1/defense-reports", route => route.fulfill({json:[
    {id:"fixture",config:{name:"Defender"},mine:true,inbox:[{id:"defense-1",vs:"Fixture Challenger",delta:7,winner:1,gained:[]}]}
  ]}));
  await inbox.route("**/api/v1/notices**", async route => {
    const content = {"zh-CN":"竞技场开放挑战", "zh-TW":"競技場開放挑戰", en:"Arena challenge"};
    const rows = route.request().url().endsWith("=archive") ? [] : [
      {id:"sample", title:content, content:Object.fromEntries(Object.entries(content).map(([k,v]) => [k,v.repeat(20)])), starts:new Date().toISOString(), read:false}
    ];
    await route.fulfill({json:{signed:true, unread:1, rows}});
  });
  for (const language of ["zh-CN","zh-TW","en"]) {
    await inbox.goto(base,{waitUntil:"domcontentloaded"});
    await inbox.evaluate(lang => localStorage.setItem("brawl.language",lang), language);
    await inbox.goto(base,{waitUntil:"domcontentloaded"});
    await inbox.locator(".noticeTrigger").click();
    const panel = inbox.locator(".noticeCenter[open]");
    await panel.locator("article").waitFor();
    const tabs = panel.locator(".noticeTabs button");
    assert.equal(await tabs.count(),6);
    assert.equal(await tabs.nth(4).innerText(),language==="en"?"Report":language==="zh-TW"?"戰報":"战报");
    for (const width of [1440,390,320]) {
      await inbox.setViewportSize({width,height:800});
      assert(await panel.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return Math.abs(rect.left + rect.width/2 - innerWidth/2)<2 &&
          Math.abs(rect.top + rect.height/2 - innerHeight/2)<2 && el.scrollWidth<=el.clientWidth;
      }));
      assert(await panel.locator(".noticeTabs").evaluate(el => el.scrollWidth <= el.clientWidth));
      const wide = await inbox.addStyleTag({content:".noticeTabs button {letter-spacing:3px;font-size:18px}"});
      assert(await panel.locator(".noticeTabs").evaluate(el =>
        el.scrollWidth <= el.clientWidth && [...el.children].every(b => b.scrollWidth <= b.clientWidth)
      ), language + " wide tabs at " + width);
      await wide.evaluate(el => el.parentNode?.removeChild(el));
      if (process.env.INBOX_SHOTS) await panel.screenshot({path:process.env.INBOX_SHOTS+"/inbox-"+language+width+".png"});
    }
    await panel.locator(".noticeTools button").first().click();
    await tabs.nth(4).click();
    const report = panel.locator(".defenseReport");
    await report.waitFor();
    assert.equal(await report.locator("a").getAttribute("href"),"/?match=defense-1");
    assert.equal(await report.locator("button").count(),2);
    assert.equal(await panel.locator(".noticeTools").count(),0);
    assert(await report.evaluate(el=>el.scrollWidth<=el.clientWidth));
    await tabs.last().click();
    await panel.locator(".noticeEmpty").waitFor();
    await tabs.first().click();
    await panel.locator("article").waitFor();
    await inbox.keyboard.press("Escape");
    await panel.waitFor({state:"hidden"});
  }
  await inbox.close();
  for (const admin of [false,true]) {
    const profile = await browser.newPage({locale:"zh-CN",viewport:{width:390,height:844}});
    profile.setDefaultTimeout(8000);
    await profile.route("**/api/v1/config",async route=>{
      const response=await route.fetch();
      await route.fulfill({response,json:{...await response.json(),local:false,loggedIn:true,displayName:"FixtureUser"}});
    });
    await profile.route("**/api/v1/auth/account",route=>route.fulfill({json:{username:"FixtureUser",displayName:"FixtureUser",admin}}));
    await profile.goto(base);
    await profile.getByRole("button",{name:"FixtureUser"}).first().click();
    await profile.getByText("保存昵称",{exact:true}).waitFor();
    assert.equal(await profile.locator(".adminEntry").count(),admin?1:0);
    if(admin) assert.equal(await profile.locator(".adminEntry").getAttribute("href"),"/admin");
    await profile.close();
  }
  const localized = await browser.newPage({
    locale: "en-US",
    viewport: { width: 390, height: 844 },
  });
  localized.setDefaultTimeout(5000);
  await localized.goto(base);
  await localized.getByText("Play now", { exact: true }).waitFor();
  await localized.locator(".patchLink").click();
  assert.doesNotMatch(await localized.locator(".patchNotes").textContent(),/\p{Script=Han}/u);
  await localized.getByRole("button",{name:"Close",exact:true}).click();
  for (const tab of await localized.locator(".links button").all()) {
    await tab.click();
    assert.doesNotMatch(await localized.locator("main").innerText(), /\p{Script=Han}/u);
    assert(await localized.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  await localized.locator(".languagePicker").selectOption("zh-TW");
  await localized.getByText("排位", { exact: true }).first().waitFor();
  await localized.reload();
  await localized.getByText("立即試玩", { exact: true }).waitFor();
  await localized.locator(".languagePicker").selectOption("zh-CN");
  await localized.getByText("立即试玩", { exact: true }).waitFor();
  await localized.close();
  const guest = await browser.newPage({
    locale: "zh-CN",
    viewport: { width: 375, height: 812 },
  });
  guest.setDefaultTimeout(6000);
  await guest.goto(base);
  await guest.emulateMedia({reducedMotion:"reduce"});
  await guest.locator("#setup").click();
  const climate = guest.locator(".climate canvas");
  const snapshot = () => climate.evaluate(el => (el as HTMLCanvasElement).toDataURL("image/jpeg", .2));
  await guest.locator(".climate button").nth(4).click();
  await guest.waitForFunction(() => {
    const canvas = document.querySelector<HTMLCanvasElement>(".climate canvas");
    return canvas?.getAttribute("aria-label")==="寒冬" && canvas.getContext("2d").getImageData(0,0,1,1).data[3]===255;
  });
  await guest.waitForLoadState("networkidle");
  for (const [season, target] of [["[0-3]",guest.locator(".mapDeck button").last()],["2",guest.locator(".climate button").nth(3)]] as const) {
    if (season === "2" && await climate.getAttribute("aria-label") === "金秋") {
      await guest.locator(".climate button").nth(4).click();
      await guest.waitForLoadState("networkidle");
    }
    const before = await snapshot();
    const pattern = new RegExp("/14-"+season+"-(?!thumb).*webp");
    let resume: () => void;
    const hold = new Promise<void>(resolve => { resume = resolve; });
    await guest.route(pattern, async route => { await hold; await route.continue(); });
    const pending = guest.waitForRequest(pattern);
    await target.click();
    await pending;
    await guest.evaluate(() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const loading = await snapshot();
    resume();
    assert(loading === before, "Keep the previous preview while loading");
    await guest.waitForFunction(old => document.querySelector<HTMLCanvasElement>(".climate canvas").toDataURL("image/jpeg",.2)!==old,before);
    await guest.unroute(pattern);
  }
  await guest.keyboard.press("Escape");
  await guest.emulateMedia({reducedMotion:"no-preference"});
  await guest.reload();
  for (const lang of ["zh-CN","zh-TW","en"]) {
    await guest.locator(".languagePicker").selectOption(lang);
    for (const width of [320,390,1440]) {
      await guest.setViewportSize({width,height:844});
      for (const selector of [".swapFighter", ".contender:nth-child(2) .swapFighter","#setup"]) {
        await guest.locator(selector).first().click();
        const sheet = guest.locator(".duelPicker[open]");
        await sheet.waitFor();
        assert(await sheet.evaluate(el=>el.scrollWidth<=el.clientWidth+1));
        assert(await guest.evaluate(()=>document.body.scrollWidth<=innerWidth));
        assert(await guest.locator("#setup").evaluate(el=>el.clientHeight<=60));
        if(lang==="en") assert.doesNotMatch(await sheet.innerText(), /\p{Script=Han}/u);
        await guest.keyboard.press("Escape");
        await sheet.waitFor({state:"hidden"});
      }
    }
  }
  await guest.locator(".languagePicker").selectOption("zh-CN");
  await guest.setViewportSize({width:375,height:812});
  await guest.locator(".swapFighter").first().click();
  await guest.locator(".crewGroup").first().waitFor();
  await guest.keyboard.press("Escape");
  assert.equal(await guest.locator(".friendLink,.vaultLink").count(),0);
  await guest.getByText("立即试玩",{exact:true}).click();
  const setupActions = guest.locator(".modePick .adjustSetup");
  const oldPair = await guest.locator(".modePick h2").innerText();
  await setupActions.first().click();
  await guest.locator(".duelPicker .lineup button[aria-pressed=false]").first().click();
  assert.notEqual(await guest.locator(".modePick h2").innerText(),oldPair);
  await setupActions.last().click();
  await guest.locator(".mapDeck button").last().click();
  await guest.locator(".applyMap").click();
  await guest.locator(".modePick").getByText(/幽冥鬼市/).waitFor();
  const started = guest.waitForResponse(r=>r.url().endsWith("/matches") && r.request().method()==="POST");
  await guest.getByRole("button",{name:/开始 Agent 对战/}).click();
  assert.equal((await (await started).json()).map,14);
  await guest.goto(base + "/?duel=muse-deepseek&map=1");
  await guest.getByText("接受挑战").click();
  await guest.getByText("分享", { exact: true }).click();
  await guest.locator(".duelCard img").waitFor();
  assert.match(guest.url(), /[?]match=/);
  assert(await guest.evaluate(() => document.body.scrollWidth <= innerWidth));
  await guest.reload();
  await guest.locator(".controls").waitFor();
  assert.match(await guest.locator(".heading").innerText(), /好友擂台/);
  await guest.locator(".controls input").press("End");
  await guest.locator(".duelCreate").waitFor();
  await guest.locator(".stage").screenshot({path:"duel-end.png"});
  await guest.locator(".duelCreate").click();
  await guest.getByText("本地体验 登录").click();
  await guest.getByText("一键创建角色").waitFor();
  await guest.close();
  const setup = await browser.newPage({
    locale: "zh-CN",
    permissions: ["clipboard-read", "clipboard-write"],
    viewport: { width: 375, height: 812 },
  });
  setup.setDefaultTimeout(6000);
  await setup.addInitScript(() => {
    sessionStorage.setItem("user", "one");
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (/^(codex|claude|cursor):/.test(this.href)) {
        document.body.dataset.agentLink = this.href;
        return;
      }
      click.call(this);
    };
  });
  await setup.goto(base);
  await setup.getByText("Agent 工作室", { exact: true }).click();
  const create = setup.getByRole("button", { name: /一键创建角色/ });
  await create.click();
  for (const [name, prefix] of [
    ["Claude Desktop", "claude://claude.ai/new?q="],
    ["Claude Code", "claude://code/new?q="],
    ["Codex / ChatGPT", "codex://new?prompt="],
    ["Cursor", "cursor://anysphere.cursor-deeplink/prompt?text="],
  ]) {
    if (name !== "Claude Desktop") await setup.getByText("切换 Agent").click();
    await setup.getByRole("button", { name, exact: true }).click();
    await setup.waitForFunction((url) => document.body.dataset.agentLink?.startsWith(url), prefix);
    const link = await setup.evaluate(() => document.body.dataset.agentLink);
    assert.equal(decodeURIComponent(link.slice(prefix.length)), await setup.evaluate(() => navigator.clipboard.readText()));
    assert(await setup.evaluate(() => document.body.scrollWidth <= innerWidth));
  }
  await setup.reload();
  await create.or(setup.getByText("Agent 工作室",{exact:true})).first().waitFor();
  if (!(await create.count())) await setup.getByText("Agent 工作室", { exact: true }).click();
  await create.click();
  await setup.getByText(/如果没有打开/).waitFor();
  assert(await setup.evaluate(() => document.body.dataset.agentLink?.startsWith("cursor://")));
  await setup.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await setup.getByText("仅复制提示词").click();
  await setup.getByText(/请手动复制下方/).waitFor();
  await setup.getByText(/请按 .*skill.md/).first().waitFor();
  await setup.close();
  const users = [];
  async function pickSkills(p) {
    const publish = p.getByRole("button", { name: "确认发布", exact: true });
    assert(await publish.isDisabled());
    if(await p.getByText("跳过生图，使用文字配置").count()) await p.getByText("跳过生图，使用文字配置").click();
    await p.locator(".skillPanels button").nth(1).click();
    await p.locator(".kitRow button").first().click();
    assert.equal(await p.locator(".comboHints,.treeResult").count(),0);
    assert.equal(await p.locator(".treeTabs button[aria-pressed=true]").count(),1);
    assert(await publish.isEnabled());
    assert.equal(await p.locator(".branches > div").count(), 5);
    assert.equal(await p.locator(".branches button").count(), 15);
    for (const [i, name] of ["重击", "定身", "击退"].entries()) {
      await p.locator(".treeTabs button").nth(i).click();
      await p.locator(".pathFilter button").nth(i===0?0:1).click();
      await p
        .locator(".branches button")
        .filter({ hasText: name })
        .first()
        .click();
      await p
        .locator(".treeTabs button[aria-pressed=true]")
        .getByText(new RegExp(name))
        .first()
        .waitFor();
    }
    await p.locator(".fineTune summary").click();
    await p.locator(".guardModes button").nth(2).click();
    await p.locator(".treeTabs button").nth(1).click();
    assert.equal(await p.locator("[data-move]").count(),0);
    const form=p.getByRole("group",{name:"技能进化"});
    for(let slot=0;slot<3;slot++){
      await p.locator(".treeTabs button").nth(slot).click();
      const label=await p.locator(".treeTabs button").nth(slot).innerText();
      const choices=form.locator("[data-support]");
      assert.equal(await choices.count(),3);
      assert.equal(await choices.locator(".skillGlyph").count(),3);
      assert.equal(await p.locator(".branches .skillGlyph").count(),15);
      for(let n=0;n<3;n++){
        await choices.nth(n).click();
        assert.equal(await form.locator("[aria-pressed=true]").count(),1);
        assert.equal(await p.locator(".treeTabs button").nth(slot).innerText(),label);
      }
      await choices.last().click();
      assert.equal(await form.locator("[aria-pressed=true]").count(),0);
      await choices.first().click();
    }
    await p.locator(".treeTabs button").nth(1).click();
    assert((await p.locator(".treeTabs button").nth(1).innerText()).includes("定身"));
    assert(await publish.isEnabled());
    await p.locator(".branchTree").screenshot({ path: "tree-preview.png" });
    await publish.click();
  }
  for (const name of ["one", "two"]) {
    const p = await browser.newPage({locale:"zh-CN",
      permissions: ["clipboard-read", "clipboard-write"],
    });
    p.setDefaultTimeout(5000);
    await p.addInitScript((user) => sessionStorage.setItem("user", user), name);
    await p.goto(base);
    await p.getByText("Agent 工作室", { exact: true }).click();
    assert.equal(await p.locator("main select").count(), 0);
    assert.equal(await p.locator(".effectList>div").count(), 0);
    await p.getByText("一键创建角色").click();
    await p.getByText("Claude Desktop").waitFor();
    await p.getByText("仅复制提示词").click();
    await p.getByText("已复制到剪贴板").waitFor();
    const prompt = await p.evaluate(() => navigator.clipboard.readText());
    assert(
      prompt.length < 120 &&
        prompt.includes("/skill.md") &&
        !prompt.includes("配点"),
    );
    const picker = await browser.newPage({locale:"zh-CN",
      permissions: ["clipboard-read", "clipboard-write"],
    });
    picker.setDefaultTimeout(4000);
    await picker.goto(base + "/?choose=1");
    const done = picker.getByText("复制设定");
    assert(await done.isDisabled());
    await picker.getByRole("textbox",{name:"武器"}).fill("玉笔泼墨");
    for (const option of ["均衡发展", "近战突进", "霓虹机甲"])
      await picker.getByText(option, { exact: true }).click();
    await picker.getByRole("combobox",{name:"普攻"}).selectOption("cast");
    await done.click();
    await picker.getByText("已复制，请贴回 Agent 对话").waitFor();
    assert(
      (await picker.evaluate(() => navigator.clipboard.readText())).includes(
        "武器：玉笔泼墨",
      ),
    );
    assert((await picker.evaluate(()=>navigator.clipboard.readText())).includes("中程投射 (cast)"));
    await picker.close();
    const code = prompt.match(/绑定码 ([a-f0-9-]+)/)[1];
    const doc = await (await fetch(base + "/skill.md")).text();
    const config = JSON.parse(doc.split("```json")[1].split("```")[0]);
    config.name = name;
    if (name === "one") {
      assert(prompt.includes("外观只交文字"))
      assert(!/art\.md|art\/patch/.test(doc))
      config.appearance="银发青袍"
      config.weaponName="玉笔"
      config.weapon = 0;
      assert.equal(await p.locator(".look").count(), 0);
    }
    async function post(endpoint: string, body: any, token = "") {
      const r = await fetch(base + "/api/v1/" + endpoint, {
        method: "POST",
        body: JSON.stringify(body),
        headers: {
          "Content-Type": "application/json",
          authorization: token ? "Bearer " + token : "",
        },
      });
      assert.equal(r.status, 200);
      return r.json();
    }
    const { token } = await post("agents/bind", { code });
    const start = Date.now();
    const { id } = await post("fighters", config, token);
    await p.getByRole("button", { name: "确认发布", exact: true }).waitFor();
    console.log("Preview ms", Date.now() - start);
    assert(Date.now() - start < 2000);
    await p.locator(".atelierTools").waitFor();
    assert.equal(await p.locator(".atelierStage,.review .look").count(),0);
    await p.getByLabel("武器简称").waitFor();
    assert.equal(await p.locator(".review input[type=checkbox]").count(), 0);
    assert.equal(await p.locator(".revision").count(),0)
    assert.equal(await p.locator(".branchTree,.moveStudio,.draftProgress").count(),0);
    if(name==="one"){
      await p.getByText("跳过生图，使用文字配置").click();
      await p.locator(".skillPanels button").nth(1).click();
    await p.locator(".kitRow button").filter({hasText:"续航"}).click();
      await p.route("**/decide",async route=>{
        const data=route.request().postDataJSON();
        assert.deepEqual(data.branches,["bleed","drain","finish"]);
        delete data.branches;
        await route.continue({postData:JSON.stringify(data)});
      },{times:1});
      const sent=p.waitForRequest(r=>r.url().endsWith("/decide"));
      await p.getByRole("button",{name:"确认发布",exact:true}).click();
      assert.equal((await sent).postDataJSON().preset,"sustain");

      await p.getByText(name+" · 我的").waitFor();
      const saved=await (await fetch(base+"/api/v1/fighters/"+id)).json();
      assert.deepEqual(saved.versions[0].skills.map(s=>s.effect),["bleed","drain","finish"]);
      const solo = await browser.newPage({locale:"zh-CN"});
      await solo.addInitScript(()=>sessionStorage.setItem("user","one"));
      await solo.goto(base);
      await solo.getByText("排位匹配",{exact:true}).click();
      await solo.getByRole("button",{name:/开始 Agent 对战/}).click();
      await solo.waitForURL("**/?match=*");
      await solo.locator(".controls input").press("End");
      await solo.getByText("再练一场",{exact:true}).waitFor({timeout:5000});
      assert.equal(await solo.getByText("继续排位",{exact:true}).count(),0);
      await solo.getByText("查看战报",{exact:true}).click();
      await solo.getByText(/选择更多战报/).click();
      await solo.locator(".labList label").first().waitFor({timeout:5000});
      assert.equal(await solo.locator(".labList strong").count(),0);
      await solo.close();
      console.log("Solo training fallback passed");
    }else await pickSkills(p);
    await p.getByText(name + " · 我的").waitFor();
    users.push({ p, post, id, config, token });
  }
  const [a, b] = users;
  const exhibition = await a.post(
    "matches",
    { fighter: "muse-deepseek", opponent: "muse-gpt" },
    a.token,
  );
  const spectator = await browser.newPage({locale:"zh-CN"});
  await spectator.addInitScript(() => sessionStorage.setItem("user", "one"));
  spectator.setDefaultTimeout(5000);
  await spectator.setViewportSize({ width: 1366, height: 768 });
  // A slow thumbnail must never gate the first frame of a replay.
  await spectator.addInitScript(() => {
    const descriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, "src");
    Object.defineProperty(HTMLImageElement.prototype, "src", {
      ...descriptor,
      set(url: string) {
        if (String(url).includes("-thumb-")) {
          setTimeout(() => descriptor.set.call(this,url),3000);
        } else descriptor.set.call(this,url);
      },
    });
  });
  await spectator.goto(base + "/?match=" + exhibition.id, { waitUntil: "domcontentloaded" });
  const timeline = spectator.getByLabel("回放进度");
  await timeline.waitFor();
  await spectator.waitForFunction(() =>
    Number(document.querySelector<HTMLInputElement>(".controls input[type=range]")?.value) > 0,
    undefined, {timeout: 1900});
  assert(await spectator.locator(".controls").evaluate(el =>
    el.getBoundingClientRect().bottom <= innerHeight
  ));
  await spectator.getByText("战报", { exact: true }).click();
  await spectator.getByText(/战斗复盘/).waitFor();
  assert.equal(await spectator.locator("section .coach").count(), 0);
  const frozen = await timeline.inputValue();
  await spectator.waitForTimeout(250);
  assert.equal(await timeline.inputValue(), frozen);
  await spectator.keyboard.press("Escape");
  await spectator.waitForFunction(value =>
    document.querySelector<HTMLInputElement>(".controls input").value !== value, frozen);
  await spectator.getByLabel("暂停", { exact: true }).click();
  await spectator.setViewportSize({ width: 320, height: 640 });
  assert(await timeline.evaluate(el => el.clientWidth >= innerWidth * 0.6 && el.clientHeight >= 44));
  await spectator.getByText("战报", { exact: true }).click();
  await spectator.keyboard.press("Escape");
  await spectator.getByLabel("播放", { exact: true }).waitFor();
  const y = await timeline.evaluate(el => el.getBoundingClientRect().top);
  await timeline.press("End");
  await spectator.locator(".finish").waitFor();
  assert.equal(await timeline.evaluate(el => el.getBoundingClientRect().top), y);
  await spectator.getByText("查看战报", {exact:true}).click();
  await spectator.getByText("关键决策与生命变化", {exact:true}).click();
  const event = spectator.locator(".eventTime").first();
  const seconds = parseFloat(await event.innerText());
  await event.click();
  await spectator.getByLabel("播放", {exact:true}).waitFor();
  assert(Math.abs(Number(await timeline.inputValue()) / 30 - seconds) < 0.1);
  await spectator.close();
  const arena = await browser.newPage({locale:"zh-CN",viewport:{width:390,height:844}});
  arena.setDefaultTimeout(5000);
  await arena.addInitScript(()=>sessionStorage.setItem("user","one"));
  await arena.goto(base);
  await arena.locator(".friendLink").waitFor();
  await arena.evaluate(() => Object.defineProperty(navigator, "share", {
    configurable: true, async value(data) { (window as any).invitation = data; }
  }));
  await arena.locator(".friendLink").click();
  await arena.getByText("直接分享", {exact:true}).click();
  await arena.locator(".duelCard a").waitFor();
  for (const width of [320, 390, 1440]) {
    await arena.setViewportSize({width, height:width === 320 ? 568 : 844});
    const card = await arena.locator(".duelCard").evaluate(el => {
      const img = el.querySelector("img")!.getBoundingClientRect();
      const box = el.getBoundingClientRect();
      const fonts = Array.from(el.querySelectorAll("button,a"), item => getComputedStyle(item).font);
      return {offset: img.left + img.width / 2 - box.left - box.width / 2, fonts};
    });
    assert(Math.abs(card.offset) < 1);
    assert.equal(new Set(card.fonts).size, 1);
  }
  await arena.setViewportSize({width:390,height:844});
  const invitation = await arena.evaluate(() => (window as any).invitation);
  assert.match(invitation.text, /不计排位/);
  const preview = await arena.request.get(invitation.url);
  assert.equal(preview.status(),200);
  const html = await preview.text();
  assert(html.includes('property="og:title" content="' + invitation.title + '"'));
  const thumbnail = html.match(/property="og:image" content="([^"]+)"/)?.[1];
  assert(thumbnail);
  const thumb = await arena.request.get(thumbnail);
  assert.equal(thumb.headers()["content-type"], "image/png");
  await arena.context().grantPermissions(["clipboard-read","clipboard-write"]);
  await arena.getByText("复制邀请图",{exact:true}).click();
  await arena.getByText("邀请图已复制，请粘贴到微信。",{exact:true}).waitFor();
  assert(await arena.evaluate(async()=> (await navigator.clipboard.read())[0].types.includes("image/png")));
  await arena.evaluate(() => Object.defineProperty(navigator,"share", {
    configurable:true, async value(){throw new DOMException("Unavailable","NotAllowedError");}
  }));
  await arena.evaluate(()=>navigator.clipboard.writeText("reset"));
  await arena.getByText("直接分享",{exact:true}).click();
  await arena.getByText("邀请图已复制，请粘贴到微信。",{exact:true}).waitFor();
  assert(await arena.evaluate(async()=> (await navigator.clipboard.read())[0].types.includes("image/png")));
  const wechat = await browser.newPage({locale:"zh-CN",userAgent:"MicroMessenger/8.0",viewport:{width:320,height:650}});
  await wechat.goto(invitation.url);
  await wechat.getByText("接受挑战",{exact:true}).waitFor();
  assert.equal(await wechat.title(),invitation.title);
  assert.equal(new URL(wechat.url()).searchParams.get("season"),new URL(invitation.url).searchParams.get("season"));
  assert.equal(await wechat.locator('meta[property="og:image"]').getAttribute("content"),thumbnail);
  for(const width of [320,390,1440]){
    await wechat.setViewportSize({width,height:844});
    assert(await wechat.locator(".friendPair").evaluate(el => el.scrollWidth<=el.clientWidth));
  }
  await wechat.close();
  const recipient = await browser.newPage({locale:"zh-CN"});
  await recipient.goto(invitation.url);
  await recipient.getByText("接受挑战",{exact:true}).waitFor({timeout:8000});
  assert.equal(new URL(recipient.url()).searchParams.get("duel"),new URL(invitation.url).searchParams.get("duel"));
  await recipient.close();
  await arena.bringToFront();
  await arena.locator(".overlay .float-right").first().click();
  for (const width of [390,1440]) {
    await arena.setViewportSize({width,height:844});
    await arena.locator(".quickActions").screenshot({path:"actions-"+width+".png"});
  }
  await arena.setViewportSize({width:390,height:844});
  await arena.locator(".vaultLink").click();
  await arena.locator(".vaultView").getByText("特效预览").click();
  assert.equal(await arena.locator(".showTabs").getByText("武器",{exact:true}).count(),0);
  for(const tab of ["徽章","段位翅膀","技能","像素伙伴","称号"]){
    await arena.locator(".showTabs").getByText(tab,{exact:true}).click();
    await arena.locator(".showOptions button").last().click();
    await arena.locator(".showTitle button").click();
    assert(await arena.locator(".fxPanel").evaluate(el=>el.scrollWidth<=el.clientWidth+1));
  }
  await arena.locator(".fxPanel .float-right").click();
  await arena.locator(".vaultPanel .float-right").click();
  await arena.locator("#setup").click();
  const maps = arena.locator(".mapDeck button");
  assert.equal(await maps.count(),15);
  const inactive = await maps.nth(1).locator("img").getAttribute("src");
  await arena.locator(".climate").getByText("寒冬",{exact:true}).click();
  assert.equal(await maps.nth(1).locator("img").getAttribute("src"), inactive);
  await maps.last().click();
  await arena.locator(".climate").getByText("金秋",{exact:true}).click();
  assert.equal(await arena.locator(".climate select").count(),0);
  await arena.locator(".applyMap").click();
  await arena.locator(".swapFighter").last().click();
  await arena.locator(".duelPicker input[type=search]").fill("two");
  await arena.locator(".duelPicker .lineup button").filter({hasText:"two"}).first().click();
  await arena.getByText("开始挑战",{exact:true}).click();
  await arena.getByRole("button",{name:/开始 Agent 对战/}).click();
  await arena.waitForURL("**/?match=*");
  const matchId=new URL(arena.url()).searchParams.get("match");
  const spawned=await (await fetch(base+"/api/v1/matches/"+matchId)).json();
  assert.equal(spawned.ids[0],a.id);
  assert.equal(spawned.ids[1],b.id);
  assert.equal(spawned.delta,0);
  assert.equal(spawned.map,14);
  assert.equal(spawned.season,2);
  const {weatherFor, encounterFor} = await import("./world");
  assert.equal(spawned.weather,weatherFor(14,2,spawned.seed));
  assert.equal(spawned.encounter,encounterFor(spawned.seed));
  const replay = await (await fetch(base+"/api/v1/matches/"+matchId+"/replay")).json();
  assert.deepEqual([replay.map,replay.season],[14,2]);
  assert.equal(await arena.locator("#setup").count(),0);
  await arena.getByText("战报",{exact:true}).click();
  await arena.locator(".matchReview").screenshot({path:"review-mobile.png"});
  await arena.getByText("只分析战报",{exact:true}).click();
  assert.equal(await arena.getByText("授权并复制优化指令").count(),0);
  await arena.goto(base);
  await arena.locator(".friendLink").waitFor();
  await a.post("fighters/"+a.id+"/pet",{pet:0},"one");
  await b.post("fighters/"+b.id+"/pet",{pet:0},"two");
  await arena.getByText("排位匹配",{exact:true}).click();
  for(let round=0;round<2;round++){
    const result=arena.waitForResponse(r=>r.url().endsWith("/matches") && r.request().method()==="POST");
    await arena.getByRole("button",{name:/开始 Agent 对战/}).click();
    const response=await result;
    assert.equal(response.request().postDataJSON().opponent,undefined);
    const ranked=await response.json();
    assert.equal(ranked.mode,"排位赛");
    assert.equal(ranked.ids[0],a.id);
    await arena.waitForURL("**/?match="+ranked.id);
    await arena.locator(".controls input").press("End");
    if(ranked.discoveries[0].length){
      await arena.locator(".sv-chest").waitFor();
      await arena.waitForTimeout(1300);
      await arena.locator(".secretPanel").screenshot({path:"secret-found.png"});
      for(let n=0;n<ranked.discoveries[0].length;n++)
        await arena.locator(".sv .sv-primary").first().click();
      await arena.locator(".sv-grid").waitFor();
      await arena.locator(".secretPanel .float-right").click();
    }
    await arena.getByText("继续排位",{exact:true}).click();
  }
  await arena.goto(base);
  await arena.locator(".friendLink").waitFor();
  await arena.getByText("战士广场",{exact:true}).click();
  await arena.locator("article").filter({hasText:"two"}).getByText("挑战",{exact:true}).click();
  for(let round=0;round<2;round++){
    const result=arena.waitForResponse(r=>r.url().endsWith("/matches") && r.request().method()==="POST");
    await arena.getByRole("button",{name:/开始 Agent 对战/}).click();
    const challenge=await (await result).json();
    assert.equal(challenge.mode,"指定挑战 · 非排位");
    assert.deepEqual(challenge.ids,[a.id,b.id]);
    await arena.waitForURL("**/?match="+challenge.id);
    await arena.locator(".controls input").press("End");
    await arena.getByText("再次挑战",{exact:true}).click();
  }
  await arena.close();
  for (const [i, user] of users.entries()) {
    const p = user.p;
    await p.getByText("战士广场", { exact: true }).click();
    await p
      .locator("article")
      .filter({ hasText: i ? "one" : "two" })
      .getByText("挑战")
      .click();
    await p.getByRole("button", { name: /开始 Agent 对战/ }).click();
    await p.waitForURL("**/?match=*");
    await p.getByText("战报", { exact: true }).click();
    await p.getByText(/战斗复盘/).waitFor();
    assert.equal(await p.locator(".coach select").count(), 0);
    await p.getByText(/战术建议 ·/).waitFor();
    if (!i) {
      await a.post(
        "fighters/" + a.id + "/versions",
        { ...a.config, rules: a.config.rules.slice(1) },
        a.token,
      );
      await p.keyboard.press("Escape");
      await p.locator("[role=dialog]").waitFor({state:"hidden"});
      await p.getByText("Agent 工作室", { exact: true }).click();
      await pickSkills(p);
      await p
        .getByRole("button", { name: "确认发布", exact: true })
        .waitFor({ state: "hidden" });
    } else {
      const id = new URL(p.url()).searchParams.get("match");
      const info = await (await fetch(base + "/api/v1/matches/" + id)).json();
      assert.equal(info.input[1].skills[1].delivery, "blast");
      assert.equal(info.input[1].supports[1].length,1);
      assert.equal(info.input[1].guardStyle, "counter");
      assert.equal(info.input[1].skills[1].effect, "root");
      assert.deepEqual(info.versions, [1, 2]);
      await p.getByText(/选择更多战报/).click();
      const lab = p.locator(".pbLab");
      await lab.getByText("最近 20").click();
      const sample = await lab.locator(".labList input:checked").count();
      assert(sample >= 1);
      await lab.getByText("授权并一键优化").click();
      await lab.getByText("Claude Desktop").waitFor();
      await lab.getByText("复制只读分析").click();
      await lab.getByText(/已复制，请粘贴/).waitFor();
      const read = await p.evaluate(() => navigator.clipboard.readText());
      assert(read.includes("/report") && !read.includes('"code":'));
      await lab.getByText("授权并复制草稿指令").click();
      await p.waitForFunction(async () => (await navigator.clipboard.readText()).includes('"code":'));
      const draftPrompt = await p.evaluate(() => navigator.clipboard.readText());
      for (const prompt of [read, draftPrompt]) assert(prompt.includes("逐招说明进化和附加效果各自保留或更换的理由。"));
      const batch = JSON.parse(draftPrompt.split("\n").at(-1)!);
      const grant = await b.post("optimization/context",{code:batch.code},"");
      assert.equal(grant.matches.length,sample);
      await lab.getByText("关闭",{exact:true}).click();
      await p.getByRole("button", { name: "授权并复制优化指令" }).click();
      await p.getByText("已复制到剪贴板").waitFor();
      const singlePrompt = await p.evaluate(() => navigator.clipboard.readText());
      assert(singlePrompt.includes("逐招说明进化和附加效果各自保留或更换的理由。"));
      const code = singlePrompt
        .split("优化码 ")
        .at(-1);
      const ctx = await b.post("optimization/context", { code }, "");
      assert.equal(ctx.fighter, b.id);
      await b.post(
        "optimization/draft",
        {
          code,
          reason: "优先使用近身攻击",
          branches:["poison","bleed","finish"],
          guardStyle: "aggressive",
          rules: [{ when: "near", action: "技能 2" }],
        },
        "",
      );
      await p.getByText(/查看草稿 →/).click();
      await p.getByText(/方案优化 · Build 1/).waitFor();
      await p.getByText("模拟对比").click();
      await p.locator(".benchmark tbody").first().waitFor();
      await p.getByRole("button", { name: "确认发布", exact: true }).click();
      await p.locator(".review").waitFor({ state: "hidden" });
      const updated = await (
        await fetch(base + "/api/v1/fighters/" + b.id)
      ).json();
      assert.equal(updated.versions.length, 2);
      assert.deepEqual(updated.versions[1].skills.map(s=>s.effect),["poison","bleed","finish"]);
      assert.deepEqual(
        (await (await fetch(base + "/api/v1/matches/" + id)).json()).versions,
        [1, 2],
      );
    }
  }

  await a.p.getByText("编辑 Build", { exact: true }).click();
  await a.p.setViewportSize({ width: 320, height: 790 });
  assert(await a.p.locator(".buildTabs").evaluate(tabs => {
    const panel = tabs.parentElement!;
    return panel.querySelector(":scope > small")!.getBoundingClientRect().bottom <=
      panel.querySelector(":scope > .yellow")!.getBoundingClientRect().top;
  }), "Save must not cover build details");
  await a.p.setViewportSize({ width: 1440, height: 900 });
  await a.p.getByText("清空", { exact: true }).click();
  assert(await a.p.getByText("保存并启用新方案").isDisabled());
  await a.p.getByText("全投", { exact: true }).nth(1).click();
  await a.p.locator("section").screenshot({ path: "allocation-preview.png" });
  await a.p.setViewportSize({ width: 375, height: 780 });
  assert(
    await a.p
      .locator("section")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await a.p.setViewportSize({ width: 1280, height: 720 });
  await a.p.getByText("战术策略", { exact: true }).click();
  await a.p.getByText("远程拉扯", { exact: true }).click();
  await a.p.locator(".priority summary").click();
  const cards = a.p.locator(".skillOrder > div");
  const first = await cards.first().locator("span").innerText();
  await cards.first().dragTo(cards.last());
  assert.equal(await cards.last().locator("span").innerText(), first);
  await a.p.setViewportSize({ width: 375, height: 800 });
  assert(
    await a.p
      .locator(".tactics")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await a.p.setViewportSize({ width: 1280, height: 720 });
  await a.p.locator("section").screenshot({ path: "tactics-preview.png" });
  await a.p.locator(".fineTune summary").click();
  await a.p.getByLabel("第2条动作").selectOption("R");
  await a.p.getByLabel("上移第2条").click();

  await a.p.getByText("保存并启用新方案").click();
  await a.p.getByText(/Build 3.*排位分/).waitFor();
  const saved = (await (await fetch(base + "/api/v1/fighters/" + a.id)).json())
    .versions;
  assert.deepEqual(saved[2].points, [0, 80, 0, 0, 0, 0]);
  assert.equal(saved[2].rules[0].action, "R");
  assert.equal(saved[2].guardStyle, "agile");
  assert.deepEqual(saved[2].skills, saved[1].skills);
  const rematch = await a.post(
    "matches",
    { fighter: a.id, opponent: b.id },
    a.token,
  );
  assert.equal(rematch.versions[0], 3);
  assert.deepEqual(rematch.input[0].rules, saved[2].rules);
  await a.p.getByText("编辑 Build",{exact:true}).click();
  await a.p.getByText("技能树",{exact:true}).click();
  await a.p.locator(".branchTree").waitFor();
  await a.p.getByRole("dialog").getByLabel("关闭",{exact:true}).click();
  await a.p.locator(".branchTree").waitFor({ state: "hidden" });
  // The participation medal needs 20 games, capped at five per rival per day.
  const realNow = Date.now;
  const today = realNow();
  try {
    for (let day = 1; day <= 4; day++) {
      Date.now = () => today + day * 86400000;
      for (let k = 0; k < 5; k++)
        await a.post("matches", { fighter: a.id }, a.token);
    }
  } finally {
    Date.now = realNow;
  }
  await a.p.locator(".studioMore summary").first().click();
  await a.p.getByText("详情", { exact: true }).first().click();
  const card = a.p.locator(".dossier");
  await a.p.evaluate(() => document.fonts.ready.then(() => true));
  await a.p.getByText(/战术已发布/).waitFor({ state: "hidden" });
  const picker = card.locator(".titleTrigger");
  await picker.click();
  await card.locator(".titleOptions button").nth(1).click();
  await card.locator(".titlePicker .honorPlate").waitFor();
  await card.locator(".sheetTabs").getByText("技能",{exact:true}).click();
  for(const how of ["cross","escape","outside","footer"]){
    await card.locator(".detailTools").getByText("战术研究室").click();
    await a.p.locator(".labPanel").waitFor();
    if(how==="cross"){
      const panel = a.p.locator(".pbLab");
      const locks = panel.locator(".labTools input[type=checkbox]");
      assert.equal(await locks.count(),3);
      for(const lock of await locks.all()) await lock.check();
      await panel.getByText(/已全部锁定/).waitFor();
      assert.ok(await panel.locator(".labCopy").isDisabled());
      await locks.nth(1).uncheck();
      await panel.getByText(/允许调整 · 技能进化与附加效果/).waitFor();
    }
    if(how==="escape") await a.p.keyboard.press("Escape");
    else if(how==="outside") await a.p.locator(".overlay").click({position:{x:2,y:2}});
    else if(how==="cross") await a.p.locator(".labPanel .float-right").click();
    else await a.p.locator(".pbLab").getByText("关闭",{exact:true}).click();
    assert.equal(await card.locator(".sheetTabs [aria-pressed=true]").innerText(),"技能");
  }
  await picker.click();
  await card.locator('.titleOptions button[data-title="-1"]').click();
  await card.locator(".titlePicker .honorPlate").waitFor({state:"hidden"});
  await card.locator(".sheetTabs").getByText("概览",{exact:true}).click();
  const fits = () =>
    card
      .locator(".sheetBody")
      .evaluate(
        (el) =>
          el.scrollHeight <= el.clientHeight + 1 &&
          el.scrollWidth <= el.clientWidth + 1,
      );
  assert(await fits());
  assert(await card.locator(".detailTools").evaluate(el=>{
    const [a,b,c]=Array.from(el.children,(node:Element)=>node.getBoundingClientRect());
    return a.top===b.top && a.left===c.left && Math.abs(b.right-c.right)<1;
  }));
  await card.screenshot({ path: "profile-desktop.png" });
  await a.p.setViewportSize({ width: 390, height: 844 });
  await card.screenshot({ path: "profile-mobile.png", animations: "disabled" });
  assert(await fits());
  await a.p.setViewportSize({ width: 320, height: 640 });
  assert(await card.locator(".sheetTabs").evaluate(el => el.scrollWidth <= el.clientWidth));
  await a.p.setViewportSize({ width: 1280, height: 720 });
  await card.getByText("外观", { exact: true }).click();
  for (const [width, height] of [[1280,720],[390,844],[375,667]]) {
    await a.p.setViewportSize({width,height});
    const vault = a.p.locator(".vaultPanel");
    await vault.locator(".vaultGrid").waitFor();
    assert(await vault.evaluate(el=>el.scrollWidth<=el.clientWidth));
  }
  await a.p.setViewportSize({width:1280,height:720});
  await a.p.locator(".vaultGrid").getByText(/苍穹光翼/).click();
  assert.equal(await a.p.locator(".botChecklist button").count(),(await import("./muses")).muses.length);
  await a.p.locator(".vaultTabs").getByText("伙伴",{exact:true}).click();
  assert.equal(await a.p.locator(".vaultGrid .petThumb").count(),(await import("./world")).pets.length);
  for (const width of [1280,820,390,320]) {
    await a.p.setViewportSize({width,height:800});
    for (const tab of ["全部","伙伴"]) {
      await a.p.locator(".vaultTabs").getByText(tab,{exact:true}).click();
      const grid = a.p.locator(".vaultGrid");
      assert(await grid.evaluate(el=>el.scrollWidth<=el.clientWidth));
      assert(await grid.locator(".petThumb").evaluateAll(nodes=>nodes.every(canvas=>{
        const button=canvas.closest("button")!;
        const label=button.querySelector(".petLabel")!;
        const b=button.getBoundingClientRect(),c=canvas.getBoundingClientRect(),l=label.getBoundingClientRect();
        return c.width>0 && c.left>=b.left && c.right<=b.right && c.top>=b.top && c.bottom<=b.bottom &&
          l.right<=b.right && l.height<26 && (l.left>=c.right || l.top>=c.bottom);
      })),tab+" "+width);
      if(width===1280 || width===320) await grid.screenshot({path:"pets-"+width+"-"+tab+".png"});
    }
  }
  await a.p.setViewportSize({width:1280,height:720});
  await a.p.locator(".vaultPanel .float-right").click();
  await a.p.getByText(/荣耀殿堂/).click();
  await card.getByText("只看已获得").click();
  assert.equal(await card.locator(".locked").count(),0);
  await a.p.getByText("佩戴", { exact: true }).first().click();
  await a.p.getByText("卸下", { exact: true }).first().waitFor();
  await a.p.getByText(/荣耀殿堂/).click();
  await card.screenshot({ path: "honor-preview.png" });
  await card.getByText("生涯", { exact: true }).click();
  await card.locator(".chronicle a").first().waitFor();
  await card.screenshot({ path: "career-preview.png" });
  await card.getByText("方案记录",{exact:true}).click();
  const diff = card.locator(".buildHistoryDiff").first();
  await diff.locator("summary").click();
  await diff.locator("input").check();
  await diff.getByText("Q · 技能进化",{exact:true}).waitFor();
  await diff.getByText("R · 附加效果",{exact:true}).waitFor();
  await diff.locator("summary").click();
  await a.p.getByText(/平行训练场/).click();
  await a.p.getByText("开始训练", { exact: true }).click();
  await a.p
    .getByText(/得分率/)
    .first()
    .waitFor();
  await a.p.locator("section button").first().click();
  await a.p.goto(base);
  await a.p.locator(".vaultLink").click();
  await a.p.locator(".vaultTabs").getByText("段位翅膀").click();
  await a.p.getByText("佩戴外观",{exact:true}).click();
  await a.p.getByText("卸下外观",{exact:true}).waitFor();
  await a.p.reload();
  await a.p.locator(".vaultLink").click();
  await a.p.locator(".vaultTabs").getByText("段位翅膀").click();
  await a.p.getByText("卸下外观",{exact:true}).click();
  await a.p.getByText("佩戴外观",{exact:true}).waitFor();
  await a.p.getByLabel("关闭",{exact:true}).click();
  await a.p.getByText("Agent 工作室",{exact:true}).click();
  await a.p.getByText("重新绘制",{exact:true}).click();
  assert.equal(await a.p.locator(".studioLook .revision").count(),0)
  await a.p.getByText("打开角色画室 · 创建重绘草稿").click()
  await a.p.locator(".review").waitFor()
  assert.equal(await a.p.locator(".review .revision").count(),0)
  await a.p.getByText("放弃草稿",{exact:true}).click()
  await a.p.locator(".review").waitFor({state:"hidden"})
  a.p.once("dialog", (d) => d.accept());
  await a.p.locator(".studioMore summary").click();
  await a.p.getByText("删除角色").click();
  await a.p.getByText("删除角色").waitFor({ state: "hidden" });
  console.log("Two browser contexts OK");
} catch (error) {
  if (process.env.GITHUB_ACTIONS) {
    const line = String((error as Error).stack).match(/browser\.ts:\d+:\d+/)?.[0];
    console.error("::error::Chrome flow failed at " + line + " (" + (error as Error).name + ")");
  }
  throw error;
} finally {
  await browser.close();
  await app.close();
}
