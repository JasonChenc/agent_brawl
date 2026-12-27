import {chromium} from "playwright";
import assert from "node:assert/strict";
const b=await chromium.launch({channel:"chrome"});try{
const p=await b.newPage(),base="http://127.0.0.1:3210";p.setDefaultTimeout(5000);
const errors=[];p.on("pageerror",e=>errors.push(e.message));
for(let i=0;i<6;i++){
const m=await (await fetch(base+"/api/v1/matches",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({fighter:"bot4",opponent:"bot1",map:1})})).json();
const walls=[[250,260],[830,260],[540,95],[540,425]];
const cover=m.events.find(e=>e.type==="shelter");
const frame=m.frames.findIndex(f=>f.some(([x,y])=>walls.some(([u,v])=>Math.abs(u-x)<30&&v-y>60&&v-y<100)));
if(!cover||frame<0)continue;
await p.goto(base+"/?match="+m.id);await p.getByText(/极光冰港 · 机器人/).waitFor();await p.getByTitle("播放或暂停").click();
for(const [name,t] of [["shelter",cover.t],["depth",frame]]){
await p.getByLabel("回放进度").evaluate((el,t)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,String(t));el.dispatchEvent(new Event("input",{bubbles:true}))},t);
await p.waitForTimeout(250);
await p.locator(".stage").screenshot({path:name+".png"});
}
console.log(m.id,cover.t,frame);assert.deepEqual(errors,[]);break;
}
}finally{await b.close()}
