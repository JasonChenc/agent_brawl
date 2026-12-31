import React from "react";
import {honors} from "./career";
import {tr} from "./i18n";
import "./honor.css";

// Left crest, mirrored on the right. Each silhouette belongs to one title.
const crests = [
 ["#ff8565","M0 1h3v2h3v2h4v2h4v3H9v2H7V9H5V7H3V5H1z M2 10h3v2h2v2H4v-2H2z"],
 ["#91caff","M2 2h11v8h-2v2H9v2H6v-2H4v-2H2z M4 4v5h2v2h3V9h2V4z"],
 ["#b59aff","M0 4h13v2H3z M3 7h12v2H6z M7 10h7v2h-4z"],
 ["#ffbf68","M7 0h2v5h2v2h5v2h-5v2H9v5H7v-5H5V9H0V7h5V5h2z"],
 ["#ef8dac","M1 4h3V2h7v2h3v8h-3v2H4v-2H1z M4 5v6h7V5z M6 7h3v2H6z"],
 ["#bd99ff","M6 0h3v3h2v2h2v6h-2v2H9v3H6v-3H4v-2H2V5h2V3h2z M6 5v6h3V5z"],
 ["#6ee6ed","M0 13L6 2H9L3 13z M5 13L11 2H14L8 13z M10 13l4-7h2l-3 7z"],
 ["#ffce71","M1 4h2v2h2v2h1V5h1V2h2v3h1v3h1V6h2V4h2v4h-2v3H3V8H1z M3 12h10v2H3z"],
 ["#ff7790","M1 4h2V2h4v2h2V2h4v2h2v5h-2v2h-2v2H9v2H7v-2H5v-2H3V9H1z"],
 ["#8ceabb","M2 7l6-6 6 6h-4L8 5 6 7z M2 14l6-6 6 6h-4l-2-2-2 2z"],
 ["#bdf9ff","M1 6l4-4h6l4 4-7 9z M5 6l3 5 3-5z"],
 ["#ffdf84","M0 1h4v2h4v2h4v2h4v3h-5V8H7V6H4V4H0z M2 7h3v2h4v2h4v2H8v-2H5V9H2z M6 13h4v2H6z"],
 ["#fff098","M8 0h6L9 6h5L3 16l3-7H2z"],
 ["#9dd8ff","M1 2h3v3h2V2h3v3h2V2h3v5h-2v5h2v2H1v-2h2V7H1z M6 9v4h3V9z"],
 ["#ff8b67","M0 7l7-6v4h5v2h2v6h-3V9H7v4z"],
 ["#ffcf81","M1 1h3l10 11v3h-3L1 4z M1 15v-3L12 1h3v3L4 15z"]
];
export function HonorPlate({id}:{id:number}){
 if(id===16)return <span className="honorPlate" data-motion={2} data-rare style={{color:"#ffda82"}}>✦ {tr(honors[id])} ✦</span>;
 if(!Number.isInteger(id)||!crests[id])return null;
 const [color]=crests[id];
 const crest=<svg aria-hidden="true" viewBox={`${id%4*64} ${Math.floor(id/4)*64} 64 64`}><image href="/shared/hd/titles.png" width="256" height="256"/></svg>;
 return <span className="honorPlate" data-motion={id%4} data-rare={id>=8} style={{color}}>
 {crest}<span>{tr(honors[id])}</span>{crest}</span>
}

export function TitlePicker({career,saving,error,wear}) {
  const titles:number[]=career.titles??[];
  const current=career.title??-1;
  const [open,setOpen]=React.useState(false);
  const trigger=React.useRef<HTMLButtonElement>(null);
  return <div className="titlePicker"
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setOpen(false)}}
    onKeyDown={e=>{
      if(open && e.key==="Escape"){e.preventDefault();setOpen(false);trigger.current?.focus()}
    }}>
    <button type="button" ref={trigger} className="titleTrigger" aria-expanded={open}
      disabled={saving||!titles.length} onClick={()=>setOpen(!open)}>
      {honors[current]?<HonorPlate id={current}/>:tr(titles.length?"不佩戴称号":"称号未解锁")}
      {!!titles.length && <span aria-hidden="true">▾</span>}
    </button>
    {open && <div className="titleOptions" role="group" aria-label={tr("称号")}>
      {[-1,...titles].map(id=><button key={id} type="button" data-title={id}
        aria-pressed={current===id} onClick={()=>{
          setOpen(false);
          trigger.current?.focus({preventScroll:true});
          if(id!==current)wear(id);
        }}>
        {id<0?tr("不佩戴称号"):<HonorPlate id={id}/>}
        {current===id && <span aria-hidden="true">✓</span>}
      </button>)}
    </div>}
    {error && <span role="alert">{error}</span>}
  </div>
}
