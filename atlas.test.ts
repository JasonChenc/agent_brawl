import {atlasPrompt,variantPrompt} from "./atlasProvider";
import {selfForms} from "./selfSkills";
import {optionsFor} from "./supports";
import assert from "node:assert/strict";
import sharp from "sharp";
import { packAtlas } from "./atlasPack";
import { atlasService } from "./atlasService";
import {variantIndex} from "./variantForms";
import { presets } from "./engine";
for(const delivery of Object.keys(selfForms)){
  const f={...presets[0],skills:[{delivery}]};
  assert.match(atlasPrompt(f,"","","all",0),/Keep face and chest space transparent/);
  assert.equal(variantPrompt(f).split("Open center.").length-1,3);
}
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
const {shortWeapon,fitPose,standingBounds}=await import("./playerAtlas");
// Off-centre stances, a wide weapon and oversized transparent padding.
for (const [left,right,top,bottom] of [[1,98,35,79],[22,51,1,99],[72,92,61,89],[0,0,0,0]]) {
  const data=new Uint8ClampedArray(100*100*4);
  for(let y=top;y<bottom;y++)for(let x=left;x<right;x++)data[(100*y+x)*4+3]=255;
  const canvas={width:100,getContext:()=>({getImageData:()=>({data})})} as unknown as HTMLCanvasElement;
  const bounds=standingBounds(canvas);
  const pose=fitPose(bounds,89,58,110);
  assert(pose.size>0 && pose.size<=110);
  assert(pose.left+(bounds.center-bounds.width/2)*pose.size>=-44.501);
  assert(pose.left+(bounds.center+bounds.width/2)*pose.size<=44.501);
  assert(pose.top+bounds.top*pose.size>=-58.001);
  assert(Math.abs(pose.top+(bounds.top+bounds.height)*pose.size)<.001);
}
for(const [file,columns,rows] of [["runes",6,6],["burst",4,4],["edges",1,4]] as const){
  const {data,info}=await sharp("public/shared/arena/"+file+".webp").raw().toBuffer({resolveWithObject:true});
  assert.equal(info.channels,4);
  const size=info.width/columns;
  const height=info.height/rows;
  for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
    let ink=0;
    for(let y=0;y<height;y++)for(let x=0;x<size;x++)
      if(data[((j*height+y)*info.width+i*size+x)*4+3]>64)ink++;
    assert(ink>size*height*.003 && ink<size*height*.9,file+" "+i+" "+j);
  }
}
const {dashTravel,skillTile,effectSize,rainTarget}=await import("./atlasMotion");
{
  const {areas,phases,shapes}=await import("./attacks");
  const {modifiers}=await import("./supports");
  for (const key of ["",...optionsFor("rain")]) {
    const mod=modifiers(key?[key]:[]);
    const times=phases("rain",mod.key,mod.speed,260)??shapes.rain.times;
    const shot={kind:"rain",x:450,y:155,fromX:190,fromY:155,areaScale:mod.area,times};
    for (const calm of [true,false]) {
      for (let tick=-1;tick<=times.at(-1)+1;tick++) {
        const arcs:number[][]=[];
        const ctx={save(){},restore(){},scale(){},beginPath(){},moveTo(){},fill(){},stroke(){},globalAlpha:1,
          arc(...args:number[]){arcs.push(args)}} as unknown as CanvasRenderingContext2D;
        rainTarget(ctx,shot,tick,.72,"#fff",calm);
        const n=times.findIndex(t=>t>tick);
        if(tick<0 || n<0 || times[n]-tick>6) assert.equal(arcs.length,0);
        else {
          const [zone]=areas(shot,n,{x:190,y:155});
          assert.equal(arcs.length,4);
          for (const [i,arc] of arcs.entries()) {
            assert.deepEqual(arc.slice(0,3),[zone.x,zone.y,zone.r]);
            assert(Math.abs((arc[3]+arc[4])/2-i*Math.PI/2)<1e-6);
            assert(arc[4]>arc[3] && arc[4]-arc[3]<Math.PI/4);
          }
        }
      }
    }
  }
}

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
assert.equal(effectSize("spin",340,144).width,340);
for(const delivery of ["bolt","homing","returner","burst","thrust","fan","beam","link","sweep"]){
  const p=atlasPrompt({basicMode:"close",skills:[{delivery},{delivery:"pulse"}]},"","","all",0);
  assert.match(p,/Row 4: .*horizontally RIGHT/);
  assert.doesNotMatch(p,/Row 5: .*horizontally RIGHT/);
}
const {validForms,slotForms,creationDelivery,baseDelivery}=await import("./engine");
assert.deepEqual(new Set(slotForms.flat()),new Set(Object.keys(creationDelivery)));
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
    const skills=["dash","blast","fan"].map((v,i)=>({delivery:i===slot?delivery:v}));
    const f={skills,evolutionArt:true};
    const prompt=variantPrompt(f);
    assert.match(prompt,/TRUE ALPHA ZERO/);
    assert.doesNotMatch(prompt,/undefined|null/);
    const lines=prompt.split("\n").filter(s=>s.startsWith("ROW "));
    assert.equal(lines.length,9);
    assert.equal(variantIndex(f,slot),-1);
    for(const [j,key] of optionsFor(delivery).entries()){
      const row=slot*3+j;
      const prefix="ROW "+(row+1)+" from reference strip "+(slot+1)+" ["+delivery+" + "+key+"] ";
      assert(lines[row].startsWith(prefix)&&lines[row].length>prefix.length+20);
      assert.equal(variantIndex({...f,supports:skills.map((_,i)=>i===slot?[key]:[])},slot),row);
      coverage++;
    }
  }
}
assert.equal(coverage,slotForms.flat().length*3);
console.log("Verified",coverage,"evolution prompt rows");
assert(!validForms(["rain","pulse","dash"]));
assert(!validForms(["burst","homing","ring"]));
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
  state.imageCapacity={limit:1,version:1};
  const web=atlasService({app:{get(){},post(){}},test:true,external:true,
    run:async(_,fn)=>fn(state),check:(ok,msg)=>{if(!ok)throw Error(msg)}});
  const isolated=structuredClone(state);
  assert.equal((await web.handle("one","d",payload,true)).queued,true);
  assert.equal(state.imageAccounts.one.checkpoint.queued,true);
  assert.equal(calls,0);
  Object.assign(state,isolated);
  state.imageAccounts.other={job:"active",checkpoint:{lease:Date.now()+60000}};
  await assert.rejects(send(),/画室繁忙/);
  delete state.imageAccounts.other;
  state.imageCapacity.limit=0;
  await assert.rejects(send(),/画室繁忙/);
  assert.equal(calls,0);
  assert.deepEqual(state.imageAccounts.one,{used:9});
  state.imageCapacity.limit=1;
  state.imageCapacity.queue=1;
  state.imageAccounts.other={job:"active",checkpoint:{lease:Date.now()+60000}};
  assert.equal((await send()).queued,true);
  assert.equal(calls,0);
  await service.recover();
  assert.equal(calls,0);
  delete state.imageAccounts.other;
  state.imageAccounts.invalid={job:"invalid",start:1,draftId:"missing",checkpoint:{queued:true,worker:"old",params:payload}};
  await Promise.all([service.recover(),service.recover()]);
  assert.equal(state.imageAccounts.invalid.checkpoint.queued,true);
  delete state.imageAccounts.invalid;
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
    assert.equal(d.config.evolutionArt,true);
    assert.equal(variantIndex(d.config,i),-1);
    for(const [j,key] of optionsFor(d.config.skills[i].delivery).entries()){
      const f={...d.config,supports:d.config.skills.map((_,k)=>k===i?[key]:[])};
      assert.equal(variantIndex(f,i),3*i+j);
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
  const account=state.imageAccounts.one
  const reads:string[]=[]
  global.fetch=async(url,opts)=>{
    assert.equal(opts.method,"GET")
    const task=String(url).split("/").at(-1)
    reads.push(task)
    return Response.json({status:"completed",data:[{b64_json:(task==="base"?first:variant).toString("base64")}]})
  }
  const checkpoint={worker:"previous",lease:0,params:payload,config:structuredClone(d.config),main:"base",editing:true,variant:"forms"}
  Object.assign(account,{job:"resume-test",draftId:"d",checkpoint:{...checkpoint,variant:null}})
  await service.recover()
  assert.equal(reads.length,0)
  account.checkpoint=checkpoint
  state.imageAccounts.stale={job:"abandoned",start:1,draftId:"missing",checkpoint:{queued:true,worker:"stale",params:payload}}
  await Promise.all([service.recover(),service.recover()])
  for(let i=0;i<200&&account.job;i++)await new Promise(r=>setTimeout(r,50))
  assert.deepEqual(reads,["base","forms"])
  assert.equal(state.imageAccounts.stale.checkpoint.queued,true)
  assert.equal(account.used,10)
  assert.equal(d.config.atlas,"resume-test")
  assert.equal(account.checkpoint,undefined)
  console.log("Concurrent atlas recovery and single settlement passed")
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
