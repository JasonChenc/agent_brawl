// Local units are sprite pixels. Keep the caller's backing-store scale.
export function weaponPortrait(c: CanvasRenderingContext2D, id: number, tick: number, still: boolean) {
  drawWeapon(c,id,tick,still)
}

type Held = { colors: string[], attack: number }

function drawWeapon(c: CanvasRenderingContext2D, id: number, tick: number, still: boolean, held?: Held) {
  const palette = held?.colors ?? [
    ["#173790","#168dec","#66edff"], ["#531399","#a04efa","#f6aaff"],
    ["#8b183c","#f34334","#ffb050"], ["#a93e19","#ff9222","#ffed83"],
    ["#075457","#10bc89","#97ffbc"], ["#811751","#ed398a","#ffa7df"]
  ][id]
  if (!palette) return
  const [deep, hue, light] = palette
  const ink="#121325", dark="#292943", steel="#505a80", mid="#869dc0",
    silver="#c2e2ef", white="#fffef1", bronze="#864027", gold="#e69839", sun="#ffe693"
  const phase = (still ? 0 : tick) * Math.PI / 45
  const wave = Math.sin(phase)
  const angle = held ? 0 : [-.39,-.29,-.2,-.19,0,-.52][id] + wave*.012
  const u=Math.cos(angle), v=Math.sin(angle)
  const offset=held ? 0 : [0,9,14,0,13,0][id]+wave*1.6
  let sx=1, sy=1

  // Scan-convert after rotation so edges stay on the pixel grid.
  function p(color:string,...a:number[]) {
    let top=Infinity, bottom=-Infinity
    for(let i=0;i<a.length;i+=2){
      const x=a[i]*sx, y=a[i+1]*sy
      a[i]=u*x-v*y
      a[i+1]=v*x+u*y+offset
      top=Math.min(top,a[i+1])
      bottom=Math.max(bottom,a[i+1])
    }
    c.fillStyle=color
    const hits:number[]=[]
    for(let y=Math.ceil(top-.5)+.5;y<bottom;y++){
      hits.length=0
      for(let i=0,j=a.length-2;i<a.length;j=i,i+=2){
        if((a[i+1]>y)!==(a[j+1]>y))
          hits.push(a[i]+(y-a[i+1])*(a[j]-a[i])/(a[j+1]-a[i+1]))
      }
      hits.sort((a,b)=>a-b)
      for(let i=0;i<hits.length;i+=2){
        const x=Math.round(hits[i]), w=Math.round(hits[i+1])-x
        if(w) c.fillRect(x,y-.5,w,1)
      }
    }
  }
  function box(color:string,x:number,y:number,w:number,h:number){
    p(color,x,y,x+w,y,x+w,y+h,x,y+h)
  }
  function band(x:number,w:number,h:number){
    box(ink,x-1,-h-1,w+2,2*h+2)
    box(bronze,x,-h,w,2*h)
    box(gold,x,-h,w,h*1.45)
    box(sun,x,-h+1,w,2)
    box(white,x,-h+1,2,2)
  }
  function grip(x:number,end:number){
    box(ink,x,-7,end-x,14)
    for(let i=x;i<=end-7;i+=7){
      p(dark,i,-5,i+6,-5,i+3,5,i-3,5)
      p(steel,i,-5,i+6,-5,i+4,-2,i-1,-1)
    }
    band(x-4,5,8)
    band(end-3,5,8)
  }
  function jewel(x:number,y:number,r:number,h=r){
    function cut(color:string,w:number,b:number){
      p(color,x-w,y,x,y-b,x+w,y,x,y+b)
    }
    cut(ink,r+4,h+4)
    cut(gold,r+2,h+2)
    cut(deep,r,h)
    p(hue,x-r,y,x,y-h,x+r*.62,y,x,y+h*.72)
    p(light,x-r,y,x,y-h,x-r*.17,y+h*.16)
    p(white,x-r*.55,y-h*.31,x,y-h,x-r*.2,y-h*.24)
    box(light,x+1,y+h*.45,2,2)
  }
  function spark(x:number,y:number){
    const r=2+4*Math.pow((1+Math.cos(phase*2))*.5,5)
    p(white,x-r,y,x-1,y-1,x,y-r,x+1,y-1,x+r,y,x+1,y+1,x,y+r,x-1,y+1)
  }
  c.save()
  if(id===0 || id===5){
    const dagger=id===5, g=dagger?-22:-52, tip=dagger?91:121
    const end=dagger?-79:-108
    grip(end,g)
    jewel(end-3,0,6)
    if(dagger){
      p(ink,g,-13,18,-17,43,-10,tip,-4,53,14,18,18,23,12,0,17,g,10)
      p(mid,g,-11,18,-15,44,-8,tip-9,-3,51,12,23,15,28,9,0,14,g,8)
      p(steel,g,0,20,-3,tip-9,-3,47,8,15,8,0,12,g,7)
      p(white,g,-11,18,-15,44,-8,tip-9,-3,21,-10,g,-5)
      p(silver,1,-7,21,-10,44,-6,17,-2)
      p(hue,g,0,17,-3,52,-2,12,2,3,6)
    } else {
      p(ink,g,-14,78,-10,tip,0,78,10,g,14)
      p(silver,g,-12,78,-8,tip-8,0,78,8,g,12)
      p(steel,g,0,tip-8,0,74,6,g,9)
      p(mid,g,-9,75,-6,tip-8,0,g,0)
      p(white,g,-12,78,-8,tip-8,0,72,-6,g,-9)
      p(silver,-17,-9,19,-8,-2,0,-30,0)
      p(white,24,-8,31,-8,12,0,6,0)
      p(deep,g,-4,65,0,g,4)
      p(light,g,-2,48,0,g,1)
    }
    for(sy of [-1,1]){
      p(ink,g-9,0,g-5,-20,g+17,-31,g+9,-15,g+9,-9,g+24,0)
      p(bronze,g-7,0,g-3,-19,g+13,-27,g+4,-11,g+19,0)
      p(gold,g-7,0,g-3,-19,g+13,-27,g,-10,g+4,0)
      p(sun,g-5,-10,g-3,-19,g+13,-27,g,-16)
    }
    sy=1
    jewel(g,0,9)
    spark(dagger?18:69,dagger?-14:-8)
  } else if(id===1 || id===2){
    const axe=id===2
    box(ink,-119,-7,201,14)
    box(bronze,-117,-5,195,10)
    box(gold,-115,-4,189,3)
    box(sun,-115,-4,170,1)
    grip(-94,-36)
    jewel(-116,0,6)
    band(32,7,9)
    for(sy of [-1,1]){
      if(axe){
        p(ink,48,0,39,-19,16,-37,44,-47,76,-49,105,-40,118,-29,91,-26,83,0)
        p(mid,51,0,41,-20,21,-36,45,-45,76,-47,104,-38,113,-30,89,-28,80,0)
        p(white,21,-36,45,-45,76,-47,104,-38,113,-30,78,-41,47,-40)
        p(steel,51,0,41,-20,31,-32,64,-39,98,-32,85,-27,78,0)
        p(dark,51,0,46,-20,39,-29,68,-35,89,-31,78,-23,76,0)
        p(gold,55,0,52,-21,42,-28,63,-23,81,-29,73,-17,73,0)
        p(deep,59,0,57,-21,65,-17,72,-21,68,0)
        p(light,59,-40,69,-46,81,-45,68,-40)
      } else {
        p(ink,36,0,61,-24,85,-30,112,-19,86,-19,70,-13,61,0)
        p(gold,40,0,62,-22,85,-28,103,-21,84,-21,68,-14,59,0)
        p(sun,40,0,62,-22,85,-28,65,-18)
        p(bronze,46,0,67,-18,83,-21,68,-14,59,0)
        jewel(78,-24,4)
      }
    }
    sy=1
    if(axe){
      band(74,9,13)
      jewel(63,0,13)
      spark(51,-45)
    } else {
      jewel(52,0,8)
      jewel(90+wave*3,0,21,15)
      jewel(124+wave*2,0,4)
      spark(85+wave*3,-9)
    }
  } else if(id===3){
    box(ink,-84,-29,106,58)
    box(steel,-82,-26,99,52)
    for(const x of [-80,-63,-46]) band(x,8,30)
    box(ink,14,-23,74,46)
    for(const y of [-19,-6,7]){
      box(steel,20,y,64,10)
      box(silver,20,y,64,2)
      box(hue,43,y+4,37,3)
    }
    for(sy of [-1,1]){
      p(ink,-58,0,-43,-35,18,-35,49,-19,32,0)
      p(steel,-55,0,-41,-32,17,-32,45,-18,29,0)
      p(sy===1?silver:mid,-41,-32,17,-32,45,-18,7,-23,-46,-22)
      p(dark,-48,-17,12,-17,32,0,-53,0)
      for(let x=-40;x<-22;x+=7) p(hue,x,-14,x+4,-14,x+8,-5,x+4,-5)
    }
    sy=1
    band(67,7,25)
    band(78,12,27)
    box(ink,89,-21,7,42)
    box(hue,91,-17,3,34)
    box(light,91,-8-wave*6,3,16+wave*12)
    jewel(-6,0,17)
    spark(-11,-9)
  } else {
    const pull=held ? (held.attack<0 ? 62 : 24) : 34-10*Math.cos(phase)
    for(sx of [-1,1]){
      p(ink,0,pull-1.5,113,12,113,15,0,pull+1.5)
      p(silver,0,pull-.6,113,13,113,14,0,pull+.6)
      p(ink,0,-27,36,-35,63,-31,95,-5,118,16,103,15,79,-1,54,-12,31,-11,0,-15)
      p(bronze,0,-25,36,-33,62,-29,114,14,104,13,80,-3,54,-14,31,-13,0,-17)
      p(gold,0,-25,36,-33,62,-29,114,14,58,-23,32,-25)
      p(sun,4,-25,36,-33,62,-29,36,-29)
      p(deep,15,-22,40,-27,61,-23,91,3,54,-17,31,-15)
      p(light,31,-22,51,-23,69,-13,50,-20)
      jewel(36,-24,6)
      p(gold,95,5,119,16,108,4,109,10)
    }
    sx=1
    box(ink,-8,-28,16,15)
    if(held?.attack!==1){
      box(ink,-2,pull-91,4,91)
      box(sun,-1,pull-91,2,91)
      for(sx of [-1,1]){
        p(ink,0,pull-98,10,pull-76,0,pull-81)
        p(sx===1?mid:white,0,pull-94,7,pull-79,0,pull-84)
        p(deep,1,pull-22,7,pull-15,7,pull,1,pull-5)
        p(light,1,pull-20,6,pull-14,6,pull-10,1,pull-15)
      }
    }
    sx=1
    jewel(0,-21,8)
    spark(36,-27)
  }
  c.restore()
}


// Portrait coordinates: grip, effect point, rotation and pixels per source unit.
const mounts = [
  [-80, 0, 121, 0, -Math.PI/2, .17],
  [-65, 0, 124, 0, -Math.PI/2, .17],
  [-65, 0, 118, 29, -Math.PI/2, .18],
  [-24, 0, 96, 0, 0, .145],
  [0, -21, 0, -74, Math.PI/2, .18],
  [-50, 0, 91, -4, -Math.PI/2, .16],
]

const bounds = [
  [-121,121,-31,31], [-126,132,-32,32], [-126,118,-51,49],
  [-84,96,-35,35], [-119,119,-74,64], [-92,91,-31,31],
]
const sprites = new Map<string, HTMLCanvasElement>()

export function heldWeapon(c: CanvasRenderingContext2D, id: number, attack: number, colors: string[]) {
  const [gx,gy,tx,ty,rotation,size] = mounts[id]
  const key = [id, id===4 ? attack : 0, ...colors].join("/")
  let source = sprites.get(key)
  if (!source) {
    source = document.createElement("canvas")
    source.width = source.height = 288
    const ctx = source.getContext("2d")!
    ctx.translate(144,144)
    drawWeapon(ctx,id,0,true,{colors,attack})
    sprites.set(key,source)
  }

  c.save()
  c.rotate(rotation)
  // Fit the forward swing inside the sprite without moving the fist.
  const m = c.getTransform()
  let scale = size
  const [left,right,top,bottom] = bounds[id]
  for(const x of [left,right]){
    for(const y of [top,bottom]){
      const dx = m.a*(x-gx)+m.c*(y-gy)
      const dy = m.b*(x-gx)+m.d*(y-gy)
      if(dx) scale = Math.min(scale, (dx>0 ? c.canvas.width-1-m.e : 1-m.e)/dx)
      if(dy) scale = Math.min(scale, (dy>0 ? c.canvas.height-1-m.f : 1-m.f)/dy)
    }
  }
  c.scale(scale,scale)
  c.translate(-gx,-gy)
  c.imageSmoothingEnabled = true
  c.drawImage(source,-144,-144)
  const tip = c.getTransform().transformPoint({x:tx,y:id===4 && attack<0 ? -36 : ty})
  c.restore()
  return tip
}
