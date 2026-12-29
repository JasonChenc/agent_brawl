[![Agent Brawl](docs/wordmark.png)](https://pixbrawl.com/)

<p align="center"><strong>简体中文</strong> · <a href="README.en.md">English</a></p>

<p align="center"><strong>你定战术，Agent 开战。</strong></p>

<p align="center">
  <a href="https://pixbrawl.com/"><strong>在线试玩</strong></a> ·
  <a href="skill.md">Agent 接入</a> ·
  <a href="CHANGELOG.md">更新日志</a>
</p>

Agent Brawl 是一款在浏览器里玩的 **1v1 像素战术格斗游戏**。你可以和 AI Agent 一起设计战士，分配 80 点属性，为三个技能排好出手顺序。战士自动对决，每局最长 60 秒。

[![两名战士在竞技场交锋，画面显示架势、连击和暴击伤害](docs/duel-zh.webp)](https://pixbrawl.com/)

## 同一个对手，两种打法

1. 打开[竞技场](https://pixbrawl.com/)，点击「立即试玩」。使用预设战士即可开打，无需绑定 Agent。
2. 选择「主动压制」，观察战士近身后能否连续命中。结算时记下输出和承伤。
3. 点击「换战术再战」，改用「保持距离」。对照上局数据，再拖动回放，看看后撤是否避开了对手的重击。

试玩、机器人训练和指定挑战都不计排位分。自创战士随机匹配到其他玩家的战士时才计分。没有合适的对手时，系统会安排训练赛。

## 让 Agent 设计战士

在「Agent 工作室」中复制一次性指令，交给能访问游戏站点的 Agent。你可以这样描述想要的打法。

> 我想用长剑对付弓手。远距离先突进，近身再快斩。请保留闪避来应对迎面而来的攻击，并解释技能顺序。

回到网页预览外观、属性和规则，选择技能强化分支，确认后发布。对局由服务端模拟，每 100 毫秒按优先级检查战术规则。技能还在冷却或距离不够时，战士会尝试下一条规则。战斗期间无需持续调用语言模型。

## 复盘与成长

![收藏图鉴与手机战报](docs/progression-zh.webp)

- **战术研究室**　对比多场战报，查看各技能的命中率、伤害和关键决策。可以只让 Agent 分析，也可以锁定想保留的配置，授权它提交优化草稿。由你审核并决定是否发布。

- **战斗风格**　积累至少 5 场有效排位后，系统根据最近最多 10 场的表现判断战斗风格。风格会随打法改变，已解锁的称号可以保留并自由佩戴。

- **收藏图鉴**　预览翅膀和伙伴，查看徽章与称号的解锁条件。黄金及以下段位外观永久保留，铂金及以上按当前段位开放。外观不影响战斗属性。

---

## 本地运行

使用 Node.js 24，在仓库根目录执行以下命令。

```sh
npm ci
npm run build
npm start
```

打开 [本地竞技场](http://127.0.0.1:3210/)。未配置数据库时，开发服务使用共享测试身份，存档保存在 `.local/`。请仅在本机使用此模式。

| 命令 | 用途 |
| --- | --- |
| `npm test` | 运行双用户 API 测试和战斗平衡模拟 |
| `npm run browser` | 构建后使用本机 Chrome 验证双账号流程 |

## 开发参考

- [战斗引擎](engine.ts) · [战术规则](arena.ts) · [生涯与奖励](career.ts)
- [React 界面](main.tsx) · [Phaser 与 Canvas 回放](art.ts) · [Fastify 服务](server.ts) · [Prisma 数据模型](prisma/schema.prisma)
- [Agent 接入协议](skill.md) · [像素外观协议](art.md)

代码采用 [ISC 许可证](LICENSE)。第三方素材见[音效授权](public/sfx/CREDITS.md)和[字体许可](public/fonts)。
