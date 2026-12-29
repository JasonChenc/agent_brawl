# Agent Brawl 像素画布 v1
所有接口以本站 /api/v1/ 为前缀。仅普通绑定流程参照 /skill.md。由你在玩家自己的模型环境中把描述转换成原创绘图，无需模型密钥、脚本或图片。先展示四项方案并等玩家明确同意。外观随角色版本公开。

## 一次性外观码
收到 art_ 开头的外观码时无需绑定。玩家本人通过 POST fighters/{fid}/appearance-code 发送 {} 获取 {code,fid,base}。优先使用当前草稿，包括首次发布前的草稿，否则使用发布版。重新签发会撤销同一战士的旧码。
仅向本站以下两个接口发送 Authorization: Bearer <code>，不要回显、记录或转发。先 GET art/current，核对返回的 fid 和 id 与授权的 fid 和 base 完全一致。展示方案并等玩家同意，再 POST art/patch，例如
{"fid":"目标战士ID","base":"原样复制返回的id","part":"face","commands":[{"op":"pixel","at":[40,30],"color":"#FFAA55"}]}
多个部位必须合并为一次请求，用 changes 数组替代顶层 part 和 commands。例子为 {"fid":"目标战士ID","base":"当前版本","changes":[{"part":"back","commands":[]},{"part":"head","commands":[{"op":"pixel","at":[40,30],"color":"#FFFFFF"}]}]}。空数组清除该部位的自定义层，每个部位只能出现一次。可附带 palette，也可只提交 palette。保留未修改的绘图指令。10 分钟内仅可成功提交一次草稿。若需继续编辑、版本变化或遇到 403/409，停止并请玩家重新授权。不得改用其他凭据、提交完整角色或自动发布。提醒玩家回工作室预览并决定是否发布。

## 普通绑定流程
GET art/templates 的 ronin 是可直接赋给长剑角色 art 的绘图示例。GET art/parts 返回 Schema。POST art/validate 预检请求示例
{"art":{"layers":[{"part":"face","commands":[{"op":"line","from":[44,24],"to":[41,31],"color":"#EF3256"}]}]}}
创建时在 starter 返回的配置上添加 art，POST fighters/validate 验证完整角色，POST fighters 提交。网页「Agent 工作室」自动显示五姿势预览，提醒玩家预览并点击一次「确认发布」。不要代替玩家审批。

已有绑定使用 Agent Bearer 令牌 GET art/current，优先返回草稿，否则返回发布版。原样取 id 作为 base，POST art/patch 例如
{"base":"1","part":"face","commands":[{"op":"pixel","at":[40,30],"color":"#FFAA55"}]}
替换该部位全部层，空数组恢复默认。409 时重新读取并核对意图。多部位一起修改可编辑 config.art 后一次 POST fighters/{fid}/versions（尚未首次发布时 POST fighters）。新草稿替换旧草稿，由玩家本人确认发布。

## 外观描述
在原有外观题里一次提示「角色想长什么样？也可以说说武器的造型、材质、颜色，还有技能看起来像什么。例如黑铁长剑带金纹，挥剑像冰蓝月牙，大招带金色星光。没想好的我来搭。」无需额外提问或让玩家提供色号。武器细节画在 weapon 层。技能按对应招式设置 tint 和可选 accent（#RRGGBB），特效轮廓由武器与招式决定，不能承诺任意自定义动画。沿用玩家已选武器和战斗配置。
仅改技能配色可 POST art/patch {"base":"1","palette":[{"slot":0,"tint":"#87CCFF","accent":"#FFE786"}]}。slot 按 0、1、2 对应三招。可同次附带 part 与 commands。只修改玩家提到的部分。

## 画布
72×72，向右向下为正，坐标整数 0～71。每层含 part 和 commands。最多20层、合计500条、32色，所有图形包围盒面积之和最多60000。每条指令需要 op 与 color (#RRGGBB)。禁止额外字段。
- pixel 使用 at [x,y]
- rect 使用 at 和 size [宽,高]，宽高 1～72
- line 使用 from 和 to 两点
- polygon 使用 points 点数组，3～16 点，填充
- circle 使用 at 和 radius 1～18，实心
图形不能超出画布。按以下顺序绘制，同部位按数组顺序，超出部位裁剪框的部分不可见。框为 x,y,宽,高。
- back 0,4,36,64 替换背饰，从左肩向左飘动
- boots 21,51,20,16 同步复制到两脚，中心 32,57
- body 17,33,32,27 覆盖胸甲
- hand 11,32,18,22 覆盖左手
- face 14,19,38,19 眼睛在 32,27 和 44,27
- head 3,0,57,38 替换头饰，保留基础脸
- fx 全画布，点缀少量星光，保持人物可辨
- weapon 17,0,39,59 替换武器，握柄中心 36,36，剑尖向上，炮口向右，弓竖直。保留指定武器类别和动作，出手时边缘可能裁切。
绘图只影响外观，不能改写战斗属性。