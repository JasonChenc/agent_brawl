import {variantIndex} from "./variantForms";
const images = new Map<string, HTMLImageElement>();
const pending = new Map<string, Promise<void>>();
export function playerImage(f: any) {
  const img=images.get(f?.atlas);
  return img?.naturalWidth===3072 ? img : undefined;
}
export function variantImage(f:any,i:number){
  return images.get(f.atlas+":"+variantIndex(f,i));
}
const retryAfter=new Map<string,number>();
export async function loadVariant(f:any,i:number){
  const n=variantIndex(f,i);
  if(n<0||!f.atlas)return;
  const key=f.atlas+":"+n;
  if((retryAfter.get(key)??0)>Date.now())return;
  if(images.has(key)||pending.has(key))return pending.get(key);
  const img=new Image();
  img.src="/api/v1/atlas/"+f.atlas+"/variant/"+n;
  const ready=img.decode().then(()=>{
    if(img.naturalWidth!==1280||img.naturalHeight!==320)throw Error("variant");
    images.set(key,img);retryAfter.delete(key);
  }).catch(()=>{retryAfter.set(key,Date.now()+30000)}).finally(()=>pending.delete(key));
  pending.set(key,ready);
  return ready;
}
export async function preloadAtlases(data: any) {
  const variants:Promise<void>[]=[];
  const ids = new Set<string>();
  function visit(f: any) {
    if (!f || typeof f !== "object") return;
    if (Array.isArray(f)) {
      for (const item of f) visit(item);
      return;
    }
    if (typeof f.atlas === "string" && /^[a-f0-9-]{36}$/.test(f.atlas))
      ids.add(f.atlas);
    if(f.variantArt&&f.skills)for(let i=0;i<3;i++)variants.push(loadVariant(f,i));
    for (const key of [
      "config",
      "input",
      "fighters",
      "versions",
      "draft",
      "items",
    ])
      if (f[key]) visit(f[key]);
  }
  visit(data);
  await Promise.all(
    [...ids].map((id) => {
      if (images.has(id) || pending.has(id)) return pending.get(id);
      const img = new Image();
      img.src = "/api/v1/atlas/" + id;
      const ready = img
        .decode()
        .then(() => {
          if (img.naturalWidth===3072 && img.naturalHeight === img.naturalWidth)
            images.set(id, img);
        })
        .catch(() => {})
        .finally(() => pending.delete(id));
      pending.set(id, ready);
      return ready;
    }),
  );
  await Promise.all(variants);
}
export function playerTile(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  index: number,
  x: number,
  y: number,
  size: number,
  f?: any,
) {
  const cell=img.naturalWidth/6;
  c.drawImage(img,index%6*cell,Math.floor(index/6)*cell,cell,cell,x-size/2,y-size/2,size,size);
}
export const grips = [
  [0, 10, -115],
  [0, 10, -115],
  [-15, 6, -140],
  [-16, 7, -150],
  [-16, 7, -150],
  [8, 6, -60],
  [14, 6, -70],
  [-15, 5, -140],
  [-21, -23, -95],
  [18, -8, -32],
  [28, 4, -7],
  [10, 18, 30],
  [0, 9, -60],
  [-11, 7, -125],
  [3, 12, -30],
  [-14, -25, -100],
  [25, 3, -8],
  [4, 10, -50],
  [-14, -20, -105],
];
export function playerPose(
  c: CanvasRenderingContext2D,
  img: HTMLImageElement,
  index: number,
  part: string,
  f?: any,
) {
  if (part !== "weapon") playerTile(c, img, index, 78, 94, 98, f);
}

export function shortWeapon(value?: string) {
  const name = value?.trim().split(/[，,。；;、\n]/)[0].trim() ?? "";
  if (!name) return "";
  if (/^(徒手|空手|赤手空拳|无武器)/.test(name)) return "徒手";
  const quoted = value?.match(/[「《“]([^」》”]{1,10})[」》”]/);
  if (quoted) return quoted[1];
  if (Array.from(name).length <= 10 && !/^(左手|右手|双手|单手|手持|手握|握着|持有|一把|一柄)/.test(name)) return name;
  const noun = name.match(/双手剑|单手剑|直剑|长剑|短剑|重剑|细剑|双剑|太刀|长刀|短刀|弯刀|匕首|短刃|飞轮|圆盾|长枪|长矛|长戟|长弓|短弓|手弩|法杖|魔杖|重锤|战锤|大锤|战斧|拳套|长鞭|手枪|步枪|火炮|剑|刀|枪|矛|杖|锤|弓|弩|鞭|斧|盾|刃|炮|扇|棍/);
  if (noun) return noun[0];
  return name.match(/\b(?:longsword|sword|dagger|staff|spear|bow|hammer|axe|rifle|pistol)\b/i)?.[0] ?? "";
}

// Measure visible ink once. Generated sheets may bake weapons into the body.
const bounds = new WeakMap<HTMLCanvasElement, {top:number,height:number,axis:number,width:number,center:number}>();
export function standingBounds(body: HTMLCanvasElement) {
  const saved = bounds.get(body);
  if (saved) return saved;
  const n = body.width;
  const pixels = body.getContext("2d")!.getImageData(0,0,n,n).data;
  let top=n, bottom=0, minX=n, maxX=0;
  for(let y=0;y<n;y++){
    let count=0;
    for(let x=0;x<n;x++) if(pixels[(y*n+x)*4+3]>80) {
      count++;
      minX=Math.min(minX,x);
      maxX=Math.max(maxX,x+1);
    }
    if(count>3){top=Math.min(y,top);bottom=y+1}
  }
  // Estimate stance from the lower legs, ignoring hair, weapons and padding.
  let sum=0, count=0;
  for(let y=Math.floor(bottom-(bottom-top)*.16);y<bottom;y++){
    let left=n,right=-1;
    for(let x=0;x<n;x++)if(pixels[(y*n+x)*4+3]>128){
      left=Math.min(left,x);right=x;
    }
    if(right-left>n*.14){sum+=(left+right)/2;count++}
  }
  const axis=count?Math.max(-.1,Math.min(.1,sum/count/n-.5)):0;
  const result = bottom>top ? {top:top/n,height:(bottom-top)/n,axis,width:(maxX-minX)/n,center:(minX+maxX)/(2*n)} : {top:0,height:1,axis:0,width:1,center:.5};
  bounds.set(body,result);
  return result;
}

// Fit the visible silhouette, keeping the stance centred unless a long weapon needs room.
export function fitPose(b:ReturnType<typeof standingBounds>, width:number, height:number, limit:number) {
  const size=Math.min(limit,width/b.width,height/b.height);
  const margin=Math.max(0,(width-b.width*size)/2);
  const offset=(b.center-.5-b.axis)*size;
  const left=Math.max(-margin,Math.min(margin,offset))-b.center*size;
  return {size,left,top:-(b.top+b.height)*size,axis:left+(.5+b.axis)*size};
}
