const files=["rankset","circles","pets","friends","bodyfx","weapons","petmotion"] as const;
export const atlases=Object.fromEntries(files.map(name=>{
  if(typeof Image==="undefined")return [name,null];
  const img=new Image();
  img.src="/shared/"+name+".png";
  return [name,img];
})) as Record<typeof files[number],HTMLImageElement>;
export const artReady=Promise.allSettled(Object.values(atlases).map(img=>img?.decode()));

const colors=new Map<string,HTMLCanvasElement>();
export function coloredTile(kind:"weapons",row:number,col:number,tint:string,accent="#ffffff",hd?:HTMLImageElement){
 const key=[kind,row,col,tint,accent,!!hd].join("/");
 const hit=colors.get(key);
 if(hit)return hit;
 const tile=document.createElement("canvas");const size=512;tile.width=tile.height=size;
 const ctx=tile.getContext("2d")!;
 const source=hd??atlases[kind];
 if(!source.naturalWidth)return tile;
 ctx.drawImage(source,col*size,row*size,size,size,0,0,size,size);
 const pixels=ctx.getImageData(0,0,size,size),d=pixels.data;
 const rgb=(s:string)=>[1,3,5].map(i=>parseInt(s.slice(i,i+2),16));
 const base=rgb(tint),hi=rgb(accent);
 for(let i=0;i<d.length;i+=4){
   if(!d[i+3] || (kind==="weapons" && d[i+2]-d[i]<32))continue;
   const v=(d[i]+2*d[i+1]+d[i+2])/1020;
   for(let j=0;j<3;j++)d[i+j]=v<.64?base[j]*v/.64:base[j]+(hi[j]-base[j])*(v-.64)/.36;
 }
 ctx.putImageData(pixels,0,0);
 if(colors.size>=48)colors.delete(colors.keys().next().value!);
 colors.set(key,tile);
 return tile;
}

const detailed = new Map<string, HTMLImageElement>();
export function detailSheet(name: "rankset" | "circles" | "particles") {
  let image = detailed.get(name);
  if (!image) {
    image = new Image();
    image.src = "/shared/hd/" + name + (name === "particles" ? ".webp" : ".png");
    detailed.set(name, image);
  }
  return image;
}
