// Self casts never enter the projectile queue. Durations use battle ticks.
export function selfCombat(
  emit: (type: string, i: number, data: any) => void,
  stats: any,
) {
  const bonus = (p, k) => (p.buffs.get(k)?.value ?? 0) / 100;
  const conditions = ["armorEnd", "slow", "root", "silence", "disarm"];
  const ailments = (p, t) =>
    p.dots.size + conditions.filter((k) => p[k] > t).length;
  const strength = (s) =>
    Math.round(
      s.magnitude * ({ swiftCast: 0.8, deepCast: 1.25 }[s.mod?.key] ?? 1),
    );
  function heal(p, i, t, n, recovery = "self") {
    if (p.hp <= 0) return;
    const value = Math.min(1500 - p.hp, Math.round(n * (t >= 1200 ? 0.5 : 1)));
    if (value <= 0) return;
    p.hp += value;
    stats[i].healing += value;
    emit("heal", i, { recovery, value, x: p.x, y: p.y, until: t + 18 });
  }
  function cleanse(p, i, t) {
    stats[i].cleansed += ailments(p, t);
    p.dots.clear();
    for (const k of conditions) p[k] = 0;
    emit("cleanse", i, { until: t + 15 });
  }
  function shield(p, i, t, value, duration = 30) {
    if (p.ward >= value) return;
    p.ward = value;
    p.wardEnd = t + duration;
    emit("shield", i, { until: p.wardEnd });
  }
  function end(p, i, t, kind) {
    const b = p.buffs.get(kind);
    if (!b) return;
    p.buffs.delete(kind);
    emit("buffEnd", i, { kind, j: b.j, start: b.start, until: t });
  }
  function add(p, i, t, kind, j, key, value, time, uses = 0) {
    end(p, i, t, kind);
    const until = t + time;
    p.buffs.set(kind, {
      start: t,
      until,
      j,
      key,
      value,
      uses,
      last: -100,
      stack: 0,
    });
    emit("buff", i, { kind, j, until, value });
  }
  function cast(p, i, s, j, t) {
    const kind = s.delivery,
      key = s.mod?.key,
      n = strength(s);
    if (
      p.buffs.has(kind) ||
      p.hp <= 0 ||
      (kind === "mend" && p.hp >= 1500 && key !== "overflow") ||
      (kind === "barrier" && p.ward > 0) ||
      (kind === "purify" && !ailments(p, t)) ||
      (kind === "sacrifice" && p.hp <= 75) ||
      (kind === "lifeline" && p.lifeUsed) ||
      (kind === "evade" && p.root > t)
    )
      return false;
    emit("cast", i, {
      kind,
      j,
      x: p.x,
      y: p.y,
      fromX: p.x,
      fromY: p.y,
      castTick: t,
      release: t,
      end: t + 15,
      damage: 0,
      reach: 0,
      effect: s.effect,
      evolution: key,
    });
    const apply = (value, time = 90, uses = 0) =>
      add(p, i, t, kind, j, key, value, time, uses);
    const haste = (value, duration) =>
      add(p, i, t, "movement", j, key, value, duration);
    switch (kind) {
      case "mend": {
        if (key === "renew") {
          apply(Math.round(n * 0.3), 61);
          break;
        }
        const value = Math.round(
          n *
            (key === "overflow"
              ? 0.85
              : key === "rescue"
                ? p.hp < 450
                  ? 1.4
                  : 0.8
                : 1),
        );
        const excess = p.hp + Math.round(value * (t >= 1200 ? 0.5 : 1)) - 1500;
        heal(p, i, t, value);
        if (key === "overflow" && excess > 0) shield(p, i, t, excess, 45);
        break;
      }
      case "purify": {
        const count = ailments(p, t);
        cleanse(p, i, t);
        heal(p, i, t, n);
        if (key === "wash") apply(0, 31);
        if (key === "relieve") heal(p, i, t, 12 * count);
        if (key === "liberty") haste(20, 60);
        break;
      }
      case "barrier": {
        const time = key === "lasting" ? 150 : key === "thick" ? 45 : 90;
        const value = Math.round(
          n * ({ lasting: 0.85, thick: 1.35, escape: 0.9 }[key] ?? 1),
        );
        shield(p, i, t, value, time);
        apply(value, time);
        break;
      }
      case "evade":
        break;
      case "sanctuary":
      case "stealth":
        apply(0, n);
        break;
      case "lifeline":
        apply(
          Math.round(
            n * (key === "longLife" ? 0.8 : key === "deepLife" ? 1.5 : 1),
          ),
          key === "longLife" ? 150 : key === "deepLife" ? 45 : 90,
        );
        break;
      case "sacrifice":
        p.hp -= 75;
        apply(n);
        break;
      case "imbue":
        apply(
          n *
            (key === "singleRune"
              ? 2
              : key === "manyRunes"
                ? 0.75
                : key === "leechRune"
                  ? 0.5
                  : 1),
          150,
          key === "singleRune" ? 1 : key === "manyRunes" ? 5 : 3,
        );
        break;
      case "store":
        apply(n, 150);
        break;
      default: {
        if (key === "freeRun") {
          if (p.slow > t) {
            stats[i].cleansed++;
            emit("releaseSlow", i, {});
          }
          if (p.root > t) {
            stats[i].cleansed++;
            emit("releaseRoot", i, {});
          }
          p.slow = p.root = 0;
        }
        const scale =
          {
            brace: 1.5,
            endure: 0.75,
            parry: 2,
            chargedHit: 2,
            morale: 0.75,
            flurry: 2,
            rapid: 1.5,
            stride: 0.75,
            burstRun: 1.5,
            jog: 0.75,
            freeRun: 0.8,
          }[key] ?? 1;
        const time = ["brace", "flurry", "burstRun"].includes(key)
          ? 45
          : ["endure", "morale", "rapid", "jog"].includes(key)
            ? 150
            : 90;
        apply(n * scale, time, key === "rapid" ? 3 : 0);
      }
    }
    if (key === "safeCast") shield(p, i, t, 20);
    if (s.effect === "comfort") heal(p, i, t, 15);
    if (s.effect === "veil") shield(p, i, t, 15);
    if (s.effect === "ease" && p.slow > t) {
      p.slow = 0;
      stats[i].cleansed++;
      emit("releaseSlow", i, {});
    }
    if (s.effect === "quickStep" && bonus(p, "movement") < 0.1) haste(10, 30);
    return true;
  }
  function tick(p, i, t) {
    for (const [kind, b] of p.buffs) {
      if (t >= b.until) {
        end(p, i, t, kind);
        continue;
      }
      const age = t - b.start;
      if (b.key === "renew" && age % 15 === 0) heal(p, i, t, b.value, "regen");
      if (b.key === "wash" && age === 30) cleanse(p, i, t);
    }
  }
  function broken(p, i, t) {
    const b = p.buffs.get("barrier");
    if (b?.key === "escape") add(p, i, t, "movement", b.j, "escape", 20, 60);
    end(p, i, t, "barrier");
  }
  function save(p, i, t) {
    const b = p.buffs.get("lifeline");
    if (p.hp > 0 || !b || p.lifeUsed) return;
    p.lifeUsed = true;
    p.hp = 1;
    heal(p, i, t, b.value);
    if (b.key === "safeLife") shield(p, i, t, 30);
    end(p, i, t, "lifeline");
  }
  function attack(p, i, t, j, s) {
    if (p.buffs.has("stealth")) s.damage *= 1.5;
    end(p, i, t, "stealth");
    if (j !== 3) return false;
    const rune = p.buffs.get("imbue");
    s.damage *= 1 + bonus(p, "imbue");
    for (const k of ["imbue", "frenzy"]) {
      const b = p.buffs.get(k);
      if (b?.uses && !--b.uses) end(p, i, t, k);
    }
    return rune?.key === "leechRune";
  }
  function direct(p, o, i, t, damage) {
    if (o.buffs.has("sanctuary")) return 0;
    const rally = p.buffs.get("rally"),
      store = p.buffs.get("store");
    let gain = bonus(p, "sacrifice") + bonus(p, "morph");
    if (rally?.key === "streak") {
      rally.stack = t - rally.last > 30 ? 0 : Math.min(3, rally.stack + 1);
      rally.last = t;
      gain += bonus(p, "rally") * (0.5 + 0.5 * rally.stack);
    } else gain += bonus(p, "rally");
    if (rally?.key === "chargedHit") end(p, i, t, "rally");
    if (store && t >= store.start + 30) {
      gain += bonus(p, "store");
      end(p, i, t, "store");
    }
    const reduction = bonus(o, "fortify");
    if (o.buffs.get("fortify")?.key === "parry") end(o, 1 - i, t, "fortify");
    return Math.round(damage * (1 + gain) * (1 - reduction));
  }
  function after(p, o, s, t, damage) {
    const i = s.i;
    if (s.leech) heal(p, i, t, 8, "drain");
    save(o, 1 - i, t);
    const reflected = Math.min(
      45,
      p.hp,
      Math.round(damage * bonus(o, "mirror")),
    );
    if (reflected > 0 && !p.buffs.has("sanctuary")) {
      p.hp -= reflected;
      emit("tick", 1 - i, {
        damage: reflected,
        x: p.x,
        y: p.y,
        j: o.buffs.get("mirror").j,
        kind: "mirror",
      });
      save(p, i, t);
      return reflected;
    }
    return 0;
  }
  const speed = (p) =>
    1 +
    bonus(p, "movement") +
    bonus(p, "sprint") +
    bonus(p, "morph") +
    (p.buffs.get("frenzy")?.key === "stride" ? 0.15 : 0);
  const rate = (p) =>
    1 + bonus(p, "frenzy") + bonus(p, "berserk") * (p.hp < 450 ? 2 : 1);
  return {
    speed,
    rate,
    bonus,
    ailments,
    strength,
    cast,
    tick,
    attack,
    direct,
    after,
    broken,
    save,
  };
}
