import { weatherFor } from "./world";

type Scene = { map: number; season: number; seed: number; weather?: string; encounter?: string };

// Band centre, level and an occasional accent. No combat RNG or network assets.
const accents = {
  drop: [1250, 650, .085, .012], rustle: [2100, 850, .55, .016],
  insect: [3850, 4200, .15, .005], bird: [1850, 3000, .19, .007],
  breeze: [480, 240, 1.6, .052], ice: [2900, 2700, .42, .006],
  shimmer: [1170, 1440, 1.1, .006], bubble: [390, 940, .14, .012],
  swell: [180, 370, 2, .06], spark: [3800, 1100, .075, .026],
  hiss: [2400, 590, 1.25, .032], spirit: [580, 890, 1.7, .007],
  meteor: [2400, 260, .74, .035], thunder: [440, 95, 2.7, .31],
  splash: [720, 180, .92, .056], wings: [1450, 2550, .38, .022],
  wish: [1960, 530, 1.35, .009],
} as const;
type Accent = keyof typeof accents;
type Layer = [number, number, Accent?];
export const climates: Record<string, Layer> = {
  花雨:[910,.023,"rustle"], 流萤:[580,.013,"insect"], 落叶:[1550,.028,"rustle"],
  飘雪:[310,.035,"ice"], 飞雪:[520,.058,"breeze"], 暖风:[420,.039,"bird"],
  大风:[320,.082,"breeze"], 金风:[670,.043,"rustle"], 热浪:[195,.046,"insect"],
  晴天:[720,.016,"bird"], 阴天:[270,.04,"breeze"], 大雾:[165,.048,"drop"],
  冷雾:[225,.033,"ice"], 细雨:[3200,.033,"drop"], 阵雨:[2100,.061,"drop"],
  秋雨:[1750,.044,"drop"], 雷雨:[1600,.067,"drop"],
  浮游微光:[590,.026,"shimmer"], 蓝潮:[150,.073,"swell"], 暖流:[270,.054,"bubble"],
  冰晶流:[440,.038,"ice"], 星尘:[1050,.012,"shimmer"], 流星雨:[190,.036],
  日冕:[130,.067,"swell"], 极光:[370,.024,"spirit"], 极光带:[630,.02,"shimmer"],
};
export const habitats: Layer[] = [
  [720,.014,"rustle"], [230,.032,"ice"], [130,.061,"spark"], [480,.026,"insect"],
  [330,.035,"swell"], [160,.045,"spark"], [175,.055,"bubble"], [98,.048,"shimmer"],
  [710,.026,"breeze"], [1100,.012,"rustle"], [305,.025,"spirit"], [190,.055],
  [110,.05,"hiss"], [1480,.017,"rustle"], [145,.039,"spirit"],
];
const seasons: Layer[] = [[780,.013],[1280,.011],[570,.021],[255,.032]];
export const visitors: Record<string, Accent> = {金鲤游天:"splash", 月蝶成群:"wings", 星愿划空:"wish"};

let noise: AudioBuffer;
function air(ctx: BaseAudioContext) {
  if (!noise) {
    noise = ctx.createBuffer(1, 48000, 16000);
    const samples = noise.getChannelData(0);
    let n = 4711;
    for (let i = 0; i < samples.length; i++) {
      n = (Math.imul(n,1664525) + 1013904223) >>> 0;
      samples[i] = n / 2147483648 - 1;
    }
  }
  return noise;
}

export function createAmbience(ctx: BaseAudioContext, output: AudioNode, scene: Scene) {
  const {map, season, seed, encounter} = scene;
  const weather = scene.weather ?? weatherFor(map,season,seed);
  const climate = climates[weather] ?? climates.阴天;
  const habitat = habitats[map] ?? habitats[0];
  const bus = ctx.createGain();
  bus.connect(output);
  const starts = ctx.currentTime;
  bus.gain.setValueAtTime(0, starts).linearRampToValueAtTime(.78, starts + .55);
  const active = new Set<AudioScheduledSourceNode>();
  function track(source: AudioScheduledSourceNode) {
    active.add(source);
    source.onended = () => active.delete(source);
  }
  function band(hz: number, level: number) {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    src.buffer = air(ctx);
    src.loop = true;
    filter.type = "bandpass";
    filter.frequency.value = hz;
    filter.Q.value = 1.1;
    gain.gain.value = level;
    src.connect(filter).connect(gain).connect(bus);
    track(src);
    src.start(0, (hz % 237) / 100);
    return {gain:gain.gain, level};
  }
  const beds = [climate,habitat,seasons[season]].map(([hz,level]) => band(hz,level));
  let serial = 0;
  function accent(key: Accent) {
    if (active.size >= 8) return;
    const [from,to,duration,level] = accents[key];
    const now = ctx.currentTime, end = now + duration;
    const gain = ctx.createGain(), pan = ctx.createStereoPanner();
    pan.pan.value = .52*Math.sin(++serial*7.3+seed);
    gain.connect(pan).connect(bus);
    const attack = key === "thunder" ? .055 : duration*.14;
    gain.gain.setValueAtTime(0,now).linearRampToValueAtTime(level,now+attack)
      .exponentialRampToValueAtTime(.00001,end);
    if (key === "thunder") {
      gain.gain.cancelScheduledValues(now+.4);
      gain.gain.exponentialRampToValueAtTime(level*.44,now+.45);
      gain.gain
        .linearRampToValueAtTime(level*.72,now+.63)
        .exponentialRampToValueAtTime(.00001,end);
    }
    const pitch = 1+.09*Math.sin(serial*39+seed);
    if (["drop","bird","bubble","ice","spirit","shimmer","wish","insect"].includes(key)) {
      const tone = ctx.createOscillator();
      tone.frequency.setValueAtTime(from*pitch,now).exponentialRampToValueAtTime(to*pitch,end);
      tone.connect(gain);
      track(tone);
      tone.start(now);
      tone.stop(end);
    } else {
      const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
      src.buffer = air(ctx);
      src.loop = true;
      filter.type = key === "thunder" ? "lowpass" : "bandpass";
      filter.frequency.setValueAtTime(from*pitch,now).exponentialRampToValueAtTime(to*pitch,end);
      src.connect(filter).connect(gain);
      track(src);
      src.start(now, serial%19/10);
      src.stop(end);
    }
  }

  // Separate intervals avoid a metronome effect in rain and foliage.
  let last = -1, nextAccent = 0;
  return {
    tick(time: number, calm: boolean) {
      const t = Math.floor(time);
      if (last === t) return;
      const prev = last < 0 || time < last || time-last > 20 ? t-1 : last;
      last = t;
      function crossed(period: number, offset: number) {
        return Math.floor((prev+offset)/period) < Math.floor((t+offset)/period);
      }
      if (crossed(5,0)) beds.forEach(({gain,level},i) =>
        gain.setTargetAtTime(level*(.85+.25*Math.sin(t*.041+i+seed)),ctx.currentTime,.24));
      if (climate[2] && t >= nextAccent) {
        const jitter = .5 + .5*Math.sin(seed+serial*17.31);
        nextAccent = t + Math.round(climate[2]==="drop" ? 7+jitter*15 : 86+jitter*92);
        if (t>0) accent(climate[2]);
      }
      if (habitat[2] && crossed(map===12 ? 140 : map===6 ? 39 : 94,map===12 ? 0 : seed%73)) {
        const hidden = (map===3 && (season>=2 || climate[2]==="drop")) || (map===9 && season!==0);
        if (!hidden) accent(habitat[2]);
      }

      if (weather==="雷雨" || map===11) {
        // The visual peaks at sin(t*.044 + seed%7) = 1. Sound follows by 12 frames.
        const delay = (seed%7-Math.PI/2)/.044-12;
        if (t>=12 && crossed(2*Math.PI/.044,delay)) {
          accent("thunder");
          for (const {gain,level} of beds) gain.setTargetAtTime(level*.45,ctx.currentTime,.035);
        }
      }
      if (calm) return;
      if (weather==="流星雨") for(let i=0;i<4;i++)
        if (crossed(180,i*43+seed%83)) accent("meteor");
      if (visitors[encounter] && (t===0 || (encounter==="星愿划空" ? crossed(150,20) : crossed(330,40))))
        accent(visitors[encounter]);
    },
    stop() {
      const now = ctx.currentTime;
      bus.gain.cancelScheduledValues(now);
      bus.gain.setTargetAtTime(0,now,.008);
      for (const source of active) source.stop(now+.05);
    },
  };
}
