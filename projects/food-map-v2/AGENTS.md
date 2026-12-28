# AGENTS.md — 吃什么 · v4 可点 demo（多区域：东区一楼 / 西区一、二楼 / 中区·求实苑；含 v5 体验增强）

## 项目
- 可点 demo：`app/index.html`，纯静态、无构建（HTML + CSS + 原生 JS）。**当前是 v5**：v4 多区域（区域 sheet、`?area=` 参数）和 v3 的推荐/记录/模式/照片/库外菜/反馈全部保留；v5（2026-12-27 晚）加了推荐依据标签、记录撤销、地图搜索/筛选/点位小卡/深链/视图记忆/复位、图例说明，并把评价读取改为 `list_reviews()` RPC、反馈后端补了设备号格式与统计字段上限校验。
- 数据：`app/data.js`（v4，由 `.scratch/build-v4-data.py` 从 `吃什么-原型.html` + `sources/filehelper-2026-12-21-west/merged.json` + `sources/dengye-2026-12-21/merged.json` 生成）：4 个区域 — east1f 20 档/328 菜（带 PLAN）、west1f 25 档/627 菜、west2f 30 档/623 菜、qiushi 22 档/499 菜，共 97 档/2077 菜、thumbs 77 张；新区域 id 前缀 `west1f-` / `west2f-` / `qs-`，无 PLAN、hours 待确认。`app/seed.js`：77 道候选菜打标 + 19 道菜的样例评价，仅覆盖东区一楼。
- 规格与约定：`docs/PRD.md`（已锁定）、`DESIGN.md`（v2.1，方向 C「iOS 系统级」）、`GLOSSARY.md`。
  - **下一餐预测（v3）需求**：`docs/PRD-v3-next-meal.md`（§12 共 10 项决定）、`docs/PREDICTION-MODEL.md`（v0.3+：记录流 + 模式偏向 + 多餐/照片/库外菜）—— 覆盖 `docs/PRD.md` 的「吃什么首页（4.2）」「推荐算法（4.4）」和引导页的「演示时段」；其余（评价、排行、地图、菜品详情、我的地图）继续有效。记录流 = 点选 →「就吃它」即记录（无待确认/无吃完回访）；模式 = 正常/增肌/减肥/生理期，非正常模式 `Score = 0.85×基础分 + 0.15×M`；每天每顿都可记（多餐），照片建议不强制，库外菜 `custom` 拍照+备注待入库（不进推荐）；回忆册 M2 只留占位（「我的」页底部）。
- 视觉基准：`mockups/apple.html`；旧版对照：`../food-map/吃什么-原型.html`。

## 跑起来
在仓库根：

```
python -m http.server 5174
```

打开 `http://127.0.0.1:5174/projects/food-map-v2/app/index.html?demo=1`

- `demo=1`：跳过引导、写入默认档案（微辣 / 面 / 10-15 / 无忌口）。
- `clock=12:10`：固定演示时段（早餐 05–10、午餐 10–16、晚餐 16–21、其余夜宵）；只在 `demo=1` 或引导页选过时段后生效；非饭点首页显示 `.nonmeal`（「记一餐 / 提前看看下一餐」）。
- `rated=1`：种三条评价（热干面 / 子夫鸡柳（份）/ 手工牛肉拉面，分属北侧窗口、西侧品牌区、东侧档口区），方便看「我的地图」的按地区排序、地图标注与榜单。
- `clean=1`：清空 localStorage（测试用）。
- `area=<areaId>`（`east1f` / `west1f` / `west2f` / `qiushi`）：直接进入对应区域；区域也可在页头名称处打开 sheet 切换（保存到 `chiShenme.v3.area`）。
- 数据持久化 key：`chiShenme.v3.meals` / `.ratings` / `.prefs` / `.profile` / `.profileDraft` / `.rec` / `.contexts` / `.events` / `.profileMeta` / `.feedback` / `.mapViews`（每区缩放/平移，不跨区串）。
- 不带参数首次打开 → 引导页（辣度 / 主食 / 预算必填）。
- **给同学试用的链接不要带参数**（系统时间、正常引导）。`demo=1` / `clock=` 只用于开发演示；「演示时段（开发项）」只会在 `demo=1` / `dev=1` / 已有 clock 时显示。

## 路由
`#/home` `#/onboarding` `#/rank` `#/map` `#/mine` `#/profile` `#/record` `#/feedback` `#/stall/<stallId>` `#/dish/<encodeURIComponent('s16|招牌鲜肉小笼包')>` `#/map?stall=<stallId>`（定位用，处理后会清掉 query）

## 试用（v4 发放；2026-12-27 起入口是 CloudBase 域名）
- **试用链接（发给同学）**：https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/ （**不要发 GitHub Pages 链接**，那里是纯本地版回退、不共享评价）
- 使用手册：https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/guide.html （源文件 `projects/food-map-v2/pages/guide.html`，内联 CSS，截图 `guide-assets/home.png`）
- 反馈页：https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/feedback.html （源文件 `projects/food-map-v2/pages/feedback.html`；2026-12-27 起可点「匿名提交到云端」，走 CloudBase `submit_feedback()` RPC，写 `public.feedback` 表；**只有主动点才上传**，仍保留「生成并复制反馈（不上传）」「下载反馈文件」作为退路）
- 收件箱页已废弃删除；`deploy-demo.mjs` 会把 `pages/` 下所有文件复制进 `.scratch/demo-deploy/`，发布时需同步到 `food-map-demo` 仓库（GitHub Contents API 或 git push 均可）。
- **共享评价**（2026-12-27 上线）：菜品页的四档评分 / 一句话评价 / 排行榜评分改为所有访客共享（匿名设备标识，不含照片）；餐记录、口味、照片仍只存本机 `localStorage`。见下方「CloudBase 共享评价」。
- 加载方式（2026-12-18 定，现在只用于 GitHub Pages 纯本地回退）：入口 `index.html` 在 GitHub Pages；`index.html` 里的 CSS/JS/数据与 `window.__PHOTO_BASE` 指向 **国内 jsdmirror CDN**（`https://cdn.jsdmirror.com/gh/xyyedward/food-map-demo@main/...`），图片也走该镜像。实测 FCP ≈1.4s、无 console 错误。
- `projects/food-map-v2/deploy-demo.mjs` 组装 `.scratch/demo-deploy`：把 index.html 改成绝对镜像 URL + `window.__PHOTO_BASE='https://cdn.jsdmirror.com/gh/xyyedward/food-map-demo@main/assets/'`；**去掉** CloudBase 的 3 个 script 标签（GitHub Pages 是纯本地版回退，不复制 `vendor/`、`share.js`、`cloudbase-config.js`）；仓库 https://github.com/xyyedward/food-map-demo（公开）；完整源码/PRD 在公开仓库 https://github.com/xyyedward/food-map。
- 国内代码托管情况：Gitee Pages 已下线；AtomGit/GitCode Pages 当前不可用（设置里无 Pages 入口、官方 issue 称暂不支持）；GitLink 个人建站需登录且只支持 Hugo/Jekyll/Hexo 模板。GitCode 已导入 `xyyedward/food-map-demo` 作代码镜像，但不用于访问站点。
- jsdmirror 对 `.html` 返回 `text/txt`（所以入口不能直接放镜像上，必须由 GitHub Pages 进）；入口页只有 ~700B，其余资源走镜像；更新 `main` 后 jsdmirror 有约 5 分钟缓存。
- 反馈与导出：首页记录后 banner 上有「这顿推得准吗？准 / 不准」；「我的」→「试用反馈与导出」(`#/feedback`) 有试用小结 + 写几句 + 「匿名提交到云端」（只传文字 + 试用小结聚合数字，见 `backend/cloudbase/README.md` §5）+ 复制/下载 JSON（`buildTrialExport()`，去掉图片 dataURL、只留 hasImage 标记，events/ratings/meals/feedback/profile/prefs 全带）。
- **v5 体验增强（2026-12-27 晚上线 `foodmap-web4-004`）**：首页推荐卡下「为什么推它」依据标签（口味匹配 / 预算内 / 你吃过·没吃过 / 已评过·没评过 / 营业中，只解释不改排序）；「就吃它」后 toast 有约 8 秒「撤销」（只恢复记录前状态并 `logEvent('meal_undo')`）；档口/菜品页「在地图上看这家 ›」→ `#/map?stall=` 切区、高亮、滚动到卡片并显示小卡；地图内搜索店名/窗口号/菜名 + 4 个筛选（全部 / 营业中 / 高分店（本店最高分菜 ≥2.5）/ 我没评过）；点圆点（最近 44px 热区）或卡片弹 `.map-peek` 小卡（店名、营业状态、最高分菜、看菜单、关闭），再点空白取消；每区缩放/平移记忆 + 复位按钮；图例写明「颜色 = 本店最高分菜，≥2 人评过才上色，灰 = 评价不足，已打烊变淡，虚线 = 时间待确认」；无图区域也有地图工具条 + 小卡 + 横滑卡片 + 列表（不画假点位）。`mapPage` 内局部刷新不会重置缩放或丢输入焦点。
- 给同学的话术与步骤见 `docs/试用说明.md`。

## 验收
- 单页自检（截图 + console/请求错误，`issues` 必须为空）：
  `node tools/web-check/shot.mjs "<url>" out.png 390 844 viewport`
- 六步回归（首推 → 换一个 → 菜单 → 菜品 → 打分 → 我的 / 排行榜 / 地图）：
  `node tools/web-check/flow-demo.mjs`
- 地图交互回归（底栏常驻、卡片高亮 + tooltip 跟随缩放/拖拽、页面可滚动、列表 20 档口、点圆点出小卡）：
  `node tools/web-check/map-test.mjs`
- v5 体验回归（搜索/四筛选、空结果清除、点圆点/卡片小卡、关闭、跨区深链 `?stall=`、视图记忆与复位、推荐「为什么推它」、撤销只回退一条、图例/无图区文案）：
  `node tools/web-check/v5-map.mjs`
- 我的地图回归（按地区分组、列表/地图切换、点标注筛选菜品）：
  `node tools/web-check/mine-test.mjs`
- v3 回归（引导→冷启动首页→换一批 2 次→点选项就吃它→改一下→我的（多餐时间线/常吃 Top3）→记一餐页→库外菜手填→模式切换→非饭点→地图/榜/菜品）：
  `node tools/web-check/v3-flow.mjs`
- 照片压缩回归（1800×1200 JPEG 上传 → 1280 长边、~77KB dataURL 入库）：
  `node tools/web-check/v3-photo-test.mjs`
- 试用链路回归（无参数首次打开无开发项、系统时间时段正确、记一餐后快捷「准/不准」、反馈页保存/复制/下载 JSON、exports 无 imageUrl；本地打开时「匿名提交到云端」应呈禁用态「当前入口未连云端」）：
  `node tools/web-check/v3-trial.mjs`
- 多区域回归（切区域、无 PLAN 地图占位 + 工具条/小卡/卡片/全部档口列表、档口/菜品/就吃它、西区排行榜空态、切回东区）：
  `node tools/web-check/v4-area.mjs`
- 记录页全区域搜索 + 价格显示（永和豆浆 2.5元/杯、现磨豆浆 2元 等）：
  `node tools/web-check/v4-search.mjs`
- 数据校验：`node projects/food-map-v2/scripts/check-dishes.mjs`（应返回 `areas:4, stalls:97, dishes:2077, seedCandidates:77, problems:[]`）
- 截图产物在 `screenshots/`（`map.png` / `map-active.png` / `map-scrolled.png` / `mine.png` / `mine-region.png` / `mine-map.png` / `mine-map-active.png` 为 2x，`screenshots/board/*.png` 为 390×844 总览板用图）。
- v3 截图在 `screenshots/v3/`：`01-onboarding` `02-home-cold` `03-home` `03-home-shuffled` `04-home-recorded` `05-meal-sheet` `06-mine` `06-mine` `07-record` `08-mode` `09-nonmeal` `10-photo-saved`（390×844，`03-home` 一屏刚好 844 不滚动）。
- 三个主 tab（吃什么 / 地图 / 我的）底栏 `.tabbar` 固定在最前（`z-index:30`，`position:fixed`），页面都是文档流滚动；地图页为「可滚动页面」：`header(map-head)` + 高 `clamp(300px,56dvh,520px)` 的地图舞台（可拖拽/滚轮/双指缩放 1–3×，右上 ± 按钮、卡片高亮 tooltip）+ 下方白色信息区（图例、横滑档口卡片、全部档口列表 20 行）。
- 我的地图：右上分段「列表 / 地图」。列表下再分段「按时间 / 按地区」（地区按平面图分区：北侧窗口 s4–s16 / 西侧品牌区 zl·wzf·kudi·cake / 东侧档口区 s18·s19·tea，定义在 `app.js` 的 `REGIONS`）；地图模式用 `floorplanSVG({only, mine, sel})` 只点亮评过的档口、圆点数字=该档口评过道数、颜色=我的平均档位，点标注按档口筛选下方菜品列表。

## 已知偏差（PRD 4.12 对照）
- 宽屏 1440 仍是 430 居中卡片，未做「宽屏两栏」（PRD 允许桌面非重点）。
- 评价配图压缩：`compressImage()` 已验证（1800×1200 → 1280×853、~77KB）。
- 打标反馈入口（PRD 4.10「标签不对」）未做，V1 只保留后台改标说明。
- 演示时段靠 `prefs.clock`，正式版按系统时间；邀请码未做校验（注册页未开放）。
- 回忆册仅占位（M2），未做周/月视图；库外菜只记录、不进推荐（待收录）。
- 多区域：中区其余苑（厚德苑（左上）/博学苑（右下）/创新苑（右上）/附加苑）、东区二楼、中区门厅、中区外围的菜单与平面图尚未并入 `app/data.js`；西区/求实苑暂无平面图（地图页显示「这个区域还没有平面图」占位 + 工具条/小卡/横滑卡片/全部档口列表，无点位）、营业时间待确认、推荐候选池只覆盖东区一楼（其他区域只能浏览/记录，首页显示无推荐提示）。**2026-12-27 起**：无 `hours` 的档口不再默认营业中，显示「营业时间待确认」，不参与推荐（`openState()` 返回 `unknown`）。工作区 `map photo/` 中有一张用户提供的 781×873 卫星图截图（不是带档口编号的室内手绘平面图，未跟踪、未接入、不要当 plan 数据）。
- `v3-trial.mjs` 在晚间（东区一楼全部打烊）会因首页无推荐卡、等 `[data-testid="btn-eat"]` 超时而失败；这是测试对系统时间敏感，不是多区域改造引起。开发验证建议加 `clock=12:10` 或白天跑。

## 不要做
- 不改已锁决策：四档评分、按菜品排行、≥2 条才上榜、加权 `(sum + 4×2) / (n + 4)`、PRIOR_M=4 / PRIOR_C=2.0、默认匿名、评价即收藏。
- v3 主线：推荐 = 1 主推 + 3 角色选项 + 换一批；点「就吃它」即记一餐（无确认步骤）；「上一餐」= 时间上最近的一条餐记录。
- 不手改 `app/data.js`（用 `.scratch/build-v4-data.py` 从 v1 + sources 重新生成），打标只改 `app/seed.js`。

## 部署注意（2026-12-19；GitHub Pages 现为纯本地回退）
- 公共 demo 仓库 `xyyedward/food-map-demo` 的 `index.html` 里脚本/样式/图片都走 `cdn.jsdmirror.com`；jsdmirror 对 `@main` 缓存很久（加 `?v=` 也绕不过，实测仍返回旧 data.js）。
- 因此 `deploy-demo.mjs` 必须用 `DEMO_REF=<demo 仓库提交 sha>` 生成/推送 index（例：`$env:DEMO_REF='38697a2'; node projects/food-map-v2/deploy-demo.mjs`），`VERSION` 查询串只作辅助。
- 发布后核对：`https://xyyedward.github.io/food-map-demo/#/stall/s4` 菜单应 25 项、`#/stall/s12` 应 50 项。
- **GitHub Pages 只保留为纯本地版回退**：免费版 CloudBase 不允许把 `xyyedward.github.io` 加入 CORS 白名单，所以共享评价只在 CloudBase 默认域名生效。`deploy-demo.mjs` 生成的入口页会去掉 `vendor/cloudbase.full.js` / `cloudbase-config.js` / `share.js` 三个 script，也不复制这些文件。

## CloudBase 共享评价（2026-12-23 接入，2026-12-27 上线）
- **正式试用入口**：https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/ （CloudBase 免费静态托管，zip 自建上传）。手册 `guide.html`、反馈 `feedback.html` 同目录；`pages/guide.html` 的 3 处 CTA 与 `og:image` 都指向 `foodmap-web4/`。
- 后端：腾讯云 CloudBase **PG 模式**，环境 `food-map`，EnvId `food-map-d7gsbvcn21934e08a`，地域 `ap-shanghai`，免费体验版（到期 2027-06-23）。详见 `backend/cloudbase/README.md`；SQL 在 `backend/cloudbase/reviews.sql`（`reviews` 表 + `submit_review()` / `list_reviews()` RPC + `review_summary` 视图 + RLS；2026-12-27 晚加固：anon 不能直接 SELECT/INSERT/UPDATE/DELETE `reviews`，只能 EXECUTE RPC，列表返回时去掉 `device_id` 并带 `mine` 标记）与 `backend/cloudbase/feedback.sql`（`feedback` 表 + `submit_feedback()` RPC + RLS；device 必须匹配 `^d-[0-9a-f]{24}$`，stats 顶层最多 20 键）；两份都已执行并核验。
- 前端新增：`app/cloudbase-config.js`（`window.__FOODMAP_CLOUD = { env, region, accessKey }`；`accessKey` 是 **Publishable Key**，公开客户端 Key，按设计可入库，真实值只在文件中，不要抄进文档/日志；不要生成/提交 SecretKey）、`app/share.js`（`window.FoodMapShare = { getDeviceId, init, listAll, submitReview, submitFeedback, config }`）、`app/vendor/cloudbase.full.js`（JS SDK v3.11.4 本地副本）、`app/map-assets/`（东区一楼门头照副本；`PHOTO` 默认 `'map-assets/'`）。`app/index.html` 在 `data.js` 前加载这三个脚本。
- `app/app.js`：`ratingsOf(key)` = `sample:true` 样例 + 云端其他设备评价 + 本设备云端评价（本机评分优先）；`scoreOf` / 排行榜 / 首页推荐自动包含云端评价与人数；提交成功就地合并并重渲染；失败 Toast「已存本机，共享评价暂未上传」，不阻塞。调试：`window.__foodmap.cloud()` → `{ ready, loading, count, reviews, deviceId }`。匿名设备 ID 存 `localStorage['chiShenme.v3.device']`（`d-`+随机 hex）。**只有打分/一句话评价上传，餐记录/口味/照片不上传。**
- **CORS 限制**：免费体验版不能添加 Web 安全来源（需个人版 ¥19.90/月）。`share.js` 的 `init()` 只在 hostname 属于 `*.tcloudbaseapp.com`、`*.tcloudbase.com` 或 URL 含 `?cloud=1` 时启用，否则返回 `{ ready:false, reason:'host-not-allowed' }` 并静默回退本机数据。GitHub Pages / 本地 5174 上不连云是预期行为。
- **匿名反馈（2026-12-27 上线）**：`app.js` 的 `#/feedback` 新增「匿名提交到云端」按钮（本地/未连云时禁用并提示 `当前入口未连云`）；`pages/feedback.html` 动态加载 `share.js` 后提供同样的按钮（相对路径：`pages/` 下用 `../app/`，部署后同目录用 `./`）。只提交用户写的文字 + 聚合数字 + 随机设备编号；`feedback` 表对 anon 无读写权限，只有 `EXECUTE submit_feedback`；同设备 30 秒 1 条、每天 20 条。无管理后台，用控制台 SQL 查看 / 改 `status` / 删除。验收测试写过 app/page 各一条和 v5 RPC 测试一条（id=3）均已删，当前 `public.feedback` 0 行。
- **打包/部署**：仓库根 `python projects/food-map-v2/scripts/pack-cloudbase.py` → `.scratch/app-upload.zip`（`app/` 全部 + `pages/guide.html`、`pages/feedback.html`、`pages/guide-assets/`，正斜杠 arcname，含 `map-assets/`、`thumbs/`、`vendor/`）。更新线上：CloudBase 控制台 → 静态网站托管 → 应用部署列表点 `foodmap-web4` → 详情页「更新服务」→ 项目文件类型选「压缩包」→ 上传 `.scratch/app-upload.zip` → 部署 → 确认部署（生成新版本 `foodmap-web4-00x`，当前 2026-12-27 23:36 的 `foodmap-web4-004`）。**不要从「本地项目上传」新建同名应用**：会提示「项目名称已存在」，部署按钮不可点。**必须用实际 HTTP 200 + 线上页面 console 检查确认**，不能只看上传脚本结果；控制台登录/实名等需要用户本人扫码，会话会过期。
- **线上检查**：只读产品验收 `node tools/web-check/.scratch/cb-live6-deploy-verify.mjs`（`cloud.ready`、云评价条数、v5 首页标签/地图工具条/深链/无图区/反馈按钮、issues）；真实 RPC 写入测试 `node tools/web-check/.scratch/cb-live6-rpc-test.mjs`（会写 1 条评价 + 1 条反馈，已用带 id/文本双条件的 SQL 清理并复核 reviews/feedback 均 0）。旧 `cb-live5-readonly.mjs` 仍可用于营业状态/手册检查，但不再覆盖 v5。清理测试评价：`delete from public.reviews where id = ... and body = '...'`；清理测试反馈：`delete from public.feedback where id = ... and content::text like '%...%'`。真实试用从 `reviews` 0 条自定义评价、`feedback` 0 行开始，只保留 `seed.js` 的 19 条 `sample:true`。
- 免费版 CORS 决定了「不换入口」做不到完全免费共享：如未来要回到 GitHub Pages 入口，需升级 CloudBase 个人版并在控制台加安全来源。
