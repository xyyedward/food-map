# AGENTS.md — 吃什么 · v2 可点 demo（东区食堂一楼）

## 项目
- 可点 demo：`app/index.html`，纯静态、无构建（HTML + CSS + 原生 JS）。
- 数据：`app/data.js`（从 v1 导出的 20 个档口 / 187 道菜 / 平面图 PLAN）、`app/seed.js`（68 道候选菜打标 + 19 道菜的样例评价，`sample:true`）。
- 规格与约定：`docs/PRD.md`（已锁定）、`DESIGN.md`（v2.1，方向 C「iOS 系统级」）、`GLOSSARY.md`。
- 视觉基准：`mockups/apple.html`；旧版对照：`../food-map/吃什么-原型.html`。

## 跑起来
在仓库根：

```
python -m http.server 5174
```

打开 `http://127.0.0.1:5174/projects/food-map-v2/app/index.html?demo=1`

- `demo=1`：跳过引导、写入默认档案（微辣 / 面 / 10-15 / 无忌口）。
- `clock=12:10`：固定演示时段（早餐 05–10、午餐 10–16、晚餐 16–21、其余夜宵）。
- `rated=1`：种三条评价（热干面 / 子夫鸡柳（份）/ 手工牛肉拉面，分属北侧窗口、西侧品牌区、东侧档口区），方便看「我的地图」的按地区排序、地图标注与榜单。
- 不带参数首次打开 → 引导页（辣度 / 主食 / 预算必填）。

## 路由
`#/home` `#/onboarding` `#/rank` `#/map` `#/mine` `#/profile` `#/stall/<stallId>` `#/dish/<encodeURIComponent('s16|招牌鲜肉小笼包')>`

## 验收
- 单页自检（截图 + console/请求错误，`issues` 必须为空）：
  `node tools/web-check/shot.mjs "<url>" out.png 390 844 viewport`
- 六步回归（首推 → 换一个 → 菜单 → 菜品 → 打分 → 我的 / 排行榜 / 地图）：
  `node tools/web-check/flow-demo.mjs`
- 地图交互回归（底栏常驻、卡片高亮 + tooltip 跟随缩放/拖拽、页面可滚动、列表 20 档口）：
  `node tools/web-check/map-test.mjs`
- 我的地图回归（按地区分组、列表/地图切换、点标注筛选菜品）：
  `node tools/web-check/mine-test.mjs`
- 截图产物在 `screenshots/`（`map.png` / `map-active.png` / `map-scrolled.png` / `mine.png` / `mine-region.png` / `mine-map.png` / `mine-map-active.png` 为 2x，`screenshots/board/*.png` 为 390×844 总览板用图）。
- 三个主 tab（吃什么 / 地图 / 我的）底栏 `.tabbar` 固定在最前（`z-index:30`，`position:fixed`），页面都是文档流滚动；地图页为「可滚动页面」：`header(map-head)` + 高 `clamp(300px,56dvh,520px)` 的地图舞台（可拖拽/滚轮/双指缩放 1–3×，右上 ± 按钮、卡片高亮 tooltip）+ 下方白色信息区（图例、横滑档口卡片、全部档口列表 20 行）。
- 我的地图：右上分段「列表 / 地图」。列表下再分段「按时间 / 按地区」（地区按平面图分区：北侧窗口 s4–s16 / 西侧品牌区 zl·wzf·kudi·cake / 东侧档口区 s18·s19·tea，定义在 `app.js` 的 `REGIONS`）；地图模式用 `floorplanSVG({only, mine, sel})` 只点亮评过的档口、圆点数字=该档口评过道数、颜色=我的平均档位，点标注按档口筛选下方菜品列表。

## 已知偏差（PRD 4.12 对照）
- 宽屏 1440 仍是 430 居中卡片，未做「宽屏两栏」（PRD 允许桌面非重点）。
- 评价配图压缩：已有 `compressImage()`（长边 ≤1280、quality 0.72），未用大图实测。
- 打标反馈入口（PRD 4.10「标签不对」）未做，V1 只保留后台改标说明。
- 演示时段靠 `prefs.clock`，正式版按系统时间；邀请码未做校验（注册页未开放）。

## 不要做
- 不改已锁决策：四档评分、按菜品排行、≥2 条才上榜、加权 `(sum + 4×2) / (n + 4)`、PRIOR_M=4 / PRIOR_C=2.0、默认匿名、评价即收藏。
- 不手改 `app/data.js`（用 `.scratch/extract-data.mjs` 从 v1 重新导出），打标只改 `app/seed.js`。
