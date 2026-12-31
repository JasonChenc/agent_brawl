// Each strip supplies the visual identity. The target supplies geometry and timing.
const sourceTraits:Record<string,string>={
  bolt:"projectile head, body markings and wake",
  dash:"weapon silhouette, streak and impact motif, excluding the fighter",
  thrust:"piercing tip and trailing edge",
  combo:"blade edge, curved cut and afterimage",
  burst:"individual shot silhouette and fletching or wake",
  fan:"one distinct member of the spread, including its tip and markings",
  blast:"detonation core, fragments and rim",
  pulse:"wavefront cross section and concentric ripple pattern",
  beam:"beam core and its outer strands",
  spin:"rotating blade profile and arc texture",
  homing:"leading object and curved wake",
  returner:"spinning object's blades and central hub",
  mine:"trap emblem and trigger flare",
  counter:"guard emblem and retaliatory edge",
  link:"braided tether and glowing nodes",
  sweep:"moving ray edge and luminous core",
  wall:"advancing crest and material of the barrier",
  cross:"intersection and tips of the four arms",
  rain:"one falling object, its facets and impact fragments",
  field:"ground texture and boundary pattern",
  ring:"outer rim ornament and repeating segments",
  swap:"portal border and paired swirl markings"
};
const motion:Record<string,string>={
  bolt:"One intact shot facing RIGHT. Gather at head / extend wake LEFT / brightest head / thin trailing wake.",
  burst:"One compact shot facing RIGHT per cell. Prime / snap forward / short split wake LEFT / taper. Engine repeats three times.",
  thrust:"Horizontal piercing tip pointing RIGHT. Compress / stretch / longest needle point / retract.",
  combo:"One cut per cell, convex edge RIGHT. Small hook / half arc / broad cutting crescent / hairline rim. Engine repeats three times.",
  fan:"Apex LEFT center. Bud / fork / spread distinct copies into a wide cone facing RIGHT / taper all tips.",
  blast:"Centered impact. Dense seed / radial fracture / full outward eruption / dispersing rim. No flight trail.",
  pulse:"Centered 360 degree wave. Small halo / second ripple / wide ripple / soft receding crest.",
  beam:"Straight horizontal continuous beam. Thin thread / widen / bright core / narrow. Source LEFT, leading edge RIGHT.",
  spin:"Curved blades around empty center. Turn clockwise through four quarter turns. Engine repeats the loop.",
  homing:"One compact seeker, nose RIGHT. Curl wake LEFT / bank slightly / flare tip / curl wake back. Engine steers.",
  returner:"One recognizable rotor. Rotate its markings by quarter turns around a fixed hub. Engine reverses travel.",
  mine:"Stationary ground emblem. Form / arm / pulse / glow again. Keep trap visible until triggered.",
  counter:"Hollow guard around empty center. Close shield / brace / outward cutting rim / recoil.",
  link:"Unbroken horizontal tether. Join ends / pulse from LEFT / pulse reaches RIGHT / dim with ends connected.",
  sweep:"One straight horizontal ray to RIGHT. Ignite / widen leading edge / peak / taper. Engine sweeps five angles.",
  wall:"Upright front advancing RIGHT. Rise / thicken / crest vertically / shed wisps LEFT. Keep base level.",
  cross:"Symmetric plus sign. Spark / four cardinal arms / long straight arms / recede. Leave diagonals empty.",
  rain:"One vertical impact. Suspended fragment / drop with wake ABOVE / hit ground / scatter. Engine repeats four times.",
  field:"Persistent filled ground patch. Spread / flicker across center / ripple to edges / return to first pose.",
  ring:"Hollow annulus. Form rim / swell / peak / dissipate. Keep inner half completely transparent throughout.",
  swap:"Single portal. Open / twist / bright rim / close. Engine pairs the two endpoints."
};

export function variantInstructions(f:any){
  const lines:string[]=[];
  for(const [i,skill] of f.skills.entries()){
    const source=f.atlasForms[i];
    const identity=sourceTraits[source];
    if(!identity)throw Error("unknown source "+source);
    const label=JSON.stringify([skill.name,skill.description].filter(Boolean));
    const motif=/羽|feather/i.test(skill.name)?"feathers with shafts and individual barbs":
      /轮|輪|wheel/i.test(skill.name)?"a curved wheel rim and open hub":
      /印|seal/i.test(skill.name)?"the exact seal emblem and its flare":"its recognizable silhouette and distinctive markings";
    lines.push("REFERENCE "+(i+1)+" ONLY, original "+source+" "+label+". Extract "+identity+". Preserve "+motif+" where visible. Keep these features in all three rows below.");
    for(let j=0;j<3;j++){
      const n=i*3+j,k=f.variantPlan[n];
      if(!motion[k]||k===source)throw Error("invalid target "+k);
      lines.push("ROW "+(n+1)+" from reference strip "+(i+1)+" ["+source+" -> "+k+"] "+motion[k]);
    }
  }
  return lines.join("\n");
}
