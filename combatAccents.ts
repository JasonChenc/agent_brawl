const rows = {charge:0, trail:1, critical:2, parry:3};
let source: HTMLImageElement | undefined;
const strips = new Map<string,HTMLCanvasElement>();

export function warmAccents() {
  if (source || typeof Image === "undefined") return;
  source = new Image();
  source.src = "/shared/arena/burst.webp";
}

// Recolour the warm edge, preserving both the white core and soft alpha.
// Bound the cache across repeat visits to different fighters and replays.
function strip(row:number, tint:string) {
  const key = row + tint;
  const cached = strips.get(key);
  if (cached) return cached;
  const canvas = document.createElement("canvas");
  canvas.width = 768;
  canvas.height = 192;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source!,0,-192*row);
  ctx.globalCompositeOperation = "source-atop";
  ctx.globalAlpha = .58;
  ctx.fillStyle = tint;
  ctx.fillRect(0,0,768,192);
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = .34;
  ctx.drawImage(source!,0,-192*row);
  if (strips.size >= 12) strips.delete(strips.keys().next().value);
  strips.set(key,canvas);
  return canvas;
}

export function accentFrame(c:CanvasRenderingContext2D, kind:keyof typeof rows,
  phase:number, x:number, y:number, size:number, tint?:string) {
  warmAccents();
  if (!source || source.naturalWidth!==768 || source.naturalHeight!==768 ||
      !Number.isFinite(phase) || phase<0 || phase>=1) return false;
  const row = rows[kind];
  const image = tint ? strip(row,tint) : source;
  const frame = Math.floor(phase*4);
  c.save();
  c.shadowBlur = 0;
  c.imageSmoothingEnabled = true;
  c.globalAlpha *= Math.min(1,(1-phase)*5) * (kind==="trail" ? .65 : .86);
  c.drawImage(image,frame*192,tint?0:row*192,192,192,x-size/2,y-size/2,size,size);
  c.restore();
  return true;
}
