// All times are replay ticks. Sample trajectories directly so seeking never
// has to reconstruct an emitter's history or consume combat randomness.
export function precipitation(map: number, weather: string, seed: number) {
  let n = (seed ^ Math.imul(map + 1, 0x9e3779b1)) >>> 0;
  const random = () => (n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296;
  const rain = ["细雨", "阵雨", "秋雨", "雷雨"].includes(weather);
  const snow = weather === "飞雪" || weather === "飘雪";
  const heavy = weather === "阵雨" || weather === "雷雨";
  const count = rain ? (heavy ? 236 : 170) : snow ? (weather === "飞雪" ? 124 : 72) : 56;
  return Array.from({length: count}, () => {
    const depth = random();
    const size = (.58 + .62 * depth) * (.8 + random() * .4);
    const y = 235 + depth * 273;
    const speed = rain ? (heavy ? 19 : 13) * (.72 + .45 * depth) :
      (snow ? 1.1 : 1.65) * (.66 + random() * .7);
    const fall = Math.ceil((y + 24) / speed);
    const rest = rain ? 10 + Math.floor(random() * 7) :
      Math.floor((snow ? 32 : 76) + random() * 48);
    return {
      rain, snow, fall, rest, size, y, x: 10 + random() * 1060,
      offset: Math.floor(random() * (fall + rest)),
      tilt: (heavy ? .22 : .12) + .05 * random(),
      phase: random() * Math.PI * 2,
      strength: (.4 + .45 * random()) * (.7 + depth * .3),
      length: size * (heavy ? 22 : weather === "秋雨" ? 17 : 14),
    };
  }).sort((a,b) => a.y - b.y);
}

type Particle = ReturnType<typeof precipitation>[number];

export function position(p: Particle, tick: number) {
  const cycle = p.fall + p.rest;
  const time = tick + p.offset;
  const loop = Math.floor(time / cycle);
  const age = time - loop * cycle - p.fall;
  const phase = p.phase + loop * 2.4;
  const x = 10 + (p.x - 10 + loop * 413) % 1060;
  const fade = Math.min(1, (p.rest - age) / (p.rain ? p.rest : 24));
  const alpha = fade * p.strength;
  if (age >= 0) {
    const settle = Math.min(1, age / 10);
    const skid = p.rain || p.snow ? 0 : Math.sin(phase) * 5 * settle * (2 - settle);
    return {x: x + skid, y: p.y, age, alpha, phase};
  }
  const height = -age * (p.y + 24) / p.fall;
  const sway = p.rain ? 0 : (Math.sin(phase + age * .055) - Math.sin(phase)) * (p.snow ? 9 : 19);
  return {x: x + height * p.tilt + sway, y: p.y - height, age, alpha, phase};
}

export function drawRain(c: CanvasRenderingContext2D, drops: Particle[], tick: number) {
  c.save();
  c.lineCap = "round";
  for (const p of drops) {
    const {x,y,age,alpha} = position(p,tick);
    if (age < 0) {
      const dx = p.length * p.tilt;
      c.strokeStyle = "#c1e1ff";
      c.lineWidth = 1.05 * p.size;
      c.globalAlpha = alpha * .53;
      c.beginPath();
      c.moveTo(x + dx, y - p.length);
      c.lineTo(x,y);
      c.stroke();
      c.globalAlpha = alpha * .72;
      c.fillStyle = "#edfaff";
      c.fillRect(x,y,p.size,1.5*p.size);
      continue;
    }
    // Flatten the expanding surface ring in perspective. Two tiny droplets
    // travel outwards from its centre on separate ballistic arcs.
    const progress = age / p.rest;
    const radius = p.size * (1.6 + 15 * progress);
    c.globalAlpha = alpha * .95;
    c.strokeStyle = "#cceaff";
    c.lineWidth = 1.1 * p.size;
    c.beginPath();
    c.ellipse(x,y,radius,radius*.29,0,0,2*Math.PI);
    c.stroke();
    if (age >= 3) {
      c.globalAlpha = alpha * .5;
      c.beginPath();
      c.ellipse(x,y,radius*.63,radius*.18,0,0,2*Math.PI);
      c.stroke();
    }
    if (age < 6) {
      c.fillStyle = "#effaff";
      c.globalAlpha = alpha * (1 - age / 6);
      const lift = age * (6-age) * p.size;
      c.fillRect(x-age*.83*p.size,y-lift*.5,1.4*p.size,1.6*p.size);
      c.fillRect(x+age*p.size,y-lift*.72,1.3*p.size,1.8*p.size);
    }
  }
  c.restore();
}
