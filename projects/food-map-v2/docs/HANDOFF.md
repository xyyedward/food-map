# HANDOFF — 吃什么 · 校园美食地图（food-map-v2）

> 更新时间：2026-12-27 20:10（Asia/Shanghai）。面向**没有本次会话记忆**的接任 agent。先读完本文件，再读文末「第一步」列出的文件。
> 路径约定：除链接外，本文路径相对仓库根；app 在 `projects/food-map-v2/`，工具在仓库外层的 `tools/web-check/`（同属一个工作区，见根 `AGENTS.md`）。

## 建议技能（Skill tool）

- `code-review`：审查后续改动。
- `diagnosing-bugs`：CloudBase CORS、共享评价 / 匿名反馈加载失败、静态托管部署失败时使用。
- `frontend-design`：修改 app UI/样式前加载，遵循项目 `DESIGN.md`。
- `dsh-doc`：只有在需要改 DSH 插件时用（本项目主任务不需要）。

## 1. 一句话现状

纯静态 v4「吃什么」app（**4 个区域、97 档口、2077 道菜**）已在腾讯云 CloudBase（PG 模式）接入**共享评价**与**轻量匿名反馈**，并上线了数据/地图可信度修正。**唯一正式试用入口是 `https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/`**（CloudBase 免费静态托管）；当前线上版本 **`foodmap-web4-003`**（2026-12-27 20:01 开始，107 个文件，状态「成功」）。用户已确认方向：**反馈上云端；先做数据与地图可信度；轻量反馈后端现在做**。本轮已完成 M2（无营业时间不再默认营业中）、M4（数据校验输出覆盖度 warnings）、F1（App 内与独立反馈页的匿名云端提交）。**待用户提供手绘地图 / 确认营业时间后，才能做 M1（其他三区真地图）与 M3（全区域推荐打标）。** `reviews` 0 行、`feedback` 0 行（验收数据已清理），仅保留 `seed.js` 的 19 条 `sample:true` 样例。GitHub Pages 的 `food-map-demo` 仍是旧的纯本地版回退，本次没有重新发布它。

## 2. 用户目标与验收标准

- 产品长期目标与已锁决策：见 `docs/PRD-v3-next-meal.md`、`docs/PREDICTION-MODEL.md`、`docs/PRD.md`、`DESIGN.md`、`GLOSSARY.md`、`AGENTS.md`；不要改已锁决策（四档评分、按菜品排行、≥2 条才上榜、加权 `(sum+4×2)/(n+4)`、默认匿名、评价即收藏）。
- 上一轮（已完成）：共享评价上线，菜品页评分/评价/排行榜全访客共享；匿名设备 ID，不引入服务器、不换入口、失败静默回退。
- **本轮（已完成）**：
  1. **营业状态可信**：`openState(stall, d)` 返回 `open / closed / unknown`；无 `hours` 或时间解析不了一律 `unknown`（「营业时间待确认」），不再默认营业中。首页、地图头/列表/卡片、区域切换 sheet、推荐卡都显示真实状态；推荐只从确定营业中的候选里出。无营业时间数据的区域给出「营业时间还没确认…不代表正在营业」提示。
  2. **数据校验可见**：`check-dishes.mjs` 增加 `coverage`（每区 plan、hours、dishes、candidates、candidateDishes、candidatePct）与 `warnings`；缺 PLAN / 缺 hours / 无候选都会告警，但只报告不阻断（原有 `problems` 仍为 0）。
  3. **匿名反馈上云**：App `#/feedback` 与独立 `pages/feedback.html` 都可主动点「匿名提交到云端」；只写不读的 `public.feedback` 表 + `submit_feedback()` RPC（security definer、RLS、限频）；不点不上传，继续保留保存/复制/下载退路。无管理后台，开发者用 CloudBase 控制台 SQL 查看 / 标记 / 删除。
  4. 4 个区域的数据、推荐/记录/模式/照片/库外菜/反馈流程不回归；本地回归通过（见 §5）。
- 验收结果：本地回归通过；CloudBase 线上页面无 console/资源错误；线上 003 文件哈希与本地一致；匿名反馈 App / 页面两条写路径实测成功并清理；独立反馈页面保留复制/下载退路。详见 §5。

## 3. 已完成与改动清单

### 3.1 仓库与 Git 状态（2026-12-27 晚）

- 分支 `main`；`origin` = `https://github.com/xyyedward/food-map.git`；本机 git 身份已配置。
- 已有提交（旧发布）：`05c1f4a` 发布 CloudBase 共享评价；`dea6ab6` 合并远端 main（远端是相同内容的 CRLF 版本）；`71621f1` docs: HANDOFF 补记发布提交与远端换行符分叉的合并。
- **本轮改动（应提交并已推送；当前 HEAD 以 `git log --oneline -3` 为准）**：
  - `projects/food-map-v2/app/app.js`：`openState/openLabel/openPillHTML/openSummary/openSummaryClass/hoursNoteHTML`、`fbCloud` 状态与云端提交处理、`#/feedback` 新按钮及输入后恢复、地图图例更精确（「本店最高分菜，≥2 人评过才上色」「点位颜色 = 推荐池内本店最高分菜」）。
  - `projects/food-map-v2/app/styles.css`：`.pill-open.unknown` 样式（2 行）。
  - `projects/food-map-v2/app/share.js`：新增 `submitFeedback({ kind, content })`，接口变为 `window.FoodMapShare = { getDeviceId, init, listAll, submitReview, submitFeedback, config }`。
  - `projects/food-map-v2/backend/cloudbase/feedback.sql`（新建）。
  - `projects/food-map-v2/pages/feedback.html`：动态加载云端脚本 + `匿名提交到云端` 按钮。
  - `projects/food-map-v2/pages/guide.html`：FAQ「为什么有的档口显示“营业时间待确认”？」，隐私/反馈文案更新（云端提交 + 复制/下载退路）。
  - `projects/food-map-v2/docs/试用说明.md`：同上隐私/反馈说明。
  - `projects/food-map-v2/scripts/check-dishes.mjs`：coverage / warnings。
  - `projects/food-map-v2/backend/cloudbase/README.md`、项目 `AGENTS.md`、根 `README.md`、本文件：后端/部署/状态文档同步。
  - `projects/food-map-v2/screenshots/v3/12-feedback.png`：本地回归后截图更新（含新按钮禁用态；其余 6 张测试副作用图已回退）。
- `.scratch/`、`tools/web-check/.scratch/`、`node_modules/`、`.dsh/`、本地 zip、CloudBase 控制台/测试脚本与 key 明文副本**均被忽略、未入库**。未提交任何 SecretKey、cookie、Token。
- 历史合并备注：远端 main 曾比本地多 6 个「v4 手册/反馈页与使用说明更新」提交（内容相同、仅换行符不同，远端 CRLF）；当时用 `-X ignore-space-at-eol` 合并并在 4 个冲突文件取本地 ours，`dea6ab6` tree 与 `05c1f4a` 相同。后续无新增远端分叉记录。

### 3.2 代码与数据事实

- **数据**：`app/data.js` v4（由 `.scratch/build-v4-data.py` 生成；不要手改）：`east1f` 东区食堂一楼 20 档/328 菜（保留 PLAN）、`west1f` 西区食堂一楼 25/627、`west2f` 西区食堂二楼 30/623、`qiushi` 中区·求实苑 22/499；共 97 档/2077 菜；`app/thumbs/` 77 张；`app/seed.js` 77 道候选 + 19 道样例评价，**推荐候选池仍只覆盖东区一楼**。新区 id 前缀 `west1f-` / `west2f-` / `qs-`；新区无 PLAN、hours 为空。东区 PLAN 结构（`w/h/hall/top/.../blocks/tables`）是硬编码渲染所需，手绘地图片无法直接当现有 `plan` 用，需要新增覆盖层方案。
- **营业状态前端**（`app/app.js` 约 242–295 行）：`openState` 解析 `stall.hours` 按「·」分段、「–」切起止（分钟）；全部无法解析 / 为空 → `unknown`；`isOpen(stall,d) = openState(...)==='open'`；`openLabel` 返回 营业中 / 已打烊 / 营业时间待确认；`openSummary` 无未知时「N 家营业中」、全未知「N 家营业时间待确认」、混合「N 家营业中 · M 家时间待确认」；`hoursNoteHTML` 只在有未知时出提示。用到的页面：首页头部 `openSummary(areaStalls(), d)`、推荐卡 `openPillHTML`、空推荐文案、档口 hero 与营业时间行、地图/无 PLAN 地图头部 + `hoursNoteHTML`、地图卡片与全部档口列表、地图图例、区域切换 sheet 每行 `openSummary`。
- **共享评价前端**：
  - `app/index.html`：在 `data.js` 前加载 `vendor/cloudbase.full.js`、`cloudbase-config.js`、`share.js`。
  - `app/cloudbase-config.js`：`window.__FOODMAP_CLOUD = { env, region, accessKey }`；`env = food-map-d7gsbvcn21934e08a`，`region = ap-shanghai`；`accessKey` 是 **Publishable Key**（公开客户端 Key，按设计可入库；真实值只在文件里，**不要抄进文档/日志**）。未生成 SecretKey。
  - `app/share.js`：hostname 属于 `*.tcloudbaseapp.com`、`*.tcloudbase.com` 或 URL 含 `?cloud=1` 才 `init()` 共享；否则 `{ready:false, reason:'host-not-allowed'}`。`listAll()` 读 `reviews` 表 `status=visible` 按 `created_at desc` 最多 1000 条；`submitReview()` 调 `db.rpc('submit_review', p_*)`；**`submitFeedback({kind, content})`** 调 `db.rpc('submit_feedback',{p_kind,p_device_id,p_content})`，成功返回 `{ ok:true, data:{ id, createdAt } }`，失败 `{ ok:false, error }`；设备 ID 存 `localStorage['chiShenme.v3.device']`（`d-`+随机 hex），未绑定身份。
  - `app/app.js` 评价：`ratingsOf(key)` = `sample:true` 样例 + 云端其他设备评价 + 本设备云端评价（本机评分优先）；`scoreOf` / 排行榜 / 首页推荐自动包含云端评价与人数；提交成功就地合并重渲染，失败 Toast「已存本机，共享评价暂未上传」；`window.__foodmap.cloud()` → `{ ready, loading, count, reviews, deviceId }`。
  - `app/app.js` 反馈：`let fbCloud = { state:'idle', error:'' }`（idle/sending/sent/error）；`FB_CLOUD_HINT` 说明只上传写下的文字 + 试用小结数字（不含照片、逐餐明细、口味档案）；`fbCloudErrorText` 将 `too_fast` 转「提交太快了，请等半分钟再试」；按钮 `[data-fb-cloud]`（`data-testid="fb-cloud"`）需 `cloudReady && FoodMapShare.submitFeedback` 才可点，提交 `{ kind:'app', content:{ text, stats: trialStats() } }`；状态文字 `#fb-cloud-status` / `data-testid="fb-cloud-status"`；成功后 `logEvent('cloud_feedback', {kind:'app', chars})`、toast「已提交到云端，谢谢你」，按钮变「已提交到云端 ✓」disabled；输入 `#fb-text`（`input` 事件）后状态复位可重提。未连接时按钮禁用文案「匿名提交到云端（当前入口未连云端）」并提示「当前不是 CloudBase 正式入口（或云端还没连上），暂不能上传；可以先保存、复制或下载发我。」`trialStats()` 返回 `{ meals, fromRec, shuffles, fb:{准,不准,未评}, reasons, withPhoto, custom, edited, ... }`，提交的 `stats` 即此。
- **后端**：
  - `backend/cloudbase/reviews.sql`：`public.reviews`（`dish_key/area/rating 1–4/body<=120/nickname<=20/device_id/status/created_at/updated_at`，唯一键 `(dish_key, device_id)`）、RLS（anon 仅 SELECT visible，写只走 `submit_review()` security definer，2 秒节流）、`review_summary` 视图。
  - `backend/cloudbase/feedback.sql`：`public.feedback`（`id bigint identity / kind app|page / device_id / content jsonb / status new|read|archived / created_at timestamptz`；device 8–64 字符、content object 且 ≤8192 字节）；RLS on，`revoke all ... from public, anon, authenticated`；`public.submit_feedback(p_kind text, p_device_id text, p_content jsonb) returns public.feedback` security definer：校验 kind、device 长度、content object / 大小（app 的 text<=500 且 stats 为 object；page 的 name<=30、good<=500、wish<=300、contact<=50），同设备 30 秒 1 条 + 每天 20 条；`revoke all ... from public; grant execute ... to anon;`（无 anon select/insert 表权限）。文件头注释已修正 `cont` 字段名。
  - `pages/feedback.html`：`buildPayload()` 发送 `{ name, meals, accuracy, smooth, good, wish, cont, contact }`；`cloudState` loading/unavailable/ready/sending/sent；`cloudModule = window.FoodMapShare`；动态加载文件 `['vendor/cloudbase.full.js','cloudbase-config.js','share.js']`，`base = /\/pages\/[^/]+$/.test(location.pathname) ? '../app/' : './'`；云端按钮 `#send-cloud`，提示 `#cloud-hint`，成功后 toast 文案；发送失败或 `too_fast` 回退可复制/下载；修改表单后 `afterEdit()` 允许重新提交。静态文字：`#send` 改为「生成并复制反馈（不上传）」，页脚说明只有主动点才上传。
- **页面/文档**：
  - `pages/guide.html`：3 处 CTA → `https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/`；`og:image` → `.../foodmap-web4/guide-assets/home.png?v=5`；FAQ 加「为什么有的档口显示“营业时间待确认”？」，隐私/反馈说明已更新（主动点匿名提交上传文字+试用小结数字；也能生成并复制/下载）。
  - `docs/试用说明.md`：反馈页改为可匿名提交云端，隐私段更新；区域说明加「除东区一楼外其他区域营业时间未确认，显示营业时间待确认——不代表正在营业」。
  - `pages/guide-assets/home.png`：CloudBase 版首页截图（共享评价生效后）。
  - `deploy-demo.mjs`：生成 GitHub Pages 回退版时去掉 3 个 CloudBase script 标签、不复制 `vendor/`、`share.js`、`cloudbase-config.js`；只在本地验证过生成结果，**未推送到 `food-map-demo` 仓库**。
  - `scripts/check-dishes.mjs` 输出示例见 §5；`warnings` 只报告，不设 exit code；`problems.length` 非零才 exit 1。
  - `deploy-demo.mjs` 和回退版是纯本地回退：本地反馈按钮禁用、页面可复制/下载，符合设计。

### 3.3 CloudBase 侧已完成状态

- 环境：名称 `food-map`，**EnvId `food-map-d7gsbvcn21934e08a`**，地域 `ap-shanghai`，PostgreSQL 模式，免费体验版（到期 2027-06-23）。
- 数据库结构：
  - 评价：`t=2, f=1, p=1`（`reviews`、`review_summary`、`submit_review`、1 policy）。
  - 反馈：`feedback` 表存在；`submit_feedback(text,text,jsonb)` 存在；`anon_exec=true、rls_on=true、anon_can_read=false、anon_can_insert=false`；`review_summary` 等其它数据未动。
- **数据现状（2026-12-27 20:06 清理后）**：`public.reviews` 0 行；`public.review_summary` 0 行；`public.feedback` 0 行。真实试用从 0 条自定义评价 / 0 条反馈开始，只保留 `seed.js` 的 19 条 `sample:true`。
  - 历史上 12-27 17:15 清掉过 1 条 12-23 的测试评价；本轮验收又写并清理了 2 条反馈（见 §5）。均为带条件精确删除。
- 免费体验版**不支持添加 Web 安全来源/CORS 白名单**（需个人版 ¥19.90/月）；浏览器共享 / 匿名反馈只在 CloudBase 默认静态域名启用，`xyyedward.github.io` 与本地 `127.0.0.1` 静默回退本机。
- 静态托管：
  - **`foodmap-web4/` 线上生效，当前版本 `foodmap-web4-003`**：2026-12-27 20:01:06 开始（buildId `2621642771`），20:01:34 左右状态「成功」；107 个文件；入口 `.../foodmap-web4/`。更新方式是「更新服务」→ 压缩包上传。
  - 线上 003 与发布时工作树哈希一致（带 cache-buster 实测）：`index.html` 819B `b687ae35…`；`app.js` 136589B `51bd7ef5…`；`share.js` 4607B `c9cc2189…`；`styles.css` 34345B；`feedback.html` 16400B `c44e8e7c…`；`guide.html` 14801B `3ba22fe9…`；均 HTTP 200。发版后本地仅去掉了 `feedback.html` meta 标签行末的 1 个空格（不影响功能，未重新部署）。
  - 历史版本 `-001`、`-002` 还在控制台版本历史里；`foodmap-web5/` 从未部署成功（404），不要再引用。
- 控制台自动化用 Chrome 剖面在仓库根 `.scratch/chrome-cloudbase-profile`（gitignored），脚本在 `tools/web-check/.scratch/cb-*.mjs`；登录/实名/服务角色授权曾由用户本人操作，会话会过期，不要假设账号凭据可被 agent 使用。当前控制台 Chrome 调试端口 9222 曾保持可用（会话可能过期，操作前先确认页面状态）。

## 4. 关键决定与原因

- **选腾讯云 CloudBase 免费体验版（国内）** 而不是 Supabase/自建：用户明确选国内路线；CloudBase 有免费体验版、国内默认域名、静态页整合路径明确。新环境统一 PG 模式，故用 `app.rdb()` + SQL 函数，不用文档型数据库 / 云函数 / Opa。
- **共享评价走 `submit_review()` security definer + RLS**；**匿名反馈走 `submit_feedback()` security definer + RLS**：避免为每设备建账号；客户端只拿匿名 Publishable Key，读 `visible` 评价，写只经 RPC。设备 ID 只防误操作/轻量限频，不防恶意刷。
- **营业时间缺失必须诚实显示 unknown，不能默认营业中**：四区里只有东区一楼核过 hours；把缺数据算成营业中会误导同学并让推荐推不存在的营业档口，所以拆成 `open/closed/unknown`，只在 `open` 中推荐/显示「营业中」。不伪造 hours；待用户确认或手绘地图补充。
- **推荐只覆盖东区一楼仍保留**：77 个候选与推荐算法未改（不要碰锁定决策）；等用户提供其他区手绘地图、营业时间后做 M1/M3。
- **轻量反馈选择「只写不读、无后台」**：用户明确允许反馈上云并要求轻量后端；用现有 PG 加 `feedback` 表 + 匿名可 EXECUTE 的 `submit_feedback()`，不建管理页/管理员登录；控制台 SQL 够用。限频 30 秒 1 条、每天 20 条（同设备）；`anon` 无表读写权限，防止公开读反馈。只有用户主动点提交才上传，保留保存/复制/下载作为退路（符合隐私承诺）。
- **「餐记录/口味/照片/逐餐明细不上传」不变**：反馈上传 = 用户写的话 + 试用小结聚合数字（App）或反馈表单（页面）+ 随机设备编号（只用于防刷）；页面可选称呼/联系方式提示填了会一起上传。
- **入口统一采用方案 B（不再部署 web5）**：`guide.html` 的 CTA 与 og:image 已改回 `foodmap-web4/`；更新已有服务走「更新服务」→ 新版本 `-003`。GitHub Pages 只保留纯本地回退。
- **「抖音评论扩充数据集」只是待评估设想，未实施**：用户说后期想从抖音扒评论扩充评论数据集给推荐排序用。建议仅作冷启动线索/属性标签，不进 `reviews`、不冒充第一手校内评分、注意平台条款与个人信息；详见 §6。
- **交接文档位置**：仅仓库内 `projects/food-map-v2/docs/HANDOFF.md`（本文件），不再依赖工作区外的插件快照。

## 5. 验证证据（2026-12-27 20:00–20:07 实测）

- **数据**：`node projects/food-map-v2/scripts/check-dishes.mjs` → `areas:4, stalls:97, dishes:2077, seedCandidates:77, problems:[]`，`coverage` 把每区 plan/hours/candidates 输出；`warnings` 9 条（west1f/west2f/qiushi 各缺 PLAN、缺 hours、无候选）。east1f：plan true，hours 20/20，candidates 77。
- **本地回归**（仓库根起 `python -m http.server 5174`，`node tools/web-check/{v4-area,v4-search,v3-flow,v3-trial}.mjs`）：四支全部通过、`issues`/console 无错误；`shot.mjs` 打开本地 `demo=1&clock=12:10` 390×844 的 `issues` 为 `[]`。`v3-trial.mjs` 在晚间通过（17:xx 运行）；注意它会把 `screenshots/v3/*.png` 写回，本轮只保留 `12-feedback.png` 的更新，其余已 `git checkout --`。
- **打包**：`python projects/food-map-v2/scripts/pack-cloudbase.py` → `.scratch/app-upload.zip`，107 个文件、约 6.77MB；条目正斜杠、无 `..`；包含 `map-assets/`、`thumbs/`、`guide-assets/`、`vendor/`。
- **CloudBase 部署**：`foodmap-web4-003` 20:01:06 开始、状态「成功」；107 文件上传；控制台详情显示成功。脚本 `.scratch/cb-web4-deploy5.mjs`，轮询 `.scratch/cb-web4-poll5.mjs`。
- **线上文件哈希**（`.scratch/verify-online-files.mjs` 带 cache-buster）：六个关键文件线上==本地（见 §3.3），全部 HTTP 200。
- **线上只读页面检查**（headless Chrome，390×844，`tools/web-check/.scratch/cb-live5-readonly.mjs`，输出 `.scratch/cb-live5-readonly.out.txt`）：
  - 东区首页：`cloud.ready=true, count=0`；头部「东区一楼 ▾ · 午餐 · 20 家营业中」；`7 人评过`、`¥6`；无错误。
  - 西区一楼首页：头部「西区一楼 ▾ · 午餐 · 25 家营业时间待确认」；不显示推荐卡，提示（这个区域的菜品还没打标，或营业时间还没确认；推荐目前只覆盖东区一楼）。
  - 西区一楼/西区二楼/求实苑地图：分别 25 / 30 / 22 家营业时间待确认；出现「这个区域还没有平面图」「全部档口（N）」，每行显示「营业时间待确认」，带「这个区域的营业时间还没确认…不代表正在营业」提示。
  - 东区地图：20 家营业中，无待确认提示。
  - `guide.html`：标题正确、2 个 foodmap-web4 CTA、feedback 链接正常，含新 FAQ。
  - `feedback.html` 与 App `#/feedback`：anonymous 按钮 enabled，文案「匿名提交到云端」；无 console/资源错误（`errs=[]`）。
- **反馈写入验收（线上真实数据，已清）**：
  - App `#/feedback`（`.scratch/cb-live5-submit.mjs`，demo=1&clock=12:10）填 `【发布验收自动测试】App 内匿名反馈，请删除 2026-12-27` 并点云端提交 → 成功：按钮「已提交到云端 ✓」disabled；提示「已提交到云端，谢谢你！不用再复制或下载了。」toast「已提交到云端，谢谢你」；SQL 查到 `public.feedback id=1 kind=app device_id=d-f2aeef2c46f3a5387e2afa97`，content 为 `{text, stats:{fb:{准:0,不准:0,未评:3}, meals:3, custom:0, edited:0, fromRec:2, reasons:{}, shuffles:0, withPhoto:0}}`，created_at 2026-12-27 20:04:55+08。
  - 同一浏览器上下文随后向独立页提交 → 服务端返回 400 `too_fast`，前端提示「没提交成功（提交太快了，请等半分钟再试）…」——**30 秒限频生效，不是 bug**。
  - 新浏览器上下文 `.scratch/cb-live5-submit-page.mjs` 向 `feedback.html` 填 name=发布验收测试（请删除）、meals=1 餐、acc=很准、smooth=还行、cont=愿意、good=【发布验收自动测试】独立反馈页匿名反馈，请删除 2026-12-27、wish=无 → 第 1 次即成功：按钮「已提交到云端 ✓」disabled，状态「已提交到云端，谢谢你！想留一份可以再复制或下载。」，`status ok`，errs=[]；SQL `id=2 kind=page device_id=d-a6aaf469744fe1f859191c1a`，content 键为 `cont/good/name/wish/meals/smooth/contact/accuracy`。注意实际字段名是 `cont`（不是 feedback.sql 历史注释写的 continue，已改）。
  - 清理：`delete from public.feedback where id in (1,2) and content::text like '%发布验收自动测试%';` → 影响 2 行；复核 `select count(*) as feedback_rows_after from public.feedback` → 0。`reviews` 未写，仍 0。
  - 验证 SQL/输出保存在 `.scratch/`（gitignored）。
- **未验证 / 未做（如实记录）**：没有手机真机/多运营商网络实测；没有为「首页/地图 unknown 文案」新增专门自动化断言（由 headless 只读脚本覆盖）；没有在线上重复跑 `cb-share-test.mjs`（评价读写逻辑本轮未改，只读 `cloud.ready=true` 通过）；GitHub Pages 回退版未重新发布；未做 DSH 插件配置改动；未实现 M1/M3、未实现手绘地图导入、未实现抖音评论数据。

## 6. 后续可选事项（按优先级）

**下一步（用户已确认方向，待输入/可继续）**

1. **M1 手绘 / 真实平面图**：用户问「手绘地图可以吗？」——可以。需要每个缺图区域（西区一楼 25 档、西区二楼 30 档、求实苑 22 档）画一张俯视示意图：标出区域名称、主要入口/楼梯、每个档口的**编号与店名**（编号对应 `west1f-01…` / `west2f-…` / `qs-…` 的 no），上传手绘照片/扫描件即可。下一步要把它接入地图页（新增 plan 图层或图片底座 + 档口热点百分比坐标），不要伪造成现有东区 SVG `plan` 结构；接入前先定数据格式并影响 `data.js` 生成脚本。**以及补营业时间**（每档口的校历/工作日时段）。注意：数据来自用户手绘，不能照抄其他食堂。
2. **M3 全区域推荐候选打标**：当前 `seed.js` 77 个候选只覆盖东区一楼；四区共 2077 道菜。给其他区选重点菜打口味/价格/辣度标签（改 `app/seed.js`，不手改 `data.js`），之后首页在其他区才可能有推荐。打标工作量大，先做覆盖率而不是一次全量。
3. **反馈运营**：无管理后台，用 CloudBase 控制台 SQL 编辑器查看 `select id, kind, device_id, content, status, created_at from public.feedback order by created_at desc limit 100;`，`update public.feedback set status='read' where id=...`；确认是测试垃圾再按 id 删除。后续可选：把 `feedback` 数据定期摘要给用户；如果量变大再加只读管理页（需独立鉴权，不能暴露 Publishable Key 之外的 Secret）。
4. **抖音评论扩充数据集（用户设想，暂未开始）**：把它当冷启动线索 / 菜名别名词典 / 口味标签 / 候选菜发现，**不要直接当校内真实评分或写入 `reviews`/排行榜**。风险：平台条款与抓取限制、个人信息（昵称/头像/位置）、版权/引用、重复与营销/反讽/过期、无法验证是否本校学生、错配档口与菜名。建议：先小样本人工清洗→只保留去标识化的结构化标签（菜名/档口/口味/价格/热度，带来源和采集时间）→与真实评价分表存放并显著标注来源→离线评估是否真的提升推荐，再决定是否接入；优先用 App 内的准/不准、就吃它、换一批等第一方行为数据做排序反馈。不要在仓库/云端存原文+账号信息；如需大规模采集请先确认平台条款/合规。
5. 用 `review_summary` / `listAll()` 核对排行榜/首页在真实云端数据下的表现；长期自动化测试；评价举报治理可在有量后加。
6. 已知长期待办（根 `AGENTS.md` / brief）：底图自动化生成、排行榜最低展示门槛、营业时间结构化、评论配图压缩、回忆册等。

**需用户决定 / 不宜擅自做**

7. 是否升级 CloudBase 个人版（¥19.90/月）加 `xyyedward.github.io` 白名单后回到 GitHub Pages 入口；不擅自升级付费。
8. 平面图入口/楼梯/求实苑顺序/创新苑补图；异常评价处理（控制台 `reviews.status='hidden'`）；抖音评论采集方式与合规边界。

## 7. 坑与可复现细节

- **工作目录**：仓库根路径含空格（见当前会话 cwd）。运行 `git` / `node tools/web-check/...` / `python -m http.server 5174` 务必把工作目录设为仓库根；`.scratch/` 已忽略，临时产物放这里。
- **CloudBase 更新已有服务（重要）**：不要走静态托管首页「本地项目上传」去建同名应用——填 `foodmap-web4` 会提示「项目名称已存在」、部署按钮 disabled。正确流程：静态网站托管 → 应用部署列表点 `foodmap-web4` → 详情页「更新服务」（URL 带 `serverName=foodmap-web4`）→ 项目文件类型选「压缩包」→ 上传 `.scratch/app-upload.zip` → 部署 → 确认部署（弹窗「部署配置确认」）→ 生成新版本 `foodmap-web4-00x`（最新 `-003`，buildId `2621642771`）→ 轮询到状态「成功」。实测脚本 `.scratch/cb-web4-deploy5.mjs`、`.scratch/cb-web4-poll5.mjs`。
- **上线判定**：任何「部署成功」都要以实际 HTTP 200 + 线上页面 console 检查为准，不要只看上传脚本或 job 状态；检查加随机 `?cb=` 绕缓存。`foodmap-web5/` 404，不要再引用。更新 `feedback.html` 时注意它动态加载 `../app/`（本地源码相对）或 `./`（部署后同目录）脚本，用线上路径验证按钮是否 enabled。
- **CloudBase 账号流程**：控制台登录通常需微信扫码、个人实名、服务角色授权；只能用户本人操作，agent 不应索要账号密码或真实身份信息。自动化 Chrome 剖面/脚本在 `.scratch` 与 `tools/web-check/.scratch`，会话会过期。页面可能同时打开多个腾讯云 tab，脚本要按 URL 含 `static-hosting` / `service/update` 选对 tab（不要选 SQL 编辑器 tab）。
- **SQL 编辑器**：Monaco。写 SQL 用 `window.monaco.editor.getModels()[0].setValue(sql)`（视口可能只有 ~851px 宽，坐标点击容易落空；脚本用 DOM click 即可）。点文本以「执行」开头的 button（innerText 会带换行/回车符，先 `split('\n')[0].trim()`）；「破坏性操作」确认弹窗点「运行查询」；首次执行 `feedback.sql` 会弹「检测到 SQL 输入问题」，要点「仍然执行」。`reviews.sql` / `feedback.sql` 里的 `--` 注释执行前去掉更稳。结果区文本可能在旧历史里重复出现——打印时取正文结果区或直接看结果表格，不要只看 `lastIndexOf('结果')`（会命中「限制结果数」）。清理数据用带条件的 `delete ... where id = ... and ...` 并在之后复核计数。**同设备提交反馈 30 秒内第二条会 `too_fast`，这是设计限频**。
- **配置字段**：`app/share.js` 读取的是 `cfg.env`（不是 `envId`）；重写 `cloudbase-config.js` 时别把 envId 写成键名。`accessKey` 是公开 Publishable Key，不要与 SecretKey 混用、不要把 SecretKey 写进仓库或日志。
- **CORS**：免费体验版无法添加自定义 Web 域名；`share.js` 只在 `*.tcloudbaseapp.com` / `*.tcloudbase.com` / `?cloud=1` 启用。本地 / GitHub Pages 上 `window.FoodMapShare.init()` 返回 `host-not-allowed` 是预期行为；于是本地 App 反馈云端按钮禁用，独立反馈页 `cloudState=unavailable`（仍有复制/下载）。
- **打包**：CloudBase 静态托管上传 zip 的 arcname 必须是正斜杠（`scripts/pack-cloudbase.py` 已处理）；zip 必须含 `map-assets/`、`thumbs/`、`guide-assets/`、`vendor/`，否则图片/脚本 404。打包只含 `app/` + `pages/`，`backend/cloudbase/*.sql`、docs 不入静态包。
- **照片路径**：`app.js` 默认 `PHOTO='map-assets/'`；GitHub Pages 回退版由 `deploy-demo.mjs` 设 `window.__PHOTO_BASE=MIRROR+'assets/'`，两套路径别混淆。
- **测试**：`tools/web-check/shot.mjs` 返回 JSON 的 `issues` 必须为空；`v3-trial.mjs`/`v3-flow.mjs` 会**写回 tracked 的** `projects/food-map-v2/screenshots/v3/*.png`，跑完 `git status` 会看到改图，不想提交就 `git checkout --` 对应图（本轮已回退 6 张无关图，只保留 `12-feedback.png`）。测试脚本在仓库外层 `tools/web-check/`，不在 `projects/food-map-v2` 内；`v4-area.mjs` / `v4-search.mjs` 需要本地 5174 服务。本地 `v3-trial.mjs` 测试说明「匿名提交到云端」应为禁用态；`shot.mjs` 的 URL 若带 hash 路由必须用真正的 `#`，不要 percent-encode 成 `%23`（否则 `clock` 值带上 `#/feedback` 解析失败会报 `Invalid time value`）。截图工具使用本机已安装 Chrome（`channel:"chrome"`），不要下载 Chromium。
- **Git 发布**：本机 gh credential helper 可推送；`git push` 若遇远端 non-fast-forward，先 `git fetch` 看是否有新提交，勿强推；历史上用 `--ignore-space-at-eol` 合并并取 ours 解决过 CRLF 分叉。提交前确认本机 git 身份；不要把 `.dsh/`、`.scratch/`、`node_modules/`、本地 zip、控制台密钥/cookie 提交进仓库；也不要把本机绝对路径、用户名、邮箱写进文档/代码。提交信息用中文、说明改了什么。
- **不碰的东西**：`AGENTS.md` 已锁定的产品决策；不要手改 `app/data.js`（用 `.scratch/build-v4-data.py` 从 v1 + sources 重生成），打标只改 `app/seed.js`；不要提交任何 SecretKey/令牌/邀请码真实值。

## 8. 新 agent 第一步

1. 读：本文件 → `projects/food-map-v2/AGENTS.md` → `backend/cloudbase/README.md` → `app/share.js` / `app.js` 的 `openState` 与 `fbCloud` 段。产品背景按需读 `docs/PRD-v3-next-meal.md`、`docs/PREDICTION-MODEL.md`。
2. 看状态：仓库根 `git status --short; git log --oneline -5`（应干净，最新提交为本轮「数据/地图可信度 + 匿名反馈上云」）；打开正式入口 `https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/` 与 `/guide.html`、`/feedback.html` 确认可访问；线上只读检查跑 `node tools/web-check/.scratch/cb-live5-readonly.mjs`（期望 `cloud.ready=true`、`feedback` 0 行、无错误）。
3. 确认本地：仓库根起 `python -m http.server 5174`；跑 `node projects/food-map-v2/scripts/check-dishes.mjs` 确认 `{areas:4, stalls:97, dishes:2077, seedCandidates:77, problems:[]}` 且 coverage/warnings 符合预期；`node tools/web-check/shot.mjs "http://127.0.0.1:5174/projects/food-map-v2/app/index.html?demo=1&clock=12:10" out.png 390 844 viewport` 确认 `issues []`。
4. 等用户提供手绘地图 / 营业时间 / 抖音评论数据方案后再动 §6 的 M1/M3 或数据导入；改线上先打包并走「更新服务」流程，改完必须实测 HTTP/console。会写云端数据的脚本（`cb-share-test.mjs`、`cb-live5-submit*.mjs`）跑完要清理干净（`reviews` / `feedback`）。
