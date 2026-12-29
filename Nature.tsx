import React, { useEffect, useRef } from "react";
import { tr } from "./i18n";
import { pets, seasons, seasonAt, weatherFor } from "./world";
import { drawPet } from "./companion";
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
      if (!calm.matches) raf = requestAnimationFrame(draw);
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
        make={() => livingScene(map, current, 1)}
        w={540}
        h={260}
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
  return <Motion
              w={64}
              h={64}
              label={tr(pets[i].name)}
              sceneKey={i}
              make={() => {
                const canvas=document.createElement("canvas");
                canvas.width=canvas.height=64;
                const ctx=canvas.getContext("2d")!;
                return t=>{
                  ctx.clearRect(0,0,64,64);
                  drawPet(ctx,i,t);
                  return canvas;
                };
              }}
            />;
}
