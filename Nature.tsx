import React, { useEffect, useRef } from "react";
import { tr } from "./i18n";
import { basePets, pets, seasons, seasonAt } from "./world";
import { companion, idlePartnerSheet, paintPartner } from "./companion";
import { muses } from "./muses";
import { livingScene, mapPreview } from "./atmosphere";

export function StagePreview({ map, season, large = false, paused = false }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const current = season < 0 ? seasonAt(Date.now()) : season;
  const scale = large && (innerWidth > 1080 || devicePixelRatio > 1 && innerWidth > 700) ? 2 : 1;
  useEffect(() => {
    if (paused) return;
    const el = ref.current, ctx = el.getContext("2d");
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const image = new Image();
    let cancelled = false, raf = 0, last = -100;

    // Keep the previous canvas intact until the requested painting is ready.
    async function load() {
      image.src = mapPreview(map, current) || mapPreview(map, 1);
      try {
        await image.decode();
      } catch {
        // livingScene supplies the legacy landscape for missing images.
      }
      if (cancelled) return;
      const frame = livingScene(map, current, 1, undefined, scale === 1, restart, image);
      function draw(now: number) {
        if (!calm.matches) raf = requestAnimationFrame(draw);
        if (now - last < 40) return;
        last = now;
        ctx.drawImage(frame(now * .03), 0, 0, el.width, el.height);
      }
      function restart() {
        if (cancelled) return;
        cancelAnimationFrame(raf);
        last = -100;
        draw(performance.now());
      }
      calm.addEventListener("change", restart, {signal: controller.signal});
      restart();
    }
    const controller = new AbortController();
    void load();
    return () => {
      cancelled = true;
      controller.abort();
      cancelAnimationFrame(raf);
    };
  }, [map, current, scale, paused]);
  return <canvas width={1080 * scale} height={520 * scale} ref={ref} aria-label={tr(seasons[current])} />;
}
export function Climate({ map, season, setSeason }) {
  const current = season < 0 ? seasonAt(Date.now()) : season;
  return (
    <div className="climate">
      <StagePreview map={map} season={season} />
      <div>
        <b>{tr("训练季节")}</b>
        <span>
          {tr(seasons[current])}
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
