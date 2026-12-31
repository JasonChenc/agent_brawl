import {coloredTile} from "./sharedArt";
export function weaponPortrait(c:CanvasRenderingContext2D,id:number,tick:number,still:boolean,tint="#6bdeff"){
 c.save();
 c.imageSmoothingEnabled=true;
 c.rotate((id===3?-.1:id===4?.36:1.05)+(still?0:.035*Math.sin(tick*.09)));
 c.shadowColor=tint;
 c.shadowBlur=still?3:4+2*Math.sin(tick*.12);
 const h=[193,168,143,148,134,125][id];
 const w=id===0?h*.67:h;
 c.drawImage(coloredTile("weapons",id,0,tint),-w/2,-h/2,w,h);
 c.restore();
}
// Grip and emitter positions in the source tile.
export const weaponMounts=[[104,148,104,12,43],[104,142,104,53,44],[104,150,160,46,44],
 [61,96,184,96,32],[129,96,154,96,42],[104,143,104,18,29]];
export function heldWeapon(c:CanvasRenderingContext2D,id:number,attack:number,colors:string[]){
 const [gx,gy,tx,ty,length]=weaponMounts[id];
 const tile=coloredTile("weapons",id,0,colors[1]);
 c.save();
 const scale=length/192*(attack>0 && id!==4?.8:1);
 c.scale(id===0?scale*.67:scale,scale);
 c.imageSmoothingEnabled=true;
 c.drawImage(tile,-gx,-gy,192,192);
 const tip=c.getTransform().transformPoint({x:tx-gx,y:ty-gy});
 c.restore();
 return tip;
}
