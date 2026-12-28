import { companion } from "./companion";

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
      (e) => e.pet === i && time >= e.t && time - e.t < 16,
    );
    if (event) {
      phase = (time - event.t) / 16;
      const startle = event.i !== i;
      icon = startle
        ? "sweat"
        : event.type === "block"
          ? "stars"
          : (seed + event.t) % 2
            ? "heart"
            : "confetti";
      const hop = Math.sin(phase * Math.PI);
      x += side * hop * zoom * (startle ? -5 : 3);
      y -= hop * zoom * (startle ? 4 : 8);
      if (phase < 0.8) mood = startle ? "idle" : "joy";
    }
  }
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(face * zoom, zoom);
  c.drawImage(companion(id, calm ? 0 : time + outro, mood), -32, -32, 64, 64);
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
  let earliest = 90;
  for (const e of m.events) {
    if (e.t < earliest || e.t > m.t - 60) continue;
    const crit = e.type === "hit" && e.crit && !e.blocked;
    const roll = Math.imul(m.seed ^ e.t, 0x9e3779b1) >>> 0;
    if (
      !(e.type === "block" && e.perfect) &&
      !(crit && roll % 4 === 0) &&
      !(e.type === "dodge" && roll % 9 === 0)
    )
      continue;
    let pet = crit && roll & 8 ? 1 - e.i : e.i;
    if (crit && !(m.pets?.[pet] >= 0)) pet = 1 - pet;
    if (!(m.pets?.[pet] >= 0)) continue;
    picks.push({ ...e, pet });
    earliest = e.t + 240;
    if (picks.length === 2) break;
  }
  return picks;
}
