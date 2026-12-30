import {coloredTile} from "./sharedArt";
const forms:Record<string,number>={
 bolt:0,burst:0,homing:0,blast:1,cross:1,rain:1,wall:1,dash:2,combo:2,thrust:2,
 beam:3,sweep:3,fan:4,returner:4,pulse:5,spin:5,field:5,mine:5
};
export function skillFx(c:CanvasRenderingContext2D,weapon:number,slot:number,tint:string,
 progress:number,impact:boolean,calm:boolean,accent?:string,delivery?:string,hd?:HTMLImageElement){
 const family=forms[delivery??""]??[[2,5,1],[0,3,5],[2,1,5],[0,3,1],[0,4,3],[2,4,5]][weapon][slot];
 const p=calm?.5:Math.min(1,Math.max(0,progress));
 const row=impact?family:5;
 const frame=Math.round(impact?p*5:1+p*2);
 const size=impact?[82,98,106,128,110,118][row]:18+26*p;
 c.save();
 c.imageSmoothingEnabled=true;
 c.globalCompositeOperation="lighter";
 const alpha=c.globalAlpha;
 for(const j of [Math.floor(frame),Math.floor(frame)+1]){
   const weight=1-Math.abs(frame-j);
   if(weight<=0||j>5)continue;
   c.globalAlpha=alpha*weight;
   const tile=coloredTile("skills",row,j,tint,accent,hd);
   c.drawImage(tile,-size*(impact&&row===3?.15:.5),-size*(impact&&row===1?.75:.5),size,size);
 }
 c.restore();
}
