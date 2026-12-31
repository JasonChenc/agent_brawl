// Timing in simulation ticks. Each phase has a separate hit test.
function attack(
  name: string,
  description: string,
  cost: number,
  times: number[],
  reach?: number,
) {
  return { name, description, cost, times, reach };
}
export const attacks = {
  combo: attack(
    "近身三连斩",
    "朝出手方向连续砍三次，绕到背后可躲",
    7,
    [4, 9, 14],
    150,
  ),
  spin: attack("移动旋风", "围着自己转三圈，边走边打", 8, [5, 12, 19], 140),
  thrust: attack("直线穿刺", "快速刺向前方，侧移可躲开", 5, [4], 185),
  burst: attack("三连射", "每发重新瞄准，连续射击三次", 7, [6, 13, 20]),
  homing: attack("追踪弹", "自动转向追击，飞行时间有限", 9, [24]),
  returner: attack(
    "回旋飞刃",
    "沿直线飞出再折返，来回各能打中一次",
    8,
    [12, 24],
  ),
  sweep: attack("横扫激光", "从左向右扫过五个角度", 8, [6, 10, 14, 18, 22]),
  wall: attack("推进火墙", "宽大的火墙向前推进，绕到两侧可躲", 7, [18]),
  cross: attack("十字爆破", "在目标脚下炸出十字，斜走可躲", 6, [14]),
  rain: attack("落石轰炸", "朝目标周围依次砸下四块巨石", 7, [10, 16, 22, 28]),
  field: attack(
    "持续火海",
    "点燃一片地面，站在里面会持续掉血",
    8,
    [6, 14, 22, 30],
  ),
  ring: attack("空心爆环", "只炸外圈，贴近施法者可躲开", 6, [12]),
};
export const shapes = attacks as Record<string, ReturnType<typeof attack>>;
export const flying = (kind: string) =>
  ["homing", "returner", "wall"].includes(kind);
export function areas(s: any, n: number, source: any) {
  const x = s.fromX,
    y = s.fromY,
    a = Math.atan2(s.y - y, s.x - x),
    r = s.reach;
  const disc = (x: number, y: number, r: number, inner = 0) => ({
    x,
    y,
    r,
    inner,
  });
  const line = (
    x: number,
    y: number,
    a: number,
    length: number,
    r: number,
  ) => ({
    x,
    y,
    r,
    ex: x + Math.cos(a) * length,
    ey: y + Math.sin(a) * length,
  });
  const bar = (
    x: number,
    y: number,
    angle: number,
    size: number,
    width: number,
  ) =>
    line(
      x - size * Math.cos(angle),
      y - size * Math.sin(angle),
      angle,
      2 * size,
      width,
    );
  switch (s.kind) {
    case "combo":
      if(s.shadows?.length){
        const point=s.shadows[n%s.shadows.length];
        return [disc(point.x,point.y,102)];
      }
      return [line(source.x, source.y, a + (n - 1) * 0.26, r - 57, 69)];
    case "spin":
      return [disc(source.x, source.y, r)];
    case "thrust":
      return [line(x, y, a, r, 26)];
    case "burst":
      return [disc(s.aimX ?? s.x, s.aimY ?? s.y, 62)];
    case "sweep":
      return [line(x, y, a + (n - 2) * 0.22, r, 40)];
    case "cross":
      return [bar(s.x, s.y, 0, 166, 34), bar(s.x, s.y, Math.PI / 2, 166, 34)];
    case "rain":
      return [disc(s.x + [0, -54, 54, 0][n], s.y + [-30, 30, 30, 0][n], 98)];
    case "field":
      return [disc(s.x, s.y, 107)];
    case "ring":
      return [disc(x, y, r, Math.round(r * 0.38))];
    case "wall":
      return [bar(s.px, s.py, a + Math.PI / 2, 114, 31)];
    default:
      return [disc(s.px, s.py, 40)];
  }
}
export function inside(z: any, p: any) {
  const x = p.x - z.x,
    y = p.y - z.y;
  if (z.ex == null) {
    const d = Math.hypot(x, y);
    return d <= z.r && d >= z.inner;
  }
  const u = z.ex - z.x,
    v = z.ey - z.y,
    k = Math.max(0, Math.min(1, (x * u + y * v) / (u * u + v * v)));
  return Math.hypot(x - k * u, y - k * v) <= z.r;
}
export function updateAttack(
  s: any,
  t: number,
  source: any,
  target: any,
  emit: any,
) {
  const age = t - s.start,
    plan = shapes[s.kind],
    times = plan.times;
  if (!age) return false;
  const n = times.findIndex((v) => v >= age);
  if (n < 0) return false;
  if (s.kind === "burst" && age === times[n] - 5) {
    const dx = target.x - s.fromX,
      dy = target.y - s.fromY,
      k = Math.min(1, s.reach / (Math.hypot(dx, dy) || 1));
    s.aimX = s.fromX + dx * k;
    s.aimY = s.fromY + dy * k;
    emit("bullet", s.i, {
      j: s.j,
      x: s.aimX,
      y: s.aimY,
      fromX: s.fromX,
      fromY: s.fromY,
    });
  }
  const flight = flying(s.kind);
  if (flight) {
    if (s.kind === "homing") {
      const a = Math.atan2(target.y - s.py, target.x - s.px);
      const delta = a - s.angle;
      s.angle += Math.max(
        -0.14,
        Math.min(0.14, Math.atan2(Math.sin(delta), Math.cos(delta))),
      );
      s.px += Math.cos(s.angle) * 21;
      s.py += Math.sin(s.angle) * 21;
    } else {
      const d =
        s.reach * (s.kind === "wall" ? age / 18 : 1 - Math.abs(age - 12) / 12);
      s.px = s.fromX + d * Math.cos(s.angle);
      s.py = s.fromY + d * Math.sin(s.angle);
    }
  }
  const zones = areas(s, n, source);
  if (flight || age === times[n])
    emit("shape", s.i, { kind: s.kind, j: s.j, zones, flight });
  if (
    (!flight && age !== times[n]) ||
    s.lastHit === n ||
    !zones.some((z) => inside(z, target))
  )
    return false;
  s.lastHit = n;
  if (flight && n === times.length - 1) s.end = t;
  return true;
}
