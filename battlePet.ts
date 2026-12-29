import {drawPetSecret} from "./petSecrets";
import { companion, petGesture } from "./companion";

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
  zoom: number,
  finds:number[]=[], same=false,
) {
  const variant = ((seed + id * 17 + i * 31) >>> 0) % 3;
  const won = outro > 0 && winner === i;
  const lost = outro > 0 && winner >= 0 && winner !== i;
  const run = lost && variant === 2 && !calm;
  const side = i ? -1 : 1;
  const age = calm ? 45 : outro;
  let x = i ? 1022 : 58,
    y = 161,
    face = side;
  let mood: Parameters<typeof companion>[2] = "idle";
  let icon = "";
  let phase = 0;
  if (won) {
    const u = calm ? 1 : Math.min(1, age / 17);
    const target = ownerX < 110 ? 1 : ownerX > 970 ? -1 : -side;
    const jump = Math.max(0, Math.sin((Math.PI * (age - 9)) / 21));
    x += (ownerX + target * 80 * zoom - x) * (1 - (1 - u) ** 3);
    y +=
      (Math.max(161, Math.min(470, ownerY - 33 * zoom)) - y) * u -
      32 * Math.sin(u * Math.PI) -
      (calm ? 0 : jump * 28 * zoom);
    face = x < ownerX ? 1 : -1;
    mood = "joy";
    phase = age / 45;
    icon = ["heart", "stars", "confetti"][variant];
  } else if (lost) {
    mood = variant === 1 ? "sad" : "dizzy";
    if (!calm) {
      x += side * Math.round(5 * Math.sin(age * 0.44));
      y += Math.min(10, age / 2);
    }
    if (run && age > 12) {
      face = -side;
      x -= side * (age - 12) * 4;
      y -= 12 * Math.abs(Math.sin(age * 0.45));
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
  const idle = !calm && !outro && mood === "idle" ? petGesture(id,time) : null;
  if (idle) {
    x += side * idle.x;
    y += idle.y;
    mood = idle.mood;
  }
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(face * zoom, zoom);
  if (idle) c.rotate(idle.tilt);
  c.drawImage(companion(id, calm ? 0 : time + outro, mood), -32, -32, 64, 64);
  const surprise=finds.find(k=>k>=10 && k<=15 && k!==14);
  if(!calm && ((same && time<65) || (outro>0 && surprise!==undefined))){
    c.save();
    c.translate(-32,-32);
    drawPetSecret(c,outro>0?surprise??14:14,outro>0?outro:time);
    c.restore();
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
