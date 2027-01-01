# Coolify 分服务部署

现有根 Dockerfile 继续提供整包入口。分服务方案使用仓库根目录作为构建上下文，Compose 文件为 `deploy/compose.yaml`。沿用外部 PostgreSQL，四个服务共用私有网络，仅给 game 的 80 端口绑定原域名。保留服务名 api、admin 以便 Docker DNS 解析。

| 服务 | 用途 | 发布影响 |
| --- | --- | --- |
| game | 游戏静态资源和同域 Nginx 代理 | 重建入口容器时也会短暂影响代理流量 |
| admin | /admin/ 页面和专属静态文件 | 更新后台界面无需重启 API |
| api | HTTP、登录、数据库读写和战斗 | 仅在内网监听 3210 |
| worker | 生图恢复与调度 | 无 HTTP 端口，后台检查扫描心跳 |

## 首次切换

1. 在隔离环境用数据库备份演练。核对数据库网络、域名、SITE_URL、OAuth 回调、邮件、功能开关和生图配置。密钥只在部署环境设置。外部数据库地址必须能从 api 和 worker 容器访问。不要把开发用测试账号和测试开关带到生产。
2. 参照 [后台升级说明](admin-setup.md) 核对旧表。先从同版本 API 构建产物执行一次 schema 同步。分服务容器启动不会自动改表。遇到破坏性变更提示时停止并审查差异。

```sh
docker compose -f deploy/compose.yaml config --quiet
docker compose -f deploy/compose.yaml build
docker compose -f deploy/compose.yaml run --rm --no-deps api ./node_modules/.bin/prisma db push --skip-generate
docker compose -f deploy/compose.yaml up -d
```

3. 确认 /health/live 和 /health/ready 都返回 200，后者查询 RecordKV。检查 /、/admin/、/skill.md、/openapi.json、登录与账号切换、战斗回放、管理权限、Worker 心跳。用离线替身验证生图。旧实例停止接收任务并排空后再切换流量，避免两个版本同时调度。
4. 正式服后台写入和活动仍受应用内限制。部署拆分不改变开放范围。

## 单服务发布

同一 Compose 项目下按需指定服务。经 Coolify 管理时保持项目名、网络、环境变量和代理标签一致，避免在服务器另起一套同名服务。整栈自动部署可能重新构建多个服务。

GitHub Actions 的 Split service builds 在主分支推送和合并请求中，根据 TypeScript 依赖及静态文件路径选择镜像构建并分别缓存。手动运行会检查全部镜像。此工作流仅用于验证，未发布镜像，也未调用 Coolify。Worker 当前导入 server.ts，因此服务端公共依赖变化时会同时构建两者。

本地执行 `node deploy/targets.mjs <上次发布的完整提交哈希>` 查看该提交到 HEAD 的服务列表，不包含工作区改动。删除或重命名的未知源文件触发全部构建。执行 `node deploy/targets.test.mjs` 检查选择规则。

```sh
docker compose -f deploy/compose.yaml up -d --build --no-deps admin
```

可将 admin 改为 game、api 或 worker。共享战斗规则变更应同时验证游戏和 API，生图协议变更同时验证 API 与 Worker。仅改公告或活动数据无需构建。

## 回退

记录四个镜像摘要和数据库备份。静态端恢复对应旧镜像，接口和任务协议变动时一起恢复兼容的 API 与 Worker。保留新增字段。若切回旧整包镜像，覆盖原有启动命令为 `node --import tsx server.ts`，避免旧 Prisma 模型自动同步。关闭独立 Worker 并清除 ATLAS_PROCESS，核对在途任务与额度再恢复接单。

## 通知与独立更新验证

API 和 Worker 必须共用 NOTICES_ENABLED，切换时同时更新两个服务，避免后台恢复任务结算后漏发通知。管理写入开关仅传给 API。运行 `node deploy/compose.test.mjs` 验证渲染配置，无需启动 Docker 引擎。Linux 容器联测会强制重建 admin，检查 game、api 和 worker 的容器 ID 保持不变，再检查代理和资源访问。

## 本地验证

Windows 可直接使用 Node.js 24 和本机 Chrome。正式服继续使用 Linux 镜像，禁止将 Windows 的 node_modules 或 Prisma 二进制复制到服务器。主分支推送、合并请求选中至少一个服务时，以及手动运行工作流时，Ubuntu 会另外构建整套临时环境，检查生产模式、Sharp、数据库、Nginx 代理和 Worker 心跳。整套联测不触发 Coolify 部署。Linux 上可用 `bash deploy/containers.sh` 重跑，使用临时 PostgreSQL 并在退出时回收测试项目。

```sh
npm run build:api
npm run build:game
npm run build:admin
npm run test:split
```

最后一项用 Chrome 路由替身加载拆分产物并检查 API 独立模式，容器 DNS、TLS 和真实代理需单独验收。
