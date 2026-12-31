import assert from "node:assert/strict";
import sharp from "sharp";
import { packAtlas } from "./atlasPack";
import { atlasService } from "./atlasService";
import {formsFor,variantIndex,planVariants,supportedForms} from "./variantForms";
import { presets } from "./engine";
// Offline contract test. No network or paid provider calls.
const sprite = async (background: string) =>
  sharp({
    create: { width: 4096, height: 4096, channels: 4, background: "#00000000" },
  })
    .composite(
      Array.from({ length: 36 }, (_, i) => ({
        input: {
          create: { width: 180, height: 230, channels: 4 as const, background },
        },
        left: 200 + (i % 6) * 682,
        top: 160 + Math.floor(i / 6) * 682,
      })),
    )
    .png()
    .toBuffer();
const first = await sprite("#ff0000"),
  second = await sprite("#00ff00");
const base = await packAtlas(first);
for (const part of ["skills", "body"]) {
  const result = await packAtlas(second, part, base);
  const data = await sharp(result).raw().toBuffer();
  for (let i = 0; i < 36; i++) {
    const group = i < 18 ? "body" : "skills";
    const offset =
      ((Math.floor(i / 6) * 512 + (i < 18 ? 420 : 256)) * 3072 +
        (i % 6) * 512 +
        256) *
      4;
    assert.equal(data[offset + 1], part === group ? 255 : 0);
    assert.equal(data[offset], part === group ? 0 : 255);
  }
}
// A partial redraw on a legacy sheet must preserve untouched groups.
const legacy = await sharp(base).resize(2240).webp({lossless:true}).toBuffer();
await assert.rejects(packAtlas(second,"body",legacy));
await assert.rejects(packAtlas(second,"weapon",base));
const {weaponFit,shortBlade,validFrames}=await import("./calibration");
const {basicMode}=await import("./engine");
assert.ok(shortBlade("寒汐刃 · 左手匕首"));
assert.ok(!shortBlade("长剑"));
assert.ok(validFrames(weaponFit(true)));
assert.ok(weaponFit(true)[0].grip[0]>0);
assert.ok(weaponFit(true)[0].weaponScale<weaponFit(false)[0].weaponScale);
assert.equal(basicMode({basicMode:"close"}).reach,110);
assert.equal(basicMode({basicMode:"cast"}).reach,260);
const {shortWeapon}=await import("./playerAtlas");
const {dashTravel,skillTile,effectSize}=await import("./atlasMotion");
const {atlasPrompt,variantPrompt}=await import("./atlasProvider");
assert.equal(shortWeapon("右手单手持一把及肩长的直剑，黄铜护手，橙红剑穗"),"直剑");
assert.equal(shortWeapon("寒汐刃"),"寒汐刃");
assert.equal(dashTravel(0),0);
assert.equal(dashTravel(1),1);
for(let slot=0;slot<3;slot++){
  const f={basicMode:"shot",atlasProjectile:true,skills:[0,1,2].map(j=>({delivery:j===slot?"dash":"bolt"}))};
  assert.equal(skillTile(f,slot,0),[20,24,30][slot]);
  assert.equal(skillTile(f,slot,1),[23,29,35][slot]);
  assert.match(atlasPrompt(f,"","","all",0),new RegExp("Row "+(slot+4)+".*BODY DASH"));
}
assert.deepEqual(effectSize("fan",435,144),{width:216,height:144});
assert.deepEqual(effectSize("beam",435,144),{width:435,height:72});
assert.equal(effectSize("pulse",460,102).width,240);
assert.equal(effectSize("spin",180,102).width,180);
for(const delivery of ["bolt","homing","returner","burst","thrust","fan","beam","link","sweep"]){
  const p=atlasPrompt({basicMode:"close",skills:[{delivery},{delivery:"pulse"}]},"","","all",0);
  assert.match(p,/Row 4: .*horizontally RIGHT/);
  assert.doesNotMatch(p,/Row 5: .*horizontally RIGHT/);
}
const {validForms,slotForms,baseDelivery}=await import("./engine");
assert.deepEqual(new Set(slotForms.flat()),new Set(Object.keys(baseDelivery)));
for(const kind of Object.keys(baseDelivery)){
  for(const slot of [0,1,2]){
    const forms=["bolt","mine","rain"];
    forms[slot]=kind;
    assert.equal(validForms(forms),slotForms[slot].includes(kind),kind+" slot "+slot);
  }
}
let coverage=0;
for(const [slot,options] of slotForms.entries()){
  for(const delivery of options){
    const originals=["dash","blast","fan"];
    originals[slot]=delivery;
    const skills=originals.map(delivery=>({delivery}));
    const f={skills,atlasForms:originals,variantArt:true,variantPlan:planVariants(skills)};
    const moves=formsFor(f,slot);
    for(const legacy of [{skills},{skills,atlasForms:originals}]){
      assert.deepEqual(formsFor(legacy,slot),moves);
      const invalid=[...originals];
      invalid[slot]=options.find(k=>!moves.includes(k))!;
      assert(!supportedForms(legacy,invalid));
    }
    const prompt=variantPrompt(f);
    assert.match(prompt,/TRUE ALPHA ZERO/);
    assert.doesNotMatch(prompt,/undefined|null/);
    const lines=prompt.split("\n").filter(s=>s.startsWith("ROW "));
    assert.equal(lines.length,9);
    for(let j=0;j<3;j++){
      const row=slot*3+j;
      const prefix="ROW "+(row+1)+" from reference strip "+(slot+1)+" ["+delivery+" -> "+moves[j+1]+"] ";
      assert(lines[row].startsWith(prefix)&&lines[row].length>prefix.length+30);
      coverage++;
    }
    assert.equal(moves.length,4);
    assert.equal(new Set(moves).size,4);
    for(const [index,k] of moves.entries()){
      const equipped=originals.map((v,i)=>slot===i?k:v);
      assert(validForms(equipped)&&supportedForms(f,equipped));
      assert.equal(variantIndex({...f,skills:equipped.map(delivery=>({delivery}))},slot),index===0?-1:slot*3+index-1);
    }
  }
}
assert.equal(coverage,102);
console.log("Verified",coverage,"variant prompt rows");
assert.deepEqual(planVariants(["dash","blast","fan"].map(delivery=>({delivery}))),
  ["bolt","combo","thrust","mine","pulse","homing","burst","returner","homing"]);
assert(!validForms(["rain","pulse","dash"]));
assert(validForms(["rain","pulse","dash"],[{delivery:"rain"}]));
const {useSkillFx}=await import("./atlasMotion");
const changed={atlasForms:["bolt"],skills:[{delivery:"sweep"}]};
assert(useSkillFx(changed,0));
assert(!useSkillFx({...changed,atlasForms:["sweep"]},0));
assert(useSkillFx({...changed,atlasForms:["sweep"],fxAuto:1},0));
const orig = global.fetch;
const key = process.env.TOKEN_LINK_API_KEY;
try {
  process.env.TOKEN_LINK_API_KEY = "test-only";
  const variant=await sharp({create:{width:4096,height:4096,channels:4,background:"#00000000"}}).composite(
    Array.from({length:36},(_,i)=>({input:{create:{width:170,height:165,channels:4 as const,background:"#ff8040"}},left:400+i%4*1024,top:120+Math.floor(i/4)*455}))
  ).png().toBuffer();
  let calls = 0;
  global.fetch = async (url, opts) => {
    if(opts.body instanceof FormData){
      assert(String(url).endsWith("/edits/async"));
      assert.match(String(opts.body.get("prompt")),/NINE horizontal rows/);
      assert.equal(opts.body.get("background"),"transparent");
      calls++;
      return Response.json({data:[{b64_json:variant.toString("base64")}]});
    }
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
      { owner: "one", draft: { id: "d", config: { ...presets[0],skills:presets[0].skills.map((s,i)=>({...s,delivery:["dash","pulse","dash"][i]})) } } },
    ],
    fighters: [],
    imageAccounts: { one: { used: 9 } },
  };
  let report:any,getVariant:any;
  const service = atlasService({
    app: { get(path,handler) {if(path.includes("/variant/"))getVariant=handler},post(_path,_opts,handler){report=handler} },
    test: true,
    run: async (_, fn) => fn(state),
    check: (ok, msg) => {
      if (!ok) throw Error(msg);
    },
  });
  state.agents[0].draft.tree=true;
  const payload = { target: "all", weaponTitle:"玉笔", weapon: "右手握一支玉笔", description: "墨浪",deliveries:["bolt","blast","fan"] };
  const send = (user = "one", body: any = payload) =>
    service.handle(user, "d", body, true);
  await assert.rejects(send("two"));
  await assert.rejects(send("one",{...payload,deliveries:["dash","unknown","pulse"]}));
  await assert.rejects(send("one",{...payload,weaponTitle:"a".repeat(11)}));
  await assert.rejects(send("one",{...payload,basicMode:"reach"}));
  await assert.rejects(send("one", { ...payload, prompt: "raw" }));
  await send();
  await assert.rejects(send(), /已有/);
  for (let i = 0; i < 150 && state.imageAccounts.one.job; i++)
    await new Promise((r) => setTimeout(r, 100));
  assert.ok(state.agents[0].draft.config.atlas);
  await assert.rejects(send(), /用完/);
  assert.equal(calls, 2);assert.equal(state.agents[0].draft.config.variantArt,true);
  const d=state.agents[0].draft;
  const atlas=d.config.atlas;
  assert.deepEqual(d.config.atlasForms,["dash","pulse","dash"]);
  assert.equal(d.config.atlasDash,5);
  for(let i=0;i<3;i++){
    const forms=formsFor(d.config,i);
    assert.equal(new Set(forms).size,4);
    for(const [j,delivery] of forms.entries()){
      const f={...d.config,skills:d.config.skills.map((s,k)=>k===i?{...s,delivery}:s)};
      assert.equal(variantIndex(f,i),j?3*i+j-1:-1);
      if(!j)continue;
      const bytes=await getVariant({params:{id:atlas,index:String(variantIndex(f,i))}},
        {header(){return this},type(){return this},send(b){return b}});
      const m=await sharp(bytes).metadata();
      assert.deepEqual([m.width,m.height,m.hasAlpha],[1280,320,true]);
    }
  }
  assert.equal(d.config.weaponTitle,"玉笔");
  assert.equal(d.config.weaponName,payload.weapon);
  const {code}=await service.authorize("one","d",{atlas});
  const req={headers:{authorization:"Bearer "+code},body:{atlas,cell:12,reason:"wrong"}};
  assert.equal((await report(req)).remaining,1);
  assert.equal(d.config.atlas,undefined);
  assert.equal(d.config.weaponTitle,undefined);
  assert.equal(d.config.atlasDash,undefined);
  await assert.rejects(report(req));
  assert.equal(state.imageAccounts.one.used,9);
  assert.equal((await service.handle("one","d",{},false)).failure.cell,12);
  global.fetch=async(_,o)=>Response.json({data:[{b64_json:(o.body instanceof FormData && String(o.body.get("prompt")).includes("NINE horizontal")?variant:second).toString("base64")}]});
  d.config.atlas=atlas;
  await send("one",{...payload,target:"skills"});
  while(state.imageAccounts.one.job)await new Promise(r=>setTimeout(r,50));
  const replacement=d.config.atlas;
  assert.notEqual(replacement,atlas);
  const grant=await service.authorize("one","d",{atlas:replacement});
  const partial={headers:{authorization:"Bearer "+grant.code},body:{atlas:replacement,cell:1,reason:"crop"}};
  await assert.rejects(report(partial));
  partial.body.cell=19;
  await report(partial);
  assert.equal(d.config.atlas,atlas);
  assert.equal(state.imageAccounts.one.used,9);
  global.fetch=async(_,o)=>Response.json({data:[{b64_json:(o.body instanceof FormData?Buffer.from("bad"):first).toString("base64")}]});
  await send();
  while(state.imageAccounts.one.job)await new Promise(r=>setTimeout(r,50));
  assert.equal(state.imageAccounts.one.used,9);
  assert.equal(d.config.atlas,atlas);
  assert.ok((await service.handle("one","d",{},false)).failed);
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

