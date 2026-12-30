export const ranks = [
  "黑铁",
  "青铜",
  "白银",
  "黄金",
  "铂金",
  "钻石",
  "大师",
  "传说",
];
export const thresholds = [900, 1000, 1100, 1200, 1350, 1500, 1700];
export function rank(elo: number) {
  return ranks[thresholds.filter((n) => elo >= n).length];
}
export const weaponNames = ["长剑", "法杖", "战斧", "臂炮", "长弓", "匕首"];
export const badges = [
  ["wins", "旗开得胜", "排位胜场", 10, 60, 250],
  ["games", "百战不倦", "排位对战", 20, 120, 500],
  ["blocks", "铜墙铁壁", "成功格挡", 80, 500, 2500],
  ["perfect", "看破", "精准格挡", 25, 180, 900],
  ["counters", "反戈一击", "发动反击", 20, 150, 750],
  ["breaks", "破阵", "击破架势", 15, 100, 500],
  ["crits", "致命一击", "暴击命中", 100, 750, 3500],
  ["close", "绝地反击", "剩余 100 生命内获胜", 5, 25, 100],
  ["underdog", "越级挑战", "战胜高出 100 分的对手", 3, 15, 50],
  ["streak", "势如破竹", "最高连胜", 5, 9, 15],
  ["extreme", "极端构筑", "单属性至少 65 点获胜", 5, 30, 120],
  ["revenge", "不服再战", "换用新方案后击败上次输给的对手", 3, 12, 40],
  ["defend", "独当一面", "被匹配时获胜", 8, 50, 200],
  ["days", "常驻擂台", "完成每日目标的天数", 3, 21, 90],
  ...weaponNames.map((w, i) => [
    "w" + i,
    ["剑心通明", "星轨术士", "开山者", "火力全开", "百步穿杨", "月下无影"][i],
    w + "排位胜场",
    8,
    40,
    160,
  ]),
  ["museVictories","群星征途","击败不同 AI 娘",1,3,11],
].flatMap(([stat, name, desc, ...goals]) =>
  goals.map((goal, i) => ({
    id: stat + "-" + i,
    stat: String(stat),
    name: name + " " + ["Ⅰ", "Ⅱ", "Ⅲ"][i],
    desc: String(desc),
    goal: Number(goal),
    tier: i,
  })),
);
export const badge = (id: string) => badges.find((x) => x.id === id);
export function candidates(pool: any[], a: any, history: any[]) {
  const gap = (f) => Math.abs(f.elo - a.elo);
  const limit = Math.max(
    100,
    Math.ceil(Math.min(...pool.map(gap)) / 100) * 100,
  );
  const nearby = pool.filter((f) => gap(f) <= limit);
  const last = history.find((h) => h.mode === "排位赛" && h.ids.includes(a.id));
  const fresh = nearby.filter((f) => !last?.ids.includes(f.id));
  return fresh.length ? fresh : nearby;
}
export const frameDays = [1, 3, 7, 14, 30];
export const frameLevel = (days = 0) => frameDays.filter(goal => days >= goal).length;
export function dailyTasks(d) {
  return [
    { name: "排位对战", value: d.games, goal: 2 },
    { name: "成功格挡", value: d.blocks, goal: 3 },
    { name: "遭遇不同武器", value: d.weapons.length, goal: 2 },
  ];
}
export function syncRankGear(f: any) {
  const current = ranks.indexOf(rank(f.elo));
  if (f.unlockedTier >= 4) f.unlockedTier = Math.max(3, current);
  if (f.outfit >= 4 && f.outfit < 8 && f.outfit > f.unlockedTier)
    f.outfit = -1;
}

export function recordRank(f: any, won: boolean) {
  const r = f.rankedStats ??= { games: 0, wins: 0, run: 0, streak: 0 };
  r.games++;
  r.wins += Number(won);
  r.run = won ? r.run + 1 : 0;
  r.streak = Math.max(r.streak, r.run);
}

export function career(f: any) {
  const c = f.career ?? { stats: {}, earned: {}, pins: [] };
  return {
    ...c,
    ranked: f.rankedStats,
    title: c.equippedTitle,
    rank: rank(f.elo),
    daily:
      c.daily?.day === new Date().toISOString().slice(0, 10)
        ? c.daily
        : { games: 0, blocks: 0, weapons: [] },
  };
}
// Only server-resolved ranked matches enter the career ledger.
export function award(
  f: any,
  opponent: any,
  m: any,
  i: number,
  oldGap: number,
  now: number,
) {
  const c = (f.career ??= {
    stats: {},
    earned: {},
    pins: [],
    rivals: {},
    recent: [],
  });
  const s = c.stats;
  const own = m.events.filter((e) => e.i === i);
  const won = m.winner === i,
    w = m.input[i].weapon;
  const d = m.report.defense[i];
  const rival = (c.rivals[opponent.id] ??= { games: 0, wins: 0 });
  const day = new Date(now).toISOString().slice(0, 10);
  if (rival.day !== day) {
    rival.day = day;
    rival.count = 0;
  }
  rival.count++;
  if (c.daily?.day !== day)
    c.daily = { day, games: 0, blocks: 0, weapons: [], done: false };
  const today = c.daily;
  today.games++;
  today.blocks += d.blocks;
  const enemy = m.input[1 - i].weapon;
  if (!today.weapons.includes(enemy)) today.weapons.push(enemy);
  const daily =
    !today.done &&
    dailyTasks(today).every(t => t.value >= t.goal);
  if (daily) today.done = true;
  const current = f.versions.length;
  const adds = {
    games: 1,
    wins: +won,
    blocks: d.blocks,
    perfect: d.perfect,
    counters: d.counters,
    breaks: own.filter((e) => e.type === "stun").length,
    crits: own.filter((e) => e.type === "hit" && e.crit && !e.blocked).length,
    close: +(won && m.hp[i] <= 100),
    underdog: +(won && oldGap >= 100),
    extreme: +(won && Math.max(...m.input[i].points) >= 65),
    revenge: +(won && rival.lost === true && rival.version < current),
    defend: +(won && i === 1),
    days: +daily,
    ["w" + w]: +won,
  };
  for (const [key, n] of Object.entries(adds)) s[key] = (s[key] || 0) + n;
  c.run = won ? (c.run || 0) + 1 : 0;
  s.streak = Math.max(s.streak || 0, c.run);
  rival.games++;
  rival.wins += +won;
  rival.version = current;
  rival.lost = m.winner === 1 - i;
  rival.name = m.input[1 - i].name;
  const hits = own.filter(e => e.type === "hit" && !e.blocked && e.damage > 0);
  let chain = 0, combo = 0, peak = 0, windowDamage = 0, start = 0;
  hits.forEach((hit,k) => {
    chain = k && hit.t - hits[k-1].t <= 30 ? chain+1 : 1;
    combo = Math.max(combo,chain);
    windowDamage += hit.damage;
    while (hits[start].t < hit.t-60) windowDamage -= hits[start++].damage;
    peak = Math.max(peak,windowDamage);
  });
  const damage = hits.reduce((sum,h)=>sum+h.damage,0);
  const sample = {
    dodge: own.filter(e=>e.type==="dodge").length, block:d.blocks,
    skill:m.report.counts[i].slice(0,3).reduce((n,v)=>n+v.damage,0),
    basic:m.report.counts[i][3].damage,
    pace:hits.length*30/Math.max(30,m.t??30), breaks:adds.breaks,
    peak:peak/Math.max(1,damage), combo, comeback:adds.close
  };
  c.recent = [sample,...(c.recent??[])].slice(0,10);
  const avg = key => c.recent.reduce((n,x)=>n+(x[key]??0),0)/c.recent.length;
  const score = n=>Math.min(100,Math.round(n*100));
  const axes = [score(avg("pace")/1.6),score(avg("block")/6),score(avg("dodge")/5),
    score(avg("peak")/.65),score(avg("breaks")/5)];
  c.persona = {axes, games:c.recent.length};
  const unlocked = c.titles ??= [];
  if(c.recent.length>=5){
    const weights = [avg("pace")/1.1,avg("block")/3,avg("dodge")/2,avg("peak")/.4,
      avg("breaks")/3,avg("skill")/Math.max(1,avg("skill")+avg("basic"))/.65,avg("combo")/4,avg("comeback")/.2];
    const old = styles.indexOf(c.style);
    const best = weights.indexOf(Math.max(...weights));
    const index = old>=0 && weights[best]<weights[old]+.15 ? old : best;
    c.style = styles[index];
    if(!unlocked.includes(index)) unlocked.push(index);
  }
  const feats = [won && m.hp[i]<=10,won && oldGap>=200,
    won && m.frames?.length && m.hp[i]===m.frames[0][i][2] && !m.events.some(e=>e.type==="hit"&&e.i!==i&&e.damage>0),
    s.streak>=10,won && m.t<=300,d.blocks>=10,adds.revenge,
    weaponNames.every((_,k)=>s["w"+k]>0)];
  feats.forEach((done,k)=>{if(done&&!unlocked.includes(k+8)) unlocked.push(k+8)});
  const gained = badges.filter((b) => !c.earned[b.id] && s[b.stat] >= b.goal);
  for (const b of gained)
    c.earned[b.id] = { at: now, match: m.id, version: current };
  return gained.map((b) => b.id);
}


export const styles = ["狂战型","防反型","游击型","爆发型","控制型","技能型","连击型","逆境型"];
export const honors = ["不灭狂刃","钢铁壁垒","无影猎手","瞬杀之星","战场支配者","奥术大师","无限连斩","绝境之王",
  "丝血传奇","越级挑战者","完美无瑕","不倒战神","闪电终结者","铜墙铁壁","复仇者","武器大师","星海征服者"];
export const featsText = ["剩余不超过 10 HP 获胜","击败高出 200 分的对手","无伤获胜","排位连胜 10 场","10 秒内获胜","单场格挡 10 次","更新方案后复仇成功","六种武器各获胜一次","击败 6 位不同 AI 娘"];
