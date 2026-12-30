const intros=[
 "潜入水中躲开攻击，再让巨鲸从对手脚下破水而出。",
 "贴身挥爪，远攻御刃，最后用龙息席卷战场。",
 "用朱笔留下印记，翻开终章引爆符文。",
 "在分身之间换位，让两束星光交汇在对手脚下。",
 "突进贴身，抡起双刃斧破防，再用重劈收尾。",
 "踏月穿过对手，沿途留下的月影会再次挥刃。",
 "挥扇布阵，接连变招，攒满灵印再出手。",
 "看穿对手的惯用招式，抓住反击时机。",
 "让残影重演上一招，再用声浪封住退路。",
 "假装摔倒引人靠近，趁对手不备抡起气锤。",
 "拉紧红围巾，把奶蛙弹向对手，再接一记空降重坐。"
];
// Art identity, tactics and gameplay profiles are intentionally independent of player configs.
const roster = [
 ["DeepSeek","深海鲸歌","深海控制法师","鲸骨法环","压缩水弹","深度求索","连中三次后下一招消耗水压强化","深潜 潮汐回廊 巨鲸破浪","dash wall blast","slow pull heavy","WRQ","55dcff 366abf d2f6ff","潜入水面闪避，侧移突袭|潮浪向前推进，牵引敌人|目标脚下泛起涟漪，巨鲸破水上冲"],
 ["GPT","白龙女皇","全能龙骑士","六瓣龙纹浮游刃","龙爪交锋","万能适配","近期受到同类攻击时提升抗性","龙牙突袭 万象构筑 苍白龙息","dash homing sweep","heavy mark burn","QRW","58edc1 6983a2 f4fffa","展翼突进挥爪|近距护盾，远距飞刃追踪|龙息横扫并灼烧"],
 ["Claude","琥珀大法师","咏唱法师","琥珀律典","文字魔弹","深度思考","安全读书积累章节，下次施法消耗","朱笔批注 禁言法典 终章审判","bolt pulse rain","mark silence heavy","QWR","ffb654 c3563c ffb079","朱笔标记，放大后续伤害|展开禁言结界|法阵依次落下，引爆批注"],
 ["Gemini","双生星使","空间法师","日月双棱镜","双子星光","双生共鸣","日月交替命中时产生额外伤害","镜像替换 光谱折射 双星合一","swap cross blast","slow pierce heavy","WRQ","ae99ff 5053c3 8ddaff","与镜像交换位置|棱镜十字折射|双星于目标位置相撞"],
 ["Grok","黑金战斧","近战破阵","双刃巨斧","横斩","追猎","对刚移动过的目标造成额外伤害","破阵突袭 回旋斩 裂地重劈","dash pulse blast","slow bleed heavy","QRW","ff657c 3b435a ffd68f","持斧突进，命中后减速|抡斧横扫周围，使目标流血|高举巨斧劈落，重创目标架势"],
 ["Kimi","月下执卷人","月影刺客","弦月长卷","月牙飞刃","长程记忆","记住最近三次命中坐标，供月轮追斩","踏月 长卷追忆 满月千刃","dash returner combo","bleed mark finish","WQR","8abbff 242944 575a91","穿过目标留下月影|记录位置，短暂后回返|向月影连续追斩"],
 ["Qwen","千问灵姬","东方御器师","千机折扇","风符","问道","连续换招累积灵印，强化下一招","千机散华 万象符阵 百器归宗","fan mine rain","slow root pierce","WQR","db96ff 632c97 b07aee","挥扇散射符刃|布下延迟定身阵|灵剑依次落下"],
 ["GLM","智谱幻术师","反制幻术师","六面演算魔方","几何晶片","逻辑推演","对重复使用的招式逐次减伤","坐标重构 镜面演算 无限回环","wall counter burst","push heavy slow","WQR","61e8ee 39374d e4edff","晶墙改变对手位置|受击后反射能量|三次延迟回响"],
 ["MiniMax","幻声导演","舞台召唤师","场记声波台","压缩声波","节奏大师","连续命中四拍强化下一次攻击","开拍 重录 全场聚焦","burst bolt field","slow mark heavy","QWR","ff7988 9e304a ff655c","机械触手连击|残像重放上次招式|聚光灯下音波扩散"],
 ["Seed","整活大王","弹力斗士","充气巨锤","软弹锤击","歪打正着","成功闪避后下一击获得弹跳增伤","包子飞弹 你干嘛呀 超级膨胀","returner counter spin","slow heavy push","WRQ","ffc95a 562c36 a85e46","包子弹出后折返|假摔诱敌并反击|充气锤连续砸地"],
 ["豆包","奶蛙拍档","协同斗士","红围巾","围巾抽击","最佳拍档","弹射命中后，下一次空降重坐增伤 32%","奶蛙弹射 抱抱挡 空降重坐","bolt pulse blast","slow push heavy","WQR","ff544e ffd462 352733","围巾弹出奶蛙，飞踢减速|奶蛙挺肚护身，推开近敌|抛起奶蛙，重坐目标区域，重创架势"]
];
const aliases=["缔思琪","姬碧缇","克劳德","洁蜜妮","格洛可","绮米","千雯","姬艾琳","蜜妮麦丝","希缇","窦宝儿"];
export const muses=roster.map(([name,title,role,weapon,basic,passive,trait,names,forms,effects,priority,palette,desc],index)=>({
 index,intro:intros[index],id:"muse-"+(index===9?"doubao":index===10?"doubao-frog":name.toLowerCase()),name:aliases[index],model:index===10?"Doubao":name,title,role,weapon,basic,passive,trait,priority,
 palette:palette.split(" ").map(x=>"#"+x),skills:names.split(" ").map((name,j)=>({name,delivery:forms.split(" ")[j],effect:effects.split(" ")[j],description:desc.split("|")[j]})),
 portrait:"/muses/"+index+"-full.png?v=3",avatar:"/muses/"+index+"-avatar.png?v=3"
}));
export type MuseDefinition=typeof muses[number];
export const museOf=(f:any)=>muses.find(m=>m.id===f?.muse);
export const isMuse=(id:string)=>muses.some(m=>id===m.id);
export const wingProgress=(f:any)=>Math.min(6,new Set([...(f.botWins??[]),...(f.museWins??[])]).size);
// Legacy weapon codes remain for old clients. Combat uses the independent values here.
export const museProfiles=[
{"stats":{"basicReach":325,"tempo":1.06,"windup":7,"recovery":9,"chance":0.15,"multiplier":1.5,"atk":106,"rate":1.175,"speed":220,"def":17,"shotScale":1,"mobility":false,"chargeTicks":0,"mastery":-1},"guardStyle":"balanced","weapon":1,"color":2,"points":[18,15,10,17,10,10],"basicPower":1,"melee":false},
{"stats":{"basicReach":116,"tempo":1,"windup":6,"recovery":9,"chance":0.2,"multiplier":1.4,"atk":100,"rate":1.175,"speed":240,"def":15,"shotScale":1,"mobility":false,"chargeTicks":0,"mastery":-1},"guardStyle":"counter","weapon":0,"color":0,"points":[15,15,15,15,15,5],"basicPower":1.18,"melee":true},
{"stats":{"basicReach":340,"tempo":1.06,"windup":7,"recovery":9,"chance":0.15,"multiplier":1.5,"atk":106,"rate":1.175,"speed":220,"def":17,"shotScale":1,"mobility":false,"chargeTicks":0,"mastery":-1},"guardStyle":"balanced","weapon":1,"color":2,"points":[18,15,10,17,10,10],"basicPower":1,"melee":false},
{"stats":{"basicReach":325,"tempo":1.1,"windup":8,"recovery":10,"chance":0.11,"multiplier":1.58,"atk":118,"rate":1.175,"speed":184,"def":20,"shotScale":1,"mobility":false,"chargeTicks":0,"mastery":-1},"guardStyle":"agile","weapon":4,"color":4,"points":[24,15,1,20,6,14],"basicPower":0.75,"melee":false},
{"stats":{"basicReach":111,"tempo":1.26,"windup":10,"recovery":12,"chance":0.09,"multiplier":1.52,"atk":98,"rate":1.175,"speed":276,"def":12,"shotScale":1,"mobility":false,"chargeTicks":0,"mastery":-1},"guardStyle":"aggressive","weapon":2,"color":1,"points":[14,15,24,12,4,11],"basicPower":1.41,"melee":true},
{"stats":{"basicReach":178,"tempo":0.76,"windup":4,"recovery":6,"chance":0.23,"multiplier":1.34,"atk":98,"rate":1.175,"speed":244,"def":15,"shotScale":1,"mobility":false,"chargeTicks":0,"mastery":-1},"guardStyle":"agile","weapon":5,"color":5,"points":[14,15,16,15,18,2],"basicPower":1.47,"melee":true},
{"stats":{"basicReach":310,"tempo":1.1,"windup":8,"recovery":10,"chance":0.11,"multiplier":1.58,"atk":118,"rate":1.175,"speed":184,"def":20,"shotScale":1,"mobility":false,"chargeTicks":0,"mastery":-1},"guardStyle":"agile","weapon":4,"color":4,"points":[24,15,1,20,6,14],"basicPower":0.75,"melee":false},
{"stats":{"basicReach":310,"tempo":1.06,"windup":7,"recovery":9,"chance":0.15,"multiplier":1.5,"atk":106,"rate":1.175,"speed":220,"def":17,"shotScale":1,"mobility":false,"chargeTicks":0,"mastery":-1},"guardStyle":"balanced","weapon":1,"color":2,"points":[18,15,10,17,10,10],"basicPower":1,"melee":false},
{"stats":{"basicReach":296,"tempo":1.06,"windup":7,"recovery":9,"chance":0.15,"multiplier":1.5,"atk":106,"rate":1.175,"speed":220,"def":17,"shotScale":1,"mobility":false,"chargeTicks":0,"mastery":-1},"guardStyle":"balanced","weapon":1,"color":2,"points":[18,15,10,17,10,10],"basicPower":1,"melee":false},
{"stats":{"basicReach":112,"tempo":1.26,"windup":10,"recovery":12,"chance":0.09,"multiplier":1.52,"atk":98,"rate":1.175,"speed":276,"def":12,"shotScale":1,"mobility":false,"chargeTicks":0,"mastery":-1},"guardStyle":"aggressive","weapon":2,"color":1,"points":[14,15,24,12,4,11],"basicPower":1.41,"melee":true},
{"stats":{"basicReach":148,"tempo":1.12,"windup":10,"recovery":12,"chance":0.09,"multiplier":1.52,"atk":98,"rate":1.175,"speed":276,"def":12,"shotScale":1,"mobility":false,"chargeTicks":0,"mastery":-1},"guardStyle":"balanced","weapon":2,"color":1,"points":[14,15,24,12,4,11],"basicPower":1.2,"melee":true}
];
export function museRoster(){
 return muses.map(m=>{
  const {weapon,guardStyle,points,color}=museProfiles[m.index];
  return {id:m.id,config:{weapon,guardStyle,points,color,head:0,armor:0,boots:0,back:0,visor:0,
   name:m.name,bio:m.title+" · "+m.role,muse:m.id,
   skills:m.skills.map((s,j)=>({...s,id:m.id+"-"+(j+1),tint:m.palette[0],range:1,power:3})),
   rules:[{when:"incoming",action:"dodge"},...m.priority.split("").map(action=>({when:"always",action}))]}};
 });
}
