import { sheet } from "./pixel";

const moods = ["idle","joy","dizzy","sad","spark","proud","wink","shock","worry","tense"] as const;
export type PetMood = typeof moods[number];
const frames = new Map<number, HTMLCanvasElement>();
export function companion(id: number, time: number, mood: PetMood = "idle") {
  const f = Math.floor(time * 0.6) % 96,
    key = (id * moods.length + moods.indexOf(mood)) * 96 + f;
  if (frames.has(key)) return frames.get(key)!;
  const { c, rect: r, poly: p } = sheet(64, 64);
  const [fur, shade, cream, accent, shine] = [
      ["#ffca73", "#ed8945", "#fff3cf", "#37cabc", "#ffde7c"],
      ["#e0fff3", "#5cb7ad", "#fffef5", "#84d946", "#eaffef"],
      ["#ff935b", "#bd4128", "#fff3d8", "#ffc44c", "#ffa95c"],
      ["#b699ff", "#6546ba", "#eee5ff", "#6df8ea", "#cabaff"],
    ][id],
    ink = "#38233e",
    fox = id === 2,
    bunny = id === 1,
    ghost = id === 3;
  const phase = (f * Math.PI) / 48,
    sin = Math.sin,
    round = Math.round;
  const breath = round(1.2 * sin(phase * 2 + id));
  const jump = bunny
    ? round(
        4 *
          Math.max(0, sin(((f - 30) * Math.PI) / 14)) ** 2 *
          +(f >= 30 && f < 44),
      )
    : 0;
  const blink = (f + id * 19) % 96;
  const twitch =
    Math.max(0, sin(((f - 57) * Math.PI) / 8)) * +(f > 57 && f < 65);
  function oval(color: string, x: number, y: number, w: number, h: number) {
    for (let j = -h; j <= h; j++) {
      const d = round(w * Math.sqrt(1 - (j / (h + 0.3)) ** 2));
      r(color, x - d, y + j, 2 * d + 1);
    }
  }
  oval("#100e24", 34, 58, ghost ? 10 : 18 - jump, 2);
  c.translate(0, ghost ? round(3 * sin(phase * 3)) - 4 : -jump);
  if (!ghost && !bunny) {
    // Sample the silhouette on the pixel grid. The tip follows the root with a delay.
    const spine = Array.from({ length: 37 }, (_, i) => {
      const u = i / 36,
        a = phase * (fox ? 2 : 3) - u * 1.9;
      const x = round(
        27 - (fox ? 15 : 17) * Math.sin(u * 1.9) + u * (fox ? 2 : 4) * sin(a),
      );
      const y = round(50 - (fox ? 24 : 27) * u * u - 3 * u * sin(a + 0.85));
      const radius = round(
        fox ? 4 + 3 * sin(u * Math.PI) - 3 * u ** 8 : 3 - 0.7 * u ** 8,
      );
      return { x, y, radius, u };
    });
    for (const pass of [0, 1, 2])
      for (const { x, y, radius: d, u } of spine) {
        const white = u > (fox ? 0.72 : 0.82);
        if (!pass) oval(ink, x, y, d + 2, d + 2);
        if (pass === 1) oval(white ? "#efbc87" : shade, x, y, d, d);
        if (pass === 2)
          oval(
            white ? cream : !fox && u > 0.55 && u < 0.66 ? shade : fur,
            x + 1,
            y - 1,
            d - 1,
            d - 1,
          );
      }
  }

  const center = bunny || ghost ? 32 : 35;
  c.translate(center - 35, 0);
  const face = ghost ? "#f4eaff" : cream;
  if (!ghost) {
    oval(ink, 35, 49, 14, 10);
    oval(shade, 35, 49, 12, 8);
    oval(cream, 35, 50, 10, 7);
    for (const side of [-1, 1]) {
      const x = 35 + side * 10;
      oval(ink, x, 55, 6, 4);
      oval(cream, x, 55, 4, 3);
      oval("#ffa5ac", x, 56, 2, 1);
    }
  }
  c.translate(0, breath);
  for (const side of [-1, 1]) {
    const x = 35 + side * 12,
      flick = side === -1 ? round(twitch * 4) : 0;
    if (bunny) {
      const lean =
        side * (side < 0 ? 7 + round(2 * sin(phase * 2)) : 2 + flick);
      for (const d of [7, 5, 3])
        for (let i = 0; i < 15; i++) {
          const u = i / 14;
          oval(
            d === 7 ? ink : d === 5 ? fur : "#ffb6c1",
            x + round(lean * u),
            27 - i + round((side < 0 ? 3 : 0) * u * u + flick * u),
            d,
            d - 1,
          );
        }
    } else if (ghost) {
      const y = 33 + round(3 * sin(phase * 4 + side));
      for (let i = 0; i < 3; i++) {
        oval(ink, 35 + side * (24 - i), y + i * 5, 5 - i, 4);
        oval("#b3f7ff", 35 + side * (24 - i), y + i * 5, 4 - i, 3);
      }
    } else {
      const tip = 35 + side * (fox ? 20 : 17),
        y = (fox ? 7 : 11) + flick;
      for (const d of [0, 2, 5]) {
        const col = d === 0 ? ink : d === 2 ? fur : "#ff9f9a";
        const top = y + d * 1.65;
        p(
          col,
          x - side * (11 - d),
          27,
          tip - side * (3 + d),
          top,
          tip + side * (1 - d),
          top,
          tip + side * (4 - d),
          30,
        );
        oval(col, tip - side * (1 + d), round(top), 2, 1);
      }
    }
  }
  // Plump cheeks, a domed forehead and a separate bib.
  for (const [col, d] of [
    [ink, 0],
    [shade, 2],
    [fur, 3],
  ] as const) {
    oval(col, 35, 32, 22 - d, 18 - d);
    oval(col, 35, 37 - d / 2, 24 - d, 14 - d);
  }
  if (ghost) {
    oval(face, 35, 36, 17, 12);
    const y = 15 + round(1 * sin(phase * 4));
    for (let i = -5; i <= 5; i++)
      r(
        "#fff7a7",
        35 - round(5 / (1 + Math.abs(i))),
        y + i,
        2 * round(5 / (1 + Math.abs(i))) + 1,
      );
    r("#fff", 34, y - 1, 3, 3);
    for (const s of [-1, 1]) {
      r(accent, 35 + s * 14, 21, 3, 3);
      r("#fff", 36 + s * 14, 20, 1, 5);
    }
  } else if (bunny) {
    oval("#93d755", 31, 15, 5, 3);
    oval("#69be59", 39, 13, 4, 4);
    oval("#fff5b6", 35, 17, 3, 3);
    r("#ffb462", 34, 16, 3, 3);
  } else if (fox) {
    for (const side of [-1, 1]) {
      p(
        cream,
        35 + side * 21,
        33,
        35 + side * 14,
        38,
        35,
        39,
        35,
        47,
        35 + side * 10,
        46,
        35 + side * 18,
        42,
      );
      oval(cream, 35 + side * 9, 26, 3, 1);
    }
  } else {
    for (const x of [28, 35, 42]) oval(shade, x, 20, 2, x === 35 ? 4 : 3);
    for (const side of [-1, 1])
      for (const y of [32, 36]) r(shade, 33 + side * 19, y, 4, 2);
  }
  if (!ghost) oval(cream, 35, 41, fox ? 13 : 11, 6);
  const happy = mood==="joy" || mood==="spark";
  for (const side of [-1, 1]) {
    const x = 35 + side * 10;
    oval("#ff99a5", 35 + side * 15, 39, 4, 2);
    for (const dx of [-1, 1]) r("#ffced0", 35 + side * 15 + dx, 38, 1, 2);
    if(mood==="spark"){
      oval(ink,x,33,5,6);
      for(let j=-4;j<=4;j++){
        const w=[4,2,1,0,0][Math.abs(j)];
        r("#ffdc53",x-w,33+j,w*2+1,1);
      }
      r("#fff",x-1,32,3,3);
    }else if(mood==="proud" || (mood==="wink" && side===1)){
      r(ink,x-4,34,9,2);
      r(ink,x+side*4-1,32,3,2);
      if(mood==="wink")r(ink,x+3,36,3,2);
    }else if(mood==="dizzy"){
      ["01110","10001","10101","10011","01100"].forEach((line,j)=>{
        for(let k=0;k<5;k++)if(line[k]==="1")r(ink,x+2*k-5,29+j*2,2,2)
      });
    }else if (happy || (mood==="idle" && (blink === 49 || blink === 50))) {
      r(ink, x - 3, 34, 7, 2);
      r(ink, x - 4, 35, 2, 2);
      r(ink, x + 3, 35, 2, 2);
    } else {
      const squint = mood==="idle" && (blink === 48 || blink === 51);
      const width = bunny ? 3 : fox ? 5 : ghost ? 4 : 5;
      oval(ink, x, 33, width, squint ? 2 : fox ? 3 : bunny ? 6 : 5);
      if (fox) {
        r(ink, x + (side > 0 ? 3 : -6), squint ? 31 : 30, 4, 2);
        r(ink, x + (side > 0 ? 5 : -6), squint ? 30 : 29, 2, 1);
      }
      if (!squint) {
        if (ghost) oval("#9165dc", x, 36, 2, 1);
        else {
          oval(fox ? "#e58a24" : bunny ? "#da527b" : "#18ab98", x, 34, width - 1, fox ? 1 : 3);
          oval(ink, x, 32, bunny ? 1 : 2, fox ? 1 : 3);
          r(fox ? "#ffe480" : bunny ? "#ffadc6" : "#89ffda", x - 1, fox ? 35 : 36, 3, 1);
        }
        oval("#fff", x - 1, fox ? 32 : 31, 1, 1);
        r("#ffe5ce", x + 2, 34, 1, fox ? 1 : 2);
        if(mood==="worry" || mood==="tense"){
          for(let j=-1;j<=1;j++)
            r(ink,x+side*j*3-1,25+j*(mood==="tense"?-2:2),3,2);
          if(mood==="worry")r("#aff3ff",x-2,fox?35:37,5,1);
        }
        if(mood==="shock"){
          r(ink,x-3,24,7,2);
          oval("#fff",x-1,31,2,2);
        }
        if (mood === "sad") {
          const y = fox ? 36 : bunny ? 39 : 38;
          const tx = x + side * (width - 2);
          r(ink,x-side*3-1,25,3,1);
          r(ink,x-1,26,3,1);
          r("#8be8ff",x-2,y-1,5,1);
          oval("#428ed2",tx,y+1,2,2);
          oval("#86eaff",tx,y+1,1,2);
          r("#fff",tx-1,y,2,1);
        }
      }
    }
  }
  if (!ghost) {
    r(bunny ? "#ed838d" : ink, 33, 36, 5, 1);
    r(ink, 34, 37, 3, 1);
  }
  if(mood==="shock"){
    oval(ink,35,42,3,4);
    oval("#ff8e98",35,44,1,1);
  }else if(mood==="proud" || mood==="wink"){
    r(ink,32,41,6,2);r(ink,38,39,2,2);
    if(mood==="wink")r("#ff8498",34,43,3,2);
  }else if(mood==="tense"){
    for(let j=-2;j<=2;j++)r(ink,34+j*2,41+Math.abs(j%2)*2,2,2);
  }else if (mood === "sad" || mood==="worry") {
    r(ink,33,40,5,1);
    r(ink,32,41,1,2);
    r(ink,38,41,1,2);
  } else if (happy || ghost) {
    oval(ink, 35, 40, 3, 3);
    oval("#ff8594", 35, 41, 2, 1);
  } else {
    r(ink, 35, 38, 1, 2);
    for (const s of [-1, 1]) {
      r(ink, 34 + s * 2, 40, 3, 1);
      r(ink, 35 + s * 4, 39);
    }
  }
  if (!ghost) {
    r(accent, 26, 49, 19, 3);
    oval("#b5613b", 35, 52, 3, 3);
    oval("#ffdc66", 35, 51, 2, 2);
    r("#fff", 34, 50, 2);
  }
  for (const side of [-1, 1]) {
    const y = (ghost ? 46 : 50) - (happy ? 4 : 0);
    oval(ink, 35 + side * 8, y, 4, 4);
    oval(face, 35 + side * 8, y - 1, 3, 3);
    if (happy) oval("#ffacb5", 35 + side * 8, y, 2, 1);
  }
  frames.set(key, c.canvas);
  return c.canvas;
}

// A complete gesture returns to the resting pose at both ends of each cycle.
export function petGesture(id:number, tick:number) {
  const u = (tick % 90) / 90;
  const lift = Math.sin(Math.PI*u) ** 2;
  const beat = Math.sin(2*Math.PI*u);
  const mood: PetMood = u < .18 || u > .82 ? "idle"
    : (["wink","joy","proud","spark"] as const)[id];
  switch (id) {
    case 0: return {mood,x:3*beat*lift,y:-3*lift,tilt:.19*beat*lift};
    case 1: return {mood,x:0,y:-9*Math.abs(beat)*lift,tilt:0};
    case 2: return {mood,x:7*beat*lift,y:-5*lift,tilt:-.22*beat*lift};
    default: return {mood,x:5*beat*lift,y:-8*lift,tilt:.14*beat};
  }
}

export function drawPet(c:CanvasRenderingContext2D,id:number,tick:number) {
  const {x,y,tilt,mood}=petGesture(id,tick);
  const tint=["#ffb983","#84ffc8","#ff9147","#b19bff"][id];
  c.save();
  c.translate(32+Math.round(x),34+Math.round(y));
  c.rotate(tilt);
  c.drawImage(companion(id,tick,mood),-32,-32);
  c.restore();
  if(mood==="idle")return;
  const u=(tick%90)/90;
  c.save();
  c.fillStyle=tint;
  c.globalAlpha=Math.sin(Math.PI*u)**2;
  for(let n=0;n<6;n++){
    const a=u*Math.PI*2+n*1.0472;
    const px=Math.round(32+Math.cos(a)*28),py=Math.round(30+Math.sin(a)*26);
    c.fillRect(px-2,py,5,1);
    c.fillRect(px,py-2,1,5);
  }
  c.restore();
}
