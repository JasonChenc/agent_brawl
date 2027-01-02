import { precipitation, position, drawRain } from "./precipitation";
import { sheet } from "./pixel";
import { weatherFor, encounters, firstEncounter } from "./world";
import atlasUrl from "./assets/weather.webp";

const sources = import.meta.glob<string>("./assets/maps/*.webp", {
  eager: true, import: "default", query: "?url",
});
export function mapPreview(id: number, season: number, thumbnail = false) {
  return sources[`./assets/maps/${id}-${season}${thumbnail ? "-thumb" : ""}.webp`];
}

// Row-major cells of weather.webp, all with native alpha.
const petal = 0, firefly = 1, maple = 2, snow = 3, mist = 4, lightning = 5,
  spirit = 6, ember = 7, bamboo = 8, bubble = 9, aurora = 10;

export function livingScene(id: number, season: number, seed: number,
  backdrop?: (clock:number)=>HTMLCanvasElement, preview = false, invalidate?: () => void, prepared?: HTMLImageElement,
  weather = weatherFor(id, season, seed), encounter?: string, density?: number) {
  const scale = density ?? (preview || (devicePixelRatio < 1.5 && innerWidth <= 1080) ? 1 : 2);
  const { c } = sheet(1080 * scale, 520 * scale);

  let painting: HTMLCanvasElement;
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const stage = prepared ?? new Image(), atlas = new Image();
  let last = -1;
  stage.onload = atlas.onload = () => { last = -1; invalidate?.(); };
  const border = new Image();
  const shore = id===6 ? 3 : id===2 || id===8 ? 2 : id===1 || season===3 ? 1 :
    [0,3,9,10,13].includes(id) ? 0 : -1;
  if (shore>=0) {
    border.onload=()=>{last=-1;invalidate?.();};
    border.src="/shared/arena/edges.webp";
  }
  const thumb = new Image();
  if (!prepared) {
    thumb.onload = stage.onerror = thumb.onerror = () => { last = -1; invalidate?.(); };
    thumb.fetchPriority = stage.fetchPriority = "high";
    thumb.src = mapPreview(id, season, true) || mapPreview(id, 1, true);
    stage.src = mapPreview(id, season) || mapPreview(id, 1);
  }
  atlas.src = atlasUrl;
  const event = encounters.indexOf(encounter);
  const visitor = new Image();
  if (event >= 0 && event !== 1) {
    visitor.onload = () => { last = -1; invalidate?.(); };
    visitor.src = `/shared/hd/secrets/${firstEncounter + event}.webp`;
  }
  function apparition(t: number) {
    if (event === 1) {
      // Each pair of wings folds around the body. Distant butterflies drift more slowly.
      const warm = id === 2 || id === 8;
      for (let i=0; i<7; i++) {
        const phase = seed%71 + i*2.4;
        const depth = (i*3%7)/6;
        const u = ((t+40)%330)/330;
        const x = 65+i*154+48*Math.sin(t*.013+phase)+15*Math.sin(t*.039+i);
        const y = 54+depth*102+21*Math.sin(t*.026+phase)+5*Math.sin(t*.12+i);
        const flap = Math.sin(t*(.29+.06*depth)+phase);
        const size = 4+depth*5;
        c.save();
        c.translate(x,y);
        c.rotate(.38*Math.cos(t*.035+phase));
        c.globalAlpha = (.5+.38*depth)*Math.min(1,u*12,(1-u)*12);
        const glow = c.createRadialGradient(0,0,0,0,0,size*2);
        glow.addColorStop(0,warm?"#ffcb8799":"#92ddff99");
        glow.addColorStop(1,"#ffffff00");
        c.fillStyle=glow;
        c.fillRect(-size*2,-size*2,size*4,size*4);
        for (const side of [-1,1]) {
          const span = side*size*(.64+.33*flap+.08*side*Math.cos(phase+t*.04));
          const lift = size*(.25-.24*flap);
          c.fillStyle=warm?"#ffb98a":"#95cfff";
          c.beginPath();
          c.moveTo(0,0);
          c.quadraticCurveTo(span*1.25,-size*.2-lift,span,-size*.83-lift);
          c.quadraticCurveTo(span*.15,-size*.65-lift,0,0);
          c.fill();
          c.fillStyle=warm?"#fff1ca":"#e6faff";
          c.beginPath();
          c.moveTo(0,0);
          c.quadraticCurveTo(span,-size*.18,span*.55,size*.57);
          c.quadraticCurveTo(span*.09,size*.41,0,0);
          c.fill();
          c.fillRect(span*.68,-size*.62-lift,1.3,1.3);
        }
        c.fillRect(-.6,-size*.45,1.2,size*.91);
        c.restore();
      }
      return;
    }
    if (!visitor.naturalWidth) return;
    const u = event === 2 ? ((t+20)%150)/150 : ((t+40)%330)/330;
    const size = event === 2 ? 74 : 94;
    c.save();
    c.translate(140+800*u,event === 2 ? 24+132*u : 108+36*Math.sin(t*.054));
    c.globalAlpha = .94*Math.min(1,u*12,(1-u)*12);
    if (event === 0) c.rotate(.16*Math.cos(t*.054));
    c.drawImage(visitor,-size/2,-size/2,size,size);
    c.restore();
  }

  function sprite(cell: number, x: number, y: number, w: number, h: number, alpha: number, angle = 0) {
    c.save();
    c.translate(x,y);
    c.rotate(angle);
    c.globalAlpha = alpha;
    c.drawImage(atlas, cell % 4 * 384, Math.floor(cell / 4) * 384, 384, 384, -w/2, -h/2, w, h);
    c.restore();
  }

  const local = [mist,aurora,ember,firefly,mist,ember,bubble,aurora,mist,petal,mist,lightning,mist,bamboo,spirit][id];
  const wet = ["细雨", "阵雨", "秋雨", "雷雨"].includes(weather);
  const particles = precipitation(id, weather, seed);
  const groundCover = weather === "花雨" ? petal : weather === "落叶" ? maple :
    weather === "飞雪" || weather === "飘雪" ? snow : undefined;
  const sin = Math.sin;
  return (clock: number) => {
    const t = calm.matches ? 0 : Math.floor(clock);
    if (t === last) return c.canvas;
    last = t;
    c.setTransform(scale,0,0,scale,0,0);
    if (stage.complete && stage.naturalWidth) {
      if (scale > 1 && !painting) painting = crispMap(stage);
      c.imageSmoothingEnabled = scale === 1;
      c.drawImage(painting ?? stage, 0, 0, 1080, 520);
    } else if (thumb.complete && thumb.naturalWidth) {
      c.imageSmoothingEnabled = true;
      c.drawImage(thumb, 0, 0, 1080, 520);
    } else if (backdrop) {
      c.drawImage(backdrop(t), 0, 0, 1080, 520);
    } else {
      c.fillStyle = "#15172b";
      c.fillRect(0,0,1080,520);
    }
    // Match the edge material to the map. Keep the centre clear for feet and hit cues.
    if (shore>=0 && border.naturalWidth===768) {
      c.save();
      const glow=c.createLinearGradient(0,375,0,520);
      glow.addColorStop(0,"#0b0e2300");
      glow.addColorStop(1,["#080e2966","#18224359","#62172450","#10255062"][shore]);
      c.fillStyle=glow;
      c.fillRect(0,375,1080,145);
      c.globalAlpha=.84;
      for (const side of [0,1]) {
        const w=side?254:219;
        c.drawImage(border,384*side,192*shore,384,192,side?1080-w:0,532-w/2,w,w/2);
      }
      c.restore();
    }
    if (wet) {
      const sheen = c.createLinearGradient(0,230,0,520);
      sheen.addColorStop(0, "#9ccaff00");
      sheen.addColorStop(.32, "#8cb8e014");
      sheen.addColorStop(1, "#182c4640");
      c.fillStyle = sheen;
      c.fillRect(0,230,1080,290);
      drawRain(c,particles,t);
    }
    if (weather === "阴天" || weather === "雷雨" || weather === "大雾") {
      c.fillStyle = weather === "大雾" ? "#c1d9ee2b" : "#131b3850";
      c.fillRect(0,0,1080,520);
    }
    if (weather === "晴天" || weather === "热浪" || weather === "日冕") {
      const sunlight = c.createRadialGradient(640,30,6,640,30,480);
      sunlight.addColorStop(0, weather === "晴天" ? "#fff1ac65" : "#ff87265e");
      sunlight.addColorStop(1,"#ffce6900");
      c.fillStyle = sunlight;
      c.fillRect(0,0,1080,400);
    }
    if (!atlas.complete || !atlas.naturalWidth) {
      apparition(t);
      return c.canvas;
    }
    if (["大雾","冷雾","阴天"].includes(weather)) {
      for (let i=0; i<9; i++)
        sprite(mist, (i*311+t*.72)%1670-295, (weather==="阴天" ? 34 : 140)+48*sin(i+t*.025),
          540,136,weather==="阴天" ? .11 : .26);
    }
    if (["大风","金风","暖风"].includes(weather)) {
      for (let i=0; i<28; i++) {
        const x = (i*191+t*(weather==="大风" ? 7 : 3))%1140-30;
        sprite(season===3 ? snow : season===2 ? maple : bamboo,x,64+i*13+21*sin(i+t*.06),18,10,.61,i+t*.12);
      }
    }
    if (id === 6) {
      c.fillStyle = ["#77ffda10","#ffbb6620","#006aff28","#c8efff2b"][season];
      if (weather === "蓝潮") c.fillStyle = "#1763db36";
      if (weather === "暖流") c.fillStyle = "#ffbb6626";
      c.fillRect(0,0,1080,520);
      for(let i=0;i<20;i++) sprite(weather==="冰晶流" ? snow : bubble,
        (i*157+t*1.8)%1120-20,95+82*sin(i+t*.023),22,22,.45);
    }

    if (local === aurora || weather === "极光带") {
      sprite(aurora, 520 + 40*sin(t*.014), 54, 850, 210, .32 + .1*sin(t*.04));
    }
    if (local === lightning || weather === "雷雨") {
      const pulse = calm.matches ? .45 : Math.max(0, sin(t*.044 + seed%7)) ** 28;
      sprite(lightning, 480, 72, 395, 195, pulse*.78);
    }
    if (local === mist) {
      for (let i=0; i<5; i++) {
        const x = (i*317 + t*.51) % 1450 - 185;
        const steam = id === 12;
        const rise = (t+i*25)%140;
        sprite(mist, steam ? 860+8*i+rise*.2 : x, steam ? 132-rise : 150+13*sin(t*.025+i),
          steam ? 64+rise*.35 : 380, steam ? 100 : 58, steam ? .24*sin(Math.PI*rise/140) : .17);
      }
    }

    function motes(cell: number, count: number) {
      for (let i=0; i<count; i++) {
        const phase = i*193 + seed%149;
        const x = (phase + 22*sin(i+t*.035)+1080)%1080;
        const height = cell === bubble ? 500 : cell === firefly ? 400 : 220;
        const u = ((phase+t*(.35+i%5*.16))%height)/height;
        const size = (cell === firefly ? 22 : 31) + i%4*3;
        const opacity = (.38+.23*sin(i*9+t*.065))*sin(u*Math.PI);
        sprite(cell,x,height*(1-u),size,size,opacity);
      }
    }
    if (local === bubble || local === ember || local === spirit || (local === firefly && season < 2 && !wet))
      motes(local,18);
    if (local === petal && season === 0 && weather !== "花雨") {
      for (let i=0;i<9;i++) {
        const y = (i*41+t*.6)%190;
        sprite(petal, (i*247+t*.45+14*sin(i+t*.04))%1100,y,13,9,.65*sin(y/190*Math.PI),i+t*.04);
      }
    }
    if (weather === "星尘" || weather === "浮游微光") motes(firefly,16);
    if (weather === "流萤" && local !== firefly) motes(firefly,26);
    if (weather === "流星雨") {
      for (let i=0; i<4; i++) {
        const age = (t+i*43+seed%83)%180;
        if (age >= 24) continue;
        const x = 250+i*254-age*7, y = age*3;
        const tail = c.createLinearGradient(x,y,x+72,y-31);
        tail.addColorStop(0,"#f4eaff");
        tail.addColorStop(1,"#b2baff00");
        c.save();
        c.globalAlpha = Math.sin(Math.PI*age/24);
        c.strokeStyle = tail;
        c.lineWidth = 1.6;
        c.beginPath();
        c.moveTo(x,y);
        c.lineTo(x+72,y-31);
        c.stroke();
        c.restore();
      }
    }

    // Wind slows at contact. The same textured sprite flattens, slides a
    // few pixels, rests on the stones and fades before its next cycle.
    apparition(calm.matches ? 74 : t);
    if (wet || (groundCover === undefined && id !== 13)) return c.canvas;
    for (const [i,p] of particles.entries()) {
      const cell = id === 13 && season !== 3 && i%3 === 0 ? bamboo : groundCover;
      if (cell === undefined) continue;
      const {x,y,age,alpha,phase} = position(p,t);
      const size = p.size * (p.snow ? 12 : cell === maple ? 24 : 22);
      const angle = sin(phase) * .4;
      if (age < 0) {
        const flutter = .45 + .55*Math.abs(Math.cos(age*.068));
        sprite(cell,x,y,size,size*flutter,alpha,angle + age*.032);
      } else {
        const settle = Math.min(1, age/9);
        const bounce = p.snow ? 0 : sin(settle*Math.PI)*2*p.size;
        const h = size * (1-.62*settle);
        sprite(cell,x,y-bounce,size,h,alpha*(1-.15*settle),angle*(1-settle));
      }
    }
    return c.canvas;
  };
}

// Emphasize small edges once at source resolution, before weather and actors.
function crispMap(image: HTMLImageElement) {
  const w=image.naturalWidth, h=image.naturalHeight;
  const {c}=sheet(w,h);
  c.drawImage(image,0,0);
  const pixels=c.getImageData(0,0,w,h);
  const src=pixels.data.slice(), stride=w*4;
  for(let y=1;y<h-1;y++) {
    for(let i=y*stride+4;i<(y+1)*stride-4;i+=4) {
      for(let j=i;j<i+3;j++) {
        const edge=4*src[j]-src[j-4]-src[j+4]-src[j-stride]-src[j+stride];
        pixels.data[j]=src[j]+Math.max(-16,Math.min(16,edge*.38));
      }
    }
  }
  c.putImageData(pixels,0,0);
  return c.canvas;
}
