import {simulate,presets,basicConfig,develop,validForms} from "./engine";
import {selfKeys,isSelf} from "./selfSkills";
import {buildsFor} from "./builds";
const groups=new Map<string,number[]>();
for(const variant of [0,1])for(const count of [1,2])for(let n=0;n<216;n++){
  const base=basicConfig(presets[0]);
  const basicMode=["close","reach","cast","shot"][Math.floor(n/3)%4];
  const attacks=basicMode==="close"||basicMode==="reach"
    ? (variant?["cleave","charge","spin"]:["slash","dash","thrust"])
    : (variant?["fan","wave","rain"]:["bolt","blast","beam"]);
  const forms=[...attacks];
  const j=n%3;
  const first=(Math.floor(n/12)+n%12)%selfKeys.length;
  forms[(j+1)%3]=selfKeys[first];
  if(count===2)forms[(j+2)%3]=selfKeys[(first+1+(Math.floor(n/12)*5+n%12)%17)%18];
  const make=(kinds:string[])=>{
    if(!validForms(kinds))throw Error(kinds.join());
    const skills=kinds.map((delivery,i)=>({...base.skills[i],delivery}));
    const kits=buildsFor(skills);
    return develop({...base,basicMode,skills,points:[[15,15,15,15,15,5],[35,25,0,20,0,0],[10,40,10,10,5,5]][(Math.floor(n/12)+variant)%3],
      rules:kinds.map((k,i)=>({action:"QWR"[i],when:k==="mend"?"wounded":"always"}))},kits[Math.floor(n/5)%kits.length].keys);
  };
  const pair=[make(forms),make(attacks)];
  for(let r=0;r<3;r++)for(const side of [0,1]){
    const m=simulate(side?[pair[1],pair[0]]:pair,(variant?354078911:829347969)+n*7+r,false,undefined,(n+r)%4);
    for(const key of [String(count),count+"-"+basicMode,...forms.filter(isSelf),count+"-set"+variant]){
      const a=groups.get(key)??[0,0];
      a[0]+=m.winner<0?.5:Number(m.winner===side);a[1]++;
      groups.set(key,a);
    }
  }
}
for(const [k,[w,n]] of groups)console.log(k,n,(100*w/n).toFixed(1));