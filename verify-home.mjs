import { chromium } from "playwright";
const b=await chromium.launch({channel:"chrome"});
try{
 const p=await b.newPage({viewport:{width:1366,height:768}});
 const errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 p.on("console",m=>{if(m.type()==="error") errors.push("console:"+m.text())});
 await p.goto("http://127.0.0.1:3210/",{waitUntil:"networkidle"});
 await p.screenshot({path:"home-new.png",fullPage:true});
 console.log("title",await p.title());
 console.log("viewport",await p.locator("body").innerText().then(x=>x.slice(0,1200)));
 console.log("cta",await p.getByRole("button",{name:/立即试玩|开始挑战/}).count());
 console.log("errors",JSON.stringify(errors));
 await p.setViewportSize({width:390,height:844});
 await p.screenshot({path:"home-new-mobile.png",fullPage:true});
 console.log("mobile cta visible",await p.getByRole("button",{name:/立即试玩|开始挑战/}).isVisible());
}finally{await b.close()}
