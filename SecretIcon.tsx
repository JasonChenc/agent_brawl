import React from "react";
import { secretArt } from "./secretFx";

export function SecretIcon({id,size=36}:{id:number;size?:number}) {
  const art = secretArt[id];
  if (!art) return null;
  return <svg width={size} height={size} viewBox="0 0 17 17" aria-hidden="true"
    shapeRendering="crispEdges" style={{verticalAlign:"middle",flexShrink:0}}>
    <path fill="#271e37" d="M1 4V1h3V0H0v4zM13 0h4v4h-1V1h-3zM0 13h1v3h3v1H0zM13 16h3v-3h1v4h-4z"/>
    <path fill={art.colors.at(-1)} d="M0 0h3v1H1v2H0zM14 0h3v3h-1V1h-2zM0 14h1v2h2v1H0zM14 16h2v-2h1v3h-3z"/>
    {art.paths.map((d,i)=>d && <path key={i} d={d} fill={art.colors[i]}/>)}
  </svg>;
}
