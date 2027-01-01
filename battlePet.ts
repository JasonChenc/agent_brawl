import {partnerPosition} from "./partnerPosition";
import {feedback} from "./combatFeedback";
import {basePets} from "./world";
import {drawPetSecret} from "./petSecrets";
import { companion,idlePartnerSheet,paintPartner } from "./companion";

export function partnerLayer(el:HTMLElement,id:number){
  if (!(id >= 0)) return;
  const animal = id < basePets.length;
  const size = animal ? 64 : 76;
  const sheet = idlePartnerSheet(id);
  if (!animal && !sheet) return;
  const canvas=document.createElement("canvas");
  canvas.className="partnerHD";
  canvas.width=canvas.height=animal ? 192 : 544;
  canvas.style.cssText="position:absolute;pointer-events:none;image-rendering:auto;transform-origin:50% 50%;";
  el.append(canvas);
  const ctx=canvas.getContext("2d")!;
  let previous: HTMLCanvasElement | undefined;
  let last="";
  return {canvas,paint(matrix:DOMMatrix,t:number,mood:Parameters<typeof companion>[2]){
    if (animal) {
      // Keep all reaction frames and use the same browser downsampling as AI partners.
      const frame = companion(id,t,mood);
      if (frame !== previous) {
        ctx.clearRect(0,0,192,192);
        ctx.drawImage(frame,0,0);
        previous = frame;
      }
    } else {
      if (!sheet?.naturalWidth) return false;
      const n=mood==="wink"?11:Math.floor(t*.21)%16;
      const pose=mood==="sad"||mood==="dizzy"?13:mood==="joy"||mood==="proud"?12:
        mood==="spark"?9+Math.floor(t*.21/4)%3:mood==="tense"?8:
        mood==="shock"||mood==="worry"?7:[0,0,0,0,0,0,0,1,1,1,2,3,2,4,5,5][n];
      const key=pose+":"+n;
      if(last!==key){
        ctx.clearRect(0,0,544,544);
        paintPartner(ctx,sheet,id,n,pose);
        last=key;
      }
    }
    const w=Math.abs(matrix.a)*size,h=matrix.d*size;
    const style=canvas.style;
    style.width=w/1080*100+"%";style.height=h/520*100+"%";
    style.left=(matrix.e-w/2)/1080*100+"%";
    style.top=(matrix.f+(32-size)*matrix.d)/520*100+"%";
    style.transform=matrix.a<0?"scaleX(-1)":"none";
    return true;
  }};
}

// Use match time and seed so pausing, seeking and replaying preserve reactions.
export function battlePet(
  c: CanvasRenderingContext2D,
  id: number,
  i: number,
  seed: number,
  winner: number,
  time: number,
  outro: number,
  events: any[],
  calm: boolean,
  ownerX: number,
  ownerY: number,
  zoom: number, map: number, rivalX: number,
  finds:number[]=[], same=false, layer?:ReturnType<typeof partnerLayer>, density=1,
) {
  const variant = ((seed + id * 17 + i * 31) >>> 0) % 3;
  const won = outro > 0 && winner === i;
  const lost = outro > 0 && winner >= 0 && winner !== i;
  const run = lost && variant === 2 && !calm;
  const side = i ? -1 : 1;
  const age = calm ? 45 : outro;
  let {x,y} = partnerPosition(map,i,zoom,won ? age : 0,ownerX,ownerY,rivalX);
  let face = side;
  let mood: Parameters<typeof companion>[2] = "idle";
  let icon = "";
  let phase = 0;
  if (won) {
    face = x < ownerX ? 1 : -1;
    mood = "joy";
    phase = age / 45;
    icon = ["heart", "stars", "confetti"][variant];
  } else if (lost) {
    mood = variant === 1 ? "sad" : "dizzy";
    if (!calm) {
      x += side * Math.round(5 * Math.sin(age * 0.44));
    }
    if (run && age > 12) {
      face = -side;
      x -= side * (age - 12) * 4;
      mood = "idle";
    }
    icon = variant === 1 ? "" : "stars";
    phase = age / 45;
  } else if (!calm && !outro) {
    const event = events.find(
      (e) => e.pet === i && time >= e.t && time - e.t < 24,
    );
    if (event) {
      phase = (time - event.t) / 24;
      mood = event.mood;
      const startle = mood === "shock" || mood === "worry" || mood === "tense";
      icon = mood === "shock" ? "sweat" : mood === "proud" ? "stars" : "";
      const hop = Math.sin(phase * Math.PI);
      x += side * hop * zoom * (startle ? -5 : 3);
      y -= hop * zoom * (startle ? 4 : 8);
    }
  }


  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(face * zoom, zoom);

  const size=id>=basePets.length?76:64;
  c.imageSmoothingEnabled=true;
  c.imageSmoothingQuality="high";
  c.fillStyle="rgba(10,10,28,.38)";
  c.beginPath();
  c.ellipse(0,31,21,5,0,0,Math.PI*2);
  c.fill();
  // Composite into the arena below the fighters whenever their silhouettes can meet.
  const behind = Math.min(Math.abs(x-ownerX),Math.abs(x-rivalX)) < 100*zoom;
  if (layer) layer.canvas.style.visibility = behind ? "hidden" : "";
  const painted = layer?.paint(new DOMMatrix().scale(1/density).multiply(c.getTransform()),calm?0:time+outro,mood);
  if (painted && behind) c.drawImage(layer!.canvas,-size/2,32-size,size,size);
  else if (!painted)
    c.drawImage(companion(id, calm ? 0 : time + outro, mood), -size/2, 32-size, size, size);
  const surprise=finds.find(k=>k>=10 && k<=15 && k!==14);
  if(!calm && ((same && time<65) || (outro>0 && surprise!==undefined))){
    c.save();
    c.translate(-32,-32);
    drawPetSecret(c,outro>0?surprise??14:14,outro>0?outro:time);
    c.restore();
  }
  if(icon){
    let done=false;
    if(icon==="stars"){
      for(let j=0;j<3;j++){
        const theta=phase*Math.PI*2+j*2*Math.PI/3;
        done=feedback(c,"spark",phase,22*Math.cos(theta),-33+6*Math.sin(theta),17);
      }
    }else if(icon==="heart")done=feedback(c,"heart",phase,0,-34-phase*9,27);
    else if(icon==="sweat")done=feedback(c,"sweat",phase,24,-25+phase*10,22);
    else if(icon==="confetti")done=feedback(c,"confetti",phase,0,-19,91,74);
    if(done){c.restore();return}
  }
  const pixel = (a, b, w, h, col) => {
    c.fillStyle = col;
    c.fillRect(Math.round(a), Math.round(b), w, h);
  };
  if (icon === "heart" || icon === "sweat") {
    const heart = icon === "heart";
    const rows = heart
      ? ["0110110", "1111111", "1111111", "0111110", "0011100", "0001000"]
      : ["00100", "00100", "01110", "01110", "11111", "01110"];
    rows.forEach((row, j) =>
      [...row].forEach((v, k) => {
        if (v === "1")
          pixel(
            (heart ? -9 : 20) + k * 3,
            (heart ? -41 - 9 * phase : -28 + 10 * phase) + j * 3,
            3,
            3,
            j === 1 && k === 1 ? "white" : heart ? "#ff648c" : "#70eaff",
          );
      }),
    );
  } else if (icon === "stars" || icon === "confetti") {
    for (let n = 0; n < (icon === "stars" ? 3 : 9); n++) {
      const a = phase * 6.28 + n * 2.094;
      if (icon === "stars") {
        const sx = Math.cos(a) * 22,
          sy = -33 + Math.sin(a) * 6;
        pixel(sx - 4, sy, 11, 3, "#ffd75c");
        pixel(sx, sy - 4, 3, 11, "#fff7aa");
      } else
        pixel(
          (n - 4) * (4 + phase * 5),
          -22 - 27 * Math.sin(phase * Math.PI) + ((n * 13) % 19),
          4,
          6,
          ["#ff8ab6", "#ffdf65", "#7affea"][n % 3],
        );
    }
  }
  c.restore();
}

// Choose highlights once per replay, sharing a cooldown across both pets.
export function petHighlights(m) {
  const picks = [];
  const low = [false, false];
  const threshold = (m.frames?.[0]?.[0]?.[2] ?? 1500) * 0.3;
  let earliest = 90;
  for (const e of m.events) {
    const target = 1 - e.i;
    const hurt =
      e.type === "hit" && e.hp > 0 && e.hp < threshold && !low[target];
    if (hurt) low[target] = true;
    if (e.t < earliest || e.t > m.t - 60) continue;
    const roll = Math.imul(m.seed ^ e.t, 0x9e3779b1) >>> 0;
    let pet = e.i;
    let mood: Parameters<typeof companion>[2];
    if (hurt && m.pets?.[target] >= 0) {
      pet = target;
      mood = "worry";
    } else if (
      roll % 6 === 0 &&
      ["root", "stun", "silence", "disarm"].includes(e.type)
    ) {
      pet = target;
      mood = "tense";
    } else if (e.type === "block" && e.perfect) mood = "proud";
    else if (e.type === "dodge" && roll % 9 === 0) mood = "wink";
    else if (e.type === "hit" && e.crit && !e.blocked && roll % 4 === 0) {
      if ((roll & 8 && m.pets?.[target] >= 0) || !(m.pets?.[pet] >= 0))
        pet = target;
      mood = pet === target ? "shock" : "spark";
    } else continue;
    if (!(m.pets?.[pet] >= 0) || picks.some((p) => p.mood === mood)) continue;
    picks.push({ t: e.t, pet, mood });
    earliest = e.t + 240;
    if (picks.length === 2) break;
  }
  return picks;
}
