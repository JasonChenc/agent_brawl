import React, {useEffect,useRef,useState} from "react";
import {RotateCcw} from "lucide-react";
import {tr} from "./i18n";
import {badges, ranks, weaponNames} from "./career";
import {Medal} from "./Glory";
import {presets,colors,skillColor} from "./engine";
import {fighterCycle,tips,aura,sprite} from "./pixel";
import {rankArt,regalia} from "./rankArt";
import {drawPet} from "./companion";
import {pets} from "./world";
import {skillFx} from "./skillFx";
import "./showcase.css";

const tabs = ["徽章","段位翅膀","武器","技能","像素伙伴"];
const weapons = weaponNames.map((_,i)=>presets.find(f=>f.weapon===i)!);

export function Showcase({active,scene}) {
  const [tab,select]=useState(0);
  const [choice,choose]=useState([0,8,active.weapon,0,0]);
  const [run,replay]=useState(0);
  const id=choice[tab];
  const fighter=tab===2 ? weapons[id] : active;
  const skill=fighter.skills[choice[3]];
  const canvas=useRef<HTMLCanvasElement>(null);
  const groups=[badges.map(b=>tr(b.name)),regalia.map((v,i)=>tr(ranks[i]??"擂台挑战")+" · "+tr(v)),
    weaponNames.map(v=>tr(v)),active.skills.map(s=>presets.includes(active)?tr(s.name):s.name),pets.map(p=>tr(p.name))];
  const medal=badges[id];
  useEffect(()=>{
    const c=canvas.current!.getContext("2d")!;
    const reduce=matchMedia("(prefers-reduced-motion: reduce)");
    const cycle=fighterCycle(fighter);
    const strike=sprite(fighter,4);
    const windup=sprite(fighter,3);
    const gear=tab===2 ? [0,3,4].map(pose=>sprite(fighter,pose,"weapon")) : [];
    const start=performance.now();
    let raf=0,last=-1;
    function draw(now:number){
      const still=reduce.matches;
      const tick=still?36:Math.floor((now-start)*.03);
      if(!still) raf=requestAnimationFrame(draw);
      if(tick===last)return;
      last=tick;
      c.setTransform(1,0,0,1,0,0);
      c.imageSmoothingEnabled=false;
      c.clearRect(0,0,320,144);
      const phase=(tick%72)/72;

      c.save();
      c.translate(160,72);
      if(tab===0){
        const shade=["#ff9854","#87e8ff","#ffdb65"][medal.tier];
        c.fillStyle=shade;
        for(let n=0;n<24;n++){
          const angle=n*Math.PI/12+phase*Math.PI;
          const d=48+((tick+n*11)%36)*.6;
          c.globalAlpha=.25+.75*Math.sin((d-48)/22*Math.PI);
          const x=Math.round(Math.cos(angle)*d),y=Math.round(Math.sin(angle)*d);
          c.fillRect(x-2,y,5,1);c.fillRect(x,y-2,1,5);
        }
      } else if(tab===2){
        const tint=colors[fighter.color];
        const charge=Math.min(1,phase/.32);
        const release=Math.max(0,Math.min(1,(phase-.32)/.16));
        const recover=Math.max(0,Math.min(1,(phase-.48)/.38));
        const swing=Math.sin(release*Math.PI/2)*(1-recover)**2;
        const ranged=id===3||id===4;
        const a=still?.45:.48-.85*charge*(1-release)+1.35*swing;
        const image=gear[still?0:phase<.32?1:phase<.57?2:0];
        const tip=tips.get(image)!;
        c.save();
        if(ranged){
          c.translate(-20-14*swing,14);
          c.scale(id===3?3.4:2.5,id===3?3.4:2.5);
        }else{
          c.translate(-14,id===5?21:30);
          c.rotate(a);
          c.scale(id===5?3:2.4,id===5?3:2.4);
        }
        c.drawImage(image,-36,-36);
        c.translate(tip.x-36,tip.y-36);
        aura(c,tint,tick,!still&&swing>.5,id);
        c.restore();
        if(!still && phase>.32 && phase<.76){
          const f=(phase-.32)/.44;
          c.save();
          if(ranged){
            c.translate(28+120*Math.min(1,f*2),0);
            c.fillStyle=tint;
            c.fillRect(-44,-3,44,6);
            c.fillStyle="#fff";
            c.fillRect(-26,-1,30,2);
          }else{
            c.translate(52,4);
            c.scale(.83,.83);
            skillFx(c,id,0,tint,f,true,false);
          }
          c.restore();
        }
      } else if(tab===4){
        c.scale(2,2);c.translate(-32,-31);drawPet(c,id,still?0:tick);
      } else {
        const attack=tab===3;
        const action=attack && !still && phase>.22 && phase<.51;
        const f=action?strike:attack && phase<.22?windup:cycle(tick);
        const tip=tips.get(f)!;
        const tint=tab===3?skillColor(skill,fighter.color):colors[fighter.color];
        c.save();
        if(tab===1){
          c.translate(0,9);
          c.scale(1.24,1.24);
          rankArt(c,id,tick/30,Math.min(1,tick/18));
        }
        if(attack)c.translate(-56+(action?12:0),0);
        c.scale(attack?1.55:1,attack?1.55:1);
        c.drawImage(f,-36,-34);
        c.translate(tip.x-36,tip.y-34);
        aura(c,tint,tick,action,fighter.weapon);
        if(attack && phase<.32)skillFx(c,fighter.weapon,id,tint,phase/.32,false,still,skill.accent);
        c.restore();
        if(attack && phase>=.28 && phase<.8){
          const p=(phase-.28)/.52;
          c.translate(32+30*(1-(1-p)**3),0);
          c.scale(.92,.92);
          skillFx(c,fighter.weapon,id,tint,p,true,still,skill.accent);
        }
      }
      c.restore();
    }
    function restart(){cancelAnimationFrame(raf);draw(performance.now())}
    restart();
    reduce.addEventListener("change",restart);
    return ()=>{cancelAnimationFrame(raf);reduce.removeEventListener("change",restart)};
  },[tab,id,run,fighter,skill,medal]);
  return <div className="showcase">
    <h2>{tr("特效预览")}</h2>
    <div className="showTabs">{tabs.map((v,i)=><button key={v} aria-pressed={tab===i} onClick={()=>select(i)}>{tr(v)}</button>)}</div>
    <div className="showStage" style={{backgroundImage:"linear-gradient(#12112a88,#0e102680),url("+scene+")"}}>
      <canvas ref={canvas} width={320} height={144}/>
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
