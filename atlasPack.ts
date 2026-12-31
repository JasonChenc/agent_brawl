import sharp from "sharp";
// Locate valleys in the alpha projection: generated rows often have unequal heights.
function cuts(count: number[], n=6) {
  const pitch = count.length / n;
  const window = n===9 ? .62 : .38;
  const out = [0];
  for (let i = 1; i < n; i++) {
    let best = Infinity,
      cut = 0;
    for (let x = Math.round((i - window) * pitch); x < (i + window) * pitch; x++) {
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
export async function packVariants(raw:Buffer){
  const image=sharp(raw,{limitInputPixels:4096**2});
  const m=await image.metadata();
  if(m.width!==4096||m.height!==4096||!m.hasAlpha||m.format!=="png")throw Error("format");
  const pixels=await image.toColourspace("srgb").ensureAlpha().raw().toBuffer();
  const alpha=(x:number,y:number)=>pixels[(4096*y+x)*4+3];
  const rows=Array(4096).fill(0);
  for(let y=0;y<4096;y++)for(let x=0;x<4096;x++)if(alpha(x,y)>40)rows[y]++;
  const ys=cuts(rows,9);
  // Thin translucent bloom can bridge otherwise separate rows. Only feather
  // narrow seams with no opaque core. Joined silhouettes still fail validation.
  for(const y of ys.slice(1,-1)){
    if(rows[y]<=16 && rows[y-1]<=16)continue;
    if(Math.max(rows[y],rows[y-1])>256)throw Error("tile");
    for(let dy=-6;dy<6;dy++)for(let x=0;x<4096;x++){
      const offset=((y+dy)*4096+x)*4+3;
      if(pixels[offset]>140)throw Error("tile");
      pixels[offset]=Math.round(pixels[offset]*Math.min(1,Math.abs(dy+.5)/6));
    }
    for(const line of [y-1,y]){
      rows[line]=0;
      for(let x=0;x<4096;x++)if(alpha(x,line)>40)rows[line]++;
    }
  }
  const result:Buffer[]=[];
  for(let r=0;r<9;r++){
    const top=ys[r],bottom=ys[r+1];
    if(rows[top]>16||rows[bottom-1]>16)throw Error("tile");
    const cols=Array(4096).fill(0);
    for(let y=top;y<bottom;y++)for(let x=0;x<4096;x++)if(alpha(x,y)>40)cols[x]++;
    const xs=cuts(cols,4);
    const frames=[];
    for(let j=0;j<4;j++){
      const left=xs[j],right=xs[j+1];
      if(cols[left]>5||cols[right-1]>5)throw Error("tile");
      let x0=right,x1=left,y0=bottom,y1=top,count=0,clear=0;
      for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
        const a=alpha(x,y);
        if(a<12)clear++;
        if(a<12)continue;
        count++;
        x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      }
      if(count<150||clear<(bottom-top)*(right-left)*.15)throw Error("tile");
      frames.push({left:x0,top:y0,width:x1-x0+1,height:y1-y0+1});
    }
    const scale=Math.min(1,308/Math.max(...frames.map(f=>Math.max(f.width,f.height))));
    const tiles=await Promise.all(frames.map(async(f,j)=>{
      const width=Math.max(1,Math.round(f.width*scale)),height=Math.max(1,Math.round(f.height*scale));
      const input=await sharp(pixels,{raw:{width:4096,height:4096,channels:4}}).extract(f).resize(width,height,{fit:"fill"}).png().toBuffer();
      return {input,left:j*320+Math.floor((320-width)/2),top:Math.floor((320-height)/2)};
    }));
    result.push(await sharp({create:{width:1280,height:320,channels:4,background:"#00000000"}}).composite(tiles).webp({lossless:true}).toBuffer());
  }
  return result;
}
