import {createAmbience} from "./ambience";
import {museOf} from "./muses";
import { sounds, sampleRate } from "./soundBank";
const weapons = ["sword", "staff", "axe", "cannon", "bow", "knife"];
const forms: Record<string, string> = {
  slash:"fan",cleave:"beam",charge:"blast",pass:"dash",leap:"dash",blink:"dash",
  retreat:"dash",lob:"bolt",snipe:"beam",wave:"pulse",hook:"beam",clone:"fan",delay:"beam",summon:"blast",
  combo: "bolt", spin: "pulse", thrust: "beam", homing: "bolt",
  returner: "fan", sweep: "beam", wall: "dash", cross: "blast",
  rain: "blast", field: "pulse", ring: "pulse", link: "beam", mine: "blast",
};
function skill(w: number, kind: string) {
  const key = weapons[w] + "." + (forms[kind] ?? kind);
  return Object.hasOwn(sounds, key) ? key : weapons[w];
}
export function cue(e: any, w: number) {
  switch (e.type) {
    case "cast":
      if (e.j === 3) return weapons[w];
      if (e.kind === "burst") return null; // Each projectile emits its own event.
      if (e.kind === "counter") return "block";
      if (e.kind === "swap") return "dash";
      return skill(w, e.kind);
    case "hit":
      return e.blocked ? null : weapons[w] + (e.crit ? "Crit" : "Hit");
    case "block":
      return e.perfect ? "perfect" : "block";
    // The accompanying cast already plays the weapon.
    case "riposte":
      return null;
    case "root":
    case "dodge":
      return e.type;
    case "interrupt":
      return e.broken ? null : "interrupt";
    case "armor":
      return "armor";
    case "stun":
      return "break";
    case "bullet":
      return skill(w, "bolt");
    case "resolve":
      return e.landed && e.kind === "mine" ? skill(w, "burstEnd") : null;
    case "shape":
      return !e.flight && ["rain", "cross"].includes(e.kind) ? skill(w, "burstEnd") : null;
  }
}
let ctx: AudioContext,
  master: GainNode,
  effects: GainNode,
  volume = 55,
  muted = false;
try {
  const pref = JSON.parse(localStorage.getItem("brawl.sound") || "null");
  if (pref && pref.volume > 0 && pref.volume <= 100) {
    volume = Number(pref.volume);
    muted = !!pref.muted;
  }
} catch {}

let bank: AudioBuffer | undefined;
let loading = false;
const variants = new Map<string, number>();
async function loadBank() {
  if (bank || loading) return;
  loading = true;
  try {
    const response = await fetch("/sfx/combat.wav?v=12");
    if (!response.ok) throw Error(String(response.status));
    bank = await ctx.decodeAudioData(await response.arrayBuffer());
  } catch (error) {
    console.warn("战斗音效加载失败", error);
  } finally {
    loading = false;
  }
}
const voices = new Set<AudioBufferSourceNode>();
export const getSound = () => ({ volume, muted });
let ambience: ReturnType<typeof createAmbience> | undefined;
export function stopAmbience() {
  ambience?.stop();
  ambience = undefined;
}
export function updateAmbience(scene: Parameters<typeof createAmbience>[2], time: number, calm: boolean) {
  if (!ctx || muted || document.hidden || ctx.state !== "running") return;
  ambience ??= createAmbience(ctx,master,scene);
  ambience.tick(time,calm);
}
export function silence() {
  stopAmbience();
  for (const source of voices) source.stop();
  voices.clear();
}
export function unlock() {
  if (muted || !window.AudioContext) return;
  try {
    if (!ctx || ctx.state==="closed") {
      const session=(navigator as Navigator & {audioSession?:{type:string}}).audioSession;
      try {if(session)session.type="playback"} catch {}
      ctx = new AudioContext({ latencyHint: "interactive" });
      master = ctx.createGain();
      effects = ctx.createGain();
      effects.connect(master);
      const limiter = ctx.createDynamicsCompressor();
      // Keep the initial impact clear while limiting overlapping hits.
      limiter.threshold.value = -9;
      limiter.knee.value = 6;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.075;
      master.gain.value = volume / 140;
      master.connect(limiter).connect(ctx.destination);
      document.addEventListener("visibilitychange", () => {
        if (document.hidden) silence();
      });
    }
    if (ctx.state !== "running") {
      void ctx.resume().catch(() => {});
      const primer=ctx.createBufferSource();
      primer.buffer=ctx.createBuffer(1,1,ctx.sampleRate);
      primer.connect(ctx.destination);
      primer.start();
    }
    void loadBank();
  } catch {}
}
export function setSound(level: number, off: boolean) {
  volume = level || volume;
  muted = off || !level;
  if (muted) silence();
  else unlock();
  if (master)
    master.gain.setTargetAtTime(
      muted ? 0 : volume / 140,
      ctx.currentTime,
      0.01,
    );
  try {
    localStorage.setItem("brawl.sound", JSON.stringify(getSound()));
  } catch {}
}
function play(key: string, x: number, pitch: number, level: number) {
  if (
    !ctx ||
    ctx.state !== "running" ||
    muted ||
    document.hidden ||
    !bank || !Object.prototype.hasOwnProperty.call(sounds, key)
  )
    return;
  if (voices.size >= 12) {
    const oldest = voices.values().next().value;
    oldest.stop();
    voices.delete(oldest);
  }
  const variant = variants.get(key) ?? 0;
  const [start, length] = sounds[key][variant];
  variants.set(key, (variant + 1) % sounds[key].length);
  const source = ctx.createBufferSource(),
    gain = ctx.createGain(),
    pan = ctx.createStereoPanner();
  source.buffer = bank;
  source.playbackRate.value = pitch;
  pan.pan.value = Math.max(-0.56, Math.min(0.56, (x - 540) / 900));
  gain.gain.value = level;
  const impact = key==="interrupt" || key==="armor" || key.endsWith("Hit") || key.endsWith("Crit");
  if (impact) {
    const now = ctx.currentTime;
    effects.gain.cancelScheduledValues(now);
    effects.gain.setTargetAtTime(key.endsWith("Crit") ? 0.16 : 0.32, now, 0.003);
    effects.gain.setTargetAtTime(1, now + 0.076, 0.045);
  }
  source.connect(gain).connect(pan).connect(impact ? master : effects);
  voices.add(source);
  source.onended = () => voices.delete(source);
  source.start(0, start / sampleRate, length / sampleRate);
}
const families: [RegExp, number, number, string?][] = [
  [/空手|徒手|无武器|拳|掌套|格斗|unarmed|fist/i,5,1,"fist"],
  [/飞轮|环刃|轮刃|回旋|飞盘|月轮|chakram/i,5,1,"disc"],
  [/匕首|短刃|短剑|短刀|双刃|飞刀|苦无|dagger|knife/i,5,1.04],
  [/弓|弩|bow|crossbow/i,4,1],
  [/炮|火枪|手枪|步枪|狙击|铳|gun|rifle|cannon/i,3,1],
  [/矛|戟|长枪|枪矛|枪戟|长矛|spear|lance|halberd/i,0,.92,"pole"],
  [/锤|槌|狼牙棒|hammer|mace/i,2,.96,"hammer"],
  [/斧|重剑|大剑|axe|greatsword/i,2,.94],
  [/杖|法书|魔典|水晶|法球|符咒|琴|玉笔|staff|wand/i,1,1],
  [/刀|剑|刃|sword|blade/i,0,1],
];
const elements: [RegExp,string][] = [
  [/冰|霜|冻|寒|雪|ice|frost/i,"ice"],
  [/火|炎|焰|灼|熔|烬|烈阳|fire|flame/i,"fire"],
  [/潮|水|浪|海|汐|涌|water|wave/i,"water"],
  [/雷|电|闪击|lightning|thunder/i,"staff.beam"],
  [/星|光|圣|辉|治愈|祝福|light/i,"aura"],
  [/暗|影|魂|虚空|魔|咒|void|shadow/i,"arcane"],
  [/风|旋风|wind/i,"dash"],
];
const elementOf = (name:string) => elements.find(([re]) => re.test(name))?.[1];
// Q, W, R, basic. Each entry pairs the release with its impact family.
type Voice = {pitch:number, moves:[string,string,string,string], finish?:string};
const voicesByMuse:Record<string,Voice> = {
  "muse-deepseek": {pitch:.88,moves:["water staff","water staff","staff.pulse staff","water staff"],finish:"water"},
  "muse-gpt": {pitch:1.06,moves:["knife.dash knife","disc knife","fire staff","knife knife"]},
  "muse-claude": {pitch:1.04,moves:["staff.bolt staff","arcane staff","aura staff","staff staff"],finish:"staff.burstEnd"},
  "muse-gemini": {pitch:1.14,moves:["dash staff","staff.beam staff","aura staff","staff.bolt staff"],finish:"staff.burstEnd"},
  "muse-grok": {pitch:.9,moves:["axe.dash axe","axe.pulse axe","axe.blast axe","axe axe"]},
  "muse-kimi": {pitch:1.08,moves:["knife.dash knife","disc knife","knife.fan knife","knife knife"]},
  "muse-qwen": {pitch:1.12,moves:["bow.fan bow","arcane staff","staff.fan staff","fist bow"],finish:"staff.burstEnd"},
  "muse-glm": {pitch:1.12,moves:["staff.pulse staff","block staff","staff.bolt staff","staff staff"]},
  "muse-minimax": {pitch:.87,moves:["staff.bolt staff","staff.beam staff","staff.pulse staff","staff staff"]},
  "muse-doubao": {pitch:.82,moves:["fist fist","block fist","axe.pulse fist","fist fist"]},
  "muse-doubao-frog": {pitch:1.12,moves:["water fist","block fist","axe.dash fist","fist fist"]},
};
function museCue(id:string,voice:Voice,e:any) {
  let move=voice.moves[e.j];
  if (!move) return;
  if (id==="muse-gpt") {
    if (e.j===1 && e.kind==="pulse") move="staff.pulse staff";
    if (e.j===3 && e.kind==="homing") move="disc knife";
  }
  if (id==="muse-minimax" && e.j===1 && e.kind==="field") move=voice.moves[2];
  const [release,impact]=move.split(" ");
  if (e.type==="hit") return impact+(e.crit?"Crit":"Hit");
  if (e.type==="cast" || e.type==="bullet") return release;
  if (e.type==="shape" || e.type==="resolve") return voice.finish;
}
export function soundProfile(f:any) {
  const muse = museOf(f);
  const voice = muse && voicesByMuse[muse.id];
  const name = f.weaponName?.trim() || "";
  const family = families.find(([re]) => re.test(name));
  const fallback = name && !f.weapon ? f.basicMode==="shot" ? 4 : f.basicMode==="cast" ? 1 : 0 : f.weapon;
  const w = (family?.[1]===0 && !family[3] && f.weapon===5 ? 5 : family?.[1]) ?? (weapons[fallback] ? fallback : 0);
  return {w, museId:muse?.id, voice, pitch:voice?.pitch ?? family?.[2] ?? 1, special:voice ? undefined : family?.[3],
    basic:!voice && w===1 ? elementOf(name) : undefined,
    skills:(f.skills ?? []).map((s:any)=>elementOf(s.name))};
}

export function combatCue(e:any,p:ReturnType<typeof soundProfile>) {
  const base = cue(e,p.w);
  if (!base) return base;
  if (p.voice) return museCue(p.museId!,p.voice,e) ?? base;
  if (e.type==="bullet" && p.skills[e.j]) return p.skills[e.j];
  if (e.type==="hit" && !e.crit) {
    const material=e.j===3 ? p.special ?? p.basic : p.skills[e.j] ?? p.special;
    if(material && Object.hasOwn(sounds,material+"Hit"))return material+"Hit";
  }
  if (e.type==="hit" && p.special==="fist" && (e.j===3 || e.contact || !p.skills[e.j]))
    return e.crit ? "fistCrit" : "fistHit";
  if (e.type==="cast" && e.j===3)
    return p.special ?? p.basic ?? base;
  if (e.type==="cast" && !["counter","swap","dash"].includes(e.kind)) {
    if (p.skills[e.j]) return p.skills[e.j];
    if (p.special==="fist" && e.contact) return "fist";
    if (p.special==="disc" && ["returner","spin","fan"].includes(e.kind)) return "disc";
  }
  return base;
}

export function battleAudio(m: any) {
  const profiles = m.input.map(soundProfile);
  const recent = new Map<string, number>();
  return (events: any[], last: number, t: number) => {
    if (last < 0) recent.clear();
    if (!ctx || muted || document.hidden) return;
    for (const e of events) {
      const cast = e.type === "cast";
      const x = (cast ? e.fromX : e.x) ?? m.frames[t][e.i][0];
      if (cast && e.j !== 3 && !e.contact && e.kind === "blast" &&
          last >= 0 && last < e.end && e.end <= t) {
        const p = profiles[e.i];
        play(p.voice?.finish ?? skill(p.w, "burstEnd"), e.aimX ?? e.x, p.pitch, 0.69);
      }
      if (e.t <= last || e.t > t) continue;
      const profile = profiles[e.i];
      const key = combatCue(e, profile);
      if (!key) continue;
      const id = key + e.i;
      const gap = t - (recent.get(id) ?? -99);
      if (gap < (elements.some(([,sound])=>sound===key) ? 6 : 2)) continue;
      recent.set(id, t);
      const pitch = 1 + (((e.t * 7 + e.i * 3) % 11) - 5) * 0.003;
      const accent=e.type==="armor" || e.type==="interrupt";
      const gain = accent ? .48 : key === "block" ? 0.68 : key === "perfect" ? 0.88 : key === "break" ? 0.95
        : key.endsWith("Crit") ? 1.13 : key.endsWith("Hit") ? 1 : cast ? (e.j === 3 ? 0.54 : 0.61) : 0.88;
      play(key, x, pitch*(accent ? 1 : e.heavy ? .92 : cast || e.type==="bullet" ? profile.pitch : 1), gap < 6 && cast ? gain * .64 : gap < 6 && key.endsWith("Hit") ? gain * .76 : gain);
    }
    if (last < m.t && t === m.t) play("end", 540, 1, 0.88);
  };
}


