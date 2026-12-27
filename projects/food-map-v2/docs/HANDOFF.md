# HANDOFF — 吃什么 · 校园美食地图（food-map-v2）

> 更新时间：2026-12-27 17:25（Asia/Shanghai）。面向**没有本次会话记忆**的接任 agent。先读完本文件，再读文末「第一步」列出的文件。
> 路径约定：除链接外，本文路径相对仓库根；app 在 `projects/food-map-v2/`，工具在仓库外层的 `tools/web-check/`（同属一个工作区，见根 `AGENTS.md`）。

## 建议技能（Skill tool）

- `code-review`：审查后续改动（本次发布改动已提交，见 §3.1）。
- `diagnosing-bugs`：CloudBase CORS、共享评价加载失败、静态托管部署失败时使用。
- `frontend-design`：修改 app UI/样式前加载，遵循项目 `DESIGN.md`。
- `dsh-doc`：只有在需要改 DSH 插件时用（本项目主任务不需要）。

## 1. 一句话现状

纯静态 v4「吃什么」app（4 个区域、97 档口、2077 道菜）已在腾讯云 CloudBase（PG 模式）接入**共享评价**并上线。**唯一正式试用入口是 `https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/`**（CloudBase 免费静态托管）；2026-12-27 已把该服务更新为 `foodmap-web4-002`（107 个文件），`pages/guide.html` 的 3 处 CTA 与 `og:image` 已全部改回 `foodmap-web4/` 并随包上线，旧的 `foodmap-web5/` 不存在也不再引用。云端测试评价已清理（`reviews` 0 行、`review_summary` 0 行，只剩 `seed.js` 的 19 条 `sample:true` 样例）。**本次发布收尾已完成：入口链接修复、重新打包部署、线上验证、文档同步、git 提交推送**；GitHub Pages 的 `food-map-demo` 仍是旧的纯本地版回退，本次没有重新发布它。

## 2. 用户目标与验收标准

- 产品长期目标与已锁决策：见 `docs/PRD-v3-next-meal.md`、`docs/PREDICTION-MODEL.md`、`docs/PRD.md`、`DESIGN.md`、`GLOSSARY.md`、`AGENTS.md`；不要改已锁决策（四档评分、按菜品排行、≥2 条才上榜、加权 `(sum+4×2)/(n+4)`、默认匿名、评价即收藏）。
- 本次目标（已完成）：**菜品页评价、评分与排行榜由本机 localStorage 改为所有访客共享**；个人餐记录、口味、照片仍只存本机；匿名（随机设备 ID）、不引入服务器/不换入口、国内可访问、请求失败时静默回退本机数据、不阻塞页面。
- 后端方案与边界：见 `backend/cloudbase/README.md`（CloudBase PG、Publishable Key、SQL 建表/RPC/视图、匿名设备 ID 不防恶意刷、免费额度）。
- 验收标准与结果：
  1. 同一菜品页展示云端 `visible` 评价（另有本机样例数据时合并），新设备能看到其他设备提交的评价；评分（加权分）与「N 人评过」随之更新。— 2026-12-23 用两个浏览器上下文验证过；本次 12-27 改动未触及该逻辑。
  2. 本机评分提交后写入云端；联网失败时 Toast「已存本机，共享评价暂未上传」，页面仍可用。— 已实现（`app/share.js` + `app.js`）。
  3. 4 个区域的数据、推荐/记录/模式/照片/库外菜/反馈流程不回归。— 2026-12-27 本地回归通过，见 §5。
  4. 本地回归测试通过，CloudBase 线上页面无 console/资源错误；正式分享入口必须是实际可访问的 URL（不能是 404）。— 已满足。
  5. 使用手册 `pages/guide.html` 如实说明「评分和一句话评价会上传腾讯云，匿名并带设备标识；餐记录/照片只在本机」，链接指向真实线上入口，旧链接不残留 404。— 已满足（线上 guide 无 `web5`，3 处链接 + og:image 均为 `foodmap-web4/`）。

## 3. 已完成与改动清单

### 3.1 仓库与 Git 状态（2026-12-27 发布后）

- 分支 `main`；`origin` = `https://github.com/xyyedward/food-map.git`；本机 git 身份已配置。
- 发布前最新提交：`9ef93e9 v4 手册与反馈页更新：4 区域/97 档/2077 菜，反馈可复制或下载文件（不再限定微信）`。更早：`e5bf999`、`3997046`、`d84361a`、`9b91220`、`8f7313a`、`78eeb89`、`58f81f6`。
- 本次发布提交 `05c1f4a`（提交信息「发布 CloudBase 共享评价：入口链接统一为 web4 并更新文档」）包含：
  - CloudBase 接入：新增 `app/cloudbase-config.js`（含公开 Publishable Key）、`app/share.js`、`app/vendor/cloudbase.full.js`、`app/map-assets/`、`projects/food-map-v2/backend/cloudbase/{README.md,reviews.sql}`、`projects/food-map-v2/scripts/pack-cloudbase.py`；修改 `app/app.js`、`app/index.html`。
  - 入口链接/文档：`pages/guide.html`、`pages/guide-assets/home.png`、`deploy-demo.mjs`、`README.md`、根 `AGENTS.md`、`projects/food-map-v2/AGENTS.md`、`docs/试用说明.md`、本文件。
  - `screenshots/v3/*.png`（02-home-cold / 03-home-shuffled / 05-meal-sheet / 06-mine / 08-mode / 09-nonmeal / 11-mine-trial / 11-trial-home / 12-feedback）：本次跑 `v3-flow.mjs`、`v3-trial.mjs` 时由测试脚本写回（它们直接写入 tracked 的 `projects/food-map-v2/screenshots/v3/`）；新图是当天通过态（`11-trial-home.png` 由晚间空态变为晚餐有推荐图）。
- `.scratch/`、`tools/web-check/.scratch/`、`node_modules/`、`.dsh/`、本地 zip、CloudBase 控制台/测试脚本与 key 明文副本**均被忽略、未入库**。未提交/未跟踪任何 SecretKey、cookie、Token。
- 推送时发现远端 `main` 比本地多 6 个提交（`6fa9937`…`7cf7702`，标题都是「v4 手册/反馈页与使用说明更新：97 档/2077 菜/4 区域，反馈可复制或下载（不再限定微信）」，时间 2026-12-22 23:08–23:09）。`git diff --ignore-space-at-eol 9ef93e9 origin/main` 为空：它们与本地 `9ef93e9` **内容相同、仅换行符（远端 CRLF blob）不同**。用 `git merge --no-ff --no-commit -X ignore-space-at-eol origin/main` 合并，`AGENTS.md` / `试用说明.md` / `guide.html` / `guide-assets/home.png` 4 个冲突文件取本地（ours，已验证的发布树），合并提交 `dea6ab6` 的 tree 与 `05c1f4a` 相同（`446de58d…`）；`git push origin main` 成功（`7cf7702..dea6ab6`）。本段补记随后另作一个 docs 提交并推送，**当前 HEAD 以 `git log --oneline -1` 为准**。

### 3.2 代码与数据事实

- **数据**：`app/data.js` v4（由 `.scratch/build-v4-data.py` 生成；不要手改）：`east1f` 20 档/328 菜（保留 PLAN）、`west1f` 25/627、`west2f` 30/623、`qiushi` 中区·求实苑 22/499；共 97 档/2077 菜；`app/thumbs/` 77 张；`app/seed.js` 77 道候选 + 19 道样例评价，**推荐候选池仍只覆盖东区一楼**。新区 id 前缀 `west1f-` / `west2f-` / `qs-`；新区无 PLAN、hours 为空。
- **共享评价前端**：
  - `app/index.html`：在 `data.js` 前加载 `vendor/cloudbase.full.js`、`cloudbase-config.js`、`share.js`。
  - `app/cloudbase-config.js`：`window.__FOODMAP_CLOUD = { env, region, accessKey }`；`env = food-map-d7gsbvcn21934e08a`，`region = ap-shanghai`；`accessKey` 是 **Publishable Key**（公开客户端 Key，按设计可入库；真实值只在文件里，**不要抄进文档/日志**）。未生成 SecretKey。
  - `app/share.js`：`window.FoodMapShare = { getDeviceId, init, listAll, submitReview, config }`；设备 ID 存 `localStorage['chiShenme.v3.device']`（`d-`+随机 hex）；只在 hostname 属于 `*.tcloudbaseapp.com`、`*.tcloudbase.com` 或 URL 含 `?cloud=1` 时初始化共享（否则 `{ready:false, reason:'host-not-allowed'}`）；`listAll()` 读 `reviews` 表 `status=visible`、按 `created_at desc` 最多 1000 条；`submitReview()` 调 `db.rpc('submit_review', p_*)`。
  - `app/app.js`：`PHOTO` 默认 `'map-assets/'`；新增 `cloudReviews/cloudReady/cloudLoading`、`cloudAreaOfKey`、`myCloudReview`、`myRatingOf`、`pushCloudRating`、`initCloudReviews`；`ratingsOf(key)` = `sample:true` 样例 + 云端其他设备评价 + 本设备云端评价（本机评分优先）；`scoreOf` / 排行榜 / 首页推荐自动包含云端评价与人数；菜品页/打分 sheet/餐记录主菜打分/餐后改分处调用 `pushCloudRating`；失败 Toast「已存本机，共享评价暂未上传」；`window.__foodmap.cloud()` 返回 `{ ready, loading, count, reviews, deviceId }`。
  - `backend/cloudbase/reviews.sql`：`public.reviews`（`id/dish_key/area/rating/body/nickname/device_id/status/created_at/updated_at`，唯一键 `(dish_key, device_id)`，rating 1–4，长度校验）、索引、RLS（anon 仅 SELECT `visible`，写入只走 RPC）、`public.submit_review(...)` security definer（写入/更新本设备一条，2 秒节流）、`public.review_summary` 视图。
  - `scripts/pack-cloudbase.py`：打 CloudBase 静态托管包（`app/` 全部 + `pages/guide.html` + `pages/feedback.html` + `pages/guide-assets/`）→ 仓库根 `.scratch/app-upload.zip`，使用正斜杠 arcname。
- **页面/文档**：
  - `pages/guide.html`：3 处 CTA → `https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/`；`og:image` → `.../foodmap-web4/guide-assets/home.png?v=5`；首页截图 `guide-assets/home.png?v=5`；文案说明「评分/一句话评价上传腾讯云（匿名+设备标识）；餐记录/口味/照片仅本机」。
  - `pages/feedback.html`：本机生成文字/下载 `.txt`，不自动上传；仅链接 `guide.html`，本次未改。
  - `pages/guide-assets/home.png`：CloudBase 版首页截图（共享评价生效后）。
  - `deploy-demo.mjs`：生成 GitHub Pages 回退版时去掉 3 个 CloudBase script 标签、不复制 `vendor/`、`share.js`、`cloudbase-config.js`；README 文本注明纯本地版。只在本地验证过生成结果，**未推送到 `food-map-demo` 仓库**。
  - 根 `README.md`、`docs/试用说明.md`、`AGENTS.md`：试用/手册/反馈链接已统一为 CloudBase `foodmap-web4/`；隐私说明与共享评价章节已补。部署说明以「应用部署列表 → foodmap-web4 → 更新服务」为准（见 §7）。

### 3.3 CloudBase 侧已完成状态

- 环境：名称 `food-map`，**EnvId `food-map-d7gsbvcn21934e08a`**，地域 `ap-shanghai`，PostgreSQL 模式，免费体验版（到期 2027-06-23）。
- 数据库结构已建并校验：`t=2, f=1, p=1`（`reviews`、`review_summary`、`submit_review`、1 条 policy）。
- **数据现状（2026-12-27 17:15 清理后）**：`public.reviews` 0 行；`public.review_summary` 0 行；含「皮薄汁多」的测试评价 0 行。真实试用从 0 条自定义评价开始，只保留 `seed.js` 的 19 条 `sample:true`。被删的是 2026-12-23 写入联动测试留下的唯一一条：`id=1`、`dish_key='s16|招牌鲜肉小笼包'`、`area='east1f'`、`rating=4`、`body='皮薄汁多，现包现蒸，六块钱很值。'`、`device_id='d-0256a3d720e1bfaeab0ea2a5'`；删除语句带了 id + device_id + 正文三个条件，执行结果「影响了 1 行(耗时 5ms)」。
- 免费体验版**不支持添加 Web 安全来源/CORS 白名单**（需个人版 ¥19.90/月）；浏览器共享只在 CloudBase 默认静态域名启用，`xyyedward.github.io` 与本地 `127.0.0.1` 静默回退本机。
- 静态托管：
  - **`foodmap-web4/` 线上生效，当前版本 `foodmap-web4-002`**：2026-12-27 17:12:13 开始部署，17:12:34 状态「成功」，日志 `Total files: 107 / Successfully uploaded 107 file(s) / Finished code 0`。入口 `https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/`（HTTP 200，819 字节，含 3 个共享评价脚本）。
  - 本次线上 HTTP 200：`/` 819B、`/guide.html` 14098B（`web5` 出现 0 次、`web4` 出现 3 次，og:image 与 img 均 `?v=5`）、`/feedback.html` 11303B、`/app.js` 130910B、`/data.js` 165365B、`/share.js` 3849B、`/guide-assets/home.png` 200。
  - **`foodmap-web5/` 从未部署成功（404），已废弃**；本地 `guide.html` 不再引用。不要新建 web5。
  - 旧版本 `foodmap-web4-001` 仍在控制台版本历史里；回滚可在控制台操作，但没必要。
- 控制台自动化用 Chrome 剖面在仓库根 `.scratch/chrome-cloudbase-profile`（gitignored），脚本在 `tools/web-check/.scratch/cb-*.mjs`；登录/实名/服务角色授权曾由用户本人操作，会话会过期，不要假设账号凭据可被 agent 使用。

## 4. 关键决定与原因

- **选腾讯云 CloudBase 免费体验版（国内）** 而不是 Supabase/自建：用户明确选择国内路线；CloudBase 有免费体验版、国内默认域名、静态页整合路径明确。新环境统一 PG 模式，故用 `app.rdb()` + SQL 函数，不用文档型数据库/云函数/Opa。
- **共享评价走 `submit_review()` security definer + RLS**：避免为每设备建账号；客户端只拿匿名 Publishable Key，读 `visible`，写只经 RPC。设备 ID 只防误操作，不防恶意刷。
- **餐记录/口味/照片继续只存本地**：只把「打分 + 一句话评价 + 菜品 key + area + 匿名设备 ID (+ 可空昵称)」进云表。
- **免费版 CORS 限制 → 共享只在 CloudBase 默认域名启用**：`share.js` 的 host 白名单是刻意设计；GitHub Pages 仅保留为「纯本地版」回退，`deploy-demo.mjs` 生成时去掉 CloudBase 脚本，避免 404/CORS 报错。
- **入口统一采用方案 B（不部署 web5）**：把 `pages/guide.html` 的 3 处 CTA 与 `og:image` 改回已在线且已验证共享评价的 `foodmap-web4/`，再重新打包并**在已有服务上走「更新服务」**部署为 `foodmap-web4-002`。原因：web5 从未部署成功；从「本地项目上传」新建同名应用会报「项目名称已存在」；更新已有服务既能同步新 guide 又避免双入口。GitHub Pages 只作为纯本地回退保留。
- **清理测试评价**：确认唯一一条云评价就是 `cb-share-test.mjs` 留下的测试数据（正文与脚本常量一致、device_id 为测试设备）后按 id+device_id+正文精确删除；保留 19 条 seed 样例。
- **CloudBase 静态托管继续用 `foodmap-web4/`**（zip 自建上传，不是 Git 仓库部署）：需要正斜杠 arcname；`scripts/pack-cloudbase.py` 已固定。
- **交接文档位置**：仅仓库内 `projects/food-map-v2/docs/HANDOFF.md`（本文件），不再依赖工作区外的插件快照。

## 5. 验证证据（2026-12-27 发布收尾时实测）

- **数据**：`node projects/food-map-v2/scripts/check-dishes.mjs` → `{"areas":4,"stalls":97,"dishes":2077,"seedCandidates":77,"problems":[]}`。
- **本地回归**（仓库根起 `python -m http.server 5174`，`node tools/web-check/{v4-area,v4-search,v3-flow,v3-trial}.mjs`）：四支全部通过、无 console/请求错误；`shot.mjs` 打开本地 `demo=1&clock=12:10` 390×844 的 `issues` 为 `[]`。
- **打包**：`python projects/food-map-v2/scripts/pack-cloudbase.py` → `.scratch/app-upload.zip`，107 个文件、6,771,320 字节；条目均为正斜杠、无 `..`；zip 内 guide 3 处 `foodmap-web4`、0 处 `foodmap-web5`；含 `map-assets/`、`thumbs/`、`guide-assets/`、`vendor/`。
- **回退版生成**：本地运行 `node projects/food-map-v2/deploy-demo.mjs`，输出 `.scratch/demo-deploy`（app.js、assets 19、data.js、feedback.html、guide.html、guide-assets、index.html、README.md、seed.js、styles.css、thumbs）；生成后的 index 里已无 CloudBase 三个 script，仍有 `__PHOTO_BASE`；未复制 `vendor/`、`share.js`、`cloudbase-config.js`。
- **CloudBase 部署**：`foodmap-web4-002` 17:12:34 状态「成功」，107 个文件上传完成，见 §3.3；HTTP 200 数值见 §3.3。
- **CloudBase 线上只读页面检查**（headless Chrome，390×844，`?demo=1&clock=12:10`，`tools/web-check/.scratch/cb-live4-final.mjs`）：
  - 首页：`cloud.ready=true`、`count=0`、`7 人评过 · ¥6`（seed 样例）、`hasTestText=false`、无错误。
  - 菜品页 `#/dish/s16%7C招牌鲜肉小笼包`：云端自定义评价 0 条、显示 `7 人评过`、无测试文字。
  - `guide.html`：标题「吃什么 · 使用手册」；两个 CTA 都指向 `.../foodmap-web4/`；HTML 中无 `web5`；隐私文案含上传说明；图片加载完成 `naturalWidth=390`；`?v=5`。
  - `feedback.html`：标题「给我反馈 · 吃什么」，返回链接 `guide.html`。
  - `errs = []`（无 console/资源错误）。
- **SQL 清理验证**：删除影响 1 行；随后 `select (select count(*) from public.reviews) reviews_left, (select count(*) from public.reviews where body like '%皮薄汁多%') test_left, (select count(*) from public.review_summary) summary_rows;` → `0 / 0 / 0`。
- **未验证/未做（如实记录）**：没有在手机真机/多运营商网络实测；免费版 CORS 下本地/GitHub Pages 的 `host-not-allowed` 回退是设计行为，本次未新写自动化断言；`food-map-web4-002` 部署后**没有重跑会写入测试数据的 `cb-share-test.mjs`**（逻辑自 12-23 验证后未改，只读检查 `cloud.ready=true` 通过）；GitHub Pages 的 `food-map-demo` 本次未重新发布（仍是旧纯本地版回退）；未做 DSH 插件配置相关改动。

## 6. 后续可选事项（按优先级；本次发布收尾均不阻塞）

**P1（产品继续完善）**

1. 给其他区域补数据：中区其余苑（厚德苑（左上）/博学苑（右下）/创新苑（右上）/附加苑）、东区二楼、中区门厅、中区外围的菜单数据（如 `sources/filehelper-2026-12-20/merged.json` 等）与平面图 PLAN 并入 `app/data.js`、`app/seed.js`；给西区/求实苑补 PLAN、营业时间与推荐打标（当前只有东区一楼有 PLAN/推荐标签）。
2. 用 `review_summary` 或 `listAll()` 进一步核对排行榜/首页在真实云端数据下的表现（`ratingsOf/scoreOf` 已合并云端评价，`cb-share-test.mjs` 曾验证评分/人数随提交更新；可补长期自动化测试）。
3. 扩展试用手册/反馈页的云端说明，考虑真实用户反馈回收方式（当前反馈页本机生成、不上传）。若将来要同步 GitHub Pages 回退版：按 `AGENTS.md` 的 `DEMO_REF=<demo 提交 sha>` 规则推送 `xyyedward/food-map-demo`，并把 `pages/guide.html` 同步过去（回退版只应指回退版自己的入口）。
4. 已知长期待办（来自根 `AGENTS.md` 与 brief）：底图自动化生成、排行榜最低展示门槛、营业时间结构化、评论配图压缩、回忆册等。

**P2（需用户决定）**

5. 是否坚持用 CloudBase 默认域名作为试用入口（免费、能共享），还是升级个人版（¥19.90/月）加 `xyyedward.github.io` 白名单后回到 GitHub Pages 入口；需用户决定，不要擅自升级付费套餐。
6. 平面图入口/楼梯/求实苑顺序/创新苑补图；真实用户反馈回收与异常评价处理（控制台把 `reviews.status` 改为 `hidden` 即可下架）。

## 7. 坑与可复现细节

- **工作目录**：仓库根路径含空格（工作区目录，见当前会话 cwd）。运行 `git` / `node tools/web-check/...` / `python -m http.server 5174` 务必把工作目录设为仓库根；`.scratch/` 已忽略，临时产物放这里。
- **CloudBase 更新已有服务（重要）**：不要走静态托管首页「本地项目上传」去建同名应用——填 `foodmap-web4` 会提示「项目名称已存在」、部署按钮 disabled。正确流程：静态网站托管 → 应用部署列表点 `foodmap-web4` → 详情页「更新服务」（URL 带 `serverName=foodmap-web4`）→ 项目文件类型选「压缩包」→ 上传 `.scratch/app-upload.zip` → 部署 → 确认部署（弹窗「部署配置确认」）→ 生成新版本 `foodmap-web4-00x`（本次 `-002`，`buildId=2621613295`）→ 轮询到状态「成功」。
- **上线判定**：任何「部署成功」都要以实际 HTTP 200 + 线上页面 console 检查为准，不要只看上传脚本或 job 状态；检查可加随机 `?cb=` 绕缓存。`foodmap-web5/` 404，不要再引用。
- **CloudBase 账号流程**：控制台登录通常需微信扫码、个人实名、服务角色（TCB_QcsRole）授权；只能用户本人操作，agent 不应索要账号密码或真实身份信息。自动化 Chrome 剖面/脚本在 `.scratch` 与 `tools/web-check/.scratch`，会话会过期。
- **SQL 编辑器**：Monaco。写 SQL 用 `window.monaco.editor.getModels()[0].setValue(sql)`（重新连接后视口可能只有 ~851px 宽，坐标点击容易落空；脚本用 DOM click 即可）。点文本以「执行」开头的 button（innerText 会带换行/回车符，先 `split('\n')[0].trim()`）；「破坏性操作」确认弹窗点「运行查询」。`reviews.sql` 含 `--` 注释时执行前去掉注释。清理数据用带条件的 `delete ... where id = ... and device_id = ... and body = ...` 并在之后复核计数。
- **配置字段**：`app/share.js` 读取的是 `cfg.env`（不是 `envId`）；重写 `cloudbase-config.js` 时别把 envId 写成键名。`accessKey` 是公开 Publishable Key，不要与 SecretKey 混用、不要把 SecretKey 写进仓库或日志。
- **CORS**：免费体验版无法在「HTTP 网关 → 跨域设置」添加自定义 Web 域名；`share.js` 只在 `*.tcloudbaseapp.com` / `*.tcloudbase.com` / `?cloud=1` 启用。本地/GitHub Pages 上 `window.FoodMapShare.init()` 返回 `host-not-allowed` 是预期行为。
- **打包**：CloudBase 静态托管上传 zip 的 arcname 必须是正斜杠（`scripts/pack-cloudbase.py` 已处理）；历史上反斜杠 zip 曾导致 `inflating /root/cloudbase-workspace/...` 失败。zip 必须含 `map-assets/`、`thumbs/`、`guide-assets/`、`vendor/`，否则图片/脚本 404。
- **照片路径**：`app.js` 默认 `PHOTO='map-assets/'`；GitHub Pages 回退版由 `deploy-demo.mjs` 设 `window.__PHOTO_BASE=MIRROR+'assets/'`，两套路径别混淆。
- **测试**：`tools/web-check/shot.mjs` 返回 JSON 的 `issues` 必须为空；`v3-trial.mjs`/`v3-flow.mjs` 会**写回 tracked 的** `projects/food-map-v2/screenshots/v3/*.png`，跑完 `git status` 会看到改图（属测试副作用；本次已随发布提交）。测试脚本在仓库外层 `tools/web-check/`（工作区根），不在 `projects/food-map-v2` 内；`v4-area.mjs`/`v4-search.mjs` 需要本地 5174 服务。`v3-trial.mjs` 对系统时间敏感（晚间东区一楼全部打烊时会等不到推荐卡而超时；可加 `clock=12:10` 或白天跑）。截图工具使用本机已安装 Chrome（`channel:"chrome"`），不要下载 Chromium。
- **Git 发布**：GitHub 直连常慢/失败；此前用 `git -c http.version=HTTP/1.1` + CONNECT 代理（`.scratch/connect-proxy.mjs`，代理文件可能在 `.scratch`）或 GitHub Contents API；本机 gh credential helper 可推送。不要把 `.dsh/`、`.scratch/`、`node_modules/`、本地 zip、控制台密钥/cookie 提交进仓库；也不要把本机绝对路径、用户名、邮箱写进文档/代码。
- **不碰的东西**：`AGENTS.md` 已锁定的产品决策；不要手改 `app/data.js`（用 `.scratch/build-v4-data.py` 从 v1 + sources 重生成），打标只改 `app/seed.js`；不要提交任何 SecretKey/令牌/邀请码真实值。

## 8. 新 agent 第一步

1. 读：本文件 → `projects/food-map-v2/AGENTS.md` → `backend/cloudbase/README.md` → `app/share.js` / `app/cloudbase-config.js` / `app/index.html` 对应改动。产品背景只按需读 `docs/PRD-v3-next-meal.md`、`docs/PREDICTION-MODEL.md`。
2. 看状态：仓库根 `git status --short; git log --oneline -5`（应为干净、最新提交是 CloudBase 发布）；打开正式入口 `https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/` 与 `/guide.html` 确认可访问；线上只读检查可跑 `node tools/web-check/.scratch/cb-live4-check.mjs`（会显示 `cloud.ready=true`、自定义评价 0 条）。
3. 确认本地：仓库根起 `python -m http.server 5174`；跑 `node projects/food-map-v2/scripts/check-dishes.mjs` 确认 `{areas:4, stalls:97, dishes:2077, seedCandidates:77, problems:[]}`；`node tools/web-check/shot.mjs "http://127.0.0.1:5174/projects/food-map-v2/app/index.html?demo=1&clock=12:10" out.png 390 844 viewport` 确认 `issues []`。
4. 等用户新任务再动 §6 的 P1/P2；若用户要改线上，先打包并走「更新服务」流程，改完必须实测 HTTP/console。写测试前注意 `cb-share-test.mjs` 会写云端数据，跑完要清理干净。
