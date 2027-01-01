import { encounters, firstEncounter } from "./world";

type Progress = {
  rivals?: Record<string, { first: number; count: number; crossed: boolean }>;
  streak?: string[];
  losses?: Record<number, number>;
  seasons?: number;
  builds?: Record<number, { games: number; wins: number }>;
  agentWins?: number;
};

// Engine v24: hit carries victim HP, tick does not. Match casts by slot and
// resolution tick so an unrelated delayed hit cannot inherit a riposte.
function combat(m: any, i: number) {
  let dodge = -Infinity, chain = 0, crits = 0, riposte = -Infinity;
  let evaded = false, doubleCrit = false, hurt = false;
  let lethal: any, counter = false;
  const casts = new Map<string, boolean>();
  for (const e of m.events ?? []) {
    if (e.i !== i) {
      if (e.type === "hit") {
        chain = 0;
        dodge = -Infinity;
      }
      if ((e.type === "hit" || e.type === "tick") && e.damage > 0) hurt = true;
      if (e.type === "miss" && e.t - dodge <= 15) {
        evaded ||= ++chain >= 3;
        dodge = -Infinity;
      }
      continue;
    }
    if (e.type === "dodge") dodge = e.t;
    if (e.type === "riposte") riposte = e.t;
    if (e.type === "cast" && e.j === 3 && riposte === e.t)
      casts.set(e.j + "/" + e.end, true);
    if (e.type === "resolve" && e.kind === "counter" && e.landed)
      casts.set(e.j + "/" + e.t, true);
    if (e.type !== "hit") continue;
    crits = e.crit ? crits + 1 : 0;
    doubleCrit ||= crits >= 2;
    if (!lethal && e.hp <= 0) {
      lethal = e;
      counter = !!casts.get(e.j + "/" + e.t);
    }
  }
  return { evaded, doubleCrit, hurt, lethal, counter };
}

// Called once per side after ranked Elo settlement. Only progress is mutated.
export function discover(f: any, opponent: any, m: any, i: number): number[] {
  if (m.mode != null && m.mode !== "排位赛") return [];
  const p: Progress = f.secretProgress ??= {};
  const j = 1 - i, win = m.winner === i, hp = m.hp[i];
  const kill = win && m.hp[j] <= 0;
  const a = m.input[i], b = m.input[j];
  const pet = m.pets[i], version = m.versions[i];
  const report = m.report, c = combat(m, i);
  let comeback = false, behind = false, hurt = c.hurt || hp < 1500;
  for (const frame of m.frames ?? []) {
    const own = frame[i][2], other = frame[j][2];
    hurt ||= own < 1500;
    behind ||= own > 0 && other - own >= 375;
    comeback ||= own > 0 && own < 75 && other > 750;
  }

  const owner = String(opponent.owner ?? opponent.id);
  const day = Math.floor(m.at / 86400000);
  const rival = (p.rivals ??= {})["@" + owner] ??= { first: day, count: 0, crossed: false };
  rival.count = Math.min(10, rival.count + 1);
  rival.crossed ||= rival.first !== day;
  // Longest suffix of consecutive wins against distinct accounts.
  const streak = p.streak ?? [];
  p.streak = win ? [...streak.slice(streak.indexOf(owner) + 1), owner].slice(-10) : [];
  const losses = p.losses ??= {};
  const lostWithPet = pet >= 0 && m.winner === j;
  if (lostWithPet) losses[pet] = Math.min(50, (losses[pet] ?? 0) + 1);
  if (win) p.seasons = (p.seasons ?? 0) | (1 << m.season);

  const builds = p.builds ??= {};
  const current = builds[version] ??= { games: 0, wins: 0 };
  current.games++;
  if (win) current.wins++;
  const old = builds[version - 1];
  const agent = f.agentBuilds?.[version];
  const first = agent && Math.min(...Object.keys(f.agentBuilds).map(Number)) === version;
  p.agentWins = first && win ? (p.agentWins ?? 0) + 1 : 0;
  const tactics = report.tactics?.[i];
  const conditions = [
    win && hp === 1,
    kill && m.t >= 1770 && m.t <= 1800,
    win && a.weapon === b.weapon && a.points.length === b.points.length &&
      a.points.every((v: number, k: number) => v === b.points[k]),
    win && comeback,
    win && report.counts[i][3].casts === 0,
    c.evaded,
    kill && c.counter,
    win && report.statusBenefits?.[i]?.cleansed >= 3,
    rival.count >= 10 && rival.crossed,
    p.streak.length === 10,
    pet === 0 && win && hp > 0 && hp < 75,
    pet === 2 && c.doubleCrit,
    pet === 1 && m.map === 0,
    pet === 3 && m.weather === "流星雨",
    pet >= 0 && pet === m.pets[j],
    lostWithPet && losses[pet] >= 50,
    kill && c.lethal?.crit && ["阵雨", "雷雨"].includes(m.weather),
    win && !hurt && m.season === 3 && ["飞雪", "飘雪"].includes(m.weather),
    win && m.season === 0 && m.map === 3,
    win && m.map === 0 && behind,
    ["极光", "极光带"].includes(m.weather),
    win && p.seasons === 15,
    p.agentWins >= 3,
    agent && old?.games >= 20 && current.games >= 20 &&
      5 * (current.wins * old.games - old.wins * current.games) >= old.games * current.games,
    tactics?.length === 12 && tactics.every((r: any) => r.triggers > 0),
    win && agent && m.agentRevenge?.[i],
    agent?.beatsOriginal,
    version === 1 && f.elo >= 1200,
  ];
  const found = conditions.flatMap((ok, id) => ok ? [id] : []);
  // #28 is reserved for completing the Muse roster, settled separately.
  const event = encounters.indexOf(m.encounter);
  if (m.mode === "排位赛" && event >= 0) found.push(firstEncounter + event);
  return found;
}
