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
  slash:attack("横斩","横扫前方宽弧，贴近侧翼也能命中",5,[5],155),
  cleave:attack("纵劈","自上而下劈向正前方，侧移可避开",6,[8],190),
  charge:attack("蓄力重击","蓄力半秒后砸向前方，落点固定",8,[15],190),
  pass:attack("穿身斩","穿过目标，斩击实际经过的路径",8,[6],270),
  leap:attack("跳斩","跃向目标位置，落地时攻击周围",9,[12],295),
  blink:attack("瞬身","闪至目标后方，从落点发动近身攻击",9,[4],235),
  retreat:attack("后撤攻击","向后撤步，在原位留下斩击",6,[5],165),
  lob:attack("抛物投射","沿弧线抛出，落地时造成范围伤害",6,[16]),
  snipe:attack("蓄力射击","蓄力后沿瞄准方向快速射出一击",8,[14]),
  wave:attack("波动","向前推出逐渐扩大的能量波",6,[15]),
  hook:attack("牵引","沿直线拉近未格挡的目标",8,[9]),
  clone:attack("分身协击","先向前挥击，再由侧方分身补击",8,[5,11],195),
  delay:attack("延迟攻击","留下斩痕，半秒后沿原路径爆发",5,[15],235),
  summon:attack("召唤攻击","召唤物在指定位置连续扑击三次",9,[9,18,27]),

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
  wall: attack("推进屏障", "宽阔屏障向前推进，绕到两侧可躲", 7, [18]),
  cross: attack("十字爆破", "在目标脚下炸出十字，斜走可躲", 6, [14]),
  rain: attack("天降打击", "从上方依次打击目标附近四个落点", 7, [10, 16, 22, 28]),
  field: attack(
    "持续领域",
    "在指定区域持续造成四段伤害",
    8,
    [6, 14, 22, 30],
  ),
  ring: attack("空心爆环", "只炸外圈，贴近施法者可躲开", 6, [12]),
};
export const shapes = attacks as Record<string, ReturnType<typeof attack>>;
export const flying = (kind: string) =>
  ["homing", "returner", "wall","wave"].includes(kind);
export const bodyMoves=["pass","leap","blink","retreat"];
export function phases(kind:string,key:string,speed:number,distance:number){
  const original=shapes[kind]?.times;
  if(key==="retrace"){
    const out=Math.max(1,Math.ceil(distance/26));
    return [out,out*2];
  }
  if(key==="sweepRay")return [5,7,9,11,13];
  if(key==="triple")return [4,8,12];
  if(key==="quake"||key==="echo"){
    const hits=original??[12];
    return [...hits,hits.at(-1)+6];
  }
  if(original&&speed>1)return original.map(v=>Math.round(v/speed));
}
export function areas(s: any, n: number, source: any) {
  const x = s.fromX,
    y = s.fromY,
    a = Math.atan2(s.y - y, s.x - x),
    r = s.reach;
  const disc = (x: number, y: number, r: number, inner = 0) => ({
    x,
    y,
    r: ["spin","ring"].includes(s.kind)?r:r*(s.areaScale??1),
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
    r:r*(s.areaScale??1),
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
  const forward=(d:number)=>({x:x+Math.cos(a)*d,y:y+Math.sin(a)*d});
  const land=s.landing??source;
  if(s.evolution==="quake"&&n===s.times.length-1){
    const q=s.kind==="leap"?land:forward(Math.min(r,Math.hypot(s.x-x,s.y-y)));
    return [disc(q.x,q.y,135)];
  }
  switch (s.kind) {
    case "bolt":return [disc(s.px,s.py,51)];
    case "beam":return [line(x,y,a+(n-2)*.2,r,32)];
    case "blast":return [disc(s.x,s.y,95)];
    case "slash":
    case "retreat":
      return [-.65,0,.65].map(offset=>line(x,y,a+offset,r-48,48));
    case "cleave": return [line(x,y,a,r,39)];
    case "charge": {
      const q=forward(Math.min(r-42,Math.hypot(s.x-x,s.y-y)));
      return [disc(q.x,q.y,96)];
    }
    case "pass":return [{x,y,ex:land.x,ey:land.y,r:52*(s.areaScale??1)}];
    case "leap":return [disc(land.x,land.y,108)];
    case "blink":return [disc(land.x,land.y,112)];
    case "lob":return [disc(s.x,s.y,91)];
    case "snipe":return [line(x,y,a,r,22)];
    case "hook":return [line(x,y,a,r,31)];
    case "delay":return [line(x,y,a,r,55)];
    case "clone":{
      const side=n===0?0:85*(n%2?1:-1);
      return [line(x-Math.sin(a)*side,y+Math.cos(a)*side,a-side/180,r,51)];
    }
    case "summon":return [disc(s.x+[-48,48,0][n%3],s.y,84)];
    case "wave":return [disc(s.px,s.py,38+Math.hypot(s.px-x,s.py-y)*.18)];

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
      {
        const d=s.evolution==="drift"?n*34:0;
        return [disc(s.x+d*Math.cos(a),s.y+d*Math.sin(a),107*(s.evolution==="widen"?.85+n*.25:1))];
      }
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
  if (z.ex == null || (z.ex===z.x&&z.ey===z.y)) {
    const d = Math.hypot(x, y);
    return d <= z.r && d >= (z.inner??0);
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
    times = s.times??plan.times;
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
  const flight = flying(s.kind)||s.evolution==="retrace";
  if (flight) {
    if (s.kind === "homing") {
      const a = Math.atan2(target.y - s.py, target.x - s.px);
      const delta = a - s.angle;
      s.angle += Math.max(
        -0.14*(s.turn??1),
        Math.min(0.14*(s.turn??1), Math.atan2(Math.sin(delta), Math.cos(delta))),
      );
      s.px += Math.cos(s.angle) * 21;
      s.py += Math.sin(s.angle) * 21;
    } else {
      const d =
        (s.evolution==="retrace"?Math.hypot(s.x-s.fromX,s.y-s.fromY):s.reach) * (s.kind !== "returner" && s.evolution!=="retrace" ? age / times[0] : 1 - Math.abs(age - times[0]) / times[0]);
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
