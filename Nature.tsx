import React, { useEffect, useRef } from "react";
import { tr } from "./i18n";
import { basePets, pets, seasons, seasonAt, weatherFor } from "./world";
import { companion, idlePartnerSheet, paintPartner } from "./companion";
import { muses } from "./muses";
import { livingScene } from "./atmosphere";

function Motion({ make, w, h, label, sceneKey }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const el = ref.current,
      ctx = el.getContext("2d"),
      frame = make();
    let raf = 0,
      last = -100;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    function draw(now) {
      raf = requestAnimationFrame(draw);
      if (calm.matches) now *= .75;
      if (now - last < 40) return;
      last = now;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(frame(now * 0.03), 0, 0);
    }
    function restart() {
      cancelAnimationFrame(raf);
      last = -100;
      draw(0);
    }
    restart();
    calm.addEventListener("change", restart);
    return () => {
      cancelAnimationFrame(raf);
      calm.removeEventListener("change", restart);
    };
  }, [sceneKey]);
  return <canvas width={w} height={h} ref={ref} aria-label={label} />;
}
export function Climate({ map, season, setSeason }) {
  const current = season < 0 ? seasonAt(Date.now()) : season;
  return (
    <div className="climate">
      <Motion
        sceneKey={map * 4 + current}
        make={() => livingScene(map, current, 1, undefined, true)}
        w={1080}
        h={520}
        label={tr(seasons[current])}
      />
      <div>
        <b>{tr("训练季节")}</b>
        <span>
          {tr(seasons[current])} · {tr(weatherFor(map, current, 1))}
        </span>
        <div>
          {["当季", ...seasons].map((s, i) => (
            <button
              key={s}
              aria-pressed={i - 1 === season}
              onClick={() => setSeason(i - 1)}
            >
              {tr(s)}
            </button>
          ))}
        </div>
        <small>{tr("每周一 UTC 零点换季。天气随对局变化，仅影响画面。")}</small>
      </div>
    </div>
  );
}
export function PetPortrait({i}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const label = tr(pets[i].name);
  const muse = muses[i - basePets.length];
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const sheet = muse ? idlePartnerSheet(i) : undefined;
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0, last = -1, disposed = false;
    const draw = (now: number) => {
      if (disposed) return;
      raf = requestAnimationFrame(draw);
      if (calm.matches) now *= .75;
      const n = Math.floor(now * .0063) % 16;
      if (n === last) return;
      last = n;
      ctx.clearRect(0, 0, 192, 192);
      if (sheet?.naturalWidth) {
        ctx.imageSmoothingEnabled = false;
        ctx.save();
        ctx.scale(192 / 544, 192 / 544);
        paintPartner(ctx, sheet, i, n);
        ctx.restore();
      } else {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(companion(i, now * .03), 0, 0, 192, 192);
      }
    };
    const restart = () => { cancelAnimationFrame(raf); last = -1; draw(0); };
    sheet?.addEventListener("load", restart);
    restart();
    calm.addEventListener("change", restart);
    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      sheet?.removeEventListener("load", restart);
      calm.removeEventListener("change", restart);
    };
  }, [i, muse]);
  return <canvas width={192} height={192} ref={ref} aria-label={label} />;
}
