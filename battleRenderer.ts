import {Application,Sprite,Texture} from "pixi.js";
import {installEffects} from "./battleEffects";
import {arenas} from "./maps";

export async function createBattleRenderer(actorCanvas: HTMLCanvasElement,m:any){
  const app=new Application();
  await app.init({width:1080,height:520,resolution:actorCanvas.width/1080,autoStart:false,preference:"webgl",antialias:false,background:0x101725});
  app.canvas.dataset.renderer="pixi";
  const zoom=arenas[m.map??0].zoom;
  const actors=new Sprite(Texture.from(actorCanvas,true));
  actors.width=1080;
  actors.height=520;
  actors.texture.source.scaleMode="linear";
  const background=new Sprite();
  const fx=installEffects(app,background,actors,m,zoom);
  fx.sparks.pivot.set(540,342);
  return {
    canvas:app.canvas,
    paint(bg:HTMLCanvasElement,camera:DOMMatrix,time:number,changed=true){
      if(background.texture.source.resource!==bg){
        changed=true;
        background.texture=Texture.from(bg,true);
        background.texture.source.scaleMode="nearest";
        background.width=1080;background.height=520;
      }
      if(changed)background.texture.source.update();
      actors.texture.source.update();
      fx.world.position.set(camera.e,camera.f);fx.world.scale.set(camera.a,camera.d);
      fx.sparks.position.set(camera.e+540*camera.a,camera.f+342*camera.d);
      fx.sparks.scale.set(camera.a*zoom,camera.d*zoom);
      fx.effects(time);
      app.render();
    },
    destroy(){
      if(background.texture!==Texture.EMPTY)background.texture.destroy(true);
      actors.texture.destroy(true);fx.glow.destroy(true);
      app.destroy(true,{children:true});
    }
  };
}
