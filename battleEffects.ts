import { arenaProjection } from "./maps";
import { Application,Sprite,Texture,Container } from "pixi.js";

function halo(){
  const el=document.createElement("canvas");el.width=el.height=96;
  const ctx=el.getContext("2d")!,g=ctx.createRadialGradient(48,48,0,48,48,48);
  g.addColorStop(0,"white");g.addColorStop(.35,"#ffffff60");g.addColorStop(1,"#ffffff00");
  ctx.fillStyle=g;ctx.fillRect(0,0,96,96);return Texture.from(el);
}
export function installEffects(app: Application,background:Sprite,actors:Sprite,m:any,zoom:number){
 const projection=arenaProjection(m.map);
 const hits=m.events.filter(e=>e.type==="hit");
 const calm=matchMedia("(prefers-reduced-motion: reduce)");
 const world=new Container(),air=new Container(),sparks=new Container();
 app.stage.addChild(world);world.addChild(background,air);app.stage.addChild(actors,sparks);
 const glow=halo(),pool:Sprite[]=[];
 let airCount=0,sparkCount=0;
 function light(parent:Container,x:number,y:number,w:number,h:number,color:number,alpha:number,soft=true,angle=0){
   const i=parent===air?airCount++:sparkCount++;
   const index=(parent===air?0:160)+i;
   const s=pool[index]??(pool[index]=new Sprite());
   if(!s.parent)parent.addChild(s);
   s.visible=true;
   s.texture=soft?glow:Texture.WHITE;s.anchor.set(.5);s.blendMode="add";
   s.position.set(Math.round(x),Math.round(y));s.width=w;s.height=h;s.tint=color;s.alpha=alpha;s.rotation=angle;
 }
 function effects(t:number,lights=true){
   for(const s of pool)if(s)s.visible=false;
   airCount=0;sparkCount=0;
   if(!lights)return;
   const clock=calm.matches?0:t;
   for(let i=0;i<(m.map?0:30);i++){
     const x=(i*173+Math.sin(clock*.025+i)*24+1080)%1080,y=95+i*89%366+Math.sin(clock*.047+i*3)*12;
     const a=.55+.4*Math.sin(clock*.08+i);
     light(air,x,y,24,24,0x88ffaf,a*.5);light(air,x,y,5,5,0xeaff96,a);
   }
   if(calm.matches)return;
   for(const e of hits){
     const age=t-e.t;if(age<0||age>10)continue;
     const [x,fy]=m.frames[e.t][1-e.i], y=projection.y(fy)-43;
     const a=1-age/10, col=e.blocked?0x89faff:e.crit?0xffb332:0xff9952;
     light(sparks,x,y,210,145,col,a*a*.65);
     // The actor canvas owns the impact animation. Only light the scene here.
   }
 }
 return {world,sparks,effects,glow,pool};
}
