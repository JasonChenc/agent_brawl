import {museOf} from "./muses";
import { sounds, sampleRate } from "./soundBank";
const weapons = ["sword", "staff", "axe", "cannon", "bow", "knife"];
const forms: Record<string, string> = {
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
    const response = await fetch("/sfx/combat.wav?v=10");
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
export function silence() {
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
  const impact = key.endsWith("Hit") || key.endsWith("Crit");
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
export function battleAudio(m: any) {
  const recent = new Map<string, number>();
  return (events: any[], last: number, t: number) => {
    if (last < 0) recent.clear();
    if (!ctx || muted || document.hidden) return;
    for (const e of events) {
      const cast = e.type === "cast";
      const x = (cast ? e.fromX : e.x) ?? m.frames[t][e.i][0];
      if (cast && e.j !== 3 && !e.contact && e.kind === "blast" &&
          last >= 0 && last < e.end && e.end <= t) {
        play(skill(m.input[e.i].weapon, "burstEnd"), e.x, 1, 0.69);
      }
      if (e.t <= last || e.t > t) continue;
      const muse=museOf(m.input[e.i]);
      const voice=muse && [[1,.84],[0,1.07],[1,1.08],[4,1.22],[2,.87],[5,.89],[4,.96],[0,.82],[3,1.18],[2,1.23]][muse.index];
      const key = cue(e,voice?.[0]??m.input[e.i].weapon);
      if (!key) continue;
      const id = key + e.i;
      const gap = t - (recent.get(id) ?? -99);
      if (gap < 2) continue;
      recent.set(id, t);
      const pitch = 1 + (((e.t * 7 + e.i * 3) % 11) - 5) * 0.003;
      const gain = key === "block" ? 0.68 : key === "perfect" ? 0.88 : key === "break" ? 0.95
        : key.endsWith("Crit") ? 1.13 : key.endsWith("Hit") ? 1 : cast ? (e.j === 3 ? 0.54 : 0.61) : 0.88;
      play(key, x, pitch*(cast&&voice?voice[1]:1), gap < 6 && cast ? gain * .64 : gap < 6 && key.endsWith("Hit") ? gain * .76 : gain);
    }
    if (last < m.t && t === m.t) play("end", 540, 1, 0.88);
  };
}
