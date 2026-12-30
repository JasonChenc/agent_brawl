// Centered scanlines. x = faceted metal, o = inset, + = accent, * = light.
const designs = [
  // Combat
  ["暗红残影","ff385d","ffca84","..xx...xx/xxxxx.xxxxx/xx**xxxxxxx/xxxxxxxxxxx/xxx.xxxx.xx/++..x.xx.++/..xxx.x../...xxx.../...xx..../..x......"],
  ["时光沙漏","ffa843","78edff","+++++++++++/+xxxxxxxxx+/x.x.....x.x/x.x*****x.x/x..xxxxx..x/x...xxx...x/x....*....x/x...x.x...x/x..x.*.x..x/x.x.xxx.x.x/x.x*****x.x/+xxxxxxxxx+/+++++++++++"],
  ["镜像棱晶","61daff","ffbcff","x/xxx/xx*xx/xx*oxxx/xx*xooxxx/+xx*xxoxxx+/.xxxoox*xx./xxxox*x/xx*xx/xxx/x/+"],
  ["凤凰印记","ff622f","ffdf66","x...........x/xx....++...xx/xxx..+*+..xxx/x*xx..+..xx*x/.xx*xx+xx*xx./x..xx+++xx..x/.xxx+***+xxx./..xx.+++ .xx../xxx.x+x.xxx/.xx.+.xx./x.+.x/+/x"],
  ["奥术符文","af75ff","79ffff","+/x.x/xx.xx/xx.+.xx/x.x.*.x.x/x.x.x*x.x.x/x..x.*.x..x/x.x.x*x.x.x/x.x.*.x.x/xx.+.xx/xx.xx/x.x/+"],
  ["幻影足迹","58f7e7","dbffff","..xx.../..xxxx./.xx**xx/.xxx.xx/.xxxxxx/...xxx./..xx.../..xxx../..xxx../......./.+++.../++...../+"],
  ["反噬之刃","ff526c","ffdf94","..........x/.........xx/........x*x/.......x*xx/..+...x*xx./..++.x*xx../...++xxx.../.x..+++..xx/..xx+o++xx./...xx..++../..xx....+../.+x......../++........."],
  ["翡翠光环","3dfa98","fff59c","+/x*x/xx*xx/xxoxx/xx..xxx..xx/xx....x....xx/x*..+...+..*x/xxx.......xxx/xxxxxxxxxxx/..xxxxx../+"],
  ["宿敌纹章","ff6654","61d4ff","x...+/xx...++/xxx...+++/xx*x...+*++/xx*xx.+*+++/..xxx*+++../..+++*xxx../++*++.xx*xx/++*+...x*xx/+++...xxx/++...xx/+...x"],
  ["孤王王冠","ffba38","ff526e","*/xxx/x...xxx...x/xx.x***x.xx/xxxxx+xxxxx/x*xx+++xx*x/xxxxx+xxxxx/xooooooox/x*xxxxx*x/+++++++++"],
  // Companions
  ["九命猫羽","ffb26a","fff6c9","+++++/+.....+/+++++/x.....x/xx...xx/xxxxxxx/xx*xxxx/++xxoxo xx++/+++xx+xx+++/++xxxxx++/+..xxx..+"],
  ["苍蓝狐火","2798ff","73fff5","...x.../...xx../..xxx../..x*xx./.xx*xx./x.x+xxx.x/xxx+++xxx/xx++*++xx/x++***++x/x++***++x/xx++*++xx/xx+++xx/xxxxx"],
  ["月白兔影","c0afff","fff29c","..xx..xx.../.x*x..x*x../.x+x..x+x../.x+x..x+x../..xxxxxx..+/..xxxxxx.++/.xxxxxxxx++/.xxoxxoxx++/.xxx++xxx++/..xxxxxx++./...++++++.."],
  ["星灯流辉","aa79ff","ffef68","xxx/x.x/xxxxxxx/+xx***xx+/xx..+..xx/x..+++..x/x++***++x/x..+++..x/xx..+..xx/xxxxxxx/+/+. +/x.x"],
  ["双生爪印","ff87bd","79edff",".xx.xx...../xx*.xxx..../xxx.xx...../..xx......./.xxxx....../xxxxxx.++.++/xx..xx.++.++/........++../.......++++./......++++++/......++..++"],
  ["不离心结","ff7295","ffdc7b","xxx...xxx/x*xxx.xxxxx/xxxxxxxxxxx/xx++xxx++xx/x+**+++**+x/+xx++*++xx+/+++.xxx.+++/..+.x.+../++...++/+. ... .+"],
  // Weather
  ["雷霆电弧","ae83ff","fff678",".....xxx./....xxx../...x*x.../..x*x..+./.x*xxxxxx/xxxx+++x./...x++x../..x++x.../+.x+x..../.x+x...../.xx....../x........"],
  ["冰晶足迹","70dfff","ffffff","x/x.x.x/x*x/x...x...x/xx..x..xx/xxxx+xxxx/x..xx+*+xx..x/xxxx+xxxx/xx..x..xx/x...x...x/x*x/x.x.x/x"],
  ["落樱花雨","ff8cb3","ffdd62","xx.xx/xx*xx/x..xxx..x/xxx.xxx.xxx/x*xxx+xxxxx/xxx++*++xxx/xxxx+++xxxx/.xx.x+x.xx./xxxxxxx/xx*.xxx/xx...xx"],
  ["暗月之印","9971ff","ffd790","xxxxx/..xx*x...../.x*xx....../.xxx....+../xxxx...+++./xxx...++*++/xxx....+++./xxxx....+../.xxxx.....x/.xxxxx..xx./..xxxxxxx../xxxxx"],
  ["极光星幕","50efcf","bb84ff","........xx./......xx*x./...+..x*xx./..++xx*xo+./..+x*xxo++./.xx*xo+++../xx*xo++.+../xxx++.+..../xo++..+..../x.+......../..+........"],
  ["四季流转","8ae565","ffad56","..xxx..++../.x*xx..+*+./.xxx...+++./..xx...++../....x.+..../.....*...../....+ .x..../..++...xx../.+++...xxx./.+*+..xx*x./..++..xxx.."],
  // Agent
  ["觉醒之瞳","45eaff","ffe78a","+/x..+..x/xxxxxxx/xxx..*..xxx/xx..x*x..xx/x..xx+xx..x/xx..xxx..xx/xxx.....xxx/xxxxxxx/x..+..x/+"],
  ["进化螺旋","79ff89","50dfff","x.......+/x*******+/xx.....++/xxx***+++/xx.++/x*+/++*xx/+++***xxx/++.....xx/+*******x/+.......x"],
  ["精密芯核","47c5ff","ffcf55","x.x.x.x/xxxxxxxxx/xxoooooxx/xxoxxxxxoxx/.xox+++xox./xxox+*+xoxx/.xox+++xox./xxoxxxxxoxx/xxoooooxx/xxxxxxxxx/x.x.x.x"],
  ["复仇准星","ff475e","ffbc68","+/xx.+.xx/xx..+..xx/x.......x/x..xxx..x/+++..x*x..+++/x..xxx..x/x.......x/xx..+..xx/xx.+.xx/+"],
  ["超越之阶","b381ff","72faff","*/xxx/xx*xx/xx*.*xx/xxx...xxx/x.......x/+/+++/++*++/++*.*++/+++...+++/+.......+"],
  ["原初棱核","69ffd2","fff3a6","x/xxx/xx*xx/xx...xx/xx.xxx.xx/xx.x+*.x.xx/x.x++*++x.x/xx.x.+.x.xx/xx.xxx.xx/xx...xx/xxxxx/xxx/+"],
  ["星轨王冠","ffba4a","fff3b9","*/xxx/x*x/+.xxx.+/xx.x.x.xx/xxxxxxxxx/+++++++++/xxxxxxxxx"]
] as const;

export const secretRewardNames = designs.map(d=>d[0]);

export const secretArt = designs.map(([,base,accent,shape])=>{
  const colors=["#100e26","#302346","#"+base,"#"+accent,"#fffcef","#21173e66"];
  const rows=shape.replaceAll(" ","").split("/");
  const pixels=new Int8Array(289).fill(-1);
  rows.forEach((row,y)=>{
    for(let x=0;x<row.length;x++){
      const k=(y+Math.floor((17-rows.length)/2))*17+x+Math.floor((17-row.length)/2);
      const v=".ox+*".indexOf(row[x]);
      if(v>0) pixels[k]=v;
    }
  });
  const paths=colors.map(()=>"");
  for(let k=0;k<pixels.length;k++){
    const x=k%17,y=Math.floor(k/17);
    let v=pixels[k];
    if(v<0){
      if(![-18,-17,-16,-1,1,16,17,18].some(d=>pixels[k+d]>0)) continue;
      v=0;
    }
    const cell="M"+x+" "+y+"h1v1h-1z";
    paths[v]+=cell;
    if(v===2 && (pixels[k+17]<0 || pixels[k+1]<0)) paths[5]+=cell;
  }
  return {colors,paths};
});

const stamps:HTMLCanvasElement[]=[];
const tau=Math.PI*2;
const {round,sin,cos}=Math;

// Local coordinates, origin between the fighter's feet. No mutable simulation state.
export function drawSecret(c:CanvasRenderingContext2D,id:number,tick:number){
  const art=secretArt[id];
  if(!Number.isInteger(id)||!art||!Number.isFinite(tick)) return;
  let sprite=stamps[id];
  if(!sprite){
    sprite=c.canvas.ownerDocument.createElement("canvas");
    sprite.width=sprite.height=17;
    const ctx=sprite.getContext("2d")!;
    art.paths.forEach((path,i)=>{
      if(path){ctx.fillStyle=art.colors[i];ctx.fill(new Path2D(path));}
    });
    stamps[id]=sprite;
  }
  c.save();
  c.imageSmoothingEnabled=false;
  const alpha=c.globalAlpha, p=((Math.floor(tick)%90)+90)%90/90, a=p*tau;
  const dot=(x:number,y:number,k=2,w=2,h=w,f=1)=>{
    c.fillStyle=art.colors[k]; c.globalAlpha=alpha*f;
    c.fillRect(round(x),round(y),w,h);
  };
  const stamp=(x:number,y:number,f=1)=>{
    c.globalAlpha=alpha*f;
    c.drawImage(sprite,round(x)-8,round(y)-8);
  };
  const star=(x:number,y:number,f:number)=>{
    dot(x-2,y,2,6,2,f); dot(x,y-2,3,2,6,f); dot(x,y,4,2,2,f);
  };
  if(id===28||id===9||id===19||id===22){
    const y=-111+2*sin(a);
    stamp(0,y);
    for(const s of [-1,1]){
      star(s*(12+2*cos(a)),y+2,.6+.35*sin(a*s));
      if(id===9) dot(s*18-2,y+4,2,5,1,.7);
      if(id===19) dot(s*8,y+6+3*sin(a*s),3);
      if(id===22) dot(s*16-4,y+5*sin(a),2,9,1);
    }
  }else if(id===5||id===14||id===17){
    for(let i=0;i<3;i++){
      const q=(p+i/3)%1;
      stamp(-21-28*q,i===1?3:-3,Math.min(1,q*12)*(1-q));
      if(id===17) star(-22-28*q,-10*q,.8*sin(q*Math.PI));
    }
  }else if(id===4||id===7||id===21||id===27){
    for(let i=0;i<36;i++){
      const b=a+i*tau/36;
      dot(34*cos(b),7*sin(b)-3,i%3?2:3,3,1,i%3?.48:.95);
      if(i%9===0){
        if(id===21){
          c.globalAlpha=alpha;
          c.fillStyle=["#ffadcf","#6bf7ac","#ffad56","#aeecff"][i/9];
          c.fillRect(round(39*cos(b)),round(9*sin(b))-4,4,4);
        }else star(39*cos(b),9*sin(b)-4,.9);
      }
    }
    stamp(-36,-14+sin(a)*3);
  }else if(id===18||id===13||id===15){
    for(let i=0;i<6;i++){
      const q=(p+i/6)%1, x=(i%2?1:-1)*(34+9*sin(a+i*4)),y=-94+87*q;
      const f=sin(q*Math.PI);
      if(i%3===0) stamp(x,y,f);
      else if(id===18){dot(x,y,2,4,2,f);dot(x+2,y-2,3,2,2,f);}
      else star(x,y,f);
    }
  }else{
    const y=-44+4*sin(a);
    stamp(-40,y);
    for(let i=0;i<12;i++){
      const s=i%2?1:-1,q=(p+i/12)%1,f=sin(Math.PI*q);
      const x=s*(34+5*sin(q*tau)),h=-9-66*q;
      switch(id){
        case 0: dot(-31-q*15,h,2,9,3,.65*f);break;
        case 1: dot(-42+3*sin(i),y+9+q*24,3,2,2,f);break;
        case 2: case 8: case 12:
          if(i===0) stamp(40,-88-y,id===2?.55:.9);
          dot(x,h,id===8&&s>0?3:2,2,5,f);break;
        case 3: case 10: case 11:
          dot(x,h*.64,id===10?3:2,3,7,f);dot(x-s*2,h*.64+5,3,2,3,f);break;
        case 6: dot(x,h,2,2,6,f);dot(x+s*2,h-2,4,2,3,f);break;
        case 16:{
          const b=(i-6)*.7+Math.floor(p*10);
          dot(-39+4*sin(b),-78+i*6,3,2,7,.55+.4*cos(3*a));
          dot(-39+4*sin(b),-72+i*6,4,round(4*(sin(b+.7)-sin(b)))||1,1);
          break;
        }
        case 20: dot(x,h,2,3,13,.38*f);dot(x,h,3,3,2,f);break;
        case 23: dot(-40+8*sin(q*tau*2),h,2,2,2,f);dot(-40-8*sin(q*tau*2),h,3,2,2,f);break;
        case 24: dot(x,h,2,2,6,f);dot(x,h,4,4,1,f);break;
        case 25: dot(-41+13*cos(a+i*tau/12),y+13*sin(a+i*tau/12),i%3?2:3);break;
        case 26: dot(x,h,3,3,2,f);dot(x+2,h+2,2,3,2,f);dot(x-2,h+2,2,3,2,f);break;
      }
    }
  }
  c.restore();
}
