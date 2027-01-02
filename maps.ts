const layouts = [
  {
    name: "月隐松庭",
    style: "标准场",
    width: 960,
    height: 400,
    gap: 660,
    zoom: 1,
  },
  {
    name: "极光冰港",
    style: "开阔长场",
    width: 1480,
    height: 560,
    gap: 1120,
    zoom: 0.67,
  },
  {
    name: "熔火铸城",
    style: "近身小场",
    width: 660,
    height: 300,
    gap: 310,
    zoom: 1.28,
  },
];
// Append only: persisted replays reference this index.
export const arenas = [
  ...layouts,
  { ...layouts[0], name: "风车花海" },
  { ...layouts[1], name: "晴帆灯塔" },
  { ...layouts[2], name: "流灯夜市" },
  { ...layouts[0], name: "深蓝鲸庭" },
  { ...layouts[1], name: "星环前哨" },
  { ...layouts[2], name: "赤砂断谷" },
  { ...layouts[0], name: "樱雨神社" },
  { ...layouts[0], name: "云顶仙宫" },
  { ...layouts[1], name: "雷暴荒原" },
  { ...layouts[1], name: "机械空港" },
  { ...layouts[2], name: "竹林剑冢" },
  { ...layouts[2], name: "幽冥鬼市" },
];
// Rendering only. Reserve room above the rear edge for the HUD and a standing
// fighter, and below the front edge for shadows. Keep simulation units intact.
export function arenaProjection(map = 0) {
  const { height, zoom } = arenas[map];
  const rear = Math.max(246, 126 + 119 * zoom);
  const front = 478;
  const depth = (front - rear) / (height * zoom);
  const origin = 342 + (rear - 342) / zoom - (260 - height / 2) * depth;
  return { depth, y: (value: number) => origin + value * depth };
}

export function bounds(t: number, map = 0) {
  const { width, height } = arenas[map];
  const f = Math.min(1, Math.max(0, (t - 1350) / 450));
  return {
    left: 540 - width / 2 + (width / 2 - 140) * f,
    top: 260 - height / 2 + (height / 2 - 100) * f,
  };
}

// Only archived V16/V17 replays contain solid scenery.
export function replayObstacles(map: number, version: number) {
  if (version !== 16 && version !== 17) return [];
  const rock = (x: number, y: number, r: number, hp = -1) => ({
    x,
    y,
    r,
    hp,
    max: hp,
  });
  return (
    map === 1
      ? [
          rock(250, 260, 52),
          rock(830, 260, 52),
          rock(540, 95, 40),
          rock(540, 425, 40),
        ]
      : map === 2
        ? [rock(540, 260, 38, 135), rock(330, 175, 32), rock(750, 345, 32)]
        : []
  ).map((v, id) => ({ ...v, id }));
}
type Cover = ReturnType<typeof replayObstacles>[number];
type Point = { x: number; y: number };
// Earliest segment/circle contact.
export function intercept(walls: Cover[], a: Point, b: Point, extra = 0) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    d = dx * dx + dy * dy;
  if (!d) return;
  let first: { wall: Cover; x: number; y: number; k: number } | undefined;
  for (const wall of walls) {
    if (wall.hp === 0) continue;
    const x = a.x - wall.x,
      y = a.y - wall.y,
      r = wall.r + extra;
    const dot = x * dx + y * dy,
      disc = dot * dot - d * (x * x + y * y - r * r);
    if (dot >= 0 || disc <= 0) continue;
    const k = Math.max(0, (-dot - Math.sqrt(disc)) / d);
    if (k <= 1 && (!first || k < first.k))
      first = { wall, k, x: a.x + k * dx, y: a.y + k * dy };
  }
  return first;
}
