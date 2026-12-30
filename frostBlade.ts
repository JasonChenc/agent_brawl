import type { sheet } from "./pixel";

type Surface = ReturnType<typeof sheet>;
type Motion = { rise:number; flutter:number; grip:number; stride:number; lift:number };
const ink="#090e24", navy="#152347", blue="#28477b", steel="#527fb2",
  gold="#efad47", sun="#fff09c", ice="#78faff", white="#f7ffff",
  silver="#c5e3ff", shade="#809bc9", teal="#107ca7";

function sword({rect:r,poly:p}:Surface) {
  r(ink,33,27,6,20);
  r(gold,34,43,4,3);
  r(ice,35,44,2,2);
  p(ink,37,1,41,23,39,31,32,31,31,24);
  p(ice,37,3,40,23,38,29,33,29,32,24);
  p(white,37,4,36,26,33,23);
  p(teal,37,10,39,23,36,27);
  r(white,37,18,1,4);
  p(ink,26,24,36,28,46,24,43,31,36,34,29,31);
  p(gold,27,26,36,29,45,26,42,30,36,33,30,30);
  r(sun,30,28,12,1);
  p(navy,36,24,40,29,36,34,32,29);
  p(ice,36,26,38,29,36,32,34,29);
  r(ink,31,32,10,9);
  r(blue,32,33,8,6);
  r(steel,33,33,6,2);
  r(sun,32,36,8,1);
}

let blade: HTMLCanvasElement;
export function drawFrostBlade(surface:Surface, pose:number, part:string, m:Motion|undefined, make:typeof sheet) {
  const {c,rect:r,poly:p}=surface;
  const attack=pose===3?-1:pose===4?1:0;
  const stride=m?.stride??(pose===1?5:pose===2?-5:0);
  const lift=m?.lift??(pose===1?4:pose===2?-4:0);
  const running=!!(stride||lift);
  const x=attack*3+(running?2:0), y=m?.rise??(running?1:pose===3?3:0);
  const grip=43-attack*2+(m?.grip??0);
  if(part!=="weapon"){
    // Anchor each sole independently of the breathing cycle.
    for(const side of [1,-1]){
      const foot=31+side*(7+stride+Math.abs(attack)*4);
      const floor=67-Math.max(0,lift*side);
      const hip=31+x+side*4;
      p(ink,hip-6,47+y,hip+6,47+y,foot+5,floor-2,foot-5,floor-2);
      p(blue,hip-4,49+y,hip+4,49+y,foot+3,floor-4,foot-4,floor-4);
      r(ink,foot-5,floor-8,10,8);
      r(ink,foot-4,floor-5,13,5);
      r(navy,foot-3,floor-7,7,5);
      r(steel,foot+1,floor-4,6,2);
      r(gold,foot-4,floor-8,8,2);
    }
    c.save();
    c.translate(x,y);
    const wind=m?.flutter??stride-attack*4;
    const tail=26+wind-(running?5:0);
    // Forked scarf with a delayed lower fold.
    p(ink,29,35,14,tail+4,1-x,tail-4,6-x,tail+8,1-x,tail+12,15,tail+11,30,43);
    p(teal,28,36,13,tail+5,3-x,tail,8-x,tail+8,5-x,tail+10,16,tail+10,28,41);
    p(ice,26,36,13,tail+5,4-x,tail+1,12,tail+7);
    p(blue,28,35,12,41-wind,2-x,38-wind,10,47-wind,29,43);
    p(ice,24,39,11,44-wind,6,42-wind,11,46-wind);
    // Split coat and overlapping breastplate.
    p(ink,22,35,40,35,46,56,36,58,32,53,25,61,11,57,21,46);
    p(blue,23,42,31,50,24,59,14,56);
    p(navy,23,46,27,51,17,56);
    p(gold,14,55,24,57,30,51,24,59);
    p(blue,35,48,41,45,44,55,38,56);
    r(navy,22,36,18,14);
    for(const row of [39,43]){
      p(steel,24,row,35,row+3,40,row,39,row+4,35,row+6,24,row+3);
      p(blue,24,row+1,35,row+4,40,row+1,39,row+4,35,row+6,24,row+3);
    }
    r(ink,23,48,18,4);
    r(gold,32,48,6,4);
    r(teal,34,49,2,2);
    const elbow=18-attack*4-Math.round(stride/2);
    p(ink,21,36,30,42,elbow+4,54,elbow-5,51);
    r(ink,elbow-4,46,9,8);
    r(blue,elbow-3,47,7,5);
    r(gold,elbow-3,48,7,2);
    p(ink,14,43,21,34,29,36,30,44,22,48);
    p(steel,16,42,22,36,28,37,28,43,22,46);
    p(blue,17,43,22,39,28,38,28,43,22,46);
    p(gold,16,42,23,44,28,41,28,43,23,46);
    r(ice,22,40,3,3);
    const hand=46+attack*8-x, hy=grip-y;
    p(ink,35,36,hand+2,hy-4,hand+2,hy+5,36,48);
    r(blue,38,hy-2,hand-37,6);
    r(gold,hand-6,hy-3,2,7);

    // Face, narrow cyan eyes and swept silver locks.
    r(ink,19,15,25,19);
    r(ink,25,21,21,11);
    r("#df957e",25,20,19,13);
    r("#ffe0bb",28,23,16,9);
    for(const eye of [31,41]){
      r(ink,eye,25,4,6);
      r(teal,eye+1,27,2,3);
      r(ice,eye+1,28,2,2);
      r(white,eye+1,26);
    }
    p(ink,11,35,16,26,9,27,15,19,7,14,20,14,15,6,28,10,35,4,35,9,43,8,41,12,49,22,44,21,46,26,40,22,38,27,34,21,26,32,25,27,21,37);
    p(shade,14,33,19,24,12,25,18,18,11,15,23,15,18,9,29,12,34,7,33,11,41,10,39,13,46,20,41,18,43,23,39,19,38,24,34,19,27,29,26,24,20,35);
    p(silver,13,16,25,16,19,9,29,13,33,8,32,12,41,10,38,14,46,20,38,17,38,23,34,18,27,27,29,20,17,24,22,19);
    p(white,20,16,32,13,38,14,43,18,34,16,30,21,31,17,23,20);
    r(white,19,17,4,1);
    r(gold,20,24,6,2);
    r(sun,22,23,2,4);
    r(ice,22,27,2,4);
    p(ink,21,31,32,33,45,31,42,39,32,42,20,37);
    p(teal,22,32,33,34,44,32,41,38,32,40,22,36);
    p(ice,23,33,34,35,43,33,35,37);
    r(gold,25,35,5,4);
    r(sun,26,34,3,3);
    c.restore();
    if(part==="body") return;
  }
  if(!blade){
    const layer=make(72,72);
    sword(layer);
    blade=layer.c.canvas;
  }
  c.imageSmoothingEnabled=false;
  if(part==="weapon") c.translate(36,36);
  else {
    c.translate(46+attack*8,y+grip);
    c.rotate(attack<0?-.96:attack>0?.97:.32);
    if(attack>0)c.scale(.86,.55);
  }
  c.drawImage(blade,-36,-36);
  return c.getTransform().transformPoint({x:1,y:-33});
}
