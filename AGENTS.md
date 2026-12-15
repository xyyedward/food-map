# AGENTS.md —「吃什么 · 校园美食地图」工作区

## 项目
- 主原型（**单文件 HTML**）：`projects/food-map/吃什么-原型.html`（约 2000+ 行，CSS/数据/逻辑全在里面，浏览器直接打开即可，无需构建）。
- **先读** `projects/food-map/PROJECT_BRIEF.md`：里面有产品定位、13 条已确认决策、数据结构、已知问题。**决策表不可违反**：排行榜按菜品排、四档评分（难吃/一般/还行/好吃）、默认匿名、评价即收藏、加权公式 `(sum + 4×2) / (n + 4)`、不做精确定位、点位用底图百分比坐标、评论挂在菜品详情页、品牌色 `#025394`、宽屏两栏（右栏 440px）。
- 数据：`STALLS[]` 20 个档口真实数据（东区食堂一楼）；持久化 `localStorage`，key `chiShenme.east1.v1`；样例评价带 `sample:true`。
- 素材：`map-assets/01.jpg–19.jpg`（门头照，原型引用）、`东区食堂一楼图片/`（原图备份）、`布局草图/无标题.png`（平面排版依据）、`东区食堂一楼-示意地图.html`（纯展示，无交互）。

## 目录
- 仓库根统一做 git 管理。`projects/food-map/` 是 v1 单文件原型与素材；`projects/food-map-v2/` 是 v2 可点 demo（规格 `docs/PRD.md`、视觉 `DESIGN.md`、约定 `projects/food-map-v2/AGENTS.md`）；`tools/web-check/` 截图与回归测试脚本；临时产物放 `.scratch/`（已忽略）。

## 环境（本机，全局层）
- Windows + **Windows PowerShell 5.1**（无 pwsh 7）。读 UTF-8 一律 `Get-Content -Encoding UTF8`。
- Node v24.21.0；npm 11.19.0；**pnpm 12.29.0**。
- 提交前先确认本机 git 身份已配置（不把个人邮箱/账号写进仓库文档）；GitHub 推送凭据走本机 gh 的 credential helper。
- 截图工具使用本机已安装的 Chrome（`channel:"chrome"`），**不要下载 Chromium**。
- npm 源可达但偏慢（单包元数据约 8s）；`github.com` 的 DNS 偶尔黑洞，但 `git`/`gh` 的 HTTPS 通道可用。

## 常用动作
- 页面自检（截图 + console/网络报错汇总，`issues` 非空即有问题）：
  ```
  node "tools/web-check/shot.mjs" "<编码后的 URL>" out.png 1440 900
  ```
  中文路径必须先转 URI，PowerShell 写法：
  ```
  $uri = ([System.Uri]((Resolve-Path 'projects\food-map\吃什么-原型.html').Path)).AbsoluteUri
  ```
- 本地静态服务（需要 http:// 而非 file:// 时）：在仓库根跑 `python -m http.server 5174`，访问 `http://127.0.0.1:5174/projects/food-map-v2/app/index.html?demo=1`。
- 提交：仓库根正常 add/commit/push；不要把未获授权的本机配置、会话记忆或临时产物提交进去。

## 不要做
- 不要违反 `PROJECT_BRIEF.md` 第三节的已确认决策；改数据模型前先对照第五节。
- 不要提交 `.dsh/`（本机会话记忆）、`.scratch/`、`node_modules/`、本地 zip 包。
- 不要在文档/代码里写入本机绝对路径、用户名、邮箱、令牌或邀请码真实值。

## 已知待办（来自 brief 第七节）
1. 底图「照片→平面图」自动化生成；2. 排行榜最低展示门槛；3. 营业时间结构化（按星期/时段）；4. 评论配图压缩（现在直接存 base64 会爆 localStorage）；5. 东区二楼/后街仍是占位假数据；6. 东南西北其他区只有骨架。
