import sharp from "sharp";
// Locate valleys in the alpha projection: generated rows often have unequal heights.
function cuts(count: number[]) {
  const pitch = count.length / 6;
  const out = [0];
  for (let i = 1; i < 6; i++) {
    let best = Infinity,
      cut = 0;
    for (let x = Math.round((i - 0.38) * pitch); x < (i + 0.38) * pitch; x++) {
      const score =
        count[x] + count[x - 1] + count[x + 1] + Math.abs(x - i * pitch) * 0.2;
      if (score < best) {
        best = score;
        cut = x;
      }
    }
    out.push(cut);
  }
  return [...out, count.length];
}
export async function packAtlas(raw: Buffer, target = "all", old?: Buffer) {
  const im = sharp(raw, { limitInputPixels: 4096 ** 2 });
  const m = await im.metadata();
  if (
    !m.hasAlpha ||
    m.width !== 4096 ||
    m.height !== 4096 ||
    m.format !== "png"
  )
    throw Error("format");
  const width = 4096, cell = 512, output = cell * 6;
  if (!["all","body","skills"].includes(target) || (target!=="all" && (!old || (await sharp(old).metadata()).width!==output))) throw Error("format");
  const pixels = await im.ensureAlpha().raw().toBuffer();
  const rows = new Array(width).fill(0);
  for (let i = 3; i < pixels.length; i += 4)
    if (pixels[i] > 90) rows[Math.floor(i / 4 / width)]++;
  const ys = cuts(rows);
  const dst = old
    ? await sharp(old).resize(output).ensureAlpha().raw().toBuffer()
    : Buffer.alloc(output * output * 4);
  for (let r = 0; r < 6; r++) {
    const cols = new Array(width).fill(0);
    for (let y = ys[r]; y < ys[r + 1]; y++)
      for (let x = 0; x < width; x++)
        if (pixels[(y * width + x) * 4 + 3] > 90) cols[x]++;
    const xs = cuts(cols);
    for (let k = 0; k < 6; k++) {
      const group = r < 3 ? "body" : "skills";
      if (target !== "all" && group !== target) continue;
      let x0 = width,
        x1 = 0,
        y0 = width,
        y1 = 0,
        count = 0;
      for (let y = ys[r]; y < ys[r + 1]; y++)
        for (let x = xs[k]; x < xs[k + 1]; x++)
          if (pixels[(y * width + x) * 4 + 3] > 45) {
            count++;
            x0 = Math.min(x, x0);
            x1 = Math.max(x, x1);
            y0 = Math.min(y, y0);
            y1 = Math.max(y, y1);
          }
      if (
        count < 150 ||
        count > 0.93 * (xs[k + 1] - xs[k]) * (ys[r + 1] - ys[r])
      )
        throw Error("tile");
      const w = x1 - x0 + 1,
        h = y1 - y0 + 1;
      const body=r<3;
      const scale = Math.min(
        474 / w,
        474 / h,
        body ? 474 / (ys[1] - ys[0] - 36) : 1,
      );
      const tw = Math.max(1, Math.round(w * scale)),
        th = Math.max(1, Math.round(h * scale));
      const tile = Buffer.alloc(w * h * 4);
      for (let j = 0; j < h; j++)
        pixels.copy(
          tile,
          j * w * 4,
          ((j + y0) * width + x0) * 4,
          ((j + y0) * width + x0 + w) * 4,
        );
      const data = await sharp(tile, {
        raw: { width: w, height: h, channels: 4 },
      })
        .resize(tw, th, { fit: "fill" })
        .raw()
        .toBuffer();
      const left = k * cell + Math.floor((cell - tw) / 2),
        top = r * cell + (body ? 493 - th : Math.floor((cell - th) / 2));
      for (let j = r * cell; j < (r + 1) * cell; j++)
        dst.fill(
          0,
          (j * output + k * cell) * 4,
          (j * output + (k + 1) * cell) * 4,
        );
      for (let j = 0; j < th; j++)
        data.copy(
          dst,
          ((top + j) * output + left) * 4,
          j * tw * 4,
          (j + 1) * tw * 4,
        );
    }
  }
  return sharp(dst, { raw: { width: output, height: output, channels: 4 } })
    .webp({ lossless: true })
    .toBuffer();
}
