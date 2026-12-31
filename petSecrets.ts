import {feedback} from "./combatFeedback";
const paw = [
  "  kk  kk  ", " kwwkkwwk ", " kwpkkpwk ", "kkwwwwwwkk",
  "kwkwwwwkwk", "kpkwwwwkpk", "kwwkppkwwk", " kwwppwwk ",
  " kwppppwk ", " kwwwwwwk ", "  kkkkkk  "
]
const heart = [
  " kk  kk ", "kwwkkppk", "kwpppppk", "kppppppk",
  " kppppk ", "  kppk  ", "   kk   "
]
const colors: Record<string,string> = {k:"#682f58",w:"#fff6e6",p:"#ff789d"}

/** Foreground overlay after drawPet, in the same 64x64 space. Loops every 90 ticks at 30 fps. */
export function drawPetSecret(c:CanvasRenderingContext2D,id:number,tick:number) {
  if (tick<0 || !Number.isFinite(tick) || !Number.isInteger(id) || id<10 || id>15) return
  const t=Math.floor(tick)%90, a=t*Math.PI/45
  const {sin,cos,round}=Math
  const phase=t%30/30
  if(id===10&&feedback(c,"wings",phase,32,31,74,60)){
    feedback(c,"halo",phase,32,6,28,13)
    return
  }
  if(id===11&&feedback(c,"soul",phase,12,21,28,33))return
  if(id===12&&feedback(c,"moon",phase,12,12,24)){
    for(let i=0;i<4;i++)feedback(c,"spark",phase,32+27*cos(a*2+i*1.57),35+23*sin(a*2+i*1.57),10)
    return
  }
  if(id===13&&feedback(c,"spark",phase,32+27*cos(a),31+25*sin(a),14)){
    for(let i=1;i<5;i++)feedback(c,"spark",phase,32+27*cos(a+i*Math.PI*.4),31+25*sin(a+i*Math.PI*.4),14)
    return
  }
  if(id===14&&feedback(c,"paw",phase,56,20+3*cos(a*5),22))return
  if(id===15&&feedback(c,"paw",phase,24+2*cos(a*3),50,16)){
    feedback(c,"paw",phase,40-2*cos(a*3),50,16)
    for(const side of [-1,1])feedback(c,"heart",phase,32+side*22,29-22*phase,14)
    return
  }
  const rect=(color:string,x:number,y:number,w=1,h=1)=>{
    c.fillStyle=color
    c.fillRect(round(x),round(y),w,h)
  }
  function sprite(rows:string[],x:number,y:number) {
    rows.forEach((row,j)=>{
      for(let i=0;i<row.length;i++) if(row[i]!==" ") rect(colors[row[i]],x+i,y+j)
    })
  }
  function star(x:number,y:number,r:number,color="#ffe480"){
    rect(color,x-r,y,2*r+1)
    rect(color,x,y-r,1,2*r+1)
    if(r>=3) rect(color,x-1,y-1,3,3)
    rect("#fff",x,y)
  }
  c.save()
  switch(id){
    case 10: {
      const lift=sin(a*3)
      // Feather tips travel further than the roots.
      for(const side of [-1,1]){
        for(let j=2;j>=0;j--){
          const length=16-j*3
          for(let i=0;i<=length;i++){
            const u=i/length,x=32+side*(15+i)
            const y=36+j*4-u*(11-j*4+6*lift)-3*sin(u*Math.PI)
            const h=round(1+3*sin(Math.PI*u))
            rect("#61538d",x,y-h-1,1,h*2+3)
            rect("#aadfff",x,y-h,1,h*2+1)
            rect("#fffdf0",x,y-h,1,h+1)
          }
        }
        star(32+side*17,38,3)
      }
      for(let x=-10;x<=10;x++){
        const dy=round(2*Math.sqrt(1-x*x/100))
        const y=6+sin(2*a)
        rect("#ffbd48",32+x,y+dy,1,2)
        rect("#fff7ab",32+x,y-dy)
      }
      star(32+9*cos(a),6+2*sin(a),2)
      break
    }
    case 11: {
      const base=13+2*sin(a*2)
      for(let j=0;j<3;j++){
        const h=round((j===1?21:13)+3*sin(a*6+j*2))
        for(let i=0;i<h;i++){
          const u=i/h
          const x=base+(j-1)*5+u*3*sin(a*5+u*6+j)
          const w=round((j===1?5:3)*Math.sqrt(1-u)*(1-.3*cos(u*7)))
          const y=31-i+2*sin(a*3)
          rect("#3548cd",x-w-1,y,2*w+3)
          rect("#169aff",x-w,y,2*w+1)
          if(w>0)rect("#56ffff",x-w+1,y,2*w-1)
          if(w>1 && u<.55)rect("#efffff",x-w+2,y,2*w-3)
        }
      }
      for(let i=0;i<4;i++)star(5+i*5+sin(a*4+i),24-(t+i*6)% 22.5,1,"#80faff")
      break
    }
    case 12: {
      // A moving moonlit rim leaves the rabbit's eyes and markings clear.
      const y=11+2*sin(a*2)
      for(let i=-8;i<=8;i++){
        const w=round(Math.sqrt(64-i*i))
        const cut=round(Math.sqrt(Math.max(0,49-(i+3)**2)))
        const width=Math.min(2*w+1,w+5-cut)
        if(width<=0)continue
        rect("#92bcff",11-w,y+i,width)
        if(width>1)rect("#fffcec",12-w,y+i,width-1)
      }
      for(let i=0;i<50;i++){
        const b=a*2+i*.1
        const x=33+27*cos(b),py=35+23*sin(b)
        rect(i<20?"#a4dfff":"#f5ffff",x,py,i<32?1:2,2)
        if(i%15===0)star(x,py,2,"#ccfaff")
      }
      star(16,9+sin(a*3),3,"#ffedb6")
      break
    }
    case 13: {
      for(let i=0;i<5;i++){
        const b=a+i*Math.PI*.4
        const color=i%2?"#80fff6":"#ffe181"
        for(let j=5;j>0;j--){
          const q=b-j*.075
          rect(color,32+27*cos(q),31+25*sin(q),j<3?2:1)
        }
        star(32+27*cos(b),31+25*sin(b),3+round(sin(4*b)),color)
      }
      break
    }
    case 14: {
      const wave=sin(5*a),y=17+3*cos(5*a)
      sprite(paw,52+2*wave,y)
      rect("#ffdf73",52+2*wave,y-6,2,4)
      rect("#fff6bb",57+2*wave,y-5,2,3)
      rect("#fff6bb",59+2*wave,y-6,2,2)
      star(50,11+sin(3*a),2)
      break
    }
    case 15: {
      const squeeze=round(2*cos(3*a))
      sprite(paw,22+squeeze,46)
      sprite(paw,36-squeeze,46)
      sprite(heart,30,46-2*sin(3*a))
      for(let i=0;i<2;i++){
        const u=((t+i*15)%30)/30
        sprite(heart,30+(i?1:-1)*(21+3*sin(u*Math.PI)),26-24*u)
      }
      break
    }
  }
  c.restore()
}
