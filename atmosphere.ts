import { sheet } from "./pixel";
import { moonGrove } from "./moonGrove";
import { landscape, animateLandscape } from "./landscapes";
import { weatherFor } from "./world";

export function livingScene(id: number, season: number, seed: number, backdrop?: (clock:number)=>HTMLCanvasElement, preview = false) {
  if(id===0)backdrop??=moonGrove(season);
  const base=backdrop?backdrop(0):landscape(id,false,season);
  const layer=sheet(1080,520),{c,rect:r}=layer;
  c.imageSmoothingEnabled=false;
  const weather=weatherFor(id,season,seed);
  const outdoor=[0,3,4,8].includes(id);
  const tint=outdoor?["#ffaba618","#37e2cd0c","#ff952920","#c5edff48"][season]:
    ["#ee88b11a","#10bbda12","#ff853326","#91caff38"][season];
  const fleck = ["#ffbbde", "#fffb89", "#ff9739", "#edfbff"][season];
  const rain = ["细雨", "阵雨", "秋雨"].includes(weather);
  const calm = !preview && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const sin = Math.sin;
  const detail=terrain(id,season,rain);
  let last = -1;
  return (clock: number) => {
    const t = calm ? 0 : Math.floor(clock / 2) * 2;
    if (t === last) return c.canvas;
    last = t;
    c.setTransform(2,0,0,2,0,0);
    c.drawImage(backdrop ? backdrop(t) : base, 0, 0);
    if (id >= 3) animateLandscape(layer, id, t);
    r(tint, 0, 0, 540, 260);
    c.drawImage(detail,0,0,540,260);
    if (rain) r("#243a6080", 0, 0, 540, 260);
    if(season===3 && (id===2||id===8)){
      for(let i=0;i<10;i++){
        const x=(71*i+t*.33)%710-160;
        for(let j=0;j<7;j++)r("#dfedff0c",x+j*5,90+i*15+j,130-j*7,8);
      }
    }
    if (id === 1 || (id === 7 && season === 3)) {
      for (let x = 0; x < 540; x += 2) {
        const y =
          20 + 8 * sin(x * 0.025 + t * 0.04) + 7 * sin(x * 0.042 - t * 0.018);
        r("#62ffe533", x, y, 2, 3);
        r("#70fed616", x, y - 13, 2, 13);
      }
    }
    if (id === 2) {
      for (const x of [8, 512])
        for (let k = 0; k < 12; k++) {
          const y = 98 + ((k * 17 + t * 0.48) % 156);
          r("#ffb235a0", x + 6 * sin(t * 0.14 + k), y, 9, 2);
          r("#ffe47298", x + 4 * sin(t * 0.18 + k), y, 3);
        }
    }
    if (id === 4) {
      for (let k = 0; k < 52; k++)
        r(
          "#fdffdf9a",
          (k * 71 + t * 0.6) % 540,
          78 + ((k * 53) % 130),
          3 + 2 * sin(k + t * 0.2),
        );
      const beam = sin(t * 0.044);
      layer.poly(
        "#fff1bd40",
        415,
        13,
        415 + 110 * beam,
        8,
        415 + 110 * beam,
        27,
      );
    }
    if (id === 0 || id === 3 || id === 5) {
      for (let i = 0; i < 120; i++) {
        const x = (i * 137) % 540,
          y = 255 - ((i * i) % 11);
        if (season === 3) r("#d8edffb3", x, y, 8, 260 - y);
        else if (season !== 1) {
          r(fleck, x, y, 3, 2);
          r("#ffdf9c", x + 1, y - 1);
        }
      }
    }
    for (let i = 0; i < (rain?138:season===3?96:64); i++) {
      const k = i * 131 + (seed % 181);
      const x = (k * 7 + t * 0.41 + 7 * sin(i + t * 0.046) + 540) % 540;
      const y = (i * 71 + t * (rain ? 3.5 : 0.54)) % 260;
      if (id === 6) {
        const v = 259 - y;
        r(["#95ffcb","#ffe4ab","#52baff","#edffff"][season], x, v, 2);
        r("#cdffff7c", x - 1, v + 1, 1, 2);
        r("#bbffff99", x + 2, v + 1, 1, 2);
        r(fleck, x, v + 3, 2);
      } else if (id === 7) {
        const u = (x + t * (season === 2 ? 2 : 0.35)) % 540,
          v = (i * 37) % 90;
        r(fleck, u, v, season === 2 ? 6 : 1);
        if (i % 11 === 0) r("#ffffff", u, v - 1, 1, 3);
      } else if (id === 2 || id === 8) {
        r(
          id === 2 ? "#ffb643bc" : "#ffdc9194",
          id === 2 ? x : (x + t * 1.6) % 540,
          id === 2 ? 260 - y : y,
          id === 2 ? 1 : 5,
          id === 2 ? 3 : 1,
        );
        if (i < 10)
          r(season === 3 ? "#dbeafe35" : "#ffbc5114", x, 80 + i * 16, 47, 2);
      } else if (rain) {
        const len=season===1?6:3;
        c.fillStyle="#dcf4ff80";
        for(let j=0;j<len;j++)c.fillRect(Math.floor(x)-j*.5,Math.floor(y)+j*2,.5,2);
        if (i % 4 === 0)
          r("#dafaff66", x, 118 + i * 2, Math.floor((i + t * 0.4) % 9));
      } else if (season === 1 && id !== 1) {
        const v = 90 + ((i * 31) % 154) + 6 * sin(i + t * 0.067);
        if (sin(i + t * 0.12) > 0) {
          r("#fcff6130", x - 2, v - 2, 6, 6);
          r("#fffdac", x, v, 2, 2);
        }
      } else {
        if(season===3||id===1){
          r("#f7ffffdd",x,y,i%3?1:2,2);
          if(i%7===0){r("#f7ffffcc",x-1,y,4);r("#f7ffffcc",x,y-1,1,4)}
        }else{
          r(fleck,x,y,2,2);
          r(season===0?"#ffe4ef":"#ffdc79",x+Math.round(sin(t*.14+i)),y-1,2);
        }
        if (season === 2 && id !== 1) r("#ffbf60", x + 1, y - 1, 3, 2);
      }
    }
    return c.canvas;
  };
}

// Static fine detail is generated once per scene, separate from the weather clock.
function terrain(id:number,s:number,rain:boolean){
  const {c,rect:r}=sheet(1080,520);
  let seed=4021+id*83;
  const n=(limit:number)=>Math.floor((seed=seed*16807%2147483647)/2147483647*limit);
  const grove=id===0, field=id===3, coast=id===4;
  const open=grove||field||coast;
  const hues=[
    ["#91476c","#d87299","#ffacc2","#ffe0df"],
    ["#145150","#23794e","#79bd4f","#d5ef8e"],
    ["#7d2b32","#cc4a24","#ee852b","#ffda75"],
    ["#617d9c","#88aace","#c8e7f6","#f8ffff"]
  ][s];
  const horizon=grove?158:184;
  const shade=c.createLinearGradient(0,0,0,520);
  shade.addColorStop(0,"#ffffff00");
  shade.addColorStop(.32,open?["#ffdeb941","#ffe47c36","#ff984026","#dcefff66"][s]:"#ffffff00");
  shade.addColorStop(.85,open?["#ffcd9930","#93dcaf22","#f5803825","#a4d6ff65"][s]:"#09103112");
  shade.addColorStop(1,"#07193465");
  c.fillStyle=shade;c.fillRect(0,0,1080,520);
  // Fine grain runs along the direction of the surface.
  for(let j=0;j<5500;j++){
    const x=n(1080),y=horizon+n(520-horizon);
    r(n(2)?"#fff4c322":"#10234529",x,y,1+n(coast?16:5));
  }
  if(open){
    for(let i=0;i<9;i++){
      const x=n(1050),w=12+n(78);
      for(let j=0;j<22;j++){
        const h=n(9),u=n(w);
        r("#fffad824",x+u,12+i*9-h,4+n(24),h);
      }
    }
    for(let i=0;i<400;i++){
      const x=n(1080),y=horizon+n(320);
      if(rain)r("#b2d9ff3d",x,y,n(24));
      else if(s!==1 && n(3)===0)r(hues[2]+"b0",x,y,2+n(4),2);
    }
  }
  if(grove||field){
    for(const side of [0,1]){
      const pos=(x:number)=>side?1079-x:x;
      for(let branch=0;branch<12;branch++){
        const reach=40+n(grove?186:102),y=n(90)-12;
        for(let j=0;j<reach;j++)r("#432e3c",pos(j),y+Math.sin(j/40)*10-j*.16,2,Math.max(2,9-j/20));
        for(let i=0;i<22;i++){
          const u=n(reach),v=y+Math.sin(u/40)*10-u*.16;
          for(let j=0;j<58;j++){
            const dx=n(42)-21,dy=n(24)-12;
            if(dx*dx+dy*dy*3>420)continue;
            const tone=Math.min(3,Math.max(0,Math.floor(1.45-dy*.14+n(3)-1)));
            r(hues[tone],pos(u+dx),v+dy,2+n(6),2+n(3));
          }
        }
      }
    }
  }
  if(open||id===5||id===1){
    for(let j=0;j<2100;j++){
      const x=n(1080),edge=Math.max(0,120-Math.min(x,1080-x));
      const y=j%3?524-n(18+edge*.24):horizon+n(9);
      if(s===3||id===1){
        r("#adcee7",x,y,9,5);
        r("#edfcff",x,y-2,8,3);
      }else if(field||grove){
        const h=3+n(12);
        r(s===2?"#9e612d":"#316649",x,y-h,2,h);
        r(s===2?"#f8bb52":"#91bb5b",x+1,y-h,1,h/2);
        if(n(4)===0){
          r(hues[2],x-2,y-h,6,3);
          r(hues[3],x,y-h-2,3,6);
          r("#ffda6c",x,y-h,2,2);
        }
      }else r(hues[n(4)]+"a0",x,y,2+n(4),2);
    }
  }
  return c.canvas;
}
