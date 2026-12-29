import React from "react";
import { secretArt } from "./secretFx";

export function SecretIcon({id,size=36}:{id:number;size?:number}) {
  const art = secretArt[id];
  if (!art) return null;
  return <svg width={size} height={size} viewBox="0 0 17 17" aria-hidden="true"
    shapeRendering="crispEdges" style={{verticalAlign:"middle",flexShrink:0}}>
    {art.paths.map((d,i)=>d && <path key={i} d={d} fill={art.colors[i]}/>)}
  </svg>;
}
