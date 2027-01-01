import {language} from './i18n';

function local(cn: string, tw: string, en: string) {
  return language === "en" ? en : language === "zh-TW" ? tw : cn;
}

const rare = local("稀有", "稀有", "Rare");
const epic = local("史诗", "史詩", "Epic");
const legendary = local("传说", "傳說", "Legendary");

export const secrets = [
  // 0 死神擦肩
  {
    name: local("死神擦肩", "死神擦肩", "Death’s Near Miss"),
    hint: local("镰锋过处，尚余一息。", "鐮鋒過處，尚餘一息。", "One breath slips past the scythe."),
    condition: local("仅剩 1 HP 获胜。", "僅剩 1 HP 獲勝。", "Win with exactly 1 HP left."),
    reward: local("暗红残影", "暗紅殘影", "Crimson Afterimage"),
    rarity: legendary,
  },
  // 1 最后一秒
  {
    name: local("最后一秒", "最後一秒", "The Final Second"),
    hint: local("最后一粒沙，落在刃上。", "最後一粒沙，落在刃上。", "The last grain lands on your blade."),
    condition: local("在倒计时最后 1 秒击败对手。", "在倒數最後 1 秒擊敗對手。", "Defeat your opponent in the final second."),
    reward: local("时光沙漏徽章", "時光沙漏徽章", "Hourglass Badge"),
    rarity: epic,
  },
  // 2 镜中之我
  {
    name: local("镜中之我", "鏡中之我", "Through the Mirror"),
    hint: local("镜里镜外，只差一招。", "鏡裡鏡外，只差一招。", "One move breaks the symmetry."),
    condition: local("击败武器和属性配点与你完全相同的对手。", "擊敗武器和屬性配點與你完全相同的對手。", "Beat a rival with the same weapon and identical stat allocation."),
    reward: local("镜像棱晶", "鏡像稜晶", "Mirror Prism"),
    rarity: epic,
  },
  // 3 绝境翻盘
  {
    name: local("绝境翻盘", "絕境翻盤", "From the Ashes"),
    hint: local("灰烬里，还藏着一对翅膀。", "灰燼裡，還藏著一對翅膀。", "Wings lie folded in the ashes."),
    condition: local("自身生命低于 5% 且对手生命高于 50% 后逆转获胜。", "自身生命低於 5% 且對手生命高於 50% 後逆轉獲勝。", "Win after falling below 5% HP while your rival has over 50% HP."),
    reward: local("凤凰印记", "鳳凰印記", "Phoenix Mark"),
    rarity: legendary,
  },
  // 4 一刀未出
  {
    name: local("一刀未出", "一刀未出", "Still Sheathed"),
    hint: local("胜负已定，鞘上无尘。", "勝負已定，鞘上無塵。", "The blade sleeps through victory."),
    condition: local("全场未使用普攻并获胜。", "全場未使用普攻並獲勝。", "Win without using a basic attack."),
    reward: local("奥术符文", "奧術符文", "Arcane Rune"),
    rarity: epic,
  },
  // 5 千钧一发
  {
    name: local("千钧一发", "千鈞一髮", "By a Thread"),
    hint: local("三声风响，衣角未动。", "三聲風響，衣角未動。", "Three gusts pass without stirring a hem."),
    condition: local("连续成功闪避 3 次攻击。", "連續成功閃避 3 次攻擊。", "Dodge 3 attacks in a row."),
    reward: local("幻影足迹", "幻影足跡", "Phantom Footprints"),
    rarity: rare,
  },
  // 6 以彼之道
  {
    name: local("以彼之道", "以彼之道", "Return to Sender"),
    hint: local("来时一剑，归时封喉。", "來時一劍，歸時封喉。", "The last blow finds its way home."),
    condition: local("以反击打出最后一击。", "以反擊打出最後一擊。", "Land the finishing blow with a counterattack."),
    reward: local("反噬之刃称号", "反噬之刃稱號", "Rebound Blade Title"),
    rarity: rare,
  },
  // 7 百毒不侵
  {
    name: local("百毒不侵", "百毒不侵", "Uncorrupted"),
    hint: local("三度浊浪，玉色如初。", "三度濁浪，玉色如初。", "Three dark tides leave the jade clear."),
    condition: local("单场解除 3 次异常状态并获胜。", "單場解除 3 次異常狀態並獲勝。", "Cleanse 3 debuffs in one match and win."),
    reward: local("翡翠光环", "翡翠光環", "Jade Aura"),
    rarity: epic,
  },
  // 8 宿命之敌
  {
    name: local("宿命之敌", "宿命之敵", "Fated Rivals"),
    hint: local("昨日的剑痕，今日又添一道。", "昨日的劍痕，今日又添一道。", "A fresh scar beside yesterday’s."),
    condition: local("跨至少 2 天与同一玩家累计交战 10 次。", "跨至少 2 天與同一玩家累計交戰 10 次。", "Face the same player 10 times across at least 2 days."),
    reward: local("宿敌纹章", "宿敵紋章", "Rival Crest"),
    rarity: epic,
  },
  // 9 独孤求败
  {
    name: local("独孤求败", "獨孤求敗", "Unrivaled"),
    hint: local("十面战旗，一顶孤冠。", "十面戰旗，一頂孤冠。", "Ten banners fall to a single crown."),
    condition: local("连续击败 10 名不同玩家。", "連續擊敗 10 名不同玩家。", "Defeat 10 different players in a row."),
    reward: local("孤王王冠", "孤王王冠", "Lone Sovereign’s Crown"),
    rarity: legendary,
  },
  // 10 猫有九命
  {
    name: local("猫有九命", "貓有九命", "Nine Lives"),
    hint: local("它悄悄借了你一条命。", "牠悄悄借了你一條命。", "A little friend lent you a life."),
    condition: local("携带蜜糖猫，以低于 5% 的生命值获胜。", "攜帶蜜糖貓，以極低生命值獲勝。", "Win at critically low HP with Honey Cat."),
    reward: local("天使猫心情动画", "天使貓心情動畫", "Angel Cat Emote"),
    rarity: epic,
  },
  // 11 狐火初现
  {
    name: local("狐火初现", "狐火初現", "First Foxfire"),
    hint: local("刃上火星，落在尾尖。", "刃上火星，落在尾尖。", "Sparks leap from blade to tail."),
    condition: local("携带枫尾狐，连续打出暴击。", "攜帶楓尾狐，連續打出暴擊。", "Land consecutive critical hits with Maple Fox by your side."),
    reward: local("蓝焰狐尾", "藍焰狐尾", "Blue Foxfire Tail"),
    rarity: rare,
  },
  // 12 月兔之约
  {
    name: local("月兔之约", "月兔之約", "Moonlit Promise"),
    hint: local("长耳朵，听见月圆。", "長耳朵，聽見月圓。", "Long ears hear the moon grow round."),
    condition: local("携带青芽兔进入暮色天守。", "攜帶青芽兔進入暮色天守。", "Enter Dusk Keep with Sprout Bunny."),
    reward: local("月白兔影", "月白兔影", "Moonwhite Sprout Bunny"),
    rarity: rare,
  },
  // 13 星灯共鸣
  {
    name: local("星灯共鸣", "星燈共鳴", "Starlit Chorus"),
    hint: local("天上万盏，地上一盏。", "天上萬盞，地上一盞。", "A thousand lights above, one below."),
    condition: local("携带星灯灵遇见流星雨。", "攜帶星燈靈遇見流星雨。", "Witness a meteor shower with Starlight."),
    reward: local("星灯灵星环形态", "星燈靈星環形態", "Starlight’s Star Halo Form"),
    rarity: legendary,
  },
  // 14 同类相认
  {
    name: local("同类相认", "同類相認", "Kindred Spirits"),
    hint: local("开战之前，先道声好。", "開戰之前，先道聲好。", "A greeting before the first blow."),
    condition: local("双方携带相同种类的宠物。", "雙方攜帶相同種類的寵物。", "Enter a match with the same pet species as your rival."),
    reward: local("双生爪印", "雙生爪印", "Twin Pawprints"),
    rarity: rare,
  },
  // 15 不离不弃
  {
    name: local("不离不弃", "不離不棄", "By Your Side"),
    hint: local("败旗落尽，它还在。", "敗旗落盡，牠還在。", "The last flag falls. Your friend stays."),
    condition: local("同一只宠物陪伴你累计落败 50 场。", "同一隻寵物陪伴你累計落敗 50 場。", "Lose 50 matches with the same pet by your side."),
    reward: local("不离心结", "不離心結", "Loyal Heart"),
    rarity: epic,
  },
  // 16 雷霆之子
  {
    name: local("雷霆之子", "雷霆之子", "Thunderborn"),
    hint: local("落雷与落刃，同一声。", "落雷與落刃，同一聲。", "Thunder and steel strike as one."),
    condition: local("在阵雨或雷雨中以暴击击败对手。", "在陣雨或雷雨中以暴擊擊敗對手。", "Finish a rival with a critical hit in a shower or thunderstorm."),
    reward: local("雷电环绕特效", "雷電環繞特效", "Lightning Aura"),
    rarity: epic,
  },
  // 17 雪夜行者
  {
    name: local("雪夜行者", "雪夜行者", "Snow Walker"),
    hint: local("雪上有足印，无血色。", "雪上有足印，無血色。", "Only footprints stain the snow."),
    condition: local("在冬季雪天无伤获胜。", "在冬季雪天無傷獲勝。", "Win in winter snowfall without taking damage."),
    reward: local("冰晶足迹", "冰晶足跡", "Crystal Ice Tracks"),
    rarity: legendary,
  },
  // 18 落樱时分
  {
    name: local("落樱时分", "落櫻時分", "Falling Blossoms"),
    hint: local("胜旗上，落了一瓣春。", "勝旗上，落了一瓣春。", "A petal rests on the victor’s flag."),
    condition: local("春季在风车花海获胜。", "春季在風車花海獲勝。", "Win on Windmill Meadow in spring."),
    reward: local("落樱特效", "落櫻特效", "Cherry Blossom Drift"),
    rarity: rare,
  },
  // 19 暮色传说
  {
    name: local("暮色传说", "暮色傳說", "Dusk Legend"),
    hint: local("城头日落，败局回天。", "城頭日落，敗局回天。", "The sun sinks as fortunes turn."),
    condition: local("在暮色天守落后至少 375 HP 后逆转获胜。", "在暮色天守逆轉獲勝。", "Make a comeback and win at Dusk Keep."),
    reward: local("暗月之印", "暗月之印", "Dark Moon Sigil"),
    rarity: epic,
  },
  // 20 极光见证者
  {
    name: local("极光见证者", "極光見證者", "Aurora Witness"),
    hint: local("夜幕垂下七彩丝绦。", "夜幕垂下七彩絲絛。", "Silken ribbons spill across the night."),
    condition: local("遇见极光天气。", "遇見極光天氣。", "Witness an aurora."),
    reward: local("极光星幕", "極光星幕", "Aurora Veil"),
    rarity: rare,
  },
  // 21 四季旅人
  {
    name: local("四季旅人", "四季旅人", "Seasoned Traveler"),
    hint: local("花、蝉、枫、雪，皆为证。", "花、蟬、楓、雪，皆為證。", "Blossom, cicada, maple, snow."),
    condition: local("春夏秋冬各获胜至少 1 场。", "春夏秋冬各獲勝至少 1 場。", "Win at least once in each season."),
    reward: local("四季流转光环", "四季流轉光環", "Seasonal Aura"),
    rarity: epic,
  },
  // 22 觉醒
  {
    name: local("觉醒", "覺醒", "Awakening"),
    hint: local("初醒之时，三声凯歌。", "初醒之時，三聲凱歌。", "Three triumphs greet the waking mind."),
    condition: local("首次经 Agent 优化后连胜 3 场。", "首次經 Agent 最佳化後連勝 3 場。", "Win 3 in a row after your first Agent optimization."),
    reward: local("觉醒数据粒子", "覺醒資料粒子", "Awakening Particles"),
    rarity: rare,
  },
  // 23 自我进化
  {
    name: local("自我进化", "自我進化", "Self-Evolution"),
    hint: local("两卷战谱，后浪更高。", "兩卷戰譜，後浪更高。", "Two ledgers chart a rising tide."),
    condition: local("新旧 Build 各至少 20 场，新版胜率高出至少 20 个百分点。", "新舊 Build 各至少 20 場，新版勝率高出至少 20 個百分點。", "Raise your win rate by at least 20 percentage points over the previous Build, with at least 20 matches each."),
    reward: local("进化光环", "進化光環", "Evolution Aura"),
    rarity: epic,
  },
  // 24 精密计算
  {
    name: local("精密计算", "精密計算", "Clockwork"),
    hint: local("十二齿轮，无一空转。", "十二齒輪，無一空轉。", "Twelve gears, none idle."),
    condition: local("在同一场战斗中触发全部 12 条战术。", "在同一場戰鬥中觸發全部 12 條戰術。", "Trigger all 12 tactical rules in a single match."),
    reward: local("代码光环", "程式碼光環", "Code Aura"),
    rarity: legendary,
  },
  // 25 复仇协议
  {
    name: local("复仇协议", "復仇協議", "Revenge Protocol"),
    hint: local("旧败局里，藏着新胜招。", "舊敗局裡，藏著新勝招。", "A winning move hides in an old loss."),
    condition: local("由 Agent 分析败局并优化后，击败原对手。", "由 Agent 分析敗局並最佳化後，擊敗原對手。", "Beat the same rival after your Agent analyzes the loss and optimizes your Build."),
    reward: local("追踪残影", "追蹤殘影", "Tracking Afterimage"),
    rarity: epic,
  },
  // 26 超越创造者
  {
    name: local("超越创造者", "超越創造者", "Beyond the Maker"),
    hint: local("最初的蓝图，成了对手。", "最初的藍圖，成了對手。", "Your first blueprint fights back."),
    condition: local("用优化后的 Build 在模拟对战中击败初始 Build。", "用最佳化後的 Build 在模擬對戰中擊敗初始 Build。", "Defeat your initial Build in a simulation with an optimized Build."),
    reward: local("全息残影", "全息殘影", "Holographic Afterimage"),
    rarity: rare,
  },
  // 27 无师自通
  {
    name: local("无师自通", "無師自通", "Self-Taught"),
    hint: local("白金路远，初心未改。", "白金路遠，初心未改。", "The first plan survives the long climb."),
    condition: local("沿用初始 Build 达到铂金段位。", "沿用初始 Build 達到鉑金段位。", "Reach Platinum with your initial Build."),
    reward: local("初源光环", "初源光環", "Origin Aura"),
    rarity: legendary,
  },
  {name:local("群星赴约","群星赴約","Star Reunion"),hint:local("最后一颗星也亮了。","最後一顆星也亮了。","Every star answers."),
   condition:local("击败全部 AI 娘。","擊敗全部 AI 娘。","Defeat every Muse."),reward:local("群星幻影","群星幻影","Stellar Apparitions"),rarity:legendary},
  {
    name: local("金鲤游天","金鯉遊天","Sky Koi"),
    hint: local("抬头看，云间有一尾金色。","抬頭看，雲間有一尾金色。","A golden tail slips between clouds."),
    condition: local("在排位赛中遇见金鲤游天。","在排位賽中遇見金鯉遊天。","Encounter the Sky Koi in a ranked match."),
    reward: local("流金锦鲤","流金錦鯉","Golden Koi"), rarity: legendary,
  },
  {
    name: local("月蝶成群","月蝶成群","Moon Moths"),
    hint: local("月光落在了翅膀上。","月光落在了翅膀上。","Moonlight gathers on tiny wings."),
    condition: local("在排位赛中遇见月蝶成群。","在排位賽中遇見月蝶成群。","Encounter Moon Moths in a ranked match."),
    reward: local("月蝶伴影","月蝶伴影","Lunar Wings"), rarity: legendary,
  },
  {
    name: local("星愿划空","星願劃空","Wishing Star"),
    hint: local("在星光熄灭前许个愿。","在星光熄滅前許個願。","Make a wish before the light fades."),
    condition: local("在排位赛中遇见星愿划空。","在排位賽中遇見星願劃空。","Encounter a Wishing Star in a ranked match."),
    reward: local("星愿彗尾","星願彗尾","Comet Trail"), rarity: legendary,
  },
];
