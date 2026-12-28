# 共享评价与匿名反馈后端 · 腾讯云开发 CloudBase（PG 模式）

**状态（2026-12-27 晚）：已接入并上线（v5）。** 菜品页的四档评分 / 一句话评价 / 排行榜评分改为所有访客共享（匿名设备标识，不含照片），读取已改走 `list_reviews()` RPC（`anon` 已无 `reviews` 表直接读写权限）；「我的 → 试用反馈」和独立 `feedback.html` 都可以主动点「匿名提交到云端」。个人餐记录、口味、照片仍只存在本机浏览器 `localStorage`。

> 依据：CloudBase 自 2026-10-30 起新建环境统一为 **PG 模式**（PostgreSQL），Web 端用 **Publishable Key** 鉴权。Publishable Key 按设计可暴露在浏览器里；**不要**生成、复制或提交腾讯云 SecretId/SecretKey。

---

## 1. 已建成的环境（控制台里不需要再从头做）

| 项 | 值 |
|---|---|
| 环境名 | `food-map` |
| EnvId | `food-map-d7gsbvcn21934e08a` |
| 地域 / Region | `ap-shanghai` |
| 数据库 | PostgreSQL（PG 模式） |
| 套餐 | 免费体验版（到期 2027-06-23，3000 资源点/月，以控制台为准） |

- 前端配置在 [`app/cloudbase-config.js`](../../app/cloudbase-config.js)：`window.__FOODMAP_CLOUD = { env, region, accessKey }`，`accessKey` 是 **Publishable Key**（公开客户端 Key，按设计可入库；真实值只在该文件里，不要抄进文档/日志）。`share.js` 读的是 `cfg.env`（不是 `envId`）。
- [`reviews.sql`](./reviews.sql) 已在控制台 SQL 编辑器执行成功（2026-12-27 晚重新应用加固版）：`public.reviews` 表、`public.submit_review(text, text, integer, text, text, text)` / `public.list_reviews(text)` 函数、`public.review_summary` 视图；`anon` 对 `reviews` 表无直接 SELECT/INSERT/UPDATE/DELETE 权限，只能 EXECUTE 两个 RPC；`list_reviews()` 不返回 `device_id`，只带 `mine` 标记；`submit_review()` 同设备 2 秒节流，且 `device_id` 必须匹配 `^d-[0-9a-f]{24}$`。
- [`feedback.sql`](./feedback.sql) 已在控制台 SQL 编辑器执行成功（2026-12-27 晚重新应用加固版）：`public.feedback` 表 + `public.submit_feedback(text, text, jsonb)` 函数；校验结果 `table_exists=true / fn_exists=true / anon_exec=true / rls_on=true / anon_can_read=false / anon_can_insert=false`。加固后 `device_id` 必须匹配 `^d-[0-9a-f]{24}$`，`content.stats` 顶层最多 20 个键。
- CloudBase 控制台的登录（微信扫码）、实名认证、服务角色授权属于账号所有人操作，agent 不应索要账号密码；控制台会话过期时需要用户本人重新扫码。

## 2. 线上入口

- **正式试用入口**：<https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/>
- 使用手册：同目录 `guide.html`；反馈页：`feedback.html`；手册截图：`guide-assets/`。
- 托管方式：CloudBase 静态托管 → 应用部署列表点 `foodmap-web4` → 详情「更新服务」→ 文件类型「压缩包」→ 上传 → 部署 → 确认部署（同名服务走「更新服务」生成新版本 `foodmap-web4-00x`；当前线上为 2026-12-27 23:36 部署的 `foodmap-web4-004`，107 个文件）。**从「本地项目上传」新建同名应用会提示「项目名称已存在」**，不能走新建入口。
- 打包：在仓库根运行 `python projects/food-map-v2/scripts/pack-cloudbase.py`，输出 `.scratch/app-upload.zip`（正斜杠 arcname）。包内容 = `app/` 全部（含 `vendor/cloudbase.full.js`、`cloudbase-config.js`、`share.js`、`map-assets/`、`thumbs/`）+ `pages/guide.html` + `pages/feedback.html` + `pages/guide-assets/`。
- **判定上线必须以实际 HTTP 200 + 线上页面检查为准**，不要只看上传脚本返回值或控制台「部署中」。CloudBase 静态托管可能需要几分钟；`?v=` 查询串可用来绕开浏览器缓存。

## 3. 免费版 CORS 限制（重要）

- 免费体验版**不支持添加 Web 安全来源 / CORS 白名单**（要个人版 ¥19.90/月）。CloudBase 默认域名 `*.tcloudbaseapp.com` 可用；从 GitHub Pages（`xyyedward.github.io`）或本地 `127.0.0.1` 打开时，`share.js` 的 `init()` 直接返回 `{ ready: false, reason: 'host-not-allowed' }`，**静默回退本机数据**，这是刻意设计，不是 bug。
- 所以**共享评价只在 CloudBase 默认域名启用**；GitHub Pages 只保留「纯本地版」回退。`deploy-demo.mjs` 生成 GitHub Pages 的 `index.html` 时会去掉 `vendor/cloudbase.full.js`、`cloudbase-config.js`、`share.js` 三个 script，也不复制这些文件（避免 404）。试用链接发给同学时用上面的 CloudBase 入口，不要发 GitHub Pages 链接。

## 4. 前端接入（已实现）

- `app/index.html`：在 `data.js` 之前加载 `vendor/cloudbase.full.js`、`cloudbase-config.js`、`share.js`。
- `app/share.js`：`window.FoodMapShare = { getDeviceId, init, listAll, submitReview, submitFeedback, config }`。
  - 设备 ID：`localStorage['chiShenme.v3.device']`，`d-` + 随机 hex；匿名，不存个人身份。
  - `listAll()`：`db.rpc('list_reviews', { p_device_id: getDeviceId() })`，按 `created_at desc` 返回可见评价（最多 1000 条）；每行带 `mine` 布尔标记、不含 `device_id`。本地 / GitHub Pages 上 `init()` 未 ready 时不发请求。
  - `submitReview({ dishKey, area, rating, body, nickname, deviceId })`：`db.rpc('submit_review', { p_dish_key, p_area, p_rating, p_body, p_nickname, p_device_id })`；同一设备对同一道菜只留一条（可改评），同设备 2 秒内限频（`too_fast`）。
  - `submitFeedback({ kind, content, deviceId })`：`db.rpc('submit_feedback', { p_kind, p_device_id, p_content })`；只在 `init()` 已 ready 的 CloudBase 正式域名下可用，本地/GitHub Pages 上返回 `host-not-allowed` 并回退为复制 / 下载。
- `app/app.js`：`ratingsOf(key)` = `sample:true` 样例 + 云端其他设备评价 + 本设备云端评价（本机评分优先）；`scoreOf` / 排行榜 / 首页推荐自动包含云端评价与人数；`pushCloudRating()` 提交成功后把返回行就地合并进 `cloudReviews` 并重新渲染；失败时 Toast「已存本机，共享评价暂未上传」，不阻塞页面；`window.__foodmap.cloud()` 返回 `{ ready, loading, count, reviews, deviceId }` 供测试。
- `backend/cloudbase/reviews.sql`：`public.reviews`（`dish_key / area / rating 1–4 / body<=120 / nickname<=20 / device_id / status visible|pending|hidden / created_at / updated_at`，唯一键 `(dish_key, device_id)`）；RLS on，`anon`/`authenticated` 对表无权限；读只走 `security definer` 的 `list_reviews()`，写只走 `submit_review()`；`review_summary` 汇总视图不对 anon 开放。

## 5. 轻量匿名反馈（2026-12-27 上线）

- 「我的 → 试用反馈与导出」(`#/feedback`)：写完点「匿名提交到云端」，提交 `{ kind:'app', content:{ text, stats } }`；`stats` 是试用小结里的**聚合数字**（餐数、从推荐点「就吃它」次数、换一批次数、准 / 不准 / 还没评次数、带照片餐数、库外菜数、改过次数、不想吃原因计数等），不含照片、逐餐明细、口味档案。
- 独立反馈页 `pages/feedback.html`：点「匿名提交到云端」提交 `{ kind:'page', content:{ name, meals, accuracy, smooth, good, wish, cont, contact } }`；仍保留「生成并复制反馈（不上传）」「下载反馈文件」作为退路。
- `backend/cloudbase/feedback.sql`：`public.feedback`（`id bigint identity / kind app|page / device_id / content jsonb / status new|read|archived / created_at`，device 8–64 字符且须匹配 `^d-[0-9a-f]{24}$`，content 为 object 且 ≤8192 字节）；RLS on，`anon`/`authenticated` 对表无任何权限；写入只经 `security definer` 的 `submit_feedback(p_kind, p_device_id, p_content)`（校验 kind、设备号格式、长度/体积；app 的 stats 为 object 且顶层 ≤20 键；同设备 30 秒 1 条、每天 20 条限频）；`anon` 只有 EXECUTE 权限。
- 没有管理后台：开发者在 CloudBase 控制台 SQL 编辑器看 / 标记 / 删除：
  - 查看最新 100 条：`select id, kind, device_id, content, status, created_at from public.feedback order by created_at desc limit 100;`
  - 标已读 / 归档：`update public.feedback set status='read' where id = ...;`
  - 删除测试或垃圾数据：`delete from public.feedback where id = ...;`

## 6. 安全与边界（V1）

- 匿名设备 ID 不是强身份：只防误操作，**不防恶意刷**。上线后若发现异常，用控制台把 `reviews.status` 改成 `hidden` 即可下架。
- 只上传「打分 + 一句话评价 + 菜品 key + area + 匿名设备 ID + 昵称（可空）」；**不上传**餐记录、口味、照片。
- 反馈只有用户主动点「匿名提交到云端」时才上传：文字/选项 + 试用小结聚合数字（App）或反馈页表单（页面）+ 随机设备编号（只用于防刷）；不点不上传。页面的「称呼 / 联系方式」是选填，填了会一起上传，提示里已写明。
- 客户端只拿 Publishable Key：`EXECUTE list_reviews` / `submit_review` / `submit_feedback`；`anon` 不能直接 SELECT / INSERT / UPDATE / DELETE `reviews` 或 `feedback`，`list_reviews()` 不返回 `device_id`。不需要 SecretKey、云函数或 Opa 权限配置。

## 7. 测试与清理

- 本地回归（纯本机、不连云）：仓库根 `python -m http.server 5174`，然后跑 `node tools/web-check/v5-map.mjs`、`map-test.mjs`、`mine-test.mjs`、`v4-area.mjs`、`v4-search.mjs`、`v3-flow.mjs`、`v3-trial.mjs`（`v3-trial.mjs` 对系统时间敏感，建议白天或带 `clock=12:10`；本地不上传，`FoodMapShare.init()` 返回 `host-not-allowed`）。2026-12-27 23:29–23:31 这些脚本均通过、issues 为空；`v3-photo-test.mjs` 也通过。
- 线上只读检查：`tools/web-check/.scratch/cb-live6-deploy-verify.mjs`（v5：`cloud.ready`、推荐「为什么推它」、地图搜索/筛选/复位/小卡、深链、无图区、反馈按钮、`list_reviews` RPC、console/网络错误）。2026-12-27 23:40 在 `foodmap-web4-004` 上通过（`errs: []`、东区首页 `ready=true, count=0`、深链落到 `s11` 小卡、反馈按钮 enabled）。旧 `cb-live5-readonly.mjs` 只覆盖 003 的数据/反馈项，可作参考。
- 线上写入联动（2026-12-27 23:41 实测并清理）：`cb-live6-rpc-test.mjs` 用一个新设备通过 `submit_review()` 写入 1 条评价（返回 `mine:true`，`list_reviews()` 能读回），并通过 `submit_feedback()` 写入 1 条反馈；随后用控制台 SQL 按 id + 正文条件删除（`reviews` / `feedback` 复核均为 0 行）。旧 `cb-share-test.mjs`（两浏览器上下文互见）与 `cb-live5-submit*.mjs` 仍存在，但未在 004 上重跑。
- 真实试用应从 0 条自定义评价、0 行反馈开始，只保留 `app/seed.js` 里的 19 条 `sample:true` 样例。清理测试评价：控制台 → 数据库（PostgreSQL）→ SQL 编辑器：`delete from public.reviews where id = ... and body = '...';`（或把 `status` 改成 `hidden` 下架）；清理反馈：`delete from public.feedback where id = ... and content::text like '%关键词%';`。
- **同一设备 30 秒内第二条反馈会被服务端以 `too_fast` 拒绝**，这是限频生效，不是 bug。
- `tools/web-check/flow-demo.mjs`（旧六步回归）仍按旧版 `btn-menu` 选择器找按钮，和当前档口卡片上的链接结构不一致，会超时失败；v5 回归以 `v5-map.mjs` + 上面的脚本为准，不要把它当成新回归。
- SQL 编辑器小坑：执行前去掉 `reviews.sql` / `feedback.sql` 里的 `--` 注释；粘贴用 Monaco `window.monaco.editor.getModels()[0].setValue(sql)`；出现「破坏性操作」确认弹窗点「运行查询」；SQL 含 `delete` 以外可能触发「检测到 SQL 输入问题」提示时，要按「仍然执行」。

参考：
- 快速开始（新建环境 + Publishable Key）<https://cloud.tencent.com.cn/document/product/876/121103>
- PostgreSQL 概述/权限 <https://docs.cloudbase.net/database/postgresql/initialization>
- Web JS SDK 初始化 <https://docs.cloudbase.net/api-reference/webv3/initialization>
- 安全来源 <https://cloud.tencent.com.cn/document/product/876/140668>
