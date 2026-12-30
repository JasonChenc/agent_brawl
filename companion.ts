import {muses} from "./muses";
import {basePets} from "./world";
import {museFrame} from "./museArt";
import {atlases} from "./sharedArt";
const moods = ["idle","joy","dizzy","sad","spark","proud","wink","shock","worry","tense"] as const;
export type PetMood = typeof moods[number];

const poses:Record<PetMood,number>={idle:0,joy:2,dizzy:6,sad:3,spark:2,proud:7,wink:7,shock:4,worry:3,tense:5};
const frames=new Map<number,HTMLCanvasElement>();
export function companion(id:number,time:number,mood:PetMood="idle"){
  const muse=muses[id-basePets.length];
  if(muse){
    const mode={idle:0,joy:6,proud:6,spark:2,wink:0,sad:7,dizzy:7,shock:8,worry:8,tense:8}[mood];
    const frame=mode===8?(mood==="tense"?2:1):mood==="wink"?11:mode===6?12:time*.21;
    return museFrame({muse:muse.id},mode,frame);
  }
  const step=Math.floor(time/3)%22;
  const pose=mood==="idle"?8+Math.max(0,step-6):poses[mood];
  const key=id*24+pose;
  const hit=frames.get(key);
  if(hit)return hit;
  const canvas=document.createElement("canvas");
  canvas.width=canvas.height=192;
  const src=pose>=8?atlases.petmotion:pose<4?atlases.pets:atlases.friends;
  if(src.naturalWidth){
    canvas.getContext("2d")!.drawImage(src,(pose>=8?pose%8:pose%4)*192,(pose>=8?id*2+Math.floor((pose-8)/8):id)*192,192,192,0,0,192,192);
    frames.set(key,canvas);
  }
  return canvas;
}

export function drawPet(c:CanvasRenderingContext2D,id:number,tick:number) {
  c.save();
  c.imageSmoothingEnabled=true;
  c.drawImage(companion(id,tick),0,0,64,64);
  c.restore();
}

export function idlePartnerSheet(id:number){
  const muse=muses[id-basePets.length];
  if(!muse)return;
  const sheet=new Image();
  sheet.src="/muses/"+muse.index+"-partner.webp";
  return sheet;
}

export function paintPartner(c:CanvasRenderingContext2D,sheet:HTMLImageElement,id:number,n:number,pose=[0,0,0,0,0,0,0,1,1,1,2,3,2,4,5,5][n]){
  c.drawImage(sheet,pose%4*544,Math.floor(pose/4)*544,544,544,0,0,544,544);
  if(pose<6||(pose>=9&&pose<=11))
    c.drawImage(museFrame({muse:muses[id-basePets.length].id},pose<6?0:2,n,"weapon"),0,0,544,544);
}
