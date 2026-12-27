# 共享评价后端 · 腾讯云开发 CloudBase（PG 模式）

**状态（2026-12-27）：已接入并上线。** 菜品页的四档评分 / 一句话评价 / 排行榜评分改为所有访客共享（匿名设备标识，不含照片）；个人餐记录、口味、照片仍只存在本机浏览器 `localStorage`。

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
- [`reviews.sql`](./reviews.sql) 已在控制台 SQL 编辑器执行成功：`public.reviews` 表、`public.submit_review(...)` 函数、`public.review_summary` 视图；结构校验 `t=2, f=1, p=1`。
- CloudBase 控制台的登录（微信扫码）、实名认证、服务角色授权属于账号所有人操作，agent 不应索要账号密码；控制台会话过期时需要用户本人重新扫码。

## 2. 线上入口

- **正式试用入口**：<https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/>
- 使用手册：同目录 `guide.html`；反馈页：`feedback.html`；手册截图：`guide-assets/`。
- 托管方式：CloudBase 静态托管 → 应用部署列表点 `foodmap-web4` → 详情「更新服务」→ 文件类型「压缩包」→ 上传 → 部署 → 确认部署（同名服务走「更新服务」生成新版本 `foodmap-web4-00x`；当前线上为 2026-12-27 部署的 `foodmap-web4-002`，107 个文件）。**从「本地项目上传」新建同名应用会提示「项目名称已存在」**，不能走新建入口。
- 打包：在仓库根运行 `python projects/food-map-v2/scripts/pack-cloudbase.py`，输出 `.scratch/app-upload.zip`（正斜杠 arcname）。包内容 = `app/` 全部（含 `vendor/cloudbase.full.js`、`cloudbase-config.js`、`share.js`、`map-assets/`、`thumbs/`）+ `pages/guide.html` + `pages/feedback.html` + `pages/guide-assets/`。
- **判定上线必须以实际 HTTP 200 + 线上页面检查为准**，不要只看上传脚本返回值或控制台「部署中」。CloudBase 静态托管可能需要几分钟；`?v=` 查询串可用来绕开浏览器缓存。

## 3. 免费版 CORS 限制（重要）

- 免费体验版**不支持添加 Web 安全来源 / CORS 白名单**（要个人版 ¥19.90/月）。CloudBase 默认域名 `*.tcloudbaseapp.com` 可用；从 GitHub Pages（`xyyedward.github.io`）或本地 `127.0.0.1` 打开时，`share.js` 的 `init()` 直接返回 `{ ready: false, reason: 'host-not-allowed' }`，**静默回退本机数据**，这是刻意设计，不是 bug。
- 所以**共享评价只在 CloudBase 默认域名启用**；GitHub Pages 只保留「纯本地版」回退。`deploy-demo.mjs` 生成 GitHub Pages 的 `index.html` 时会去掉 `vendor/cloudbase.full.js`、`cloudbase-config.js`、`share.js` 三个 script，也不复制这些文件（避免 404）。试用链接发给同学时用上面的 CloudBase 入口，不要发 GitHub Pages 链接。

## 4. 前端接入（已实现）

- `app/index.html`：在 `data.js` 之前加载 `vendor/cloudbase.full.js`、`cloudbase-config.js`、`share.js`。
- `app/share.js`：`window.FoodMapShare = { getDeviceId, init, listAll, submitReview, config }`。
  - 设备 ID：`localStorage['chiShenme.v3.device']`，`d-` + 随机 hex；匿名，不存个人身份。
  - `listAll()`：`db.from('reviews').select('*').eq('status','visible').order('created_at',{ascending:false}).limit(1000)`。
  - `submitReview({ dishKey, area, rating, body, nickname, deviceId })`：`db.rpc('submit_review', { p_dish_key, p_area, p_rating, p_body, p_nickname, p_device_id })`；同一设备对同一道菜只留一条（可改评），同设备 2 秒内限频（`too_fast`）。
- `app/app.js`：`ratingsOf(key)` = `sample:true` 样例 + 云端其他设备评价 + 本设备云端评价（本机评分优先）；`scoreOf` / 排行榜 / 首页推荐自动包含云端评价与人数；`pushCloudRating()` 提交成功后把返回行就地合并进 `cloudReviews` 并重新渲染；失败时 Toast「已存本机，共享评价暂未上传」，不阻塞页面；`window.__foodmap.cloud()` 返回 `{ ready, loading, count, reviews, deviceId }` 供测试。
- `backend/cloudbase/reviews.sql`：`public.reviews`（`dish_key / area / rating 1–4 / body<=120 / nickname<=20 / device_id / status visible|pending|hidden / created_at / updated_at`，唯一键 `(dish_key, device_id)`）；RLS：anon 只能 `SELECT` `status='visible'`，写入只走 `security definer` 的 `submit_review()`；`review_summary` 汇总视图。

## 5. 安全与边界（V1）

- 匿名设备 ID 不是强身份：只防误操作，**不防恶意刷**。上线后若发现异常，用控制台把 `reviews.status` 改成 `hidden` 即可下架。
- 只上传「打分 + 一句话评价 + 菜品 key + area + 匿名设备 ID + 昵称（可空）」；**不上传**餐记录、口味、照片、反馈页草稿。
- 客户端只拿 Publishable Key：读 `visible` + `EXECUTE submit_review`；不需要 SecretKey、云函数或 Opa 权限配置。

## 6. 测试与清理

- 本地回归（纯本机、不连云）：仓库根 `python -m http.server 5174`，然后跑 `node tools/web-check/v3-flow.mjs`、`v4-area.mjs`、`v4-search.mjs`、`v3-trial.mjs`（`v3-trial.mjs` 对系统时间敏感，建议白天或带 `clock=12:10`；本地不上传，`FoodMapShare.init()` 返回 `host-not-allowed`）。
- 线上只读检查：`tools/web-check/.scratch/cb-live4-check.mjs`（检查 `cloud.ready`、云评价条数、菜品页评论、首页人数与分数、console/网络错误）。
- 线上写入联动：`tools/web-check/.scratch/cb-share-test.mjs`（两个浏览器上下文：设备 A 提交后设备 B 可见）。**它会留下一条测试评价**，跑完要在控制台清理。
- 清理测试评价：控制台 → 数据库（PostgreSQL）→ SQL 编辑器：`delete from public.reviews where id = 1;`（或按 `device_id` / 正文确认后 `update ... set status='hidden'`）。真实试用应从 0 条自定义评价开始，只保留 `app/seed.js` 里的 19 条 `sample:true` 样例。
- SQL 编辑器小坑：执行前去掉 `reviews.sql` 里的 `--` 注释；粘贴用 Monaco `window.monaco.editor.getModels()[0].setValue(sql)`；出现「破坏性操作」确认弹窗时点「运行查询」。

参考：
- 快速开始（新建环境 + Publishable Key）<https://cloud.tencent.com.cn/document/product/876/121103>
- PostgreSQL 概述/权限 <https://docs.cloudbase.net/database/postgresql/initialization>
- Web JS SDK 初始化 <https://docs.cloudbase.net/api-reference/webv3/initialization>
- 安全来源 <https://cloud.tencent.com.cn/document/product/876/140668>
