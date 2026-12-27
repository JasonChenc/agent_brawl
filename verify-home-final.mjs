import { chromium } from "playwright";
const b=await chromium.launch({channel:"chrome"});
try{
 for(const [w,h,n] of [[1366,768,"home-final.png"],[390,844,"home-final-mobile.png"]]){
  const p=await b.newPage({viewport:{width:w,height:h}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(m.type()==="error")errors.push("console:"+m.text())});
  await p.goto("http://127.0.0.1:3210/",{waitUntil:"networkidle"});
  console.log(n,"hero",await p.locator(".lobby").boundingBox(),"cta",await p.getByRole("button",{name:/立即试玩/}).boundingBox());
  await p.getByRole("button",{name:/立即试玩/}).click();
  console.log(n,"trial visible",await p.getByText("场地试炼").count(),await p.getByText("外部技能试炼").count(),"agent",await p.getByRole("button",{name:/Agent 决策/}).count());
  await p.screenshot({path:n,fullPage:true});
  console.log("errors",errors);
  await p.close();
 }
}finally{await b.close()}
