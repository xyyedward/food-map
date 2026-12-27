# 吃什么 · 校园美食地图

打开就知道今天吃什么 —— 一道具体的「今日推荐」，换一个就换一道，吃完打分，下次更准。

> 校园美食地图的 v3 版：从「地图浏览器」改成「吃饭决策工具」，首屏是一道可以吃的推荐，地图降级为「确认位置」的辅助页。

## 在线 Demo

🔗 **[现在打开：吃什么 · 校园美食地图（4 个区域）](https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/)** · [使用手册](https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/guide.html)

> 试用入口托管在腾讯云 CloudBase 免费静态托管（国内默认可访问，评分与一句话评价跨设备共享，匿名设备标识；「我的 → 试用反馈」或反馈页可主动点「匿名提交到云端」；餐记录/照片只存本机）。GitHub Pages 的 `food-map-demo` 仅保留为**纯本地版**回退，不再共享评价。

---

![吃什么 · 首页今日推荐](projects/food-map-v2/screenshots/v3/03-home.png)

## 它解决什么问题

- **决策成本高**：饭点时间短、档口多，来回走一圈最后还是点最熟的那家
- **经验不可复用**：谁家什么菜好吃、贵不贵、辣不辣，只存在于个人记忆和同学口碑里
- **评价不可信**：档口评价太少，平均分没有参考价值；同一档口不同菜差异很大

## 核心设计

| 支柱 | 做法 |
|---|---|
| 决策先行 | 首屏是一道具体的今日推荐：营业中 × 加权评分 × 未评过优先 × 少量随机；先用口味画像做硬过滤（忌口、辣度），再做软加权 |
| 评价是核心动作 | 一道菜一个四档评分（难吃 / 一般 / 还行 / 好吃），可选一句话和一张压缩图；评分即收藏，没有独立的收藏动作 |
| 评分抗极端值 | 加权公式 `(sum + 4 × 2.0) / (n + 4)`；同一道菜 ≥ 2 条评价才显示分数，否则显示「评价不足，快来打分」 |
| 地图是辅助 | 二级页，用来确认位置；移动端平面图可缩放拖动，档口卡片在底部横向滑动 |

## 技术栈

- **纯静态单页**，零构建、零依赖，不需要 npm install
- **原生 HTML / CSS / JavaScript**（`app.js` 单文件，约 1100 行，无框架）
- **Hash 路由**：`#/home` `#/onboarding` `#/record` `#/stall/:id` `#/dish/:key` `#/rank` `#/map` `#/mine` `#/profile`
- **数据**：`data.js`（由 v1 原型生成的只读档口/菜品数据）+ `seed.js`（人工标注与样例评价），`localStorage` 持久化（不可用时退回内存）
- **部署**：试用入口 = 腾讯云 CloudBase 免费静态托管（`foodmap-web4/`，`scripts/pack-cloudbase.py` 打 zip 上传）；共享评价走 CloudBase PostgreSQL + `submit_review()` RPC，匿名反馈走 `submit_feedback()` RPC（见 `backend/cloudbase/`）。GitHub Pages 的 `food-map-demo` 仅作纯本地回退版。

## 目录

```
projects/
  food-map/          v1 原型：单文件原型、示意地图、档口图片
  food-map-v2/       v3 应用与文档
    app/             纯静态应用（index.html / styles.css / app.js / data.js / seed.js）
    docs/            PRD、预测模型、试用说明
    mockups/         设计方向与界面稿
    screenshots/     各版本界面截图
    deploy-demo.mjs  组装 GitHub Pages 静态站
```

## 运行

```bash
cd projects/food-map-v2/app
# 用任意静态服务器打开即可，例如：
npx serve .
```

完整需求文档见 [PRD](projects/food-map-v2/docs/PRD.md)。

---

**作者**：徐熠宇（[@xyyedward](https://github.com/xyyedward)）· 湖北工业大学 机器人工程 2027 届
