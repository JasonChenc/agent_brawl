import {atlases,detailSheet} from "./sharedArt";
export const regalia = [
  "铁星余烬",
  "熔铜印",
  "银月刃",
  "烈阳羽",
  "极光双翼",
  "冰晶羽阵",
  "紫夜星环",
  "日蚀王冠",
  "苍穹光翼",
];
export const tones = [
  "#93a1bf",
  "#ef9051",
  "#d6eeff",
  "#ffc340",
  "#46ffdc",
  "#69bfff",
  "#c782ff",
  "#ffcd54",
  "#70beff",
];


export const rankSpan = [33,36,39,42,46,49,52,56,49];
export const hasRankCircle = (tier: number) => tier >= 4 && tier <= 7;

export function rankArt(c: CanvasRenderingContext2D,t:number,time:number,reveal=1,hd?:Record<string,HTMLImageElement>,align?:{x:number;feet:number;height:number}){
  if(!regalia[t])return;
  const span=rankSpan[t];
  const large = span * 2 * Math.abs(c.getTransform().a) > 192;
  const sheet = (key: "rankset" | "circles") => {
    const image = hd?.[key] ?? (large ? detailSheet(key) : undefined);
    return image?.naturalWidth ? image : atlases[key];
  };
  const rankset = sheet("rankset"), circles = hasRankCircle(t) ? sheet("circles") : atlases.circles;
  const rw=rankset.naturalWidth/3,cw=circles.naturalWidth/2;
  const wave=Math.sin(time*Math.PI/1.2);
  c.save();
  c.imageSmoothingEnabled=true;
  c.globalAlpha*=Math.min(1,reveal*4);
  if(hasRankCircle(t) && circles.naturalWidth){
    const n=t-4,r=34+n*4;
    c.save();
    c.translate(align?.x??0,align?.feet??30);
    c.scale(1,.32);
    c.rotate(time*.36);
    c.globalAlpha*=.87+.12*wave;
    c.drawImage(circles,n%2*cw,Math.floor(n/2)*cw,cw,cw,-r,-r,r*2,r*2);
    c.restore();
  }
  const spread=1-(1-reveal)**3;
  c.translate(align?.x??0,align ? align.feet-align.height*.43 : 3);
  c.scale(.24+.76*spread,.55+.45*spread);
  if(rankset.naturalWidth)for(const side of [-1,1]){
    c.save();
    c.rotate(side*(wave*.055));
    c.drawImage(rankset,t%3*rw+(side>0?rw/2:0),Math.floor(t/3)*rw,rw/2,rw,
      side<0?-span:0,-span,span,span*2);
    c.restore();
  }
  c.restore();
}
