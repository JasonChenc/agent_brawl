import {hasAtlas,atlasEffect,drawAtlasWeapon} from "./atlasMotion";
import {museFrame,museFx,museEvent,stamp} from "./museArt";
import {museOf} from "./muses";
import {HonorPlate} from "./HonorPlate";
import React, {useEffect,useRef,useState} from "react";
import {RotateCcw} from "lucide-react";
import {tr} from "./i18n";
import {weaponPortrait} from "./weaponPortrait";
import { standingBounds,shortWeapon } from "./playerAtlas";
import {honors,badges, ranks, weaponNames} from "./career";
import {Medal} from "./Glory";
import {presets,colors,skillColor} from "./engine";
import {fighterCycle,tips,aura,sprite} from "./pixel";
import {rankArt,regalia} from "./rankArt";
import {drawPet,idlePartnerSheet,paintPartner} from "./companion";
import {pets} from "./world";
import {contactFlash} from "./skillFx";
import "./showcase.css";

const tabs = ["徽章","段位翅膀","武器","技能","像素伙伴","称号"];


export function Showcase({active,scene,initial}) {
  const [tab,select]=useState([1,4,5,0][initial.group]);
  const [choice,choose]=useState([initial.group===3?initial.i:0,initial.group===0?initial.i:8,0,0,initial.group===1?initial.i:0,initial.group===2?initial.i:0]);
  const [run,replay]=useState(0);
  const id=choice[tab];
  const fighter=active;
  const skill=fighter.skills[choice[3]];
  const canvas=useRef<HTMLCanvasElement>(null);
  const groups=[badges.map(b=>tr(b.name)),regalia.map((v,i)=>tr(ranks[i]??"擂台挑战")+" · "+tr(v)),
    [shortWeapon(active.weaponName)||(active.atlas?tr("专属武器"):tr(museOf(active)?.weapon??weaponNames[active.weapon]))],active.skills.map(s=>presets.includes(active)||museOf(active)?tr(s.name):s.name),pets.map(p=>tr(p.name)),honors.map(h=>tr(h))];
  const medal=badges[id];
  useEffect(()=>{
    const c=canvas.current!.getContext("2d")!;
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    const cycle=fighterCycle(fighter);
    const muse=museOf(fighter);
    const stance=hasAtlas(fighter)?standingBounds(sprite(fighter,0,"body")):null;
    const strike=sprite(fighter,4);
    const windup=sprite(fighter,3);
    const start=performance.now();
    const hd:Record<string,HTMLImageElement>={};
    let raf=0,last=-1,closed=false;
    const resize=()=>{
      const ratio=Math.min(2,window.devicePixelRatio||1);
      const w=Math.round(c.canvas.clientWidth*ratio),h=Math.round(c.canvas.clientHeight*ratio);
      if(w&&h&&(c.canvas.width!==w||c.canvas.height!==h)){
        c.canvas.width=w;c.canvas.height=h;last=-1;
      }
    };
    const observer=new ResizeObserver(()=>{if(!closed){resize();}});
    observer.observe(c.canvas);
    resize();
    const partner=tab===4?idlePartnerSheet(id):undefined;
    if(partner)partner.onload=()=>{if(!closed){last=-1;}};
    for(const name of tab===1?["rankset","circles"]:tab===4&&Number.isFinite(pets[id]?.days)?["pet"+id]:[]){
      const image=new Image();
      image.src="/shared/hd/"+name+".png";
      image.decode().then(()=>{
        if(closed)return;
        hd[name]=image;last=-1;
      }).catch(()=>{/* Standard sheet remains available offline. */});
    }
    function draw(now:number){
      const tick=Math.floor((now-start)*(reduce.matches ? .02 : .03));
      raf=requestAnimationFrame(draw);
      if(tick===last)return;
      last=tick;
      c.setTransform(c.canvas.width/320,0,0,c.canvas.height/144,0,0);
      c.imageSmoothingQuality="high";
      c.imageSmoothingEnabled=false;
      c.clearRect(0,0,320,144);
      const phase=(tick%72)/72;

      c.save();
      c.translate(160,72);
      if(tab===0){
        const shade=["#ff9854","#87e8ff","#ffdb65"][medal.tier];
        const arrival=reduce.matches?1:Math.min(1,tick/18);
        const seed=Math.floor(id/3);
        c.fillStyle="#10112c88";
        c.fillRect(-160,-72,320,144);
        for(const sign of [-1,1]){
          for(let n=0;n<3+medal.tier;n++){
            const lit=arrival>(n+1)/7;
            const x=sign*(34+7*n), y=4+n*2;
            c.fillStyle=lit?shade:"#514562";
            c.globalAlpha=.95-.12*n;
            for(let j=0;j<4;j++) c.fillRect(x+sign*j,y-j*2,2,5-j);
          }
        }
        c.fillStyle=shade;
        for(let i=0;i<8+4*medal.tier;i++){
          const t=(phase+i*.377)%1;
          const x=(i%2?1:-1)*(29+(i*17+seed*7)%42);
          const y=33-68*t;
          c.globalAlpha=Math.sin(t*Math.PI)**4*.85;
          c.fillRect(x-.5,y-1.8,1,3.6);c.fillRect(x-1.8,y-.5,3.6,1);
        }
      } else if(muse?.index===0 && (tab===2 || tab===3)){
        c.imageSmoothingEnabled=true;
        if(tab===2) stamp(c,muse,Math.floor(phase*4),0,0,128);
        else {
          const t=phase*48, progress=Math.min(1,t/34);
          const x=id===0?-88+150*progress:-80;
          const y=(v:number)=>v;
          c.drawImage(museFrame(fighter,t<34?3+id:0,progress*15),x-56,-58,112,112);
          const cast={j:id,kind:skill.delivery,t:0,end:34,fromX:-80,fromY:54,x:70,y:58};
          if(id===1 && t<34){
            const edge=-42+136*progress;
            museEvent(c,muse,{...cast,type:"shape",flight:true,zones:[{x:edge,ex:edge,y:0,ey:84}]},0,y);
          }else{
            c.save();
            c.translate(0,10);c.scale(.82,.82);
            museFx(c,muse,cast,t,y,new DOMPoint(x/.82,-16));
            c.restore();
          }
        }
      } else if(tab===2){
        c.imageSmoothingEnabled=true;
        if(hasAtlas(active))drawAtlasWeapon(c,phase,active);else weaponPortrait(c,active.weapon,tick,false,active.weaponTint??colors[active.color]);
      } else if(tab===5){
        c.translate(0,15);
        c.drawImage(cycle(tick),-36,-34,72,72);
      } else if(tab===4){
        const img=hd["pet"+id];
        if(partner?.naturalWidth){
          c.save();
          c.imageSmoothingEnabled=true;
          c.translate(-38,-37);
          c.scale(76/544,76/544);
          paintPartner(c,partner,id,Math.floor(tick*.21)%16);
          c.restore();
        }else if(img){
          const n=Math.max(0,Math.floor(tick/3)%22-6);
          c.imageSmoothingEnabled=true;
          c.drawImage(img,n%4*384,Math.floor(n/4)*384,384,384,-38,-37,76,76);
        }else{c.scale(1.18,1.18);c.translate(-32,-31);drawPet(c,id,tick)}
      } else {
        const attack=tab===3;
        const action=attack && phase>=.22 && phase<.8;
        const f=action?strike:attack && phase<.22?windup:cycle(tick);
        const tip=tips.get(f)!;
        const tint=tab===3?skillColor(skill,fighter.color):fighter.weaponTint??colors[fighter.color];
        c.save();
        if(tab===1){
          c.translate(0,9);
          c.scale(1.12,1.12);
          rankArt(c,id,tick/30,Math.min(1,tick/18),hd,stance&&{x:72*stance.axis,feet:72*(stance.top+stance.height)-34,height:72*stance.height});
        }
        if(attack)c.translate(-56+(action?12:0),0);
        c.scale(attack?1.2:1,attack?1.2:1);
        c.drawImage(f,-36,-34,72,72);
        c.translate(tip.x-36,tip.y-34);
        if(hasAtlas(fighter)){if(attack)atlasEffect(c,id,phase,108,9,105,fighter)}else{
        aura(c,tint,tick,action,fighter.weapon);
        if(attack && phase<.32)contactFlash(c,tint,phase/.32,false,false,skill.accent);
        if(attack && phase>=.28 && phase<.8){
          const p=(phase-.28)/.52;
          const melee=skill.delivery==="pulse"||skill.delivery==="dash";
          const travel=melee ? 9*p : 102*Math.min(1,p*2.4);
          const trail=melee ? travel : Math.min(28,travel);
          c.save();
          c.globalAlpha=Math.min(1,(1-p)*4);
          c.fillStyle=tint;c.fillRect(travel-trail-2,-2,trail+4,4);
          c.fillStyle="#ffffff";c.fillRect(travel-trail,-.5,trail+1,1);
          c.restore();
          c.translate(travel,0);
          c.scale(.72,.72);
          contactFlash(c,tint,p,true,false,skill.accent);
        }
        }
        c.restore();
      }
      c.restore();
    }
    function restart(){cancelAnimationFrame(raf);draw(performance.now())}
    restart();
    reduce.addEventListener("change",restart);
    return ()=>{closed=true;observer.disconnect();cancelAnimationFrame(raf);reduce.removeEventListener("change",restart)};
  },[tab,id,run,fighter,skill,medal]);
  return <div className="showcase">
    <h2>{tr("特效预览")}</h2>
    <div className="showTabs">{tabs.map((v,i)=><button key={v} aria-pressed={tab===i} onClick={()=>select(i)}>{tr(v)}</button>)}</div>
    <div className="showStage" style={{backgroundImage:"linear-gradient(#12112a88,#0e102680),url("+scene+")"}}>
      <canvas ref={canvas} width={960} height={432}/>
      {tab===5 && <b key={id+"-"+run} className="titlePlate" style={{color:id<8?"#deb5ff":"#ffda77"}}><HonorPlate id={id}/></b>}
      {tab===0 && <div className="badgeStar" key={id+"-"+run}><Medal id={medal.id}/></div>}
    </div>
    <div className="showTitle"><strong aria-live="polite">{groups[tab][id]}</strong>
      <button onClick={()=>replay(n=>n+1)}><RotateCcw/>{tr("重播")}</button>
    </div>
    {tab===0 && <p>{tr(medal.desc)} · {medal.goal}</p>}
    <div className="showOptions" key={tab}>{groups[tab].map((label,i)=>
      <button key={i} aria-pressed={id===i} onClick={()=>{
        choose(prev=>prev.map((v,j)=>j===tab?i:v));replay(n=>n+1);
      }}>{tab===0?<Medal id={badges[i].id}/>:label}</button>)}</div>
    <small>{tr("仅供预览，不更改装备或解锁进度。")}</small>
  </div>;
}
