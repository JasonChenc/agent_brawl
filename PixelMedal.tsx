import React from "react";
import "./medal.css";

// Eleven-pixel emblems. Each row is a bit mask, left to right.
const symbols:Record<string,number[]>={
 museVictories:[32,48,112,508,2047,1022,508,216,396,518,0],
 wins:[0x1fc,0x777,0x555,0x555,0x3fe,0xf8,0x70,0x20,0x70,0x1fc,0],
 games:[0x401,0x603,0x306,0x18c,0xd8,0x70,0x2da,0x18c,0x306,0x492,0x401],
 blocks:[0x20,0xf8,0x3fe,0x322,0x322,0x322,0x1a4,0xd8,0x70,0x20,0],
 perfect:[0,0,0xf8,0x104,0x272,0x4f9,0x272,0x104,0xf8,0,0],
 counters:[0x40,0xc0,0x1fc,0x3fe,0x183,0xc3,0x43,6,0x1c,0x70,0],
 breaks:[0x7fc,0x398,0x310,0x36e,0x2de,0x18c,0x124,0x48,0x30,0x20,0],
 crits:[0x20,0x124,0x174,0xf8,0x1fc,0x7ff,0x1fc,0xf8,0x174,0x124,0x20],
 close:[0,0x18c,0x3de,0x7ff,0x7df,0x70f,0x3fe,0x1fc,0xf8,0x70,0x20],
 underdog:[0x20,0x70,0xf8,0x1dc,0x38e,0x20,0x70,0xf8,0x1dc,0x38e,0],
 streak:[0x1c,0x38,0x70,0xe0,0x1fc,0x3f8,0x70,0xe0,0xc0,0x80,0],
 extreme:[0x20,0x70,0xd8,0x18c,0x326,0x473,0x326,0x18c,0xd8,0x70,0x20],
 revenge:[0,0xfe,0x18e,0x31e,0x300,0x303,0x3,0x3c6,0x38c,0x3f8,0],
 defend:[0,0x36c,0x36c,0x3fc,0x1f8,0x1f8,0x1b8,0x198,0x198,0x39c,0],
 days:[0x20,0x222,0x88,0x70,0xf8,0x5fd,0xf8,0x70,0x88,0x222,0x20],
 w0:[7,0xf,0x1e,0x3c,0x78,0xf0,0x2e0,0x1c0,0x280,0x640,0x400],
 w1:[0x8,0x1c,0x3e,0x1c,0x28,0x50,0xa0,0x140,0x280,0x500,0x200],
 w2:[0x20,0x222,0x777,0x7ff,0x777,0x222,0x20,0x20,0x20,0x20,0x70],
 w3:[0,0,0x1f8,0x3fc,0x7ff,0x52b,0x7ff,0x3fc,0x180,0x180,0],
 w4:[0x40,0x20,0x90,0x108,0x20a,0x7ff,0x20a,0x108,0x90,0x20,0x40],
 w5:[0x38,0x60,0xc0,0x180,0x180,0x18a,0x387,0x18a,0xdc,0x78,0]
};
const paths=Object.fromEntries(Object.entries(symbols).map(([key,rows])=>[key,
 rows.map((bits,y)=>Array.from({length:11},(_,x)=>bits&(1024>>x)?'M'+(x+7)+' '+(y+7)+'h1v1h-1z':'').join('')).join('')]));
function BronzeShield() {
  return <>
    <path fill="#170f20" d="M9 0h7v1h4v1h4v14h-2v3h-3v2h-2v2h-3v2h-3v-2H8v-2H6v-2H3v-3H1V2h4V1h4z"/>
    <path fill="#923e2b" d="M9 1h7v1h4v1h3v12h-2v3h-3v2h-2v2h-3v2h-1v-2H9v-2H7v-2H4v-3H2V3h3V2h4z"/>
    <path fill="#f28a4e" d="M9 1h7v1h4v1h3v10h-2v3h-2v2h-3v2h-3v2h-1v-1H9v-2H7v-2H5v-3H3V4h2V2h4z"/>
    <path fill="#ffcc88" d="M9 1h7v1H9zM5 2h4v1H5zM2 3h3v2H3v8H2zM5 16h2v2H5zM20 3h3v1h-3z"/>
    <path fill="#683031" d="M9 3h7v1h5v10h-2v3h-3v2H9v-2H6v-3H4V4h5z"/>
    <path fill="#281829" d="M9 4h7v1h4v9h-1v3h-3v1H9v-1H6v-3H5V5h4z"/>
    <path className="pm-rim" fill="#fff5cf" d="M3 5h1v2H3zM21 5h1v2h-1zM10 2h5v1h-5zM18 17h2v1h-2z"/>
  </>;
}

function SilverWings() {
  return <>
    {[false,true].map(right => (
      <g key={String(right)} transform={right ? "translate(25 0) scale(-1 1)" : undefined}>
        <g className="pm-wing">
          <path fill="#10152e" d="M0 1h2v2h2v2h3v2h2v13H5v-2H3v-3H1v-4h1V9H0z"/>
          <path fill="#659ad3" d="M0 2h1v2h3v2h3v12H4v-3H2v-3h2v-1H3V9H1V8H0z"/>
          <path fill="#eaffff" d="M0 2h1v2h3v2h3v3H5V8H3V7H1V6H0zM2 10h2v1h3v2H4v-1H2zM3 14h3v2H5v-1H3z"/>
        </g>
      </g>
    ))}
    <path fill="#304978" stroke="#10152e" d="M10 2h5v2h3v2h2v12h-2v2h-2v2h-2v2h-3v-2H9v-2H7v-2H5V6h2V4h3z"/>
    <path fill="#9edffc" d="M10 2h5v2h3v2h2v11h-2v2h-3v2h-5v-2H7v-2H5V6h2V4h3z"/>
    <path fill="white" d="M10 2h5v2h-5zM7 4h3v1H7zM5 6h1v9H5zM18 16h2v1h-2z"/>
    <path fill="#122441" d="M9 5h7v1h3v11h-2v1H8v-1H6V6h3z"/>
  </>;
}

function GoldCrown() {
  return <>
    <path fill="#241327" d="M11 0h3v2h2v2h2V3h2V1h5v6h-1v5h-2v8h1v4H2v-4h1v-8H1V7H0V1h5v2h2v1h2V2h2z"/>
    <path fill="#b56420" d="M11 1h3v2h1v2h4V4h2V2h3v5h-1v5h-2v9h1v2H3v-2h1v-9H2V7H1V2h3v2h2v1h4V3h1z"/>
    <path fill="#ffca39" d="M11 1h3v2h1v2h4V4h2V2h3v3h-2v6h-2v8H5v-8H3V5H1V2h3v2h2v1h4V3h1zM3 20h19v2H3z"/>
    <path fill="#fff6a5" d="M1 2h3v2H1zM21 2h3v2h-3zM4 5h2v2H4zM6 5h4v1H6zM5 8h1v8H5zM3 20h3v1H3zM19 20h3v1h-3z"/>
    <path fill="#331929" d="M8 6h9v1h2v12H6V7h2z"/>
    <path fill="#da3445" d="M12 2h1v1h1v2h-1v1h-1V5h-1V3h1z"/>
    <path className="pm-star" fill="#fffbd0" d="M12 0h1v2h2v1h-2v2h-1V3h-2V2h2z"/>
  </>;
}

const frames = [BronzeShield, SilverWings, GoldCrown];
const highlights = ["#ffe2b5", "#efffff", "#fff5a6"];

export function PixelMedal({stat,tier}:{stat:string,tier:number}) {
  const idx=stat==="museVictories"?6:Object.keys(symbols).filter(k=>k!=="museVictories").indexOf(stat);
  if(idx>=0 && tier>=0 && tier<=2)return <svg className="pixel-medal" width="26" height="26" viewBox={`${idx%5*64} ${Math.floor(idx/5)*64} 64 64`} aria-hidden="true">
    <image className="pm-rim" href={`/shared/hd/badge${tier+1}.png`} width="320" height="320"/>
    {stat==="museVictories" && <g transform="translate(96 96)" stroke="#281b43" strokeWidth="2" fill={highlights[tier]}>
      <path d="M0 -19 5 -6 19 -5 8 4 12 18 0 10 -12 18 -8 4 -19 -5 -5 -6Z"/>
      <path fill="#fff8d4" stroke="none" d="M0 -12 3 -2 10 0 3 2 0 10 -3 2 -10 0 -3 -2Z"/>
    </g>}
  </svg>;
  const Frame = frames[tier];
  return <svg className="pixel-medal" width="26" height="26" viewBox="0 0 25 25"
    shapeRendering="crispEdges" aria-hidden="true">
    <Frame/>
    <g fill={highlights[tier]}>
      {tier===0 ? <path d="M4 8h2v2H4zM19 8h2v2h-2zM10 3h5v1h-5z"/> :
       tier===1 ? <path d="M0 6h5v2H2V7H0zM20 6h5v1h-2v1h-3zM2 10h4v1H2zM19 10h4v1h-4z"/> :
       <path d="M1 13h2v3h2v2h2v2H4v-2H2v-2H1zM24 13h-2v3h-2v2h-2v2h3v-2h2v-2h1z"/>}
    </g>
    <path fill="#180f28" d={paths[stat]} transform={tier===2?"translate(0 1)":undefined}/>
    <path fill={highlights[tier]} d={paths[stat]} transform={tier === 2 ? undefined : "translate(0 -1)"}/>
    {Array.from({length:tier+1}, (_,i) => (
      <g key={i} transform={`translate(${12-tier*3+i*6} ${tier === 2 ? 20 : 19})`}>
        <path fill="#442138" d="M-2 -1h5v3h-5z"/>
        <path className="pip" style={{animationDelay:(.26+i*.13)+"s"}}
          fill={highlights[tier]} d="M-1 0h3v1h-3z"/>
      </g>
    ))}
  </svg>;
}
