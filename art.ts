import { tr } from "./i18n";
import { rankArt } from "./rankArt";
import { arenas, replayObstacles, intercept } from "./maps";
import { battleAudio, silence } from "./sound";
import { shapes, areas, flying } from "./attacks";
import Phaser from "phaser";
import { colors, sides, bounds } from "./engine";
import { sheet, sprite, aura, tips } from "./pixel";
export { sprite };
import { companion } from "./companion";
import { livingScene } from "./atmosphere";
import { ground } from "./grounds";
export function mount(el: HTMLElement, m: any, control: any, onTick: any) {
  const walls = replayObstacles(m.map ?? 0, m.version);
  const audio = battleAudio(m);
  const groundId = m.map ?? 0,
    scene = m.season == null ? null : livingScene(groundId,m.season,m.seed),
    bg = scene ? null : ground(groundId),
    calm = matchMedia("(prefers-reduced-motion: reduce)").matches,
    zoom = arenas[groundId].zoom;
  const worldX = (x: number) => 540 + (x - 540) / zoom,
    worldY = (y: number) => 342 + (y - 342) / zoom;
  const sprites = m.input.map((f) => [0, 1, 2, 3, 4].map((i) => sprite(f, i)));
  const arms = m.input.map((f) =>
    [0, 2, 5].includes(f.weapon)
      ? {
          weapon: sprite(f, 0, "weapon"),
          body: [3, 4].map((p) => sprite(f, p, "body")),
        }
      : null,
  );
  let time = 0,
    last = -1,
    stop = 0;
  const { c: ctx, rect: r } = sheet(1080, 520),
    c = ctx;
  const X = (x) => x,
    Y = (y) => 155 + y * 0.72;
  // Cache pixel silhouettes once. All offsets are in simulation time, including seeks.
  const spectrum = [
    "#36ffae",
    "#448aff",
    "#bf63ff",
    "#bcff52",
    "#36ffae",
    "#16eaff",
    "#448aff",
    "#9155ff",
    "#ff43ca",
  ];
  const echoes = new WeakMap<HTMLCanvasElement, HTMLCanvasElement[]>();
  function echo(src: HTMLCanvasElement, k: number) {
    if (!echoes.has(src)) echoes.set(src, []);
    const bank = echoes.get(src)!;
    if (!bank[k]) {
      const { c: ink } = sheet(src.width, src.height);
      ink.drawImage(src, 0, 0);
      ink.globalCompositeOperation = "source-atop";
      ink.globalAlpha = 0.79;
      ink.fillStyle = spectrum[k];
      ink.fillRect(0, 0, src.width, src.height);
      bank[k] = ink.canvas;
    }
    return bank[k];
  }
  function ring(x, y, radius, col, width = 3) {
    c.strokeStyle = col;
    c.lineWidth = width;
    c.beginPath();
    c.ellipse(x, y, radius, radius * 0.57, 0, 0, Math.PI * 2);
    c.stroke();
  }
  function label(str, x, y, col, size = 20) {
    str = tr(str);
    c.font =
      "800 " +
      size +
      'px "Segoe UI","PingFang SC","Microsoft YaHei",sans-serif';
    if (y > 0) y = Math.max(worldY(138), y);
    c.textAlign = "center";
    c.lineWidth = 5;
    c.strokeStyle = "#130f25";
    c.strokeText(str, x, y);
    c.fillStyle = col;
    c.fillText(str, x, y);
  }
  function draw(dt: number) {
    const seeking = control.seek != null;
    if (seeking) {
      silence();
      time = control.seek;
      control.seek = null;
      stop = 0;
      last = -1;
    }
    if (!control.pause && stop <= 0)
      time +=
        Math.min(dt, 50) * 0.03 * control.speed * (time > m.t - 11 ? 0.38 : 1);
    stop -= dt;
    time = Math.min(time, m.t);
    const t = Math.floor(time),
      frame = m.frames[t],
      next = m.frames[Math.min(m.frames.length - 1, t + 1)];
    const fx = m.events.filter(
      (e) =>
        time - e.t < (e.kind === "mine" ? 70 : e.type === "mark" ? 60 : 32) &&
        time >= e.t,
    );
    const hit = fx.find((e) => e.type === "hit" && time - e.t < 3);
    if (t !== last) {
      if (seeking) audio([], -1, -1);
      else if (!control.pause) audio(fx, last, t);
      if (!seeking && hit && hit.t > last)
        stop = hit.crit ? 80 : hit.j === 3 ? 35 : 65;
      onTick(t);
      last = t;
    }
    c.save();
    c.imageSmoothingEnabled = false;
    if (hit && !control.pause) {
      const force =
        (hit.crit ? 6 : hit.j === 3 ? 1 : 3) * (1 - (time - hit.t) / 3);
      c.translate(
        Math.round(force * Math.cos(time * 5)),
        Math.round(force * Math.sin(time * 6)),
      );
    }
    c.drawImage(scene ? scene(time) : bg, 0, 0, 1080, 520);
    m.pets?.forEach((id,i)=>{
      if(id<0)return;
      c.save();
      c.translate(i?1022:58,161);
      c.scale(i?-1:1,1);
      c.drawImage(companion(id,calm?0:time),-30,-30,60,60);
      c.restore();
    });
    if (!scene && !calm) for (let z = 0; z < 38; z++) {
      const u = (z * 143 + time * 0.61 + Math.sin(time * 0.05 + z) * 14) % 1080,
        v = (z * 71 + time * 0.86) % 510;
      if (groundId === 1) r("#c6fbffbf", u, v, 2, 3);
      else if (groundId === 2) r("#ffae46bf", u, 510 - v, 2, 5);
      else if (groundId === 3) r("#fff89cca", u, v + 9 * Math.sin(z + time * .12), 5, 2);
      else if (groundId === 4) {
        const y = 153 + (z * 131 % 282);
        r("#d6ffff94", u, y, 5 + 5 * Math.cos(z + time * .13), 2);
      } else if (groundId === 5) r("#ffd673cc", u, 510 - v, 3, 3);
      else if (groundId === 6) {
        r("#adfaff99", u, 510 - v, 4, 2);
        r("#adfaff77", u - 2, 512 - v, 2, 3);
        r("#adfaff77", u + 4, 512 - v, 2, 3);
        r("#adfaff66", u, 515 - v, 4, 2);
      } else if (groundId === 7) {
        if (z < 12) r("#e5ddff", (u + time * 3) % 1080, z * 15, 9, 2);
      } else if (groundId === 8) r("#ffe09e77", (u + time * 3) % 1080, 180 + z * 8, 13, 2);
      else r("#ffadc4aa", u, v, 4 + 2 * Math.cos(z + time * 0.08), 3);
    }
    c.translate(540, 342);
    c.scale(zoom, zoom);
    c.translate(-540, -342);
    if (m.version === 1) c.scale(1.2, 1);
    if (t > 1350) {
      const { left, top } = bounds(t, groundId);
      r("#ff245933", worldX(0), worldY(187), 1080 / zoom, Y(top) - worldY(187));
      r("#ff245933", worldX(0), Y(520 - top), 1080 / zoom, 520 / zoom);
      r("#ff245955", worldX(0), worldY(187), left - worldX(0), 520 / zoom);
      r("#ff245955", 1080 - left, worldY(187), left - worldX(0), 520 / zoom);
    }
    const layers: { depth: number; paint: () => void }[] = [];
    const markers: (() => void)[] = [];
    for (const w of walls) {
      const last = m.events.findLast(
        (e) =>
          e.t <= t &&
          e.wall === w.id &&
          (e.type === "cover" || e.type === "retire"),
      );
      const hp = last?.hp ?? w.max;
      const age = last ? time - last.t : 100;
      w.hp = hp;
      const ice = groundId === 1;
      layers.push({
        depth: Y(w.y),
        paint: () => {
          c.save();
          c.translate(w.x, Y(w.y));
          c.scale(w.r / 40, w.r / 40);
          if (hp) {
            c.fillStyle = "#08081699";
            c.beginPath();
            c.ellipse(0, 3, 47, 28, 0, 0, 7);
            c.fill();
            ring(0, 0, 40, hp > 0 ? "#ffcd79" : "#9ed3ef", 2);
            if (hp > 0) {
              r("#281928", -35, -56, 70, 66);
              r("#ad5831", -31, -52, 62, 58);
              for (let k = -27; k < 30; k += 12) r("#793c2c", k, -51, 3, 56);
              for (let k = -28; k < 28; k += 4) {
                r("#452123", k, k - 23, 7, 9);
                r("#f5a855", k, k - 26, 6, 6);
                r("#ec9245", k, -k - 26, 6, 6);
              }
              for (const h of [-55, -4]) {
                r("#453442", -34, h, 68, 10);
                r("#eeb16a", -33, h, 66, 2);
                for (const xx of [-30, 24]) r("#fcd590", xx, h + 3, 5, 4);
              }
              r("#18172a", -38, -73, 76, 10);
              r("#ffba45", -36, -71, (72 * hp) / w.max, 6);
            } else if (ice) {
              for (const [cx, h, width] of [
                [-21, 58, 16],
                [18, 73, 20],
                [0, 98, 21],
              ]) {
                for (let k = 0; k < h; k += 3) {
                  const span = Math.ceil(width * Math.min(1, k / 34)),
                    x = cx + Math.floor(cx * (1 - k / h) * 0.35);
                  r("#103654", x - span, -h + k, span * 2, 4);
                  r("#3385aa", x - span + 2, -h + k, span, 3);
                  r("#a4f6ff", x - span + 2, -h + k, 3, 3);
                  r("#62d6e5", x + 2, -h + k, span * 0.45, 3);
                }
              }
            } else {
              for (let j = 0; j < 4; j++) {
                const width = j === 3 || !j ? 36 : 29;
                r("#17162d", -width, -81 + j * 21, width * 2, 22);
                r("#65566b", -width + 3, -79 + j * 21, width * 2 - 6, 16);
                r("#39304a", 5, -79 + j * 21, width - 9, 16);
                r("#c99b87", -width + 3, -79 + j * 21, width * 2 - 6, 3);
              }
              r("#ff7846", -5, -57, 10, 34);
              r("#ffe29a", -2, -55, 4, 29);
            }
          }
          if (age < 12 && last.type === "cover") {
            c.globalAlpha = 1 - age / 12;
            for (let k = 0; k < 15; k++)
              r(
                k % 2 ? "#fffbd4" : ice ? "#6bf2ff" : "#ff9032",
                Math.cos(k * 2.4) * age * 6,
                -27 + Math.sin(k * 2.4) * age * 6,
                6,
                6,
              );
            label(
              hp === 0 ? "击碎" : hp < 0 ? "阻挡" : "−" + last.damage,
              0,
              -85 - age * 2,
              "#ffeda6",
              22,
            );
          }
          c.restore();
        },
      });
    }
    // Only an actual dodge or dash can leave a silhouette, even on replay seeks.
    frame.forEach(([px, py, hp], i) => {
      const move = fx.findLast(
        (e) =>
          e.i === i &&
          time - e.t < 8 &&
          (e.type === "dodge" || (e.type === "cast" && e.kind === "dash")),
      );
      if (!move || !hp) return;
      const dx = (move.fromX ?? move.x) - px;
      const dy = Y(move.fromY ?? move.y) - Y(py);
      const distance = Math.hypot(dx, dy);
      if (distance < 24) return;
      const dodge = move.type === "dodge";
      const count = dodge ? 6 : distance > 110 ? 3 : 2;
      const span = dodge
        ? Math.min(174, distance * 2.25)
        : Math.min(135, distance);
      const fade = Math.min(1, (8 - time + move.t) / 5);
      const dir = frame[1 - i][0] > px ? 1 : -1;
      for (let k = count; k > 0; k--) {
        const offset = (k * span) / (count * distance);
        const trailX = px + dx * offset,
          trailY = py + (dy * offset) / 0.72;
        if (intercept(walls, { x: px, y: py }, { x: trailX, y: trailY }, 16))
          continue;
        layers.push({
          depth: Y(trailY),
          paint: () => {
            c.save();
            c.translate(
              Math.round(px + dx * offset),
              Math.round(Y(py) + dy * offset),
            );
            c.scale(dir, 1);
            c.globalAlpha =
              fade * (dodge ? 0.65 * (1 - (k - 1) / 8) : 0.54 - k * 0.12);
            c.drawImage(
              echo(sprites[i][4], dodge ? k + 2 : k - 1),
              -48,
              -85,
              96,
              96,
            );
            c.restore();
          },
        });
      }
    });
    frame.forEach(([px, py, hp], i) => {
      const frame0 = m.frames[Math.max(0, t - 3)][i];
      const moving = frame0[0] !== px || frame0[1] !== py;
      const movingFrame =
        m.frames[Math.min(m.frames.length - 1, t + 3 - (t % 3))][i];
      const smooth =
        Math.hypot(movingFrame[0] - px, movingFrame[1] - py) < 34 &&
        movingFrame[2] === hp;
      const mix = smooth ? (time % 3) / 3 : time - t;
      const target = smooth ? movingFrame : next[i];
      const foot = {
        x: px + (target[0] - px) * mix,
        y: py + (target[1] - py) * mix,
      };
      // Interpolation must not cut a chord through a solid corner.
      for (const w of walls)
        if (w.hp) {
          const dx = foot.x - w.x,
            dy = foot.y - w.y,
            d = Math.hypot(dx, dy);
          if (d > 0 && d < w.r + 32) {
            foot.x = w.x + (dx * (w.r + 32)) / d;
            foot.y = w.y + (dy * (w.r + 32)) / d;
          }
        }
      const x = X(foot.x),
        y = Y(foot.y);
      layers.push({
        depth: y,
        paint: () => {
          const col = sides[i],
            dir = frame[1 - i][0] > px ? 1 : -1;
          c.save();
          c.fillStyle = "#09091cb0";
          c.beginPath();
          c.ellipse(x, y, 32, 9, 0, 0, 7);
          c.fill();
          c.translate(Math.round(x), Math.round(y));
          c.scale(dir, 1);
          const action = fx.findLast(
            (e) =>
              e.type === "cast" &&
              e.i === i &&
              time - e.t <
                (e.j === 3 || e.contact ? e.end - e.t + (arms[i] ? 4 : 0) : 9),
          );
          const a = action ? time - action.t : 10;
          const status = fx.filter((e) => e.i !== i && e.until > time);
          const stunned = status.some((e) => e.type === "stun");
          const frozen = stunned || status.some((e) => e.type === "stagger");
          const weapon = m.input[i].weapon,
            melee = [0, 2, 5].includes(weapon);
          const swing =
            (action?.j === 3 || action?.contact) &&
            melee &&
            hp &&
            !frozen &&
            !frame[i][6];
          const duration = swing ? action.end - action.t : 1;
          const phase = swing ? a / duration : 0;
          const release = swing ? Math.max(0, (a - duration) / 4) : 0;
          const strike = swing
            ? Math.min(1, Math.max(0, (phase - 0.34) / 0.66))
            : 0;
          const thrust = Math.sin(strike * Math.PI * 0.5) * (1 - release);
          const aim = swing
            ? Math.atan2(
                (action.y - action.fromY) * 0.72,
                (action.x - action.fromX) * dir,
              )
            : 0;
          if (swing) {
            const lean =
              (weapon === 5 ? 24 : weapon === 2 ? 17 : 14) * thrust -
              4 * (1 - strike);
            c.translate(Math.cos(aim) * lean, Math.sin(aim) * lean);
          } else if (action?.j === 3) {
            const q = Math.min(1, a / (action.end - action.t));
            const step = Math.sin(Math.PI * q) ** 2;
            const dx = action.x - action.fromX,
              dy = (action.y - action.fromY) * 0.72;
            const distance = Math.hypot(dx, dy) || 1;
            const lunge = melee
              ? Math.min(18, Math.max(0, (distance - 86) * 0.38))
              : -5;
            c.translate(
              ((dir * dx) / distance) * step * lunge,
              (dy / distance) * step * lunge,
            );
          }
          const hurt = fx.findLast(
            (e) =>
              e.type === "hit" && !e.blocked && e.i !== i && time - e.t < 6,
          );
          if (!hp) c.rotate(-1.45);
          else if (frozen) {
            c.translate(-5, stunned ? 4 : 0);
            c.rotate(stunned ? 0.15 * Math.sin(time * 0.94) : -0.24);
            if (hurt && time - hurt.t < 2) c.filter = "brightness(2.6)";
          } else if (hurt) {
            const recoil = (6 - (time - hurt.t)) / 6;
            c.translate(-10 * recoil, 0);
            c.rotate(-0.18 * recoil);
            if (recoil > 0.72) c.filter = "brightness(2.4)";
          }
          const pose = frozen
            ? 0
            : action
              ? a < (action.j === 3 ? (action.end - action.t) * 0.24 : 2)
                ? 3
                : a < (action.j === 3 ? action.end - action.t : 6)
                  ? 4
                  : 0
              : moving
                ? [1, 0, 2, 0][Math.floor(time / 2) % 4]
                : 0;
          if (pose === 4 && melee && !action.contact && action.j !== 3) {
            c.save();
            c.translate(12, -30);
            c.strokeStyle = colors[m.input[i].color];
            c.lineWidth = 3;
            c.shadowColor = c.strokeStyle;
            c.shadowBlur = 8;
            c.beginPath();
            c.arc(0, 0, 42, -1.25 + (a - 2) * 0.33, 0.44 + (a - 2) * 0.17);
            c.stroke();
            c.restore();
          }
          const hue = colors[m.input[i].color];
          const body = swing
            ? arms[i].body[phase < 0.45 ? 0 : 1]
            : sprites[i][pose];
          if (hp && m.outfits?.[i] >= 0) {
            c.save();
            c.translate(0, -42);
            c.scale(0.86, 1);
            rankArt(c, m.outfits[i], time / 30);
            c.restore();
          }
          c.drawImage(
            body,
            -48,
            -85 + (moving ? 0 : Math.round(Math.sin(time * 0.25) * 1.5)),
            96,
            96,
          );
          if (!swing && hp) {
            const tip = tips.get(body)!;
            c.save();
            c.translate(-48 + (tip.x * 4) / 3, -85 + (tip.y * 4) / 3);
            aura(c, hue, time, pose === 4);
            c.restore();
          }
          if (swing) {
            const axe = weapon === 2,
              knife = weapon === 5;
            const tint =
              colors[m.input[i].skills[action.j]?.tint ?? m.input[i].color];
            const ease = (v: number) => v * v * (3 - 2 * v);
            const angle = (v: number) =>
              action.contact
                ? -{
                    bolt: 0.94,
                    blast: 1.85,
                    beam: 0.08,
                    fan: 2.42,
                    pulse: 6.28,
                    dash: 1.24,
                  }[action.kind] *
                  (1 - ease(v))
                : knife
                  ? -0.38 * (1 - v)
                  : -(axe ? 1.58 : 1.19) * (1 - ease(v));
            const tilt =
              angle(strike) +
              (knife ? 0 : axe ? 0.59 : 0.83) * Math.sin(release * Math.PI) -
              ease(Math.max(0, release * 2 - 1)) * 1.2;
            const reach = knife ? 40 : axe ? 57 : 58;
            c.save();
            c.translate(14, -29);
            c.rotate(aim);
            const extension =
              (knife ? 15 : 11) * thrust + (axe ? 5 : 0) * (1 - strike);
            const lift = -(axe ? 9 : 4) * (1 - strike);
            for (let k = 0; k <= 6; k++) {
              const px = (extension * k) / 6,
                py = (lift * k) / 6;
              r("#100f24", px - 5, py - 5, 10, 11);
              r("#3d355b", px - 4, py - 3, 8, 7);
              r(tint, px - 4, py - 3, 7, 2);
            }
            c.translate(extension, lift);
            const size = axe ? 134 : knife ? 128 : 118;
            if (strike > 0) {
              c.save();
              c.globalAlpha = (1 - release) * 0.9;
              if (knife) {
                for (const side of [-1, 1]) {
                  const y = side * 7;
                  for (let k = 0; k < 13; k++) {
                    c.globalAlpha = (1 - release) * (1 - k / 13);
                    r(tint, reach - 3 * k - 2, y, 4, 3);
                    r("#fffaff", reach - 3 * k, y, 3, 1);
                  }
                }
              } else {
                // Trace the path of the blade edge with short, tapered pixel bands.
                for (let k = 0; k < 38; k++) {
                  const u = k / 38,
                    trail =
                      angle(Math.max(0, strike - u * 0.76)) +
                      tilt -
                      angle(strike);
                  const radius = reach - 9 * u;
                  const width = (axe ? 23 : 16) * (1 - u);
                  c.save();
                  c.rotate(trail);
                  c.globalAlpha = (1 - u) * (1 - release) * 0.7;
                  r(tint, radius - width, -2, width + 2, 4);
                  r(axe ? "#ffb459" : "#dcffff", radius - 2, -2, 3, 4);
                  if (k % 6 === 0) r(tint, radius + 5 + (k % 7), 0, 3, 2);
                  c.restore();
                }
              }
              c.restore();
            }
            c.rotate(tilt + Math.PI / 2);
            c.shadowColor = tint;
            c.shadowBlur = thrust * 5;
            c.drawImage(arms[i].weapon, -size / 2, -size / 2, size, size);
            const tip = tips.get(arms[i].weapon)!;
            c.translate(((tip.x - 36) * size) / 72, ((tip.y - 36) * size) / 72);
            aura(c, tint, time, thrust > 0.45);
            c.restore();
          }
          if (frame[i][6]) {
            c.shadowBlur = 9;
            c.shadowColor = "#60faff";
            for (let k = -7; k <= 7; k++) {
              const edge = 44 - Math.round(k * k * 0.32);
              r("#46dfff55", edge - 15, -34 + k * 5, 15, 5);
              r("#afffff", edge, -34 + k * 5, 4, 5);
            }
          }
          c.restore();
          markers.push(() => {
            for (let d = 0; d < 4; d++)
              r(col, x - 7 + d * 2, y - 89 + d * 2, 14 - d * 4, 2);
          });
        },
      });
    });
    layers.sort((a, b) => a.depth - b.depth).forEach((layer) => layer.paint());
    markers.forEach((paint) => paint());
    // Reserve the upper strip for the HUD. Stack simultaneous hits away from it.
    const damageBoxes: { x: number; y: number; half: number; size: number }[] =
      [];
    for (const e of fx) {
      const a = time - e.t,
        col = colors[m.input[e.i].skills[e.j]?.tint ?? m.input[e.i].color],
        x = e.x,
        y = Y(e.y);

      if (e.type === "cast" && e.wall != null) {
        const k = a / (e.end - e.t);
        if (k < 1) {
          c.save();
          c.strokeStyle = col;
          c.lineWidth = 5;
          c.beginPath();
          const tail = Math.max(0, k - 0.36);
          c.moveTo(
            e.fromX + (x - e.fromX) * tail,
            Y(e.fromY) + (y - Y(e.fromY)) * tail - 32,
          );
          c.lineTo(
            e.fromX + (x - e.fromX) * k,
            Y(e.fromY) + (y - Y(e.fromY)) * k - 32,
          );
          c.stroke();
          c.restore();
        }
        continue;
      }
      if (e.type === "bullet" && a <= 5) {
        const f = a / 5;
        for (let i = 0; i < 6; i++) {
          const k = Math.max(0, f - i * 0.04);
          r(
            "#ffffff",
            e.fromX + (x - e.fromX) * k - 3,
            Y(e.fromY) + (y - Y(e.fromY)) * k - 30,
            5,
            5,
          );
          r(
            col,
            e.fromX + (x - e.fromX) * k - 3,
            Y(e.fromY) + (y - Y(e.fromY)) * k - 25,
            5,
            3,
          );
        }
      }
      if (e.type === "shape" || (e.type === "cast" && e.segments)) {
        const warning = e.type === "cast",
          plan = shapes[e.kind];
        const n = plan.times.findIndex((v) => v > a);
        if (warning && (n < 0 || flying(e.kind) || e.kind === "burst"))
          continue;
        if (!warning && a >= (e.flight ? 1 : 5)) continue;
        const [sx, sy] = frame[e.i];
        const zones = warning ? areas(e, n, { x: sx, y: sy }) : e.zones;
        c.save();
        c.translate(0, 155);
        c.scale(1, 0.72);
        c.shadowColor = col;
        c.shadowBlur = warning ? 0 : 9;
        c.globalAlpha = warning ? 0.58 : e.flight ? 1 : 1 - a / 5;
        for (const z of zones) {
          const { x: u, y: v, r: radius } = z;
          if (z.ex != null) {
            c.lineCap = "round";
            for (const [size, color] of [
              [radius * 2, col + "44"],
              [warning ? 3 : 12, col],
              [warning ? 1 : 4, "#ffffff"],
            ] as const) {
              c.strokeStyle = color;
              c.lineWidth = size;
              c.beginPath();
              c.moveTo(u, v);
              c.lineTo(z.ex, z.ey);
              c.stroke();
            }
            if (e.kind === "wall")
              for (let j = 0; j < 26; j++) {
                const l = j / 26;
                r(
                  j % 2 ? col : "#fff",
                  u + (z.ex - u) * l,
                  v + (z.ey - v) * l - 10,
                  5,
                  12 + ((j * 23 + t * 7) % 20),
                );
              }
          } else if (e.flight) {
            c.translate(u, v - 28);
            c.rotate(time * 0.55);
            if (e.kind === "homing") {
              r(col, -11, -11, 22, 22);
              r("#fff", -6, -6, 12, 12);
            } else
              for (let i = 0; i < 3; i++) {
                c.rotate(2.094);
                r(col, -4, 0, 8, 31);
                r("#fff", -2, 3, 3, 27);
                r(col, 2, 24, 10, 5);
              }
          } else {
            c.beginPath();
            c.arc(u, v, radius, 0, Math.PI * 2);
            if (z.inner) {
              c.moveTo(u + z.inner, v);
              c.arc(u, v, z.inner, 0, Math.PI * 2);
            }
            c.fillStyle = col + (warning ? "20" : "55");
            c.fill("evenodd");
            c.strokeStyle = col;
            c.lineWidth = warning ? 2 : 7;
            c.stroke();
            if (e.kind === "rain" && warning) {
              const h = (plan.times[n] - a) * 19;
              r(col, u - 14, v - h - 15, 28, 30);
              r("#fff", u - 9, v - h - 12, 13, 9);
              r(col, u - 5, v - h - 65, 10, 52);
            }
            if (e.kind === "spin") {
              c.strokeStyle = "#fff";
              c.lineWidth = 6;
              c.beginPath();
              c.arc(u, v, radius - 7, time * 0.7, time * 0.7 + 3);
              c.stroke();
            }
            if (e.kind === "field")
              for (let j = 0; j < 30; j++) {
                const d = radius * Math.sqrt(j / 30);
                r(
                  j % 3 ? col : "#fff",
                  u + d * Math.cos(j * 4),
                  v + d * Math.sin(j * 4),
                  5,
                  -(t * 3 + j * 7) % 30,
                );
              }
          }
        }
        c.restore();
        continue;
      }
      if (e.type === "cast") {
        const q = a / (e.end - e.t);
        if (e.contact) {
          if (q > 1.55) continue;
          const [u, v] = frame[e.i],
            foot = Y(v);
          const angle = Math.atan2((e.y - e.fromY) * 0.72, e.x - e.fromX);
          const power = Math.min(1, Math.max(0, (q - 0.28) / 0.72));
          c.save();
          c.translate(u, foot - 30);
          c.rotate(angle);
          c.shadowBlur = 6;
          c.shadowColor = col;
          c.globalAlpha = Math.max(0, 1 - Math.max(0, q - 1) * 2);
          if (e.kind === "beam" || e.kind === "dash") {
            const span = (e.contact - 42) * power;
            for (let j = -1; j <= 1; j++) {
              r(col, 30, j * 8, span * (1 - 0.18 * Math.abs(j)), 3);
              r("#fff", 30, j * 8, span * 0.81, 1);
            }
          } else {
            const sweep = {
              pulse: Math.PI * 2,
              blast: 1.83,
              fan: Math.PI,
              bolt: 1.18,
            }[e.kind];
            const rad = e.contact - 27;
            c.globalAlpha *= 0.65;
            for (let n = 0; n < 54; n++) {
              const f = n / 53;
              c.save();
              c.rotate(-sweep * (1 - power) + sweep * (f - 1) * power);
              const width = (e.kind === "blast" ? 24 : 14) * f * power;
              r(col, rad - width - 7 * (1 - f), 0, width, 4);
              if (n % 3 === 0) r("#fff", rad - 7 * (1 - f), 0, 3, 2);
              c.restore();
            }
          }
          c.restore();
          if (e.kind === "blast" && power > 0.9)
            ring(
              u + Math.cos(angle) * 80,
              foot + Math.sin(angle) * 80,
              24 + (q - 0.9) * 55,
              col,
              3,
            );
          continue;
        }
        if (["mine", "counter", "link", "swap"].includes(e.kind)) {
          if (
            q >= 1 ||
            fx.some(
              (v) =>
                v.type === "resolve" &&
                v.i === e.i &&
                v.j === e.j &&
                v.t >= e.t,
            )
          )
            continue;
          const [u, v] = frame[e.i],
            [tx, ty] = frame[1 - e.i],
            sy = Y(v) - 38;
          c.save();
          c.shadowBlur = 7;
          c.shadowColor = col;
          if (e.kind === "mine") {
            c.globalAlpha = a < 9 ? 0.45 : 0.9;
            c.setLineDash([9, 8]);
            c.lineDashOffset = -a;
            c.beginPath();
            c.ellipse(x, y, e.radius, e.radius * 0.72, 0, 0, 7);
            c.strokeStyle = col;
            c.lineWidth = 2;
            c.stroke();
            for (let j = 0; j < 4; j++) {
              const z = a * 0.1 + (j * Math.PI) / 2;
              r(col, x + Math.cos(z) * 18 - 4, y + Math.sin(z) * 12 - 4, 8, 8);
            }
            r("#fff", x - 4, y - 4, 8, 8);
          } else if (e.kind === "counter") {
            for (let j = 0; j < 6; j++) {
              const z = (j * Math.PI) / 3 + a * 0.19;
              const px = u + Math.cos(z) * 46,
                py = sy + Math.sin(z) * 24;
              r(col, px - 5, py - 11, 10, 22);
              r("#fff", px - 2, py - 8, 3, 12);
            }
          } else {
            const swap = e.kind === "swap",
              ex = swap ? x : tx,
              ey = swap ? y - 38 : Y(ty) - 38;
            for (let j = 0; j < 28; j++) {
              const t = ((j + a * 0.4) % 28) / 28;
              r(
                j % 3 ? col : "#fff",
                u + (ex - u) * t,
                sy + (ey - sy) * t + Math.sin(t * Math.PI * 4 + a * 0.4) * 6,
                5,
                5,
              );
            }
            if (swap) {
              ring(u, sy + 38, 42, col);
              ring(x, y, 42, col);
            } else ring(ex, ey, 32 * (1 - q) + 5, col);
          }
          c.restore();
          continue;
        }
        const w = m.input[e.i].weapon;
        if (e.j === 3) {
          if (arms[e.i]) continue;
          if (q < 0.24 || q > 1.12) continue;
          const f = Math.min(1, (q - 0.24) / 0.76);
          const dx = x - e.fromX,
            dy = y - Y(e.fromY),
            len = Math.hypot(dx, dy);
          c.save();
          c.translate(e.fromX, Y(e.fromY) - 30);
          c.rotate(Math.atan2(dy, dx));
          c.shadowColor = col;
          c.shadowBlur = 5;
          {
            c.translate(32 + (len - 32) * f, 0);
            if (w === 4) {
              r("#ffe3ab", -38, -1, 38, 2);
              r(col, -37, -4, 9, 8);
              for (let k = 0; k < 9; k++)
                r("#fff", -k, -k * 0.6, 1, 1 + k * 1.2);
            } else if (w === 3) {
              r(col, -27, -3, 26, 6);
              r("#fff", -13, -2, 12, 4);
              r("#ffc773", -18, -5, 3, 10);
            } else {
              c.fillStyle = col;
              c.beginPath();
              c.arc(0, 0, 8, 0, 7);
              c.fill();
              r("#fff", -3, -5, 6, 10);
              r("#fff", -5, -2, 10, 4);
              for (let k = 0; k < 5; k++)
                r(col, -13 - k * 6, Math.sin(k + a) * 6, 3, 3);
            }
          }
          c.restore();
          continue;
        }
        c.shadowColor = col;
        c.shadowBlur = 12;
        if (["beam", "fan", "pulse"].includes(e.kind)) {
          if (time < e.end + 5) {
            const dx = x - e.fromX,
              dy = e.y - e.fromY,
              angle = Math.atan2(dy, dx);
            c.save();
            c.translate(e.fromX, Y(e.fromY) - 30);
            c.scale(1, 0.72);
            c.rotate(angle);
            c.globalAlpha = q < 1 ? 0.65 : 1;
            if (e.kind === "pulse") {
              for (let k = 0; k < 60; k++) {
                const rad = e.reach * Math.min(1, q);
                r(
                  col,
                  Math.cos(k * 0.105) * rad,
                  Math.sin(k * 0.105) * rad,
                  7,
                  7,
                );
              }
            } else {
              const fan = e.kind === "fan";
              for (let j = fan ? -3 : 0; j <= (fan ? 3 : 0); j++) {
                c.save();
                c.rotate(j * 0.145);
                if (!fan) {
                  const h = q < 1 ? 3 : 22;
                  r(col, 0, -h / 2, e.reach, h);
                  r("#fff", 0, -h / 6, e.reach, h / 3);
                } else
                  for (let k = 0; k < 6; k++)
                    r(
                      k ? col : "#fff",
                      Math.min(q, 1) * e.reach - k * 6,
                      -4,
                      6,
                      8,
                    );
                c.restore();
              }
            }
            c.restore();
          }
        } else if (q < 1) {
          if (e.kind === "blast") {
            ring(x, y, e.radius, col);
            ring(x, y, e.radius * q, "#ffffff99");
          } else {
            const speed = Math.max(0, (a - 1.5) / (e.end - e.t - 1.5));
            const angle = Math.atan2(y - Y(e.fromY), x - e.fromX);
            c.save();
            c.translate(e.fromX, Y(e.fromY) - 32);
            c.rotate(angle);
            const len = Math.hypot(x - e.fromX, y - Y(e.fromY));
            c.translate(32 + speed * (len - 32), 0);
            const width = e.j === 3 ? 4 : 7;
            if (e.kind === "dash") {
              c.strokeStyle = col;
              c.lineWidth = 6;
              c.beginPath();
              c.arc(-35, 0, 38, -1.12, 1.12);
              c.stroke();
            }
            for (let j = 0; j < 14; j++) {
              c.globalAlpha = (14 - j) / 14;
              const h = width * (1 - j / 14);
              r(col, -j * 4, -h, 5, h * 2);
              r("#fff", -j * 4, -h * 0.4, 4, h * 0.8);
              if (j % 3 === 1) r(col, -j * 5, Math.sin(j + a) * 11, 3, 3);
            }
            c.restore();
          }
        }
        if (e.kind === "blast" && q >= 1 && a < e.end - e.t + 9) {
          const burst = a - e.end + e.t;
          c.globalAlpha = 1 - burst / 9;
          ring(x, y, 34 + burst * 9, "#ffda74", 8);
          for (let k = 0; k < 26; k++)
            r(
              k % 2 ? col : "#ffe285",
              x + Math.sin(k * 9) * (14 + burst * 10),
              y + Math.cos(k * 9) * burst * 5 - burst * 6,
              10,
              10,
            );
          c.globalAlpha = 1;
        }
        c.shadowBlur = 0;
      }
      if (e.type === "dodge" && a < 11) {
        c.globalAlpha = 1 - a / 11;
        label("闪避", x, y - 15, col);
        c.globalAlpha = 1;
      }
      if (e.type === "resolve" && a < 7) {
        if (e.landed) ring(x, y, 16 + a * 12, col, 7 - a);
        else if (e.kind === "link") label("跑出射程", x, y - 90, col, 16);
      }
      if (
        e.type === "mark" &&
        !fx.some((v) => v.type === "detonate" && v.i === e.i && v.t > e.t)
      ) {
        const [u, v] = frame[1 - e.i];
        label("◆", u, Y(v) - 103, col, 18);
      }
      if ((e.type === "block" || e.type === "riposte") && a < 14) {
        const gold = e.perfect || e.type === "riposte";
        const shade = gold ? "#ffe282" : "#80ffff";
        const parry = e.type === "block" && e.perfect;
        const counter = e.type === "riposte";
        if (parry && a < 11) {
          const [sx, sy] = m.frames[e.t][1 - e.i];
          const u = a / 11,
            burst = 1 - (1 - u) ** 3;
          c.save();
          c.translate(x, y - 32);
          c.rotate(Math.atan2(Y(sy) - y, sx - x));
          c.globalAlpha *= 1 - u * u;
          const radius = 31 + burst * 13;
          // Double rim on the incoming side, with a faster fading shockwave.
          c.strokeStyle = "#ffbf43";
          c.lineWidth = 4 * (1 - u);
          c.beginPath();
          c.arc(0, 0, 26 + 53 * burst, 0, Math.PI * 2);
          c.stroke();
          c.shadowColor = "#ff9b13";
          c.shadowBlur = 9;
          for (const width of [9, 4]) {
            c.strokeStyle = width === 9 ? "#ffb32c" : "#fffde2";
            c.lineWidth = width * (1 - u);
            c.beginPath();
            c.arc(0, 0, radius, -1.12 + u, 1.12 - u);
            c.stroke();
          }
          c.translate(radius, 0);
          for (let k = 0; k < 15; k++) {
            c.save();
            c.rotate((k - 7) * 0.255);
            const d = burst * (17 + ((k * 31) % 55));
            c.fillStyle = k % 3 ? "#ffd354" : "#fffde6";
            c.fillRect(d, -2, (8 + (k % 4) * 4) * (1 - u), 4);
            c.restore();
          }
          if (a < 6) {
            c.scale(1 - a / 6, 1 - a / 6);
            c.fillStyle = "#fffff4";
            c.beginPath();
            for (let k = 0; k < 8; k++) {
              const r = k % 2 ? 9 : k % 4 ? 49 : 28;
              c.lineTo(
                r * Math.cos((k * Math.PI) / 4),
                r * Math.sin((k * Math.PI) / 4),
              );
            }
            c.fill();
          }
          c.restore();
        } else if (!parry && a < 7) {
          ring(x, y - 32, 22 + a * 5, shade, 7 - a);
        }
        label(
          counter
            ? e.strong
              ? "精准反击"
              : "反击"
            : parry
              ? "精准格挡"
              : "格挡",
          x,
          y - (counter ? 132 : 104) - a,
          shade,
          19,
        );
      }
      if (e.type === "finish" && a < 15)
        label("追击 +30%", x, y - 128 - a, "#ffbc5f", 18);
      if (e.type === "detonate" && a < 12)
        label("伤害 +35%", x, y - 110 - a, col, 16);
      if (e.type === "hit") {
        if (e.j === 3 && arms[e.i] && !e.blocked && a < 9) {
          const w = m.input[e.i].weapon;
          const [sx, sy] = m.frames[e.t][e.i];
          const d = Math.atan2(y - Y(sy), x - sx);
          const fade = 1 - a / 9;
          c.save();
          c.translate(x, y - 32);
          c.rotate(d);
          c.globalAlpha = fade;
          c.shadowColor = col;
          c.shadowBlur = 5;
          if (w === 2) {
            for (let k = 0; k < 10; k++) {
              const u = (k - 4.5) * (2 + a * 0.95),
                v = 18 - (3 + (k % 4)) * a + 0.56 * a * a;
              r("#271e35", u, v, 6, 6);
              r(k % 2 ? "#ffd165" : col, u, v, 5, 3);
            }
          }
          c.rotate(w === 0 ? 0.87 : w === 2 ? 1.36 : -0.22);
          const length =
            (w === 5 ? (e.crit ? 29 : 20) : e.crit ? 46 : 32) *
            Math.sin((Math.min(1, (a + 1) / 3) * Math.PI) / 2);
          for (const side of w === 5 ? [-6, 6] : [0]) {
            for (let k = -length; k <= length; k += 2) {
              const h = 1 + 4 * (1 - Math.abs(k) / length) * fade;
              r(col, k, side - h, 3, h * 2);
              r("#fffce4", k, side - h * 0.4, 3, h * 0.8);
            }
          }
          for (let k = 0; k < 8; k++) {
            const theta = k * 2.4,
              dist = 7 + a * (2 + (k % 4));
            r(
              k % 2 ? col : "#fff4ba",
              Math.cos(theta) * dist,
              Math.sin(theta) * dist,
              3,
              3,
            );
          }
          c.restore();
        } else if (
          (e.j !== 3 || !arms[e.i]) &&
          !e.blocked &&
          a < (e.j === 3 ? 6 : 11)
        ) {
          const source = m.frames[Math.max(0, e.t - 1)][e.i];
          const angle = Math.atan2(y - Y(source[1]), x - source[0]);
          c.save();
          c.translate(x, y - 32);
          if (e.j === 3 && !e.crit) c.scale(0.55, 0.55);
          c.rotate(angle);
          c.globalAlpha = 1 - a / 11;
          c.shadowColor = col;
          c.shadowBlur = 6;
          for (let k = 0; k < (e.crit ? 21 : 12); k++) {
            c.save();
            c.rotate(Math.sin(k * 19.7) * 1.19 + (k % 4 === 0 ? Math.PI : 0));
            const d = (3 + a * (5 + (k % 8))) * (e.crit ? 1.3 : 1);
            r(k % 3 ? col : "#fff", d, 0, Math.max(2, 19 - a * 2), (k % 3) + 2);
            c.restore();
          }
          if (a < 4) {
            c.rotate(-0.9);
            r("#fff", -41, -2, 82, 4);
            r("#fff", -2, -21, 4, 42);
          }
          c.restore();
        }
        if (a < 23) {
          c.save();
          c.globalAlpha = Math.min(1, (23 - a) / 8);
          const value = e.crit ? String(e.damage) : "−" + e.damage;
          const size =
            (e.crit ? 50 + Math.max(0, 10 - a * 2) : e.j === 3 ? 29 : 36) /
            zoom;
          c.font = "900 " + size + 'px "Arial Black",Arial,sans-serif';
          const half =
            Math.ceil(c.measureText(value).width / 2) +
            (e.crit ? 36 / zoom : 7);
          const direction =
            x < worldX(135) ? 1 : x > worldX(945) ? -1 : e.i ? -1 : 1;
          const dx = Math.round(
            Math.min(
              worldX(1068) - half,
              Math.max(worldX(12) + half, x + direction * (half + 42 + a)),
            ),
          );
          const floor = worldY(122) + size;
          let dy = Math.round(
            Math.max(floor, y - 64 - a * 3 - (e.crit ? 52 : 0)),
          );
          for (let n = 0; n < damageBoxes.length; n++) {
            const other = damageBoxes.find(
              (b) =>
                Math.abs(dx - b.x) < half + b.half &&
                dy > b.y - b.size - 10 &&
                dy - size < b.y + 10,
            );
            if (!other) break;
            dy = other.y + size + 12;
          }
          if (dy > worldY(504)) dy = floor;
          damageBoxes.push({ x: dx, y: dy, half, size });
          c.translate(dx, dy);
          c.textAlign = "center";
          c.textBaseline = "alphabetic";
          c.lineJoin = "round";
          c.shadowBlur = 0;
          if (e.crit) {
            c.transform(1, 0, -0.13, 1, 0, 0);
            c.save();
            c.scale(1 / zoom, 1 / zoom);
            r("#420f2d", -half * zoom, -32, 53, 31);
            r("#ed3244", -half * zoom, -35, 53, 31);
            c.font = '900 21px "PingFang SC","Microsoft YaHei",sans-serif';
            c.fillStyle = "#fff";
            c.fillText(tr("暴击"), -half * zoom + 26, -12);
            c.restore();
            c.translate(25 / zoom, 0);
            c.strokeStyle = "#b02b15";
            c.lineWidth = 10 / zoom;
            c.strokeText(value, 0, 3 / zoom);
          }
          c.strokeStyle = "#160e25";
          c.lineWidth = (e.crit ? 8 : 6) / zoom;
          c.strokeText(value, 0, 0);
          const ink = c.createLinearGradient(0, -size * 0.75, 0, 0);
          ink.addColorStop(0, "#ffffff");
          ink.addColorStop(0.45, e.crit ? "#fff578" : "#ffffff");
          ink.addColorStop(1, e.crit ? "#ff9c1e" : sides[1 - e.i]);
          c.fillStyle = ink;
          c.fillText(value, 0, 0);
          c.restore();
        }
      }
    }
    // Draw crowd control last so impacts cannot hide it.
    frame.forEach(([x, py, hp], i) => {
      if (!hp) return;
      const y = Y(py);
      const states = fx.filter((e) => e.i !== i && e.until > time);
      const state =
        states.find((e) => e.type === "stun") ??
        states.find((e) => e.type === "stagger") ??
        states.find((e) =>
          ["slow", "silence", "root", "weaken", "disarm"].includes(e.type),
        );
      if (!state) return;
      const stunned = state.type === "stun",
        slow = state.type === "slow";
      const color = stunned ? "#ffda51" : slow ? "#67eaff" : "#ff8a57";
      if (stunned) {
        for (let k = 0; k < 3; k++) {
          const phase = time * 0.48 + k * 2.094,
            u = x + 22 * Math.cos(phase),
            v = y - 82 + 6 * Math.sin(phase);
          r(color, u - 6, v - 2, 12, 4);
          r(color, u - 2, v - 6, 4, 12);
          r("#fff", u - 2, v - 2, 4, 4);
        }
      } else if (slow) ring(x, y, 32, color, 2);
      const pos = Math.max(worldY(140), y - 110);
      label(
        stunned
          ? m.version >= 10
            ? "破防 · 虚弱"
            : "眩晕"
          : slow
            ? "减速"
            : ((
                {
                  silence: "沉默",
                  disarm: "缴械",
                  root: "定身",
                  weaken: "输出降低",
                } as any
              )[state.type] ?? "僵直"),
        x,
        pos,
        color,
        18,
      );
      r("#100d21", x - 24, pos + 4, 48, 6);
      r(
        color,
        x - 23,
        pos + 5,
        (46 * (state.until - time)) / (state.until - state.t),
        4,
      );
    });
    c.restore();
  }
  return new Phaser.Game({
    type: Phaser.CANVAS,
    parent: el,
    width: 1080,
    height: 520,
    pixelArt: true,
    banner: false,
    audio: { noAudio: true },
    scene: {
      create(this: Phaser.Scene) {
        this.textures.addCanvas("stage", ctx.canvas);
        this.add.image(0, 0, "stage").setOrigin(0);
      },
      update(_time, dt) {
        draw(dt);
      },
    },
  });
}
