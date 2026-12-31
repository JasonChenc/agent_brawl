// Run from the project root after changing the arena art or seasonal weather:
// node tools/render-map-previews.mjs
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
import { createServer } from "vite";

const server = await createServer({
  server: { host: "127.0.0.1", open: false },
  plugins: [{
    name: "preview-document",
    configureServer(vite) {
      vite.middlewares.use("/preview-document", (_, res) => {
        res.setHeader("Content-Type", "text/html");
        res.end("<!doctype html><title>Map previews</title>");
      });
    },
  }],
});
let browser;
try {
  await server.listen();
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ reducedMotion: "no-preference" });
  await page.goto(new URL("/preview-document", server.resolvedUrls.local[0]).href);
  const keys = await page.evaluate(async () => {
    const { arenas } = await import("/maps.ts");
    const { seasons } = await import("/world.ts");
    return arenas.flatMap((_, i) => seasons.map((_, s) => [i, s]));
  });
  await mkdir("assets/maps", { recursive: true });
  for (const [id, season] of keys) {
    const urls = await page.evaluate(async ([id, season]) => {
      const { livingScene } = await import("/atmosphere.ts");
      const frame = livingScene(id, season, 1)(0);
      const thumb = document.createElement("canvas");
      thumb.width = 432;
      thumb.height = 208;
      const ctx = thumb.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(frame, 0, 0, thumb.width, thumb.height);
      return [frame.toDataURL("image/webp", 0.94), thumb.toDataURL("image/webp", 0.86)];
    }, [id, season]);
    for (const [index, url] of urls.entries()) {
      if (!url.startsWith("data:image/webp;base64,")) throw Error("WebP encoding failed");
      const suffix = index ? "-thumb" : "";
      await writeFile(`assets/maps/${id}-${season}${suffix}.webp`, Buffer.from(url.split(",")[1], "base64"));
    }
  }
  console.log(`Rendered ${keys.length} map previews`);
} finally {
  await browser?.close();
  await server.close();
}
