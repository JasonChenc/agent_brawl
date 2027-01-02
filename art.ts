import {isSelf} from "./selfSkills";
import {accentFrame,warmAccents} from "./combatAccents";
import {standingBounds} from "./playerAtlas";
import {hasAtlas,atlasPose,atlasEffect,drawSkill,dashTravel,paintSkillZones,rainTarget,selfAura} from "./atlasMotion";
import {knockoutIndex,paintKnockout} from "./knockout";
import {feedback,warmCombat} from "./combatFeedback";

import {museOf} from "./muses";
import {museFrame,museFx,atlas,museEvent} from "./museArt";
import {preloadRelic} from "./relicAnimation";
import {gearArt, drawGear, hasSecretDamage, secretDigits, paintPopup} from "./secretFx";
import {buffsAt,statesAt,paintStatus,paintBreak,icons} from "./statusFx";
import { contactFlash } from "./skillFx";
import { tr } from "./i18n";
import { rankArt } from "./rankArt";
import { arenaProjection, arenas, replayObstacles, intercept } from "./maps";
import { battleAudio, silence, updateAmbience, stopAmbience } from "./sound";
import { bodyMoves, shapes, areas, flying } from "./attacks";
import {moonGrove} from "./moonGrove";
import { combatStats, basicMode, skillColor, colors, sides, bounds } from "./engine";
import { sheet, sprite, aura, tips, fighterCycle } from "./pixel";
export { sprite };
import { battlePet, partnerLayer, petHighlights } from "./battlePet";
import { livingScene } from "./atmosphere";
import { ground } from "./grounds";
export function battlePainter(m: any, control: any, onTick: any, layered = false, legacy = false, density = 1) {
  const koStyle=knockoutIndex(m.seed);
  warmCombat();
  warmAccents();
  // Include legacy agile pursuit, wind, lateral steering and coordinate rounding.
  const strides=m.input.map(f=>Math.max(34,combatStats(f).speed*.16*(m.signal==="wind"?1.2:1)*Math.SQRT2+2));
  const impulsesByTick=new Map<number,any>();
  for(const e of m.events)if(e.type==="recoil")impulsesByTick.set(e.t*2+e.i,e);
  const interruptions=m.input.map((_,i)=>new Set(m.events.filter(e=>
    e.i===i ? e.type==="cast" || e.type==="dodge" : e.type==="hit" || e.type==="stun" || e.type==="stagger"
  ).map(e=>e.t)));
  const atlasSides=m.input.map(hasAtlas);
  const stances=m.input.map((f,i)=>{
    if(!atlasSides[i])return;
    const b=standingBounds(sprite(f,0,"body"));
    const scale=512/4.4;
    return {x:b.axis*scale,feet:(b.top+b.height)*scale-108,height:b.height*scale};
  });
  // Match the visible height of a standing muse. Keep one scale throughout
  // the match so crouches, recoil and jumps retain their original motion.
  const actorScale=stances.map(b=>b?.height ? Math.min(1.55,Math.max(1,105/b.height)) : 1);
  const customPose=atlasSides.some(Boolean)?(i:number,state:any)=>atlasSides[i]?atlasPose(state,m.input[i]):undefined:undefined;
  const walls = replayObstacles(m.map ?? 0, m.version);
  const audio = battleAudio(m);
  const groundId = m.map ?? 0,
    scene = layered || m.season == null ? null : livingScene(groundId,m.season,m.seed,undefined,false,undefined,undefined,m.weather,m.encounter),
    bg = layered || scene ? null : ground(groundId),
    motionPreference = matchMedia("(prefers-reduced-motion: reduce)"),
    zoom = arenas[groundId].zoom;
  const worldX = (x: number) => 540 + (x - 540) / zoom,
    worldY = (y: number) => 342 + (y - 342) / zoom;
  const X = (x) => x,
    { y: Y, depth: depthScale } = arenaProjection(groundId);
  const labels=new WeakMap<object,Map<string,{x:number;y:number}>>();
  // Allocate vertical slots per recipient. Replaying a seek must preserve stacking.
  const slots=new WeakMap<object,number>();
  const expires:number[][]=[[],[]];
  for(const e of m.events){
    if(!((e.type==="hit"||e.type==="tick")&&e.damage>0||e.type==="heal"&&e.value))continue;
    const owner=e.type==="heal"?e.i:1-e.i;
    const row=expires[owner];
    const free=row.findIndex(t=>t<=e.t);
    const slot=free<0?row.length:free;
    row[slot]=e.t+(e.type==="hit"?23:13);
    slots.set(e,slot);
  }
  const highlights=petHighlights(m);
  const cycles = m.input.map(f=>fighterCycle(f,legacy));
  const sprites = m.input.map((f) => [0, 1, 2, 3, 4].map((i) => sprite(f, i,"full",legacy)));
  const arms = m.input.map((f) =>
    !museOf(f) && (m.version>=25?basicMode(f).contact:[0, 2, 5].includes(f.weapon))
      ? {
          weapon: sprite(f, 0, "weapon",legacy),
          body: [3, 4].map((p) => sprite(f, p, "body",legacy)),
        }
      : null,
  );
  let outro = 0, settled=false;
  let time = 0,
    last = -1,
    stop = 0;
  const { c: ctx, rect: r } = sheet(1080*density, 520*density),
    c = ctx;
  c.scale(density,density);
  // Cache pixel silhouettes once. All offsets are in simulation time, including seeks.
  const spectrum = [
    "#36ffae",
    "#448aff",
    "#bf63ff",
    "#bcff52",
    "#36ffae",
    "#16eaff",
    "#448aff",
    "#9155ff",
    "#ff43ca",
  ];
  const echoes = new WeakMap<HTMLCanvasElement, HTMLCanvasElement[]>();
  function echo(src: HTMLCanvasElement, k: number) {
    if (!echoes.has(src)) echoes.set(src, []);
    const bank = echoes.get(src)!;
    if (!bank[k]) {
      const { c: ink } = sheet(src.width, src.height);
      ink.drawImage(src, 0, 0);
      ink.globalCompositeOperation = "source-atop";
      ink.globalAlpha = 0.79;
      ink.fillStyle = spectrum[k];
      ink.fillRect(0, 0, src.width, src.height);
      bank[k] = ink.canvas;
    }
    return bank[k];
  }
  function ring(x, y, radius, col, width = 3) {
    c.strokeStyle = col;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(x, y, radius, radius * 0.57, 0, 0, Math.PI * 2);
    c.stroke();
  }
  function label(str, x, y, col, size = 20) {
    str = tr(str);
    c.font =
      "800 " +
      size +
      'px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
    if (y > 0) y = Math.max(worldY(138), y);
    c.textAlign = "center";
    c.lineWidth = 5;
    c.strokeStyle = "#130f25";
    c.strokeText(str, x, y);
    c.fillStyle = col;
    c.fillText(str, x, y);
  }
  const narrow = matchMedia("(max-width:760px)");
  const knockout = m.winner>=0 && m.frames[m.t]?.[1-m.winner]?.[2]===0;
  let lastImpact = -100;
  function draw(dt: number, partners:ReturnType<typeof partnerLayer>[] = []) {
    const calm = motionPreference.matches;
    const seeking = control.seek != null;
    if (seeking) {
      silence();
      lastImpact = -100;
      time = control.seek;
      outro=0;settled=false;
      control.seek = null;
      stop = 0;
      last = -1;
    }
    // Consume only the covered portion of a frame. A hit never freezes the clock.
    const elapsed=Math.min(50,Math.max(0,dt));
    const impactMs=control.pause ? 0 : Math.min(elapsed,stop);
    if (!control.pause)
      time +=
        (elapsed - impactMs*.55) * 0.03 * control.speed * (!calm && knockout && time > m.t - 7 && control.speed<=1 ? 0.65 : 1);
    stop -= impactMs;
    if(time>=m.t){
      if(calm||seeking)outro=45;
      else if(!control.pause && stop<=0 && last===m.t)outro=Math.min(45,outro+Math.min(dt,50)*.03*control.speed);
    }
    time = Math.min(time, m.t);
    const t = Math.floor(time),
      frame = m.frames[t],
      next = m.frames[Math.min(m.frames.length - 1, t + 1)];
    const recent = m.events.filter(
      (e) =>
        time - e.t < (e.kind === "mine" ? 70 : e.type === "mark" ? 60 : 32) &&
        time >= e.t,
    );
    const buffs=buffsAt(m.events,time);
    const cancels=recent.filter(e=>e.type==="interrupt");
    const fx=cancels.length ? recent.filter(e=>e.type!=="cast" ||
      !cancels.some(stop=>stop.i===e.i && stop.castTick===e.t && stop.j===e.j)) : recent;
    const hits = fx.filter(e=>e.type==="hit"&&!e.blocked && time-e.t<4);
    const hit = hits.find(e=>e.crit) ?? hits.at(-1);
    const breaks = fx.filter(e=>m.version>=10 && e.type==="stun" && time-e.t<15);
    if(t!==last){
      if(seeking) audio([], -1,-1);
      else if(!control.pause) audio(fx,last,t);
      if(!seeking && !calm && !control.pause && control.speed<=1){
        const perfect = fx.some(e=>e.t>last && e.type==="block" && e.perfect);
        // Keep the break burst moving even when the breaking hit is critical.
        const hold = knockout && t===m.t ? 48 : breaks.length ? 0 :
          t-lastImpact<7 ? 0 : hit?.crit && hit.t>last ? 42 : perfect ? 32 : hit?.heavy && hit.t>last ? 26 : 0;
        if(hold){ stop=hold; lastImpact=t; }
      }
      onTick(t,false);
      last=t;
    }
    if(outro>=45&&!settled){settled=true;onTick(t,true)}
    c.save();
    const focus = knockout && !calm && control.speed<=1 ?
      Math.min(1,Math.max(0,(time-m.t+11)/11)) * Math.max(0,1-outro/22) : 0;
    if(focus){
      const [x,y]=frame[1-m.winner];
      const cx=Math.max(0,Math.min(1080,540+(x-540)*zoom));
      const cy=Math.max(0,Math.min(520,342+(Y(y)-382)*zoom));
      c.translate(cx,cy);c.scale(1+.16*focus,1+.16*focus);c.translate(-cx,-cy);
    }
    if(hit && (hit.crit || hit.j!==3) && !control.pause && !seeking && !calm && !outro){
      const force=(hit.crit?5:2)*(1-(time-hit.t)/4)*(narrow.matches ? .52 : 1);
      c.translate(Math.round(force*Math.cos((time-hit.t)*1.6)),Math.round(force*Math.sin((time-hit.t)*1.8)));
    }
    if (layered) { c.save(); c.resetTransform(); c.clearRect(0,0,c.canvas.width,c.canvas.height); c.restore(); }
    else c.drawImage(scene ? scene(calm ? 0 : time) : bg, 0, 0, 1080, 520);
    if(focus) r("rgba(12,6,29,"+focus*.55+")",0,0,1080,520);
    if(!calm && !outro && frame.every((v,i)=>v[2]<m.frames[0][i][2]*.2)){
      c.globalAlpha=.35+.2*Math.cos(time*.22);
      for(let j=0;j<5;j++) for(const edge of [0,1])
        r("#fc425f",edge?1074-j*6:j*6,0,6,520-j*16);
      c.globalAlpha=1;
    }
    m.pets?.forEach((id,i)=>{
      if(id<0)return;
      const [x,y]=frame[i];
      battlePet(c,id,i,m.seed,m.winner,time,outro,highlights,calm,
        540+(x-540)*zoom,342+(Y(y)-342)*zoom,zoom,groundId,540+(frame[1-i][0]-540)*zoom,m.discoveries?.[i],m.pets[1-i]===id,partners[i],density);
    });
    if (m.season == null && !scene && !calm) for (let z = 0; z < 38; z++) {
      const u = (z * 143 + time * 0.61 + Math.sin(time * 0.05 + z) * 14) % 1080,
        v = (z * 71 + time * 0.86) % 510;
      if (groundId === 1) r("#c6fbffbf", u, v, 2, 3);
      else if (groundId === 2) r("#ffae46bf", u, 510 - v, 2, 5);
      else if (groundId === 3) r("#fff89cca", u, v + 9 * Math.sin(z + time * .12), 5, 2);
      else if (groundId === 4) {
        const y = 153 + (z * 131 % 282);
        r("#d6ffff94", u, y, 5 + 5 * Math.cos(z + time * .13), 2);
      } else if (groundId === 5) r("#ffd673cc", u, 510 - v, 3, 3);
      else if (groundId === 6) {
        r("#adfaff99", u, 510 - v, 4, 2);
        r("#adfaff77", u - 2, 512 - v, 2, 3);
        r("#adfaff77", u + 4, 512 - v, 2, 3);
        r("#adfaff66", u, 515 - v, 4, 2);
      } else if (groundId === 7) {
        if (z < 12) r("#e5ddff", (u + time * 3) % 1080, z * 15, 9, 2);
      } else if (groundId === 8) r("#ffe09e77", (u + time * 3) % 1080, 180 + z * 8, 13, 2);
      else r("#ffadc4aa", u, v, 4 + 2 * Math.cos(z + time * 0.08), 3);
    }
    // Screen-space camera, before map scaling. Both the fight and KO use it.
    const camera = layered ? new DOMMatrix().scale(1/density).multiply(c.getTransform()) : null;
    const visualTime = time + outro;
    c.translate(540, 342);
    c.scale(zoom, zoom);
    c.translate(-540, -342);
    if (m.version === 1) c.scale(1.2, 1);
    if (t > 1350) {
      const { left, top } = bounds(t, groundId);
      r("#ff245933", worldX(0), worldY(187), 1080 / zoom, Y(top) - worldY(187));
      r("#ff245933", worldX(0), Y(520 - top), 1080 / zoom, 520 / zoom);
      r("#ff245955", worldX(0), worldY(187), left - worldX(0), 520 / zoom);
      r("#ff245955", 1080 - left, worldY(187), left - worldX(0), 520 / zoom);
    }
    // Capture the final pose after interpolation, collision correction and recoil.
    // Convert back to arena coordinates so camera shake and zoom apply only once.
    const toArena = c.getTransform().inverse();
    const poses: DOMMatrix[] = [];
    const capturePose = (i:number) => { poses[i] = toArena.multiply(c.getTransform()); };
    const anchor = (i:number, y:number, x=0) => poses[i].transformPoint({x,y});
    const layers: { depth: number; paint: () => void }[] = [];
    const markers: (() => void)[] = [];
    for (const w of walls) {
      const last = m.events.findLast(
        (e) =>
          e.t <= t &&
          e.wall === w.id &&
          (e.type === "cover" || e.type === "retire"),
      );
      const hp = last?.hp ?? w.max;
      const age = last ? time - last.t : 100;
      w.hp = hp;
      const ice = groundId === 1;
      layers.push({
        depth: Y(w.y),
        paint: () => {
          c.save();
          c.translate(w.x, Y(w.y));
          c.scale(w.r / 40, w.r / 40);
          if (hp) {
            c.fillStyle = "#08081699";
            c.beginPath();
            c.ellipse(0, 3, 47, 28, 0, 0, 7);
            c.fill();
            ring(0, 0, 40, hp > 0 ? "#ffcd79" : "#9ed3ef", 2);
            if (hp > 0) {
              r("#281928", -35, -56, 70, 66);
              r("#ad5831", -31, -52, 62, 58);
              for (let k = -27; k < 30; k += 12) r("#793c2c", k, -51, 3, 56);
              for (let k = -28; k < 28; k += 4) {
                r("#452123", k, k - 23, 7, 9);
                r("#f5a855", k, k - 26, 6, 6);
                r("#ec9245", k, -k - 26, 6, 6);
              }
              for (const h of [-55, -4]) {
                r("#453442", -34, h, 68, 10);
                r("#eeb16a", -33, h, 66, 2);
                for (const xx of [-30, 24]) r("#fcd590", xx, h + 3, 5, 4);
              }
              r("#18172a", -38, -73, 76, 10);
              r("#ffba45", -36, -71, (72 * hp) / w.max, 6);
            } else if (ice) {
              for (const [cx, h, width] of [
                [-21, 58, 16],
                [18, 73, 20],
                [0, 98, 21],
              ]) {
                for (let k = 0; k < h; k += 3) {
                  const span = Math.ceil(width * Math.min(1, k / 34)),
                    x = cx + Math.floor(cx * (1 - k / h) * 0.35);
                  r("#103654", x - span, -h + k, span * 2, 4);
                  r("#3385aa", x - span + 2, -h + k, span, 3);
                  r("#a4f6ff", x - span + 2, -h + k, 3, 3);
                  r("#62d6e5", x + 2, -h + k, span * 0.45, 3);
                }
              }
            } else {
              for (let j = 0; j < 4; j++) {
                const width = j === 3 || !j ? 36 : 29;
                r("#17162d", -width, -81 + j * 21, width * 2, 22);
                r("#65566b", -width + 3, -79 + j * 21, width * 2 - 6, 16);
                r("#39304a", 5, -79 + j * 21, width - 9, 16);
                r("#c99b87", -width + 3, -79 + j * 21, width * 2 - 6, 3);
              }
              r("#ff7846", -5, -57, 10, 34);
              r("#ffe29a", -2, -55, 4, 29);
            }
          }
          if (age < 12 && last.type === "cover") {
            c.globalAlpha = 1 - age / 12;
            for (let k = 0; k < 15; k++)
              r(
                k % 2 ? "#fffbd4" : ice ? "#6bf2ff" : "#ff9032",
                Math.cos(k * 2.4) * age * 6,
                -27 + Math.sin(k * 2.4) * age * 6,
                6,
                6,
              );
            label(
              hp === 0 ? "击碎" : hp < 0 ? "阻挡" : "−" + last.damage,
              0,
              -85 - age * 2,
              "#ffeda6",
              22,
            );
          }
          c.restore();
        },
      });
    }
    // Only an actual dodge or dash can leave a silhouette, even on replay seeks.
    const numbers:(()=>void)[]=[];
    const notes: {event:object;text:string;x:number;y:number;w:number;h:number;draw:()=>void}[]=[];
    const occupied:{x:number;y:number;w:number;h:number}[]=[];
    function attached(i:number,isMuse:boolean){
      if(outro||!frame[i][2])return;
      c.save();
      c.filter="none";c.shadowBlur=0;
      if(isMuse)c.scale(1.13,1.19);
      // Keep the eye line clear in local coordinates, even while recoiling.
      c.beginPath();c.rect(-250,-250,500,500);
      c.moveTo(23,-52);c.ellipse(3,-52,20,14,0,0,Math.PI*2);
      c.clip("evenodd");
      if(frame[i][6])paintStatus(c,"guard",time,-1,calm);
      for(const e of statesAt(m.events,time,i,9)){
        if(e.type==="guard"||(e.type==="heal"&&!e.value))continue;
        if(e.type==="shield"&&buffs.some(b=>b.i===i&&b.kind==="barrier"))continue;
        // Legacy renew ticks have no source tag. Never infer a drain from proximity.
        const recovery=e.recovery??(e.type==="heal"&&buffsAt(m.events,e.t).some(b=>b.i===i&&b.kind==="mend"
          &&e.t>b.t&&(e.t-b.t)%15===0)?"regen":"self");
        paintStatus(c,e.type,time-e.t,time-e.until,calm,recovery);
      }
      const crack=breaks.find(e=>e.i!==i);
      if(crack)paintBreak(c,time-crack.t,calm);
      for(const e of fx)if(e.type==="synergy" && time-e.t<22){
        const n=["冰裂","引燃","猎杀","穿甲","毒缚","回流"].indexOf(e.name);
        if(n>=0&&(n===5?e.i:1-e.i)===i)paintStatus(c,["slow","burn","bleed","pierce","root","heal"][n]??"mark",time-e.t,time-e.t-13,calm);
      }
      c.restore();
    }
    function number(e:any,value:string,tone:string,size:number,opacity:number,crit=false){
      const gear=m.secretGear?.[e.i];
      const themed=e.type==="hit" && hasSecretDamage(gear) && /^−[0-9]+$/.test(value);
      const tile=numberArt(value,tone,crit,themed?gear:-1);
      const h=size/zoom,w=h*tile.width/tile.height;
      const slot=slots.get(e); if(slot==null)return;
      const owner=e.type==="heal"?e.i:1-e.i;
      const target=anchor(owner,0),other=anchor(1-owner,0);
      const side=Math.sign(target.x-other.x)||(owner?1:-1);
      const margin=w/2+10/zoom;
      const x=Math.max(worldX(0)+margin,Math.min(worldX(1080)-margin,target.x+side*72/zoom));
      const beside=Math.abs(x-target.x)>=w/2+38/zoom;
      const above=target.y-(beside?46:133)/zoom;
      const top=worldY(130);
      const bottom=worldY(490);
      const spacing=44/zoom;
      const rowsAbove=Math.max(0,Math.floor((above-top)/spacing)+1);
      const y=slot<rowsAbove ? above-slot*spacing
        : Math.min(bottom,target.y+38/zoom+(slot-rowsAbove)*spacing);
      occupied.push({x,y:y-10/zoom,w,h:h+20/zoom});
      numbers.push(()=>{
        c.save();c.translate(x,y-(calm?0:(time-e.t)*.85/zoom));c.shadowBlur=0;
        c.globalAlpha=opacity;c.imageSmoothingEnabled=true;
        if(themed)paintPopup(c,tile,h,calm?8:time-e.t);
        else c.drawImage(tile,-w/2,-h/2,w,h);
        c.restore();
      });
    }
    function note(event:object,raw:string,x:number,y:number,color:string,size=18){
      const text=tr(raw),font='800 '+size+'px "Segoe UI","Microsoft YaHei",sans-serif';
      c.font=font;
      const w=(Math.ceil(c.measureText(text).width)+16)/zoom,h=(size+9)/zoom,alpha=c.globalAlpha;
      notes.push({event,text,x,y,w,h,draw:()=>{
        c.globalAlpha=alpha;c.scale(1/zoom,1/zoom);c.font=font;
        c.textAlign="center";c.textBaseline="middle";
        c.fillStyle="#100f24db";c.fillRect(-w*zoom/2,-h*zoom/2,w*zoom,h*zoom);
        c.fillStyle=color;c.fillRect(-w*zoom/2,-h*zoom/2,3,h*zoom);c.fillText(text,1,0);
      }});
    }
    frame.forEach(([px, py, hp], i) => {
      const move = fx.findLast(
        (e) =>
          e.i === i &&
          time - e.t < 8 &&
          (e.type === "dodge" || (e.type === "cast" && e.kind === "dash")),
      );
      if (!move || !hp || calm || outro || ((atlasSides[i] || museOf(m.input[i])) && move.kind==="dash")) return;
      const dx = (move.fromX ?? move.x) - px;
      const dy = Y(move.fromY ?? move.y) - Y(py);
      const distance = Math.hypot(dx, dy);
      if (distance < 24) return;
      const dodge = move.type === "dodge";
      const count = dodge ? 4 : distance > 110 ? 3 : 2;
      const span = dodge
        ? Math.min(174, distance)
        : Math.min(135, distance);
      const fade = Math.min(1, (8 - time + move.t) / 5);
      const dir = frame[1 - i][0] > px ? 1 : -1;
      for (let k = count; k > 0; k--) {
        const offset = (k * span) / (count * distance);
        const trailX = px + dx * offset,
          trailY = py + (dy * offset) / depthScale;
        if (intercept(walls, { x: px, y: py }, { x: trailX, y: trailY }, 16))
          continue;
        layers.push({
          depth: Y(trailY),
          paint: () => {
            c.save();
            c.translate(
              Math.round(px + dx * offset),
              Math.round(Y(py) + dy * offset),
            );
          c.scale(dir, 1);
            c.globalAlpha =
              fade * (dodge ? 0.65 * (1 - (k - 1) / 8) : 0.54 - k * 0.12);
            if(dodge){
              for(let j=0;j<4;j++){
                const len=9+((j*13+k*7)%21);
                r(j%2?"#fff":sides[i],-len/2,-17-j*14,len,2);
              }
            }
            const ghost=customPose?.(i,{time,moving:true,action:null,reaction:dodge?22:0,outro:0,won:false});
            const trail=echo(ghost??sprites[i][4],dodge?k+2:k-1);
            if(ghost){
              c.scale(actorScale[i],actorScale[i]);
              c.drawImage(trail,-80,-130,160,160);
            }
            else c.drawImage(trail,-48,-85,96,96);
            c.restore();
          },
        });
      }
    });
    frame.forEach(([px, py, hp], i) => {


      const landing=Math.min(m.frames.length - 1, t + 3 - (t % 3));
      const movingFrame=m.frames[landing][i];
      const step=Math.hypot(movingFrame[0]-px,movingFrame[1]-py);
      const walk=step<34 || (step<=strides[i] && !interruptions[i].has(landing));
      const smooth=walk && movingFrame[2]===hp;
      const jumpNext=!smooth && Math.hypot(next[i][0]-px,next[i][1]-py)>55;
      const mix = smooth ? (time % 3) / 3 : jumpNext ? 0 : time - t;
      const target = smooth ? movingFrame : next[i];
      // Use the displayed segment, including the first step after a reversal.
      const dxStep=target[0]-px, dyStep=target[1]-py;
      const locked=outro || !hp || frame[i][6] || fx.some(e=>
        e.i===i ? (e.type==="cast" && time<Math.max(e.t+9,e.end+4)) ||
          (e.type==="dodge" && time-e.t<6)
        : (e.type==="hit" && time-e.t<5) ||
          ((e.type==="stun"||e.type==="stagger") && time<e.until));
      const moving=!locked && Math.hypot(dxStep,dyStep)>=1 && (smooth || Math.hypot(dxStep,dyStep)<34);
      const foot = {
        x: px + (target[0] - px) * mix,
        y: py + (target[1] - py) * mix,
      };
      // The simulation records the landing on the cast tick. Animate only the
      // actual displacement (after roots, collision and arena bounds), never the target.
      const dash=(atlasSides[i] || museOf(m.input[i])) && !outro && hp && fx.findLast(e=>
        e.i===i && e.type==="cast" && (e.kind==="dash" || bodyMoves.includes(e.kind)) && time<e.end);
      if(dash && !calm){
        const landing=m.frames[dash.t][i];
        const fraction=(time-dash.t)/Math.max(1,(dash.times?.[0]??(dash.end-dash.t)));
        const u=dash.kind==="blink"?Number(fraction>.3):dashTravel(fraction);
        foot.x-=(landing[0]-dash.fromX)*(1-u);
        foot.y-=(landing[1]-dash.fromY)*(1-u);
      }
      // Ease out the resolved displacement on the replay clock. Do not
      // interpolate toward the next tick's impulse before contact.
      if(!calm && !outro && m.version>=29) {
        const incoming=m.frames[t+1] && !smooth && !jumpNext &&
          impulsesByTick.get((t+1)*2+i);
        if(incoming){
          foot.x-=incoming.dx*mix;
          foot.y-=incoming.dy*mix;
        }
        for(const e of fx) if(e.type==="recoil" && e.i===i && time-e.t<5){
          const remaining=(1-(time-e.t)/5)**3;
          foot.x-=e.dx*remaining;
          foot.y-=e.dy*remaining;
        }
      }
      // Interpolation must not cut a chord through a solid corner.
      for (const w of walls)
        if (w.hp) {
          const dx = foot.x - w.x,
            dy = foot.y - w.y,
            d = Math.hypot(dx, dy);
          if (d > 0 && d < w.r + 32) {
            foot.x = w.x + (dx * (w.r + 32)) / d;
            foot.y = w.y + (dy * (w.r + 32)) / d;
          }
        }
      const x = X(foot.x),
        y = Y(foot.y);
      occupied.push({x,y:y-52,w:112,h:132});
      layers.push({
        depth: y,
        paint: () => {
          const col = sides[i];
          const facing=frame[1-i][0]>px?1:-1;
          const horizontal=Math.abs(dxStep)>=Math.max(1,Math.abs(dyStep)*.18);
          const dir=dash && dash.x!==dash.fromX ? Math.sign(dash.x-dash.fromX)
            : moving && horizontal ? Math.sign(dxStep) : facing;
          c.save();
          const lift = dash?.kind==="leap" && !calm
            ? Math.sin(Math.PI*Math.min(1,(time-dash.t)/(dash.times?.[0]??12))) : 0;
          const stance = stances[i];
          const footX = x + dir*(stance?.x ?? 0)*actorScale[i];
          const footY = y + (stance?.feet ?? 0)*actorScale[i];
          c.save();
          c.translate(footX,footY);
          c.scale(1-.3*lift,1-.3*lift);
          c.globalAlpha *= 1-.55*lift;
          for (const radius of [34,23]) {
            c.fillStyle = radius===34 ? "#09091c55" : "#08071999";
            c.beginPath();
            c.ellipse(0,0,radius,radius*.23,0,0,Math.PI*2);
            c.fill();
          }
          c.restore();
          c.translate(Math.round(x), Math.round(y));
          c.scale(dir, 1);
          if (lift) c.translate(0,-76*lift);
          if(buffs.some(e=>e.i===i&&e.kind==="stealth"))c.globalAlpha*=.4;
          if(buffs.some(e=>e.i===i&&e.kind==="morph")){
            c.scale(1.12,1.12);
            c.filter="saturate(1.6) hue-rotate(45deg)";
          }
          const armor=fx.findLast(e=>e.type==="armor" && e.i===i && time-e.t<4);
          const impact=fx.findLast(e=>e.type==="hit" && e.i!==i && time-e.t<6);
          if(!calm && !outro && hp && impact && m.version>=29){
            const u=(time-impact.t)/6;
            const weight=armor?.t===impact.t ? 0 : impact.blocked ? .25 : impact.heavy || impact.crit ? 1 : .52;
            const kick=Math.sin(Math.PI*u)*(1-u)**2*2.4*weight;
            c.rotate(-.14*kick);
            c.translate(-5*kick,2*kick);
            if(armor){
              c.shadowColor="#ffd569";
              c.shadowBlur=12*(1-(time-armor.t)/4);
            }else if(u<.3 && !impact.blocked)c.filter="brightness("+(1+weight*(1-u/.3))+")";
          }
          if(customPose){
            const action=fx.findLast(e=>e.i===i && e.type==="cast" && time<Math.max(e.t+9,e.end+3));
            const reaction=frame[i][6]?21:fx.some(e=>e.i===i&&e.type==="dodge"&&time-e.t<5)?22:
              fx.some(e=>e.i!==i&&["stun","stagger"].includes(e.type)&&e.until>time)?20:
              fx.some(e=>e.i!==i&&e.type==="hit"&&!e.blocked&&time-e.t<5)?20:0;
            const won=m.winner===i;
            const striking=action?.j===3 && basicMode(m.input[i]).contact && time<=action.end;
            const body=customPose(i,{time,moving,action,reaction:(armor || striking) && reaction===20 ? 0 : reaction,outro,won});
            if(body){
              if(striking && !outro){
                const phase=(time-action.t)/Math.max(1,action.end-action.t);
                const lean=calm?0:12*Math.sin(phase*Math.PI*.7);
                const angle=Math.atan2(Y(action.y)-y,action.x-x);
                c.translate(dir*Math.cos(angle)*lean,Math.sin(angle)*lean);
                if(reaction===20)c.filter="brightness(1.45)";
              }
              capturePose(i);
              c.save();
              c.scale(actorScale[i],actorScale[i]);
              if(hp)drawGear(c,m.secretGear?.[i]??-1,m.outfits?.[i]??-1,time+outro,body,false,
                {bodySize:160,bodyTop:-130,moving,attack:!!action,victory:won&&outro?outro:undefined},stances[i]);
              c.imageSmoothingEnabled=true;
              c.imageSmoothingQuality="high";
              c.drawImage(body,-80,-130,160,160);
              c.restore();
              attached(i,true);
              c.restore();
              markers.push(()=>r(col,x-5,y-115,10,3));
              return;
            }
          }
          const muse=museOf(m.input[i]);
          if(muse){
            capturePose(i);
            const action=fx.findLast(e=>e.i===i&&e.type==="cast"&&time>=e.t&&time<Math.max(e.t+9,e.end+3));
            const mode=outro?(m.winner<0?0:m.winner===i?6:7):action?(action.j===3?2:3+action.j):moving?1:0;
            const tick=outro?Math.min(15,outro*.65):action?(time-action.t)*(mode===2?12:16)/Math.max(9,action.end+3-action.t):time*(moving?.58:.32);


            const reaction=!armor&&!outro&&!calm&&fx.findLast(e=>time>=e.t&&time-e.t<5&&
              ((e.type==="hit"&&e.i!==i)||(e.type==="dodge"&&e.i===i&&!action)));
            const body=reaction?museFrame(m.input[i],8,reaction.type==="dodge"?0:reaction.blocked?2:1):museFrame(m.input[i],mode,calm?0:tick);
            if(fx.some(e=>e.type==="resonance"&&e.i===i&&time>=e.t&&time-e.t<10)){
              const img=atlas(muse);
              if(img.naturalWidth)c.drawImage(img,8*192,2112,192,192,-65,-80,34,34);
            }
            if(outro && !calm && m.winner===i && m.secretGear?.[i]===3)
              drawGear(c,3,-1,time+outro,body,true,{victory:outro});
            if(hp && !outro && m.secretGear?.[i]>=0)drawGear(c,m.secretGear[i],-1,calm?0:time,body,true,{moving:!calm&&moving,attack:!calm&&!!action});
            c.imageSmoothingEnabled=true;
            c.imageSmoothingQuality="high";
            if(!calm && ((muse.index===8 && action?.j===1) ||
                (muse.index===5 && action?.j===0 && dash))){
              c.save();c.globalAlpha=.32;
              c.drawImage(body,(action.fromX-x)*dir-62,Y(action.fromY)-y-116,124,124);
              c.restore();
            }
            if(muse.index===0 && dash && !calm){
              const progress=(time-dash.t)/(dash.end-dash.t);
              c.globalAlpha=1-.86*Math.sin(progress*Math.PI);
              c.translate(0,32*Math.sin(progress*Math.PI));
            }
            c.drawImage(body,-62,-116,124,124);
            attached(i,true);
            c.restore();
            markers.push(()=>r(col,x-5,y-115,10,3));
            return;
          }
          if(outro){
            capturePose(i);
            const age=outro;
            if(!hp){
              const fall=Math.min(1,age/12);
              c.translate(-14*fall,-Math.sin(fall*Math.PI)*15-10*fall);
              if(!calm && age>=10 && age<20){
                const u=(age-10)/10;
                c.save();c.globalAlpha=1-u;
                feedback(c,"dust",u,0,0,124,46);
                c.restore();
              }
              c.rotate(-Math.PI/2*fall*fall);
              if(age<15)c.drawImage(sprites[i][0],-48,-85,96,96);
              else if(age<40){
                for(let n=0;n<144;n++){
                  const seed=(n*73+19)%149;
                  const u=Math.max(0,(age-15-seed%7)/18);
                  if(u>=1)continue;
                  c.globalAlpha=1-u*u;
                  const sx=n%12,sy=Math.floor(n/12);
                  const cell=sprites[i][0].width/12;
                  c.drawImage(sprites[i][0],sx*cell,sy*cell,cell,cell,
                    Math.round(-48+sx*8+(20+seed%43)*u-35*u*u),
                    Math.round(-85+sy*8+(seed%31-15)*u*3),8,8);
                }
              }
            }else if(m.winner===i){
              const v=Math.min(1,Math.max(0,(age-9)/21));
              const jump=calm?0:Math.sin(v*Math.PI)*26;
              if(!calm && age>=27 && age<42){
                const u=(age-27)/15;
                c.save();c.globalAlpha=1-u;
                feedback(c,"halo",u,0,-6,132,48);
                c.restore();
              }
              c.translate(0,-Math.round(jump));
              if(m.secretGear?.[i]===3 && !calm){
                drawGear(c,3,m.outfits?.[i]??-1,time+age,sprites[i][0],false,{victory:age});
              }else if(m.outfits?.[i]>=0){
                c.save();c.translate(0,-42);c.scale(4/3,4/3);
                rankArt(c,m.outfits[i],calm ? 0 : (time+age)/30);c.restore();
              }
              c.drawImage(sprites[i][age<9?3:age<22?4:0],-48,-85,96,96);
              if(age>17){
                const y=-101+Math.round((1-v)*-12);
                feedback(c,"crown",calm?0:(age-17)/28,0,y-8,46,44);
                if(!calm&&age<42)feedback(c,"confetti",(age-17)/25,0,-60,150,142);
              }
            }else c.drawImage(sprites[i][0],-48,-85,96,96);
            c.restore();
            return;
          }
          const action = fx.findLast(
            (e) =>
              e.type === "cast" &&
              e.i === i &&
              time - e.t <
                (e.j === 3 || e.contact ? e.end - e.t + (arms[i] ? 4 : 0) : 9),
          );
          const a = action ? time - action.t : 10;
          const status = fx.filter((e) => e.i !== i && e.until > time);
          const stunned = status.some((e) => e.type === "stun");
          const frozen = stunned || status.some((e) => e.type === "stagger");
          const weapon = m.input[i].weapon,
            melee = !!arms[i];
          const swing =
            (action?.j === 3 || action?.contact) &&
            melee &&
            hp &&
            !frozen &&
            !frame[i][6];
          const duration = swing ? action.end - action.t : 1;
          const phase = swing ? a / duration : 0;
          const release = swing ? Math.max(0, (a - duration) / 4) : 0;
          const strike = swing
            ? Math.min(1, Math.max(0, (phase - 0.34) / 0.66))
            : 0;
          const thrust = Math.sin(strike * Math.PI * 0.5) * (1 - release);
          const aim = swing
            ? Math.atan2(
                (action.y - action.fromY) * depthScale,
                (action.x - action.fromX) * dir,
              )
            : 0;
          if (swing) {
            const lean =
              (weapon === 5 ? 24 : weapon === 2 ? 17 : 14) * thrust -
              4 * (1 - strike);
            c.translate(Math.cos(aim) * lean, Math.sin(aim) * lean);
          } else if (action?.j === 3) {
            const q = Math.min(1, a / (action.end - action.t));
            const step = Math.sin(Math.PI * q) ** 2;
            const dx = action.x - action.fromX,
              dy = (action.y - action.fromY) * depthScale;
            const distance = Math.hypot(dx, dy) || 1;
            const lunge = melee
              ? Math.min(18, Math.max(0, (distance - 86) * 0.38))
              : -5;
            c.translate(
              ((dir * dx) / distance) * step * lunge,
              (dy / distance) * step * lunge,
            );
          }
          const hurt = fx.findLast(
            (e) =>
              e.type === "hit" && !e.blocked && e.i !== i && time - e.t < 6,
          );
          if (!hp) c.rotate(-1.45);
          else if (frozen) {
            c.translate(-5, stunned ? 4 : 0);
            c.rotate(stunned ? 0.15 * Math.sin(time * 0.94) : -0.24);
            if (hurt && time - hurt.t < 2) c.filter = "brightness(2.6)";
          } else if (hurt && m.version<29) {
            const recoil = (6 - (time - hurt.t)) / 6;
            c.translate(-10 * recoil, 0);
            c.rotate(-0.18 * recoil);
            if (recoil > 0.72) c.filter = "brightness(2.4)";
          }
          const pose = frozen
            ? 0
            : action
              ? a < (action.j === 3 ? (action.end - action.t) * 0.24 : 2)
                ? 3
                : a < (action.j === 3 ? action.end - action.t : 6)
                  ? 4
                  : 0
              : moving
                ? [1, 0, 2, 0][Math.floor(time / 2) % 4]
                : 0;
          if (pose === 4 && melee && !action.contact && action.j !== 3) {
            c.save();
            c.translate(12, -30);
            if(!feedback(c,"slash",(a-2)/5,25,0,88)){
            c.strokeStyle = colors[m.input[i].color];
            c.lineWidth = 3;
            c.shadowColor = c.strokeStyle;
            c.shadowBlur = 8;
            c.beginPath();
            c.arc(0, 0, 42, -1.25 + (a - 2) * 0.33, 0.44 + (a - 2) * 0.17);
            c.stroke();
            }
            c.restore();
          }
          const hue = m.input[i].weaponTint ?? colors[m.input[i].color];
          const body = swing
            ? arms[i].body[phase < 0.45 ? 0 : 1]
            : hp && !action && !frozen ? cycles[i](time, moving) : sprites[i][pose];
          capturePose(i);
          if(hp) drawGear(c,m.secretGear?.[i]??-1,m.outfits?.[i]??-1,calm?0:time,body,false,{moving:!calm&&moving,attack:!calm&&!!action});
          c.drawImage(
            body,
            -48,
            -85,
            96,
            96,
          );
          attached(i,false);
          if (!swing && hp) {
            const tip = tips.get(body)!;
            c.save();
            c.translate(-48 + (tip.x * 4) / 3, -85 + (tip.y * 4) / 3);
            aura(c, hue, calm ? 0 : time, pose === 4, weapon);
            c.restore();
          }
          if (swing) {
            const axe = weapon === 2,
              knife = weapon === 5;
            const tint =
              action.j===3 ? hue : skillColor(m.input[i].skills[action.j], m.input[i].color);
            const ease = (v: number) => v * v * (3 - 2 * v);
            const angle = (v: number) =>
              action.contact
                ? -{
                    bolt: 0.94,
                    blast: 1.85,
                    beam: 0.08,
                    fan: 2.42,
                    pulse: 6.28,
                    dash: 1.24,
                  }[action.kind] *
                  (1 - ease(v))
                : knife
                  ? -0.38 * (1 - v)
                  : -(axe ? 1.58 : 1.19) * (1 - ease(v));
            const tilt =
              angle(strike) +
              (knife ? 0 : axe ? 0.59 : 0.83) * Math.sin(release * Math.PI) -
              ease(Math.max(0, release * 2 - 1)) * 1.2;
            const reach = knife ? 40 : axe ? 57 : 58;
            c.save();
            c.translate(14, -29);
            c.rotate(aim);
            const extension =
              (knife ? 15 : 11) * thrust + (axe ? 5 : 0) * (1 - strike);
            const lift = -(axe ? 9 : 4) * (1 - strike);
            for (let k = 0; k <= 6; k++) {
              const px = (extension * k) / 6,
                py = (lift * k) / 6;
              r("#100f24", px - 5, py - 5, 10, 11);
              r("#3d355b", px - 4, py - 3, 8, 7);
              r(tint, px - 4, py - 3, 7, 2);
            }
            c.translate(extension, lift);
            const size = axe ? 134 : knife ? 128 : 118;
            if (strike > 0) {
              c.save();
              c.globalAlpha = (1 - release) * 0.9;
              c.rotate(tilt);
              const span=knife?62:axe?104:86;
              if(calm || !feedback(c,"slash",strike,reach-span*.34,0,span*1.25)){
                c.strokeStyle=tint;
                c.lineWidth=3;
                c.beginPath();
                c.arc(reach-span*.5,0,span*.48,-.95,.95);
                c.stroke();
              }
              c.restore();
            }
            c.rotate(tilt + Math.PI / 2);
            c.shadowColor = tint;
            c.shadowBlur = thrust * 5;
            c.drawImage(arms[i].weapon, -size / 2, -size / 2, size, size);
            const tip = tips.get(arms[i].weapon)!;
            c.translate(((tip.x - 36) * size) / 72, ((tip.y - 36) * size) / 72);
            aura(c, tint, calm ? 0 : time, thrust > 0.45, weapon);
            c.restore();
          }
          c.restore();
          markers.push(() => {
            for (let d = 0; d < 4; d++)
              r(col, x - 7 + d * 2, y - 89 + d * 2, 14 - d * 4, 2);
          });
        },
      });
    });
    // Paint the next rain impact below both actors, including custom and muse casts.
    for (const e of fx) {
      if (e.type!=="cast" || e.kind!=="rain" || !e.segments || outro) continue;
      c.save();
      c.translate(0,Y(0));
      rainTarget(c,e,time-e.t,depthScale,sides[e.i],calm);
      c.restore();
    }
    layers.sort((a, b) => a.depth - b.depth).forEach((layer) => layer.paint());
    if(!outro)for(const e of fx){
      if((e.type!=="interrupt" && e.type!=="armor") || e.broken || time-e.t>=14)continue;
      const {x,y}=anchor(e.i,-135);
      const armor=e.type==="armor";
      note(e,armor?"霸体":"打断",x,y,armor?"#ffdc78":"#ffad92",17);
      if(!calm)feedback(c,armor?"halo":"glass",(time-e.t)/14,X(e.x),Y(e.y)-(armor?6:44),94,armor?38:80);
    }
    if(!outro)for(const crack of breaks){
      const {x,y}=anchor(1-crack.i,-143);
      note(crack,"破防",x,y,"#ffca69",19);
    }
    if(!calm && knockout && t===m.t){
      const [x,y]=frame[1-m.winner];
      paintKnockout(c,outro,x,Y(y)-40,540,worldY(170),zoom,koStyle);
    }
    if(outro){c.restore();return {time, visualTime, camera, settled};}
    markers.forEach((paint) => paint());
    for(const b of buffs){
      if(time-b.t<15||b.kind==="mend"||b.kind==="movement"||!frame[b.i][2])continue;
      const center=anchor(b.i,-48);
      c.save();
      c.globalAlpha*=Math.min(1,(b.until-time)/8);
      selfAura(c,m.input[b.i],b.j,((time-b.t)%32)/32,center.x,center.y,125*actorScale[b.i],calm,true);
      c.restore();
    }
    for (const e of fx) {
      const a = time - e.t,
        col = skillColor(m.input[e.i].skills[e.j], m.input[e.i].color),
        x = e.x,
        y = Y(e.y);

      if(e.type==="cast"&&isSelf(e.kind)){
        const center=anchor(e.i,-48);
        if(time<e.end)selfAura(c,m.input[e.i],e.j,a/(e.end-e.t),center.x,center.y,125*actorScale[e.i],calm);
        continue;
      }
      const caster=museOf(m.input[e.i]);
      // A layered actor supplies its own cast and hit art. Keep gameplay markers and damage labels.
      const ownFx=atlasSides[e.i] || (!caster && e.j<3);
      if(ownFx && e.type==="cast"){
        const phase=Math.max(0,a/Math.max(1,e.end-e.t));
        if (!calm && !outro && e.j<3 && e.kind!=="dash" && poses[e.i]) {
          const release = e.times?.[0] ?? shapes[e.kind]?.times?.[0] ?? e.end-e.t;
          const windup = Math.min(8,release);
          if (windup>=3 && a<windup) {
            const stance=stances[e.i];
            const height=stance ? stance.height*actorScale[e.i] : 96;
            const hand = anchor(e.i,-height*.5,Math.min(38,height*.32));
            accentFrame(c,"charge",a/windup,hand.x,hand.y,46,col);
          }
        }
        if(e.j===3){
          if(basicMode(m.input[e.i]).contact){
            if(phase>=.3 && time<e.end+3){
              const hit=fx.find(h=>h.type==="hit"&&h.i===e.i&&h.j===3&&h.t===e.end);
              const [px,py]=frame[e.i];
              const ox=hit?.fromX??px, oy=Y(hit?.fromY??py);
              const dx=(hit?.x??e.x)-ox, dy=Y(hit?.y??e.y)-oy;
              const span=Math.min(e.reach??110,Math.hypot(dx,dy));
              const u=phase<=1 ? (phase-.3)/.7*.65 : .65+.35*(time-e.end)/3;
              c.save();
              c.translate(ox,oy-42);
              c.rotate(Math.atan2(dy,dx));
              feedback(c,"slash",u,span*(.43+.3*Math.min(1,phase)),0,span+24,80);
              c.restore();
            }
            continue;
          }
          if(phase>.3&&phase<=1){
            const f=(phase-.3)/.7;
            c.save();c.translate(e.fromX+(x-e.fromX)*f,Y(e.fromY)+(y-Y(e.fromY))*f-34);
            c.rotate(Math.atan2(y-Y(e.fromY),x-e.fromX));atlasEffect(c,3,f,0,0,102,m.input[e.i]);c.restore()
          }
          continue;
        }
        if(e.kind==="lob"&&phase<1){
          atlasEffect(c,e.j,phase,e.fromX+(x-e.fromX)*phase,Y(e.fromY)+(y-Y(e.fromY))*phase-38-90*Math.sin(Math.PI*phase),75,m.input[e.i]);
        }
        if(e.kind==="dash")continue; // The actor itself plays this row.
        if(!e.segments && !["mine","counter","link","swap"].includes(e.kind)){
          const u=e.kind==="blast" ? (phase-.55)/.9 : phase;
          const reach=["beam","fan","pulse"].includes(e.kind)?e.reach:undefined;
          drawSkill(c,m.input[e.i],e.j,u,e.fromX,Y(e.fromY)-38,x,y-38,
            e.kind==="blast"?190:e.j===2?144:102,reach,depthScale,calm);
          continue;
        }
      }
      if(ownFx && e.type==="bullet"){
        if(a<5)drawSkill(c,m.input[e.i],e.j,a/5,e.fromX,Y(e.fromY)-28,x,y-28,110,undefined,depthScale,calm);
        continue;
      }
      if(ownFx && e.type==="shape"){
        if(a>=(e.flight?1:5))continue;
        const u=e.flight?(time%6)/6:a/5;
        let heading=0;
        if(e.flight){
          const prev=fx.findLast(p=>p.i===e.i && p.j===e.j && p.t<e.t &&
            (p.type==="cast" || (p.type==="shape" && p.flight)));
          const origin=prev?.zones?.[0], z=e.zones[0];
          if(prev&&z)heading=Math.atan2(depthScale*(z.y-(origin?.y??prev.fromY)),z.x-(origin?.x??prev.fromX));
        }
        c.save();
        c.translate(0,Y(0));
        paintSkillZones(c,m.input[e.i],e.j,e.kind,e.zones,u,e.flight,heading,depthScale,calm);
        c.restore();
        continue;
      }
      if(caster&&e.type==="cast"&&a>=0){
        if(time<=e.end+6)museFx(c,caster,e,a,Y,anchor(e.i,-36));
        continue;
      }
      if(caster && (e.type==="bullet"||e.type==="shape"||e.type==="hit")){
        if(!e.blocked && a>=0)museEvent(c,caster,e,a,Y);
        if(e.type!=="hit")continue;
      }
      if(!ownFx&&!caster&&e.type==="cast"){
        const q=a/(e.end-e.t);
        if(e.j < 3 && q>=0 && q<1){
          const origin = anchor(e.i,-36,34);
          c.save();
          c.translate(origin.x,origin.y);
          contactFlash(c,col,q,false,calm,m.input[e.i].skills[e.j]?.accent);
          c.restore();
        }
      }
      if (e.type === "cast" && e.wall != null) {
        const k = a / (e.end - e.t);
        if (k < 1) {
          c.save();
          c.strokeStyle = col;
          c.lineWidth = 5;
          c.beginPath();
          const tail = Math.max(0, k - 0.36);
          c.moveTo(
            e.fromX + (x - e.fromX) * tail,
            Y(e.fromY) + (y - Y(e.fromY)) * tail - 32,
          );
          c.lineTo(
            e.fromX + (x - e.fromX) * k,
            Y(e.fromY) + (y - Y(e.fromY)) * k - 32,
          );
          c.stroke();
          c.restore();
        }
        continue;
      }
      if (e.type === "bullet" && a <= 5) {
        const f = a / 5;
        c.save();
        c.translate(e.fromX+(x-e.fromX)*f,Y(e.fromY)+(y-Y(e.fromY))*f-28);
        c.rotate(Math.atan2(y-Y(e.fromY),x-e.fromX));
        const projectile=feedback(c,"bullet",f,-14,0,43,31);
        c.restore();
        if(!projectile)for (let i = 0; i < 6; i++) {
          const k = Math.max(0, f - i * 0.04);
          r(
            "#ffffff",
            e.fromX + (x - e.fromX) * k - 3,
            Y(e.fromY) + (y - Y(e.fromY)) * k - 30,
            5,
            5,
          );
          r(
            col,
            e.fromX + (x - e.fromX) * k - 3,
            Y(e.fromY) + (y - Y(e.fromY)) * k - 25,
            5,
            3,
          );
        }
      }
      if (e.type === "shape" || (e.type === "cast" && e.segments)) {
        const warning = e.type === "cast",
          plan = shapes[e.kind];
        const n = (e.times??plan.times).findIndex((v) => v > a);
        if (warning && (n < 0 || flying(e.kind) || e.kind === "burst"))
          continue;
        if (!warning && a >= (e.flight ? 1 : 5)) continue;
        const [sx, sy] = frame[e.i];
        if (warning && e.kind!=="rain") continue;
        const zones = warning ? areas(e, n, { x: sx, y: sy }) : e.zones;
        c.save();
        c.translate(0, Y(0));
        c.scale(1, depthScale);
        c.shadowColor = col;
        c.shadowBlur = warning ? 0 : 9;
        c.globalAlpha = warning ? 0.58 : e.flight ? 1 : 1 - a / 5;
        for (const z of zones) {
          const { x: u, y: v, r: radius } = z;
          if (z.ex != null) {
            if (warning) continue;
            c.lineCap = "round";
            for (const [size, color] of [
              [radius * 2, col + "44"],
              [12, col],
              [4, "#ffffff"],
            ] as const) {
              c.strokeStyle = color;
              c.lineWidth = size;
              c.beginPath();
              c.moveTo(u, v);
              c.lineTo(z.ex, z.ey);
              c.stroke();
            }
            if(e.kind==="wall"){
              const count=Math.max(1,Math.ceil(Math.hypot(z.ex-u,z.ey-v)/65));
              for(let j=0;j<count;j++){
                const l=(j+.5)/count;
                feedback(c,"wall",calm?.4:((time+3*j)%18)/18,u+(z.ex-u)*l,v+(z.ey-v)*l-20,78,63);
              }
            }
          } else if(e.flight){
            c.save();
            c.translate(u,v-28);
            if(e.kind!=="homing")c.rotate(calm?0:time*.32);
            if(!feedback(c,e.kind==="homing"?"orb":"returner",calm?.4:time%16/16,0,0,54,63))ring(0,0,14,col);
            c.restore();
          } else {
            if (!warning && e.kind!=="spin" && e.kind!=="field")
              atlasEffect(c,e.j,a/5,u,v,Math.min(240,radius*2),m.input[e.i]);
            if (e.kind === "rain" && warning) {
              const h = ((e.times??plan.times)[n] - a) * 19;
              atlasEffect(c,e.j,calm?.4:time%12/12,u,v-h-25,80,m.input[e.i]);
            }
            if(e.kind==="spin"||e.kind==="field"){
              c.save();
              c.translate(u,v);
              if(!calm)c.rotate(time*.14);
              atlasEffect(c,e.j,calm?.4:time%16/16,0,0,Math.min(240,radius*2),m.input[e.i]);
              c.restore();
            }
          }
        }
        c.restore();
        continue;
      }
      if (e.type === "cast") {
        const q = a / (e.end - e.t);
        if (e.contact) {
          if (q > 1.55) continue;
          const origin = anchor(e.i,-30);
          const angle = Math.atan2((e.y - e.fromY) * depthScale, e.x - e.fromX);
          const power = Math.min(1, Math.max(0, (q - 0.28) / 0.72));
          c.save();
          c.translate(origin.x, origin.y);
          c.rotate(angle);
          c.shadowBlur = 6;
          c.shadowColor = col;
          c.globalAlpha = Math.max(0, 1 - Math.max(0, q - 1) * 2);
          if(!ownFx && e.j<3 && power>0){
            const skill=m.input[e.i].skills[e.j];
            c.translate(30+(e.contact-64)*power,0);
            contactFlash(c,col,power*.7,true,calm,skill?.accent);
          }
          c.restore();
          continue;
        }
        if (["mine", "counter", "link", "swap"].includes(e.kind)) {
          if (
            q >= 1 ||
            fx.some(
              (v) =>
                v.type === "resolve" &&
                v.i === e.i &&
                v.j === e.j &&
                v.t >= e.t,
            )
          )
            continue;
          const {x:u,y:sy} = anchor(e.i,-38);
          const target = anchor(1-e.i,-38);
          c.save();
          c.shadowBlur = 7;
          c.shadowColor = col;
          if (e.kind === "mine") {
            c.globalAlpha = a < 9 ? 0.45 : 0.9;
            if(ownFx)atlasEffect(c,e.j,q,x,y,98,m.input[e.i]);
            else feedback(c,"mine",calm?.4:a%24/24,x,y,64,50);
          } else if(e.kind==="counter"){
            if(ownFx)atlasEffect(c,e.j,q,u,sy,115,m.input[e.i]);
            else feedback(c,"ward",calm?.4:a%20/20,u,sy,110,87);
          } else {
            const swap = e.kind === "swap",
              ex = swap ? x : target.x,
              ey = swap ? y - 38 : target.y;
            c.save();
            c.translate(u,sy);
            c.rotate(Math.atan2(ey-sy,ex-u));
            const length=Math.hypot(ex-u,ey-sy);
            if(ownFx) drawSkill(c,m.input[e.i],e.j,q,0,0,length,0,95,undefined,depthScale,calm);
            else feedback(c,"beam",calm?.4:a%16/16,length/2,0,length,40);
            c.restore();
            if (swap) {
              ring(u, sy + 38, 42, col);
              ring(x, y, 42, col);
            } else ring(ex, ey, 32 * (1 - q) + 5, col);
          }
          c.restore();
          continue;
        }
        const w = m.input[e.i].weapon;
        if (e.j === 3) {
          if (arms[e.i]) continue;
          if (q < 0.24 || q > 1.12) continue;
          const f = Math.min(1, (q - 0.24) / 0.76);
          const dx = x - e.fromX,
            dy = y - Y(e.fromY),
            len = Math.hypot(dx, dy);
          c.save();
          c.translate(e.fromX, Y(e.fromY) - 30);
          c.rotate(Math.atan2(dy, dx));
          c.shadowColor = col;
          c.shadowBlur = 5;
          {
            c.translate(32 + (len - 32) * f, 0);
            const projectile=w===4?"arrow":w===3?"bullet":"orb";
            if(!feedback(c,projectile,f,projectile==="orb"?-5:-18,0,projectile==="orb"?36:54,34))ring(0,0,7,col);
          }
          c.restore();
          continue;
        }
        c.shadowColor = col;
        c.shadowBlur = ["beam","fan","pulse"].includes(e.kind) ? 0 : 12;
        if (["beam", "fan", "pulse"].includes(e.kind)) {
          if (time < e.end + 5) {
            const dx = x - e.fromX,
              dy = e.y - e.fromY,
              angle = Math.atan2(dy, dx);
            c.save();
            c.translate(e.fromX, Y(e.fromY) - 30);
            c.scale(1, depthScale);
            c.rotate(angle);
            c.globalAlpha = q < 1 ? 0.65 : 1;
            const pulse=e.kind==="pulse", beam=e.kind==="beam";
            const span=Math.max(1,e.reach*Math.min(1,q));
            if(beam)feedback(c,"beam",calm?.4:a%10/10,span/2,0,span,66);
            if(pulse)feedback(c,"ward",q,0,0,2*span);
            if (!pulse && !beam) drawSkill(c,m.input[e.i],e.j,q,0,0,span,0,102,span,depthScale,calm);
            c.restore();
          }
        } else if (q < 1) {
          if (e.kind !== "blast") {
            const speed = Math.max(0, (a - 1.5) / (e.end - e.t - 1.5));
            const angle = Math.atan2(y - Y(e.fromY), x - e.fromX);
            c.save();
            c.translate(e.fromX, Y(e.fromY) - 32);
            c.rotate(angle);
            const len = Math.hypot(x - e.fromX, y - Y(e.fromY));
            c.translate(32 + speed * (len - 32), 0);
            const dash=e.kind==="dash";
            const span=dash?86:e.j===3?44:62;
            if(calm || !feedback(c,dash?"dash":"orb",speed,0,0,dash?112:53,dash?68:39)){
              r(col,-span*.55,-3,span*.65,6);
              r("#fff",-span*.3,-1,span*.42,2);
            }
            c.restore();
          }
        }
        if (e.kind === "blast" && q >= 1 && a < e.end - e.t + 9) {
          const burst = a - e.end + e.t;
          c.globalAlpha = 1 - burst / 9;
          if (calm) ring(x,y,34,"#ffda74",4);
          else if (!feedback(c,"blast",burst/9,x,y-28,124)){
            ring(x, y, 34 + burst * 9, "#ffda74", 8);
            for (let k = 0; k < 26; k++)
              r(
                k % 2 ? col : "#ffe285",
                x + Math.sin(k * 9) * (14 + burst * 10),
                y + Math.cos(k * 9) * burst * 5 - burst * 6,
                10,
                10,
              );
          }
          c.globalAlpha = 1;
        }
        c.shadowBlur = 0;
      }
      if (e.type === "dodge" && a < 11) {
        c.globalAlpha = 1 - a / 11;
        if(!calm)feedback(c,"dodge",a/11,x,y-31,112,74);
        note(e,"闪避", x, y - 15, col);
        c.globalAlpha = 1;
      }
      if (e.type === "resolve" && a < 7) {
        if (e.landed) ring(x, y, 16 + a * 12, col, 7 - a);
        else if (e.kind === "link") note(e,"跑出射程", x, y - 90, col, 16);
      }
      if ((e.type === "block" || e.type === "riposte") && a < 14) {
        const gold = e.perfect || e.type === "riposte";
        const shade = gold ? "#ffe282" : "#80ffff";
        const parry = e.type === "block" && e.perfect;
        const counter = e.type === "riposte";
        let drawn=false;
        if (!calm && parry) {
          c.save();
          c.translate(x,y-40);
          c.scale(m.frames[e.t][1-e.i][0]<x?-1:1,1);
          drawn=accentFrame(c,"parry",a/14,0,0,122);
          c.restore();
        }
        if (!calm && !drawn) drawn=feedback(c,gold?"counter":"block",a/14,x,y-32,gold?108:92);
        if (!drawn && parry && a < 11) {
          const [sx, sy] = m.frames[e.t][1 - e.i];
          const u = a / 11,
            burst = 1 - (1 - u) ** 3;
          c.save();
          c.translate(x, y - 32);
          c.rotate(Math.atan2(Y(sy) - y, sx - x));
          c.globalAlpha *= 1 - u * u;
          const radius = 31 + burst * 13;
          // Double rim on the incoming side, with a faster fading shockwave.
          c.strokeStyle = "#ffbf43";
          c.lineWidth = 4 * (1 - u);
          c.beginPath();
          c.arc(0, 0, 26 + 53 * burst, 0, Math.PI * 2);
          c.stroke();
          c.shadowColor = "#ff9b13";
          c.shadowBlur = 9;
          for (const width of [9, 4]) {
            c.strokeStyle = width === 9 ? "#ffb32c" : "#fffde2";
            c.lineWidth = width * (1 - u);
            c.beginPath();
            c.arc(0, 0, radius, -1.12 + u, 1.12 - u);
            c.stroke();
          }
          c.translate(radius, 0);
          if(!calm) for(let k=0;k<18;k++){
            const angle=k*2.4, dist=burst*(27+(k*17)%45);
            const x=dist*Math.cos(angle),y=dist*Math.sin(angle)+u*u*31;
            r("#ff982e",x-2,y-2,6,6);
            r("#fff9b4",x,y,3,3);
          }
          for (let k = 0; k < 15; k++) {
            c.save();
            c.rotate((k - 7) * 0.255);
            const d = burst * (17 + ((k * 31) % 55));
            c.fillStyle = k % 3 ? "#ffd354" : "#fffde6";
            c.fillRect(d, -2, (8 + (k % 4) * 4) * (1 - u), 4);
            c.restore();
          }
          if (a < 6) {
            c.scale(1 - a / 6, 1 - a / 6);
            c.fillStyle = "#fffff4";
            c.beginPath();
            for (let k = 0; k < 8; k++) {
              const r = k % 2 ? 9 : k % 4 ? 49 : 28;
              c.lineTo(
                r * Math.cos((k * Math.PI) / 4),
                r * Math.sin((k * Math.PI) / 4),
              );
            }
            c.fill();
          }
          c.restore();
        } else if (!drawn && !parry && a < 7) {
          ring(x, y - 32, 22 + a * 5, shade, 7 - a);
        }
        note(e,
          counter
            ? e.strong
              ? "精准反击"
              : "反击"
            : parry
              ? "精准格挡"
              : "格挡",
          x,
          y - (counter ? 132 : 104) - a,
          shade,
          19,
        );
      }
      if (e.type==="synergy" && a<22) {
        c.save();
        c.globalAlpha=Math.min(1,(22-a)/6);
        const idx=["冰裂","引燃","猎杀","穿甲","毒缚","回流"].indexOf(e.name);
        const hue=["#87eaff","#ff883c","#ff517e","#ffe199","#83ea81","#70ffdd"][idx]??col;
        const pos=anchor(idx===5 ? e.i : 1-e.i,-116);
        note(e,e.name,pos.x,pos.y,hue,22);
        c.restore();
      }
      if((e.type==="tick"||e.type==="heal")&&a<13&&(e.damage||e.value)){
        const hue=icons[e.kind]?.[0]??"#88ffd1";
        number(e,e.type==="tick"?"−"+e.damage:"+"+e.value,hue,25,Math.min(1,(13-a)/4));
        if(e.type==="heal"&&e.recovery==="drain"&&!calm&&e.value>0&&a>=0){
          const [sx,sy]=m.frames[e.t][1-e.i];
          const target=anchor(e.i,-34);
          const dx=target.x-sx,dy=target.y-(Y(sy)-35);
          const f=a/13,arc=Math.min(34,Math.hypot(dx,dy)*.24);
          c.save();
          c.translate(sx+dx*f,Y(sy)-35+dy*f-arc*Math.sin(Math.PI*f));
          c.rotate(Math.atan2(dy-arc*Math.PI*Math.cos(Math.PI*f),dx));
          c.globalAlpha*=Math.min(1,a/2,(13-a)/3);
          feedback(c,"drain",f,0,0,38);
          c.restore();
        }
      }
      if (e.type === "finish" && a < 15)
        note(e,"追击 +30%", x, y - 128 - a, "#ffbc5f", 18);
      if (e.type === "detonate" && a < 12)
        note(e,"伤害 +35%", x, y - 110 - a, col, 16);
      if (e.type === "hit") {
        const kind=e.heavy?"heavy":m.input[e.i].skills[e.j]?.effect;
        const big=e.crit || e.hp<=0;
        const hitDuration=big||kind==="heavy"?12:9;
        const drawn=!caster && !calm && !e.blocked && a>=0 && a<hitDuration &&
          ((big && accentFrame(c,"critical",a/hitDuration,x,y-36,e.hp<=0?152:122)) ||
           feedback(c,big?"critical":kind==="heavy"?"heavy":"hit",a/hitDuration,x,y-32,big?104:kind==="heavy"?96:73));
        if(!caster && !calm && !e.blocked && (kind==="push" || e.heavy) && a<12)
          feedback(c,"dust",a/12,x,y-9,106,46);
        // Replay-clock burst. Anchor the sparks at contact, even if knockback moves the target.
        if (!drawn && !caster && !calm && !e.blocked && a < 12 && (e.crit || e.hp <= 0 || kind === "heavy")) {
          const [tx, ty] = m.frames[e.t][1 - e.i];
          const progress = a / 12;
          const travel = 1 - (1 - progress) ** 3;
          const gold = e.crit || e.hp <= 0;
          c.save();
          c.translate(tx, Y(ty) - 32);
          c.scale(tx >= m.frames[e.t][e.i][0] ? 1 : -1, 1);
          c.globalAlpha = 1 - progress * progress;
          // A broken pixel ring keeps the interior and damage digits clear.
          const radius = 22 + travel * (gold ? 76 : 48);
          for (let n = 0; n < 32; n++) {
            if (n % 4 === 0) continue;
            const angle = n * Math.PI / 16;
            r(gold ? "#ffd468" : col, Math.round(Math.cos(angle)*radius),
              Math.round(Math.sin(angle)*radius*.72), 5, 4);
          }
          for (let n = -4; n <= 4; n++) {
            const angle = n * .36;
            const speed = (n % 2 ? 100 : 145) * (gold ? 1 : .72);
            c.save();
            c.translate(Math.cos(angle)*speed*travel,
              Math.sin(angle)*speed*travel*.7 + 32*progress**2);
            c.rotate(angle);
            r(gold ? "#ff983e" : col, 0, -3, 32*(1-progress), 6);
            r("#fff9d6", 0, -1, 20*(1-progress), 3);
            c.restore();
          }
          c.restore();
        }
        if(!drawn && !caster && !e.blocked && a<10 && !calm && (kind==="heavy"||kind==="push"||kind==="finish")){
          c.save();
          c.globalAlpha=1-a/10;
          c.translate(x,y);
          c.scale(x>=frame[e.i][0]?1:-1,1);
          for(let j=-4;j<=4;j++){
            if(kind==="heavy"){
              r(j%2?"#ffc063":col,j*(6+a),-Math.abs(j)*a*.8+a*a*.23-6,6,5);
            }else if(kind==="push"){
              r(j%2?col:"#fff",24+5*a-Math.abs(j)*4,-36+j*6,16-a,3);
            }else if(e.hp+e.damage<=300){
              r("#ffca51",j*6,-35+6*j,6,5);
              r("#fff",j*6,-35-6*j,6,5);
            }
          }
          c.restore();
        }
        if(!drawn && !ownFx && !caster && e.j<3 && !e.blocked && a<hitDuration){
          c.save();
          c.translate(x,y-32);
          c.scale(x < m.frames[e.t][e.i][0] ? -1 : 1,1);
          contactFlash(c,col,a/hitDuration,true,calm,m.input[e.i].skills[e.j]?.accent);
          c.restore();
        }
        if (!drawn && !ownFx && !caster && e.j === 3 && arms[e.i] && !e.blocked && a < 9) {
          const w = m.input[e.i].weapon;
          const [sx, sy] = m.frames[e.t][e.i];
          const d = Math.atan2(y - Y(sy), x - sx);
          const fade = 1 - a / 9;
          c.save();
          c.translate(x, y - 32);
          c.rotate(d);
          c.globalAlpha = fade;
          c.shadowColor = col;
          c.shadowBlur = 5;
          if (w === 2) {
            for (let k = 0; k < 10; k++) {
              const u = (k - 4.5) * (2 + a * 0.95),
                v = 18 - (3 + (k % 4)) * a + 0.56 * a * a;
              r("#271e35", u, v, 6, 6);
              r(k % 2 ? "#ffd165" : col, u, v, 5, 3);
            }
          }
          c.rotate(w === 0 ? 0.87 : w === 2 ? 1.36 : -0.22);
          const length =
            (w === 5 ? (e.crit ? 29 : 20) : e.crit ? 46 : 32) *
            Math.sin((Math.min(1, (a + 1) / 3) * Math.PI) / 2);
          for (const side of w === 5 ? [-6, 6] : [0]) {
            for (let k = -length; k <= length; k += 2) {
              const h = 1 + 4 * (1 - Math.abs(k) / length) * fade;
              r(col, k, side - h, 3, h * 2);
              r("#fffce4", k, side - h * 0.4, 3, h * 0.8);
            }
          }
          for (let k = 0; k < 8; k++) {
            const theta = k * 2.4,
              dist = 7 + a * (2 + (k % 4));
            r(
              k % 2 ? col : "#fff4ba",
              Math.cos(theta) * dist,
              Math.sin(theta) * dist,
              3,
              3,
            );
          }
          c.restore();
        } else if (
          (!drawn && !caster && e.j === 3 && !arms[e.i]) &&
          !e.blocked &&
          a < (e.j === 3 ? 6 : 11)
        ) {
          const source = m.frames[Math.max(0, e.t - 1)][e.i];
          const angle = Math.atan2(y - Y(source[1]), x - source[0]);
          c.save();
          c.translate(x, y - 32);
          if (e.j === 3 && !e.crit) c.scale(0.55, 0.55);
          c.rotate(angle);
          c.globalAlpha = 1 - a / 11;
          c.shadowColor = col;
          c.shadowBlur = 0;
          for (let k = 0; k < (e.crit ? 21 : 12); k++) {
            c.save();
            c.rotate(Math.sin(k * 19.7) * 1.19 + (k % 4 === 0 ? Math.PI : 0));
            const d = (3 + a * (5 + (k % 8))) * (e.crit ? 1.3 : 1);
            const length=Math.max(2,19-a*2), height=k%3+2;
            c.globalAlpha*=.24;
            r(col,d-2,-2,length+4,height+4);
            c.globalAlpha=1-a/11;
            r(k%3?col:"#fff",d,0,length,height);
            c.restore();
          }
          if (a < 4) {
            c.rotate(-0.9);
            r("#fff", -41, -2, 82, 4);
            r("#fff", -2, -21, 4, 42);
          }
          c.restore();
        }
        if(a<23 && e.damage>0){
          number(e,"−"+e.damage,
            e.crit?"#ffb338":sides[1-e.i],e.crit?43:e.j===3?30:34,Math.min(1,(23-a)/7),e.crit);
        }
      }
    }
    for(const paint of numbers)paint();
    for(const item of notes){
      const {w,h,event,text}=item;
      let positions=labels.get(event);
      if(!positions){positions=new Map();labels.set(event,positions)}
      // Resolve overlap once per label so movement cannot shuffle visible text.
      const fixed=positions.get(text);
      if(fixed){
        occupied.push({...fixed,w,h});
        c.save();c.translate(fixed.x,fixed.y);c.shadowBlur=0;item.draw();c.restore();
        continue;
      }
      const clamp=(x:number)=>Math.min(worldX(1070)-w/2,Math.max(worldX(10)+w/2,x));
      const top=worldY(137)+h/2,bottom=worldY(510)-h/2;
      const y0=Math.max(top,Math.min(bottom,item.y));
      let best=Infinity,px=0,py=0;
      for(const offset of [0,-1,1,-2,2,-3,3]){
        const x=clamp(item.x+offset*(w+9/zoom));
        for(const dy of [0,-1,1,-2,2,-3,3,-4,4]){
          const y=Math.min(bottom,Math.max(top,y0+dy*(h+6/zoom)));
          const cost=Math.abs(x-item.x)+Math.abs(y-item.y);
          if(cost>=best||occupied.some(b=>Math.abs(b.x-x)<(w+b.w)/2+3/zoom&&Math.abs(b.y-y)<(h+b.h)/2+3/zoom))continue;
          best=cost;px=x;py=y;
        }
      }
      if(best===Infinity){
        // Crowded edge fights may need space beyond the local lanes.
        for(let y=top;y<=bottom&&best===Infinity;y+=h+5/zoom)
          for(let x=worldX(10)+w/2;x<=worldX(1070)-w/2;x+=w+5/zoom)
            if(!occupied.some(b=>Math.abs(b.x-x)<(w+b.w)/2+2/zoom&&Math.abs(b.y-y)<(h+b.h)/2+2/zoom)){
              px=x;py=y;best=0;break;
            }
        if(best===Infinity)continue;
      }
      positions.set(text,{x:px,y:py});
      occupied.push({x:px,y:py,w,h});
      c.save();c.translate(px,py);c.shadowBlur=0;item.draw();c.restore();
    }
    c.restore();
    return {time, visualTime, camera, settled};
  }
  return {draw,ctx};
}
export function mount(el: HTMLElement, m: any, control: any, onTick: any) {
  // Keep arena coordinates logical while allowing fullscreen and high-DPI displays.
  const density=Math.min(2,Math.max(1,Math.ceil(Math.max(screen.width,screen.height,el.clientWidth)*devicePixelRatio/1080)));
  const {draw,ctx}=battlePainter(m,control,onTick,true,false,density);
  const id=m.map??0, grove=id===0&&m.season==null?moonGrove():undefined;
  const still=m.season==null&&!grove?ground(id):null;
  // Paint locally even if neither network image has decoded yet.
  let placeholder: HTMLCanvasElement;
  const backdrop = () => placeholder ??= ground(id <= 8 ? id : 0);
  const scene=m.season==null ? grove??(()=>still!) : livingScene(id,m.season,m.seed,backdrop,false,()=>{
    rendered=false;
    backgroundTick=-1;
  },undefined,m.weather,m.encounter,density);
  const calm=matchMedia("(prefers-reduced-motion: reduce)");
  const canvas=document.createElement("canvas");
  canvas.width=ctx.canvas.width;canvas.height=ctx.canvas.height;
  const fallback=canvas.getContext("2d")!;
  fallback.imageSmoothingEnabled=false;
  canvas.dataset.renderer="canvas";
  el.append(canvas);
  const partners=m.pets?.map((id:number)=>partnerLayer(el,id))??[];
  let gone=false, raf=0, last=performance.now(), rendered=false, finished=false;
  for(const id of m.secretGear??[]) if(id>=0) void Promise.allSettled([preloadRelic(id),...gearArt(id).map(img=>img.decode())]).then(()=>{rendered=false});
  let gpu: Awaited<ReturnType<typeof import("./battleRenderer").createBattleRenderer>>|undefined;
  function restore(){
    if(!gpu)return;
    gpu.canvas.replaceWith(canvas);
    const old=gpu;gpu=undefined;rendered=false;
    old.destroy();
  }
  import("./battleRenderer").then(async mod=>{
    if(gone || finished || (control.seek!=null && control.seek>=m.t-30))return;
    const next=await mod.createBattleRenderer(ctx.canvas,m);
    if(gone){next.destroy();return;}
    gpu=next;
    next.canvas.addEventListener("webglcontextlost",restore,{once:true});
    rendered=false;
  }).catch(()=>{/* Canvas remains playable on devices without WebGL. */});
  let nextPaint=0, backgroundTick=-1;
  let bg:HTMLCanvasElement;
  function frame(now:number){
    if(gone)return;
    raf=requestAnimationFrame(frame);
    if(rendered && control.seek==null){
      if(control.pause || finished){stopAmbience();last=now;return}
      if(now<nextPaint-1)return;
    }
    // Keep a stable 60 Hz presentation clock on high refresh displays.
    nextPaint=(now-nextPaint>16 ? now : nextPaint)+1000/60;
    const dt=Math.max(0,now-last);last=now;
    const {visualTime:time,camera,settled}=draw(dt,partners);
    finished=settled;
    if (control.pause || finished) stopAmbience();
    else if (m.season != null) updateAmbience(m, time, calm.matches);
    // Environment uses the simulation clock. Keep actors at display cadence.
    const tick=calm.matches?0:Math.floor(time);
    const changed=backgroundTick!==tick;
    if(changed){bg=scene(tick);backgroundTick=tick;}
    if(gpu){
      try{
        gpu.paint(bg,camera!,time,changed);
        if(canvas.parentNode)canvas.replaceWith(gpu.canvas);
      }catch{restore()}
    }
    if(!gpu){
      fallback.save();fallback.setTransform(new DOMMatrix().scale(density).multiply(camera!));fallback.drawImage(bg,0,0,1080,520);fallback.restore();
      fallback.drawImage(ctx.canvas,0,0);
    }
    rendered=true;

  }
  raf=requestAnimationFrame(frame);
  return {destroy(remove:boolean){
    gone=true;cancelAnimationFrame(raf);
    stopAmbience();
    gpu?.canvas.removeEventListener("webglcontextlost",restore);
    gpu?.destroy();gpu=undefined;
    for(const layer of partners)layer?.canvas.remove();
    if(remove)canvas.remove();
  }};
}


const numberCache=new Map<string,HTMLCanvasElement>();
function numberArt(value:string,tone:string,critical:boolean,gear=-1){
  const key=gear+":"+value+tone+(critical?tr("暴击"):"");
  const existing=numberCache.get(key);
  if(existing)return existing;
  if(gear>=0){
    const tile=secretDigits(gear,value,critical,tr("暴击"));
    if(numberCache.size>=128)numberCache.delete(numberCache.keys().next().value!);
    numberCache.set(key,tile);
    return tile;
  }
  const text=critical?tr("暴击")+" "+value:value;
  const {c}=sheet(1,1);
  const font='900 58px "Arial Black","Segoe UI","Microsoft YaHei",sans-serif';
  c.font=font;
  const width=Math.ceil(c.measureText(text).width)+28;
  c.canvas.width=width;c.canvas.height=80;
  c.font=font;c.textAlign="center";c.lineJoin="round";
  c.transform(1,0,-.13,1,6,0);
  c.lineWidth=11;c.strokeStyle="#110f25";c.strokeText(text,width/2,63);
  c.lineWidth=6;c.strokeStyle=critical?"#9d3615":"#273251";c.strokeText(text,width/2,59);
  const gradient=c.createLinearGradient(0,16,0,60);
  gradient.addColorStop(0,"#fffef5");gradient.addColorStop(.38,critical?"#fff494":"#ffffff");
  gradient.addColorStop(1,tone);
  c.fillStyle=gradient;c.fillText(text,width/2,59);
  if(numberCache.size>=128)numberCache.delete(numberCache.keys().next().value!);
  numberCache.set(key,c.canvas);
  return c.canvas;
}
