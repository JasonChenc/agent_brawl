import { feedback } from "./combatFeedback";
// Shared combat cues for characters without a personal effects atlas.
export function contactFlash(
  c: CanvasRenderingContext2D,
  tint: string,
  progress: number,
  impact: boolean,
  calm: boolean,
  accent = "#fff4cf",
) {
  const p = calm ? 0.45 : Math.max(0, Math.min(progress, 1));
  if (!impact && !calm && feedback(c, "spark", p, 0, 0, 14 + p * 24)) return;
  if (impact && !calm && feedback(c, "hit", p, 0, 0, 84)) return;
  c.save();
  c.globalAlpha *= impact ? 1 - p * p : 0.45 + p * 0.5;
  const radius = impact ? 5 + p * 32 : 5 + p * 7;
  c.fillStyle = tint;
  c.strokeStyle = tint;
  c.lineWidth = 2;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.stroke();
  for (let j = 0; j < 8; j++) {
    c.rotate(Math.PI / 4);
    const length = impact ? (j % 2 ? 14 : 24) * (1 - p) : 4;
    c.fillStyle = tint;
    c.fillRect(radius - 2, -2, length + 3, 4);
    c.fillStyle = accent;
    c.fillRect(radius - 1, -1, length, 2);
  }
  const core = impact ? 10 * (1 - p) : 3 + p * 3;
  c.fillRect(-core, -2, core * 2, 4);
  c.fillRect(-2, -core, 4, core * 2);
  c.restore();
}

// Local coordinates: 100-unit tile. Combat supplies position, angle and hit timing.
export function skillFx(c:CanvasRenderingContext2D,k:string,t:number,color:string){
  const tau=Math.PI*2, a=t*tau, r=14+31*t;
  c.lineCap="round";
  c.lineJoin="round";
  c.shadowColor=color;
  c.shadowBlur=7;
  function glow(w:number){
    c.strokeStyle=color;c.lineWidth=w;c.stroke();
    c.strokeStyle="#fff";c.lineWidth=w*.24;c.stroke();
  }
  function line(points:number[],w=6){
    c.beginPath();c.moveTo(points[0],points[1]);
    for(let j=2;j<points.length;j+=2)c.lineTo(points[j],points[j+1]);
    glow(w);
  }
  function arc(radius:number,start=0,end=tau,w=5){
    c.beginPath();c.arc(0,0,radius,start,end);glow(w);
  }
  function sparks(n:number,d:number){
    for(let j=0;j<n;j++){
      c.rotate(tau/n);
      line([d,0,d+5+4*Math.sin(j*7+a),0],3);
    }
  }
  switch(k){
    case "link":line([-50,0,-25,8*Math.sin(a),0,-6,25,6*Math.cos(a),50,0],5);break;
    case "beam":case "sweep":case "cross":
      line([-50,0,50,0],k==="sweep"?16:11);
      for(const y of [-12,12])line([-50+t*65,y,-21+t*65,y],3);
      break;
    case "wall":
      for(let j=-40;j<=40;j+=10)line([-9,j,10+6*Math.sin(a+j),j-3],9);
      line([0,-48,0,48],6);break;
    case "fan":
      for(const v of [-1,0,1])line([-46,0,23,v*32,40,v*40],4);
      c.translate(-12,0);arc(49,-.92,.92,9);break;
    case "combo":arc(39,-1.4+t,1.4+t,9);arc(29,-1,1,3);break;
    case "spin":for(let i=0;i<3;i++){c.rotate(tau/3);arc(40,a,a+1.6,9)}break;
    case "ring":arc(45);arc(20);sparks(12,30);break;
    case "pulse":arc(r);arc(r*.65,0,tau,3);break;
    case "field":arc(44);arc(30);c.rotate(a);sparks(8,21);break;
    case "counter":line([0,-40,31,-26,24,10,0,37,-24,10,-31,-26,0,-40]);arc(13);break;
    case "swap":c.scale(.62,1);arc(42);arc(32,a,a+4);break;
    case "mine":arc(30);line([-21,13,0,-22,21,13,-21,13]);arc(5);break;
    case "rain":line([14,-44,0,6],10);c.translate(0,8);sparks(7,r*.5);break;
    case "blast":arc(r);sparks(10,r*.78);break;
    case "returner":c.rotate(a);arc(25,0,4.8,9);line([25,0,35,15,12,9]);break;
    case "homing":arc(12);line([-36,9,-22,-5,-13,0]);break;
    case "thrust":line([-49,0,46,0]);line([19,-10,46,0,19,10]);break;
    case "burst":
      line([-31,0,19,0],10);
      for(const y of [-9,9])line([-44+6*t,y,-18,y],2);
      break;
    case "bolt":
      for(const side of [-1,1]){
        line([-41,0,-12,side*(6+2*Math.sin(a)),9,side*11,32,0],5);
      }
      line([-22,0,25,0],8);
      break;
    default:line([-40,0,24,0],8);line([1,-12,25,0,1,12]);break;
  }
}
