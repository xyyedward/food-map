# HANDOFF — 吃什么 · 校园美食地图（food-map-v2）

> 更新时间：2026-12-27 23:50（Asia/Shanghai）。面向**没有本次会话记忆**的接任 agent。先读完本文件，再读文末「第一步」列出的文件。
> 路径约定：除链接外，本文路径相对仓库根；app 在 `projects/food-map-v2/`，工具在 `tools/web-check/`（同属一个工作区，见根 `AGENTS.md`）。

## 建议技能（Skill tool）

- `code-review`：审查后续改动。
- `diagnosing-bugs`：CloudBase CORS、共享评价 / 匿名反馈加载失败、静态托管部署失败时使用。
- `frontend-design`：修改 app UI/样式前加载，遵循项目 `DESIGN.md`。
- `dsh-doc`：只有在需要改 DSH 插件时用（本项目主任务不需要）。

## 1. 一句话现状

纯静态 **v5**「吃什么」app（**4 个区域、97 档口、2077 道菜**）已上线：`https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/`（CloudBase 免费静态托管，PG 模式）。**当前线上版本 `foodmap-web4-004`**（2026-12-27 23:36 部署，107 个文件，状态「成功」）。v5 已完成用户批准的体验 1–4：推荐依据标签、记录撤销、地图搜索/筛选/点位小卡/深链、地图视图记忆/复位/图例。数据可信度（M2 无营业时间不默认营业中、M4 数据校验可见）与匿名反馈上云（F1）保留。评价读取已改走 `list_reviews()` RPC；`reviews` 表对 `anon` 的直接读写已撤销；`submit_feedback()` 增加设备号格式与 stats 字段上限校验。**线上 `reviews` 0 条自定义评价、`feedback` 0 行**（验收数据已清理），只保留 `seed.js` 的 19 条 `sample:true` 样例。用户额外提出的体验 5–6（菜单排序/搜索、地图「我的足迹」）**先放着，未做**。M1 手绘/真实底图、M3 全区域推荐打标尚未开始。GitHub Pages 的 `food-map-demo` 仍是旧的纯本地版回退，本次没有重新发布它。

## 2. 用户目标与验收标准

- 产品长期目标与已锁决策：见 `docs/PRD-v3-next-meal.md`、`docs/PREDICTION-MODEL.md`、`docs/PRD.md`、`DESIGN.md`、`GLOSSARY.md`、`AGENTS.md`；不要改已锁决策（四档评分、按菜品排行、≥2 条才上榜、加权 `(sum+4×2)/(n+4)`、默认匿名、评价即收藏）。
- 已完成（前一轮）：共享评价上线；匿名反馈上云；M2 营业状态 `open/closed/unknown`（无 `hours` 不默认营业中、推荐只用 `open`）；M4 `check-dishes` 输出 `coverage` / `warnings`。
- **本轮（2026-12-27 晚，v5）**：
  1. 首页/推荐卡加「为什么推它」依据标签（口味匹配 / 预算内 / 你吃过·没吃过 / 已评过·没评过 / 营业中），只解释排序，不改算法与权重。
  2. 点「就吃它」后 Toast 增加约 8 秒「撤销」，只回退最近这一条餐记录（并 `logEvent('meal_undo')`）；不做二次确认。
  3. 地图内搜索（店名 / 窗口号 / 菜名）+ 4 筛选（全部 / 营业中 / 高分店：本店最高分菜 ≥2.5 分 / 我没评过）；空结果可清除；无图区域同样有工具条、横滑档口卡片、列表、小卡，但不画假点位。
  4. 点圆点（最近 44px 热区）或卡片在底部弹 `.map-peek` 档口小卡（店名、档口说明与营业状态、本店最高分菜及分数/人数、看菜单、关闭），点地图空白或再点关闭退出；档口/菜品页「在地图上看这家 ›」→ `#/map?stall=<id>` 自动切区、选中、滚动到卡片、显示小卡，处理后清掉 query；每区缩放/平移记忆（`chiShenme.v3.mapViews`）与「复位」按钮；图例说明「颜色 = 本店最高分菜，≥2 人评过才上色，灰 = 评价不足，已打烊变淡，虚线 = 待确认，高分店 ≥2.5」。
  5. 地图页筛选/搜索/小卡用 `refreshMapPage()` 局部刷新，不重建输入框（保持搜索框焦点，不重置缩放）。
- **本轮后端加固**：`reviews.sql` 新增 `list_reviews(text)`（SECURITY DEFINER，不返回 `device_id`，只带 `mine`），`anon` 对 `reviews` 表无直接读写权限；`submit_review()` 校验 `device_id` 格式并保留 2 秒节流。`feedback.sql` 要求 `device_id ~ '^d-[0-9a-f]{24}$'`，app 的 `stats` 为 object 且顶层 ≤20 键，30 秒 1 条/每天 20 条限频。
- 验收结果：本地 8 支回归通过；CloudBase 线上只读与真实 RPC 写入/清理通过；线上 004 关键文件哈希/字节数与本地一致；线上页面 console/网络无错误。详见 §5。

## 3. 仓库与改动清单

### 3.1 Git 状态（提交前）

- 分支 `main`；`origin` = `https://github.com/xyyedward/food-map.git`；本机 git 身份已配置。
- 已有提交：`05c1f4a` 发布 CloudBase 共享评价与入口修复；`dea6ab6` 合并远端同内容 CRLF 版本；`71621f1` docs: HANDOFF 补记；`8e39cdd`「发布数据与地图可信度修正和匿名反馈上云」（M2/M4/F1）。
- **v5 改动（已提交/待推送部分以 `git log --oneline -5` 和 `git status -sb` 为准）**：
  - `projects/food-map-v2/app/app.js`：v5 功能 + 评价/反馈走新 RPC；`app/share.js`：`listAll()` 改 `db.rpc('list_reviews', { p_device_id: getDeviceId() })`；`app/styles.css`：v5 地图工具/筛选/小卡/推荐标签/撤销按钮样式；`app/index.html` 不变（脚本加载顺序仍先 `vendor/cloudbase.full.js`、`cloudbase-config.js`、`share.js`，再 `data.js`）。
  - `projects/food-map-v2/backend/cloudbase/reviews.sql`、`feedback.sql`：加固版（已应用到 CloudBase 并实测）。
  - `tools/web-check/v5-map.mjs`（新增）：v5 体验回归；`map-test.mjs`（点圆点出小卡；底栏常驻、tooltip 跟随）、`v4-area.mjs`（无图区新工具条/小卡/卡片/列表）、`mine-test.mjs`（滚动到视口中央避开固定底栏再点标注）。
  - `projects/food-map-v2/AGENTS.md`、`backend/cloudbase/README.md`、根 `README.md`、本文件：同步 v5、RPC、004、验证与已知偏差。
  - `projects/food-map-v2/screenshots/` 下 map/mine 截图与 `screenshots/v3/` 的测试产物已随回归刷新（含 v5 新 UI），提交前请看一眼 `git diff --stat`。
- 未跟踪 `map photo/a0c5991d-76f2-47b3-b660-207730d1b6b7.png`（用户提供的 781×873 卫星图，不是带档口编号的室内手绘平面图，**未提交、未接入**）。`.scratch/`、`tools/web-check/.scratch/`、`node_modules/`、`.dsh/`、本地 zip、控制台脚本/cookie/测试 key 副本均已忽略，不入库。

### 3.2 代码与数据事实

- **数据**：`app/data.js` v4（由 `.scratch/build-v4-data.py` 生成，**不要手改**）：`east1f` 东区食堂一楼 20 档/328 菜（唯一带 SVG `PLAN`）、`west1f` 25/627、`west2f` 30/623、`qiushi` 中区·求实苑 22/499；共 97 档/2077 菜；`app/seed.js` 77 道候选 + 19 道样例评价，**推荐候选池仍只覆盖东区一楼**。`check-dishes` 应输出 `areas:4, stalls:97, dishes:2077, seedCandidates:77, problems:[]`，`warnings` 9 条（其他三区缺 PLAN、缺 hours、无候选）。除东区一楼外 `hours` 为空 → `openState()` 返回 `unknown`，显示「营业时间待确认」，不参与推荐；不伪造 hours。
- **推荐标签**：`recWhyTagsHTML(x, ctx)` 从当前推荐上下文生成标签（`ctx` 含口味/预算/已吃/已评），插入 `recCardHTML()` 的 `.why` 之后；不改评分与排序。
- **撤销**：记录「就吃它」时保存上一条餐记录快照（`undoMeal`）；toast 有「撤销」`[data-act="meal-undo"]`，8 秒后消失；撤销只恢复该条 meal、回滚相关 rec/event，不改评分；已有 `meal_undo` 事件。
- **地图**：
  - 路由 `#/map?stall=<stallId>`：`render()` 处理，切到对应区域并更新 `chiShenme.v3.area`，选中后 `history.replaceState` 去掉 query。
  - 状态变量：`mapQuery`、`mapFilter`（all/open/high/untried）、`activeMapId`、`mapLoadedArea`、`mapViews`。`mapToolsHTML()` 输出搜索框（`.map-search` / `#map-q`）、`.map-chips` 四个 chip、`map-count`。
  - `mapFilteredStalls()`：`all` 全部；`open` 仅 `openState==='open'`；`high` 仅 `bestDishOfStall(s).s.bayes >= 2.5`（「高分店」）；`untried` 仅 `!ratingsOf(k).some(r=>r.device_id===getDeviceId() && !r.sample)` 之类的本设备未评过判定。
  - `floorplanSVG({allowed, mine, sel})`：`allowed` Set 控制显示哪些档口；`dotSVG()` 给 `<g class="map-dot" data-dot data-open-state>`：透明热区 r=58 + 有色圆 + 分数/序号文本；closed 变淡、unknown 虚线、评价不足灰。地图 `click` 用 `nearestMapDotAt(clientX, clientY)`（最近点，阈值 24px 半径），不依赖 exact target。
  - 小卡 `mapPeekHTML(id)`（`.map-peek`，`data-testid="map-peek"`，`data-peek-id`）：点击圆点/卡片后 `highlightStall()` 设置 active 并调用 `syncMapPeek()` 插入/替换，关闭按钮 `data-act="map-peek-close"`，看菜单 `data-go="#/stall/<id>"`；再次点击空白取消。`highlightStall(id,{reveal})` 在 reveal 时把对应卡片滚到中间。
  - 视图记忆：`K.mapViews = 'chiShenme.v3.mapViews'`，`loadMapViewForArea()` / `saveMapViewNow()` / `persistMapView()`；每个区独立 `{k,tx,ty}`，缩放 1–3 倍；`map-reset` 复位并保存；离开地图/切区时保存；输入/筛选时用 `refreshMapPage()` 保留 `mapState` 与焦点。手势有 `touch-action` 设置避免与页面滚动冲突（见 styles.css `.map-stage` / v5 追加）。
  - 图例 `.map-legend-note`：颜色 = 本店最高分菜（≥2 人评过才上色）、灰=评价不足、已打烊变淡、虚线=营业时间待确认；高分店 = 本店最高分菜达到「还行」及以上（≥2.5 分）。
  - 无 PLAN 区域：`mapPageInnerHTML()` 仍显示「这个区域还没有平面图 / 先看下面的档口列表…」，下面依次是 `hoursNoteHTML`、`mapToolsHTML`、`map-cards`（横滑卡片）、`map-list`（全部档口）；没有 SVG 点位。
- **营业状态**：`openState(stall,d)` 返回 `open|closed|unknown`（无 hours/不可解析 → unknown）；`isOpen(stall,d) = openState==='open'`；`openSummary(areaStalls(), d)` 处理全部未知/混合；`hoursNoteHTML` 提示「这个区域的营业时间还没确认…不代表正在营业」。
- **共享评价**：
  - `app/share.js`：`window.FoodMapShare = { getDeviceId, init, listAll, submitReview, submitFeedback, config }`；`init()` 仅 hostname 属于 `*.tcloudbaseapp.com` / `*.tcloudbase.com` 或 URL 含 `?cloud=1` 时生效（本地 / GitHub Pages 返回 `host-not-allowed` 静默回退本机）；`listAll()` 调 `db.rpc('list_reviews',{p_device_id})`；`submitReview({dishKey,area,rating,body,nickname,deviceId})` 调 `submit_review`；`submitFeedback({kind,content})` 调 `submit_feedback`。设备 ID 存 `localStorage['chiShenme.v3.device']`（`d-`+24 位 hex），不含身份。
  - `app/app.js`：`ratingsOf(key)` = `sample:true` + 云端其他设备 + 本设备（本机评分优先）；`scoreOf` / 排行榜 / 推荐用合并后的评价；`window.__foodmap.cloud()` → `{ready,loading,count,reviews,deviceId}`。
  - 后端细节见 `backend/cloudbase/README.md`：`reviews` / `feedback` 两表均 RLS on，`anon` 无表直接权限；`submit_review`、`list_reviews`、`submit_feedback` 均为 SECURITY DEFINER（search_path 固定）。`list_reviews()` 返回字段不含 `device_id`，带 `mine` 布尔；`submit_review()` 同设备 2 秒节流、device_id 必须匹配 `^d-[0-9a-f]{24}$`。`feedback` 的 content 校验同 README。
  - 反馈：App `#/feedback` 与独立 `pages/feedback.html` 都只在用户主动点「匿名提交到云端」时上传文字 + 聚合数字 + 随机设备号（+ 页面选填的称呼/联系方式）；不点不上传，保留复制/下载退路。无管理后台，用控制台 SQL 查看 / 标 `read` / 删除。App 云端按钮 `[data-testid="fb-cloud"]`；成功/失败文案见 README 与 `app.js` 的 `fbCloud`。

### 3.3 CloudBase 侧已完成状态

- 环境：`food-map`，**EnvId `food-map-d7gsbvcn21934e08a`**，地域 `ap-shanghai`，PG 模式，免费体验版（到期 2027-06-23）。`app/cloudbase-config.js` 的 `accessKey` 是 **Publishable Key**（公开客户端 Key，可入库；真实值只在文件里，不要抄进文档/日志，也不要生成 SecretKey）。
- 数据库（2026-12-27 23:33–23:34 重新核验）：
  - `public.reviews` 0 行、`review_summary` 0 行、`public.feedback` 0 行；`anon` 对 `reviews` / `feedback` 表无 SELECT/INSERT/UPDATE/DELETE；`list_reviews(text)` / `submit_review(...)` / `submit_feedback(text,text,jsonb)` 可被 `anon` EXECUTE；`list_reviews` 返回不暴露 `device_id`（`b_list_has_dev=true`）；`feedback` 新校验生效（`b_fb_hardened=true`、`b_fb_keycap=true`）。
  - 历史：12-23 的测试评价、20:04 的 2 条反馈、23:41 的 v5 RPC 验收 1 条评价 + 1 条反馈都已按条件清理。真实试用从 0 条开始。
- 静态托管：`foodmap-web4/` 当前 **`foodmap-web4-004`**（2026-12-27 23:36 部署成功，107 文件，zip 约 6.78MB，build 详情见控制台）；历史版本 001–003 仍在版本历史中；`foodmap-web5/` 404，不再引用。
- 免费体验版**不能加 Web 安全来源 / CORS 白名单**（要个人版 ¥19.90/月）；共享评价/反馈只在 `*.tcloudbaseapp.com` 正式域名启用，本地与 GitHub Pages 静默回退纯本地。免费版入口不要换回 GitHub Pages，除非用户决定付费升级并加白名单。
- 控制台自动化用 Chrome 剖面 `.scratch/chrome-cloudbase-profile`（gitignored，调试端口 9222，可能已过期）；脚本在 `tools/web-check/.scratch/cb-*.mjs` 与 `.scratch/`。登录、实名、角色授权只能用户本人做；不要假设凭据可用。控制台页面可能同时开多个腾讯云 tab，按 URL 含 `static-hosting` / `service/update` 选对 tab（不要选 SQL 编辑器）。

## 4. 关键决定与原因

- **选腾讯云 CloudBase 免费体验版（国内）+ PG 模式**：用户要国内路线；免费、默认可访问、静态托管合在一起；客户端只用 Publishable Key，不建服务器。
- **共享评价读写都走 SECURITY DEFINER RPC**：`anon` 不能直接 SELECT 表（原策略会暴露全部 `device_id`），改为 `list_reviews(p_device_id)` 只回公开字段 + `mine` 标记；`submit_review` 保留 2 秒限频并校验设备号。这是 2026-12-27 晚的收紧，已部署 004。
- **反馈只写不读、无管理后台**：用户明确同意「反馈上云」并要轻量后端，所以用现有 PG `feedback` 表 + `submit_feedback` RPC + 控制台 SQL；不建仪表盘/管理员登录（管理后台不是当前瓶颈）。只上传用户写下的文字 + 试用小结聚合数字 + 随机设备 ID；不传逐餐明细、口味、照片。
- **营业时间缺失显示「待确认」而非默认营业**：四区只有东区一楼有 hours；不伪造。其他区地图无平面图也不画假点位，展示档口卡片和列表。
- **v5 地图解释标签用「本店最高分菜」而非档口平均分**：符合「按菜品排」锁定决策；≥2 条评价才上色；高分店阈值 2.5（「还行」档）经数据分布确认可用，筛选结果为空时提供清除入口。
- **手绘地图可以，但未接入**：用户问「手绘地图可以吗」——可以，推荐用户按区域画俯视示意图，标出区域名、主要入口/楼梯、每个档口的编号/店名（编号对应 `west1f-01…` / `west2f-…` / `qs-…` 的 no）；需要新的底图/热点数据格式，不复用东区硬编码 SVG PLAN，也不要把卫星截图当平面图。接入前先定格式并协调 `data.js` 生成脚本。`map photo/` 里现有 1 张卫星图不是平面图。
- **抖音评论**：用户后续想从抖音收集评论扩充评论数据集。已给建议：先确认平台条款/授权与个人信息合规，别把第三方评论伪装成校内第一手评分或写入 `reviews`/排行榜；可以只作去标识化的冷启动线索、菜名别名、口味标签、候选菜发现，分表标注来源与采集时间，抽样人工清洗后再离线评估是否提升排序。排序反馈优先用 App 内第一方行为（准/不准、就吃它、换一批）。**尚未抓取/接入任何抖音数据**。
- **入口统一用 `foodmap-web4`**：不再新建 web5；更新已有服务走「更新服务」，当前 004。GitHub Pages 仅纯本地回退，未重新发布。

## 5. 验证证据（2026-12-27 23:29–23:42）

- 数据：`node projects/food-map-v2/scripts/check-dishes.mjs` → `areas:4, stalls:97, dishes:2077, seedCandidates:77, problems:[]`；coverage/warnings 见前一轮。
- 本地回归（仓库根 `python -m http.server 5174` 起，Node 脚本在 `tools/web-check/`）：`v4-area.mjs`、`v4-search.mjs`、`v3-flow.mjs`、`v3-trial.mjs`、`map-test.mjs`、`mine-test.mjs`、`v3-photo-test.mjs`、`v5-map.mjs` 全部通过、`issues` 为空（日志 `.scratch/test-*.log`；`mine-test` 修好滚动后于 12-28 13:24 复跑通过：`MAP_SELECT.active=1`，只剩「热干面」）。`v3-trial.mjs` 在晚间可能因系统时间无营业档口而超时，本次通过；重跑时晚间可带 `clock=12:10`。`flow-demo.mjs`（旧 v2 六步）因选择器 `btn-menu` 过期超时，与本次改动无关，未修。
- 打包：`python projects/food-map-v2/scripts/pack-cloudbase.py` → `.scratch/app-upload.zip`，107 个文件、约 6.78MB；正斜杠 arcname，含 `app/` 全部（vendor/cloudbase-config/share/map-assets/thumbs）、`pages/guide.html`、`feedback.html`、`guide-assets/`。
- 部署：CloudBase 控制台「更新服务」上传 zip → `foodmap-web4-004` 部署成功（2026-12-27 23:36）。**上线判定以实际 HTTP 200 + 线上页面检查为准**。
- 线上只读产品检查：`node tools/web-check/.scratch/cb-live6-deploy-verify.mjs` 输出 `.scratch/cb-live6-deploy-verify.out.txt`：`assets`（shareListRpc / shareNoDirect / appWhy / appPeek / appReset 均 true）；东区首页 `cloud.ready=true, count=0`、`为什么推它 口味匹配 你吃过 没评过 营业中`；地图搜索/4 chips/复位 true、20 dots、closed 0、图例文案正确；跨区深链 `#/map?stall=...` 处理成 `#/map`，落到 `s11`（热干面）小卡 active；西区一楼无点图、文字含「营业时间待确认」；`feedback.html` 与 App `#/feedback` 云端按钮 enabled 文案「匿名提交到云端」；`errs: []`。
- 线上真实 RPC 写入并按条件清理：`cb-live6-rpc-test.mjs`（新设备）→ `submit_review` 成功 `submitId=2`（返回 `mine:true`，之后 `list_reviews` 能读回同一 id），`submit_feedback` 成功 `feedbackId=3`；随后控制台 SQL 删除并复核 `reviews_left=0, feedback_left=0`。输出 `.scratch/cb-live6-rpc-test.out.txt`、`.scratch/cb-cleanup-v5-live-result.txt`。
- 数据库加固后校验（23:33–23:34）：`cb-verify-v5-db-result.txt` → reviews_total 0 / visible 0 / feedback_total 0 / b_fb_hardened true / b_fb_keycap true / b_list_has_dev true。`reviews.sql`、`feedback.sql` 均已在控制台 SQL 编辑器重新执行成功。
- **未验证 / 未做**：没有手机真机/多运营商实测；没有为所有 v5 交互写逐帧截图对比；`cb-share-test.mjs`（双浏览器互见）和旧 `cb-live5-submit*.mjs` 没在 004 上重跑；未实现 M1/M3、手绘导入、菜单排序/搜索、地图「我的足迹」、抖音评论导入；GitHub Pages 回退版未重发；没有做管理后台。

## 6. 下一步（按优先级）

1. **M1 手绘 / 真实平面图**：等用户手绘（每个缺图区域：西区一楼 25 档、西区二楼 30 档、求实苑 22 档）或确认其他真实资料。需要俯视示意图，标出区域名、主要入口/楼梯、每个档口「编号 + 店名」（对应 `west1f-01…`、`west2f-…`、`qs-…` 的 no）。可接受手绘照片/扫描件；接入方式需新增图片底图 + 档口热点百分比坐标（不要硬套东区的 SVG `plan`），先改数据生成与渲染方案并加测试。另补各档口营业时间（工作日/周末时段）。
2. **M3 全区域推荐打标**：`seed.js` 当前 77 个候选只覆盖东区一楼；其余三区共 1200+ 道菜。先按区选重点菜打口味/辣度/价格等标签（只改 `app/seed.js`，不手改 `data.js`），再评估推荐/打标覆盖率，不能伪造。之后首页在其他区才可能有推荐。
3. **反馈运营**：控制台 SQL 查看 `select id, kind, device_id, content, status, created_at from public.feedback order by created_at desc limit 100;`，标 `read` / `archived`；确认垃圾按 id 删。量大了再加只读管理页（需独立鉴权）。
4. **抖音评论（用户设想，未开始）**：只做合规的冷启动辅助（发现菜名别名/口味标签/候选菜/热度），不进 `reviews`、排行榜或当真实校内评分；保留来源与采集时间，去标识化；先小样本人工清洗并离线评估。要不要采集、以什么方式（用户导出/授权平台数据）需用户确认，尤其涉及平台条款与个人信息。排序反馈优先用第一方行为数据（准/不准、就吃它、换一批、撤销）。
5. 用户明确先放着的 v5 体验 5–6：档口菜单排序/搜索、地图叠加「我评过的摊位」（`我的地图` 已有独立页，别混）。
6. 长期待办（根 `AGENTS.md` / brief）：评论配图压缩已做；底图自动化、排行榜最低展示门槛、营业时间结构化、回忆册等。异常评价处理可先用控制台 `reviews.status='hidden'`。
7. 需用户决定：是否付费升级 CloudBase 个人版加 GitHub Pages 白名单（不擅自升级）；其他区平面图/营业时间输入；抖音采集方式。

## 7. 坑与可复现细节

- **工作目录**：仓库根含空格（见当前会话 cwd）。`git` / `node tools/web-check/...` / `python -m http.server 5174` 都要在仓库根跑；临时产物放 `.scratch/`（已忽略）。Node v24 / Python 可用。端口 5174 曾被旧 python 进程占住导致 empty reply；启动前先用 `Get-NetTCPConnection -LocalPort 5174` 或 `netstat` 查，必要时换新端口并临时改测试 URL（不要提交端口改动）。当前本地 5174 服务可能仍在运行（检查后再用）。
- **CloudBase 更新已有服务**：不要走静态托管首页「本地项目上传」建同名应用（提示「项目名称已存在」、部署按钮 disabled）。正确流程：静态网站托管 → 应用部署列表点 `foodmap-web4` → 详情「更新服务」（URL 带 `serverName=foodmap-web4`）→ 选「压缩包」→ 上传 `.scratch/app-upload.zip` → 部署 → 确认部署（弹窗「部署配置确认」）→ 生成 `foodmap-web4-00x` → 轮询成功 → 线上验证。本轮脚本 `.scratch/cb-web4-open-update2.mjs`、`.scratch/cb-web4-deploy6.mjs`、`.scratch/cb-web4-poll6.mjs`（或旧 deploy5/poll5）；运行前先检查 Chrome 调试端口和当前页。
- **SQL 编辑器**：Monaco。写 SQL 用 `window.monaco.editor.getModels()[0].setValue(sql)`；点 innerText 以「执行」开头的 button（`split('\n')[0].trim()`）；「破坏性操作」确认弹窗点「运行查询」；`reviews.sql` 可能触发「检测到 SQL 输入问题」，点「仍然执行」。执行前去掉 `--` 注释更稳。结果读取取正文结果区，不用 `lastIndexOf('结果')`（会命中「限制结果数」）。清理数据必须带 id + 正文双条件并复核计数。线上旧版前端在 004 部署前用 `db.from('reviews')` 会因权限收紧读不到；004 已改 RPC 并验证。
- **一键运行/验证脚本**（都在 `tools/web-check/.scratch/` 或 `.scratch/`，gitignored）：`cb-feedback-sql.mjs` 通用 SQL 编辑器执行器（参数/用法读文件头）；`cb-live6-deploy-verify.mjs` 只读产品验收；`cb-live6-rpc-test.mjs` 会真实写 1 条评价 + 1 条反馈，**跑完清理**；`verify-online-files.mjs` 比对线上文件哈希。Chrome 用系统已装 Chrome；不下载 Chromium。
- **测试截图坑**：`v3-flow.mjs` / `v3-trial.mjs` 会写回 tracked 的 `screenshots/v3/*.png`；`map-test.mjs` / `mine-test.mjs` 会写 `screenshots/*.png`。本轮这些产物已更新并应随提交；未来若不想提交截图改动，`git checkout -- <paths>`。固定 `.tabbar` 底栏会遮住页面底部元素：Puppeteer 点 `mine-map-active.png` 前要 `scrollIntoView({block:'center'})`（`mine-test.mjs` 已加）。
- **hash 路由**：`shot.mjs` 的 URL 必须用真正 `#`（如 `...?demo=1&clock=12:10#/feedback`），不要 percent-encode 成 `%23`（会把 clock 值带坏、`Invalid time value`）。
- **测试时刻**：`v3-trial.mjs` 在晚间东区全部打烊时可能等不到推荐卡而超时（测试对系统时间敏感）；本轮在 12:10 时钟 / 适配后通过。`v5-map.mjs` 自带 clock；`v5-map` 的高分店阈值 2.5；`v5-map` 判定卡片滚动用 `Math.abs(cardCenter - 195) < 90`（2x 视口）。
- **CORS**：本地/GitHub Pages 上 `FoodMapShare.init()` 返回 `host-not-allowed` 是预期；本地 App 反馈按钮禁用、独立反馈页 `cloudState=unavailable`（仍可复制/下载）。不要用本地测试结果推断线上 RPC 失败。
- **打包**：CloudBase zip arcname 必须正斜杠（`scripts/pack-cloudbase.py` 已处理）；必须含 `map-assets/`、`thumbs/`、`guide-assets/`、`vendor/`；只含 `app/` + `pages/`，不打包 docs/backend。发布前先 `node tools/web-check/v5-map.mjs` + `check-dishes`。改了静态文件必须重新 pack 并部署，否则线上还是旧版（这次 004 已部署）。
- **照片路径**：`app.js` 默认 `PHOTO='map-assets/'`；GitHub Pages 回退版 `deploy-demo.mjs` 设 `window.__PHOTO_BASE=<mirror>/assets/`；两套别混。
- **Git 发布**：本机 gh credential helper 可推送；若 `git push` 报连接 reset / non-fast-forward，先 `git fetch` 看远端；历史用过 `-c http.version=HTTP/1.1` 与本机代理脚本（`.scratch/connect-proxy.mjs`）绕过偶发 TLS 断连，绝不强推；先在 `git status -sb` 确认 ahead/behind。不要把 `.dsh/`、`.scratch/`、`node_modules/`、zip、cookie、真实密钥提交；文档/代码里不写本机绝对路径、用户名、邮箱。
- **不碰**：`AGENTS.md` 已锁产品决策；不要手改 `app/data.js`；不提交 `map photo/`；`accessKey` 不是 SecretKey，但不要另建/提交 SecretKey。

## 8. 新 agent 第一步

1. 读：本文件 → `projects/food-map-v2/AGENTS.md` → `backend/cloudbase/README.md` → `app/share.js` / `app.js` 的 `openState`、`mapPageInnerHTML`、`highlightStall`、`recWhyTagsHTML`、`undoMeal` 段。产品背景按需读 `docs/PRD-v3-next-meal.md`、`docs/PREDICTION-MODEL.md`。
2. 看状态：仓库根 `git status --short; git log --oneline -6; git status -sb`；确认 v5 code commit 与文档收尾 commit 是否已在远端（若本地 ahead，先 push）；打开 `/foodmap-web4/`、`/guide.html`、`/feedback.html` 确认 HTTP 200；线上只读检查 `node tools/web-check/.scratch/cb-live6-deploy-verify.mjs`（期望 `cloud.ready=true`、`errs: []`、反馈按钮 enabled、深链落到 `s11`、v5 资产检查 true）。
3. 需要本地验证：确认 5174 服务在跑（没有就 `python -m http.server 5174`，从仓库根）；`node projects/food-map-v2/scripts/check-dishes.mjs`；`node tools/web-check/v5-map.mjs`；`node tools/web-check/shot.mjs "http://127.0.0.1:5174/projects/food-map-v2/app/index.html?demo=1&clock=12:10" out.png 390 844 viewport` 期望 `issues: []`。
4. 等用户提供手绘地图 / 营业时间 / 抖音数据方案后再动 M1/M3 与数据导入。改线上流程：改代码 → pack → 更新服务 → 线上实测 → 清理测试数据。SQL 修改要先在控制台执行并复核权限/数据，测试写入必须清理。不要擅自购买套餐或输入用户账号凭据。
