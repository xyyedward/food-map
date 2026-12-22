# HANDOFF — 吃什么（food-map-v2）会话交接

> 给在 `E:\AI\DSH\workspaces\food map` 工作区新开的会话：先读本文件 + 项目 `AGENTS.md`（v2 内）+ `sources/README.md`。

## 现状（2026-12-22）
- 可点 demo（v3 下一餐预测）：`projects/food-map-v2/app/index.html`，纯静态；目前菜品库只有东区一楼 20 档口 / 328 道（`app/data.js`）。
- 新菜单数据（未并入 app）：
  - 西区食堂一二楼：`sources/filehelper-2026-12-21-west/` — 78 张原图 → 55 家店/档口、1274 条菜目；`merged.json` / `MENU.md` / `index.json` / `notes/` / `照片-店铺对照.md`。
  - 邓爷（求实苑、东区外围）：`sources/dengye-2026-12-21/` — 27 张原图 → 22 家店、500 条；旧批 `dengye-2026-12-20/`（缩略图，无菜单）。另有 `sources/filehelper-2026-12-20/`（79 张：中区附加/厚德苑左上/博学苑右下/东区二楼/门厅等）。
  - 视频：`sources/videos-2026-12-20/`（A–F 六段 + `videos.html`）。
- 平面图草稿：`projects/food-map-v2/maps/平面图-草稿.html` / `.png` / `README.md`（中区附加 A、厚德苑（左上）B、博学苑（右下）C、东区二楼 D、中区门厅 E、中区外围 F；创新苑（右上）、求实苑（左下）待补）。
- 区域命名规则：苑名（方位），如「厚德苑（左上）」「博学苑（右下）」；E=中区门厅已确认。

## 待办
1. 等用户发 **西区 55 家店/档口 1F/2F 楼层归属**（按 `照片-店铺对照.md` 的 # 编号或店名）→ 按 1F/2F 拆成正式档口表，并入 `app/data.js` / `app/seed.js` / 地图 PLAN（新增区域）。
2. 邓爷 12-21 待核项：b 批次 011/013 是否归大众快餐；c 022 店名裁切；025 反光 3 行未读；033 焱烧/醉排骨字；江西小炒 1 道过曝菜（“青椒鸡蛋火腿”13 元）。
3. 中区 79 张的菜单转写在 `filehelper-2026-12-20/merged.json`（55 家/1274 条），按区域分组和门厅平面待确认后并入。
4. 平面图继续按视频帧细化；视频抽帧脚本/产物在 `.scratch/vf2`、`.scratch/video-frames`。

## 工具/环境
- Windows PowerShell 5.1；Node `E:\nodejs\node.exe`；Python 3.13；ffmpeg 9.0.2 在 `.scratch/ffmpeg-inst/.../ffmpeg-win-x86_64-v9.0.2.exe`。
- 测试：`node tools/web-check/shot.mjs "<url>" out.png 390 844`（chrome headless）；`node tools/web-check/v3-flow.mjs`、`v3-trial.mjs`、`map-test.mjs`、`mine-test.mjs`（工作区根运行）。
- 本地服务：`python -m http.server 5174`（工作区根，可能已停）。
- 微信素材解密脚本在 `D:\文档\deepseek-harness\default-workspace\.scratch\`：`wx-decrypt-v2.py`（DAT V2，AES key `14bc2dd5f7eae821` + XOR `0x8d`，aes_size 向上对齐 16）、`wx-to-jpg.py`/`wx-one.py`（VoipEngine.dll `wxam_dec_wxam2pic_5` 解 wxgf）、`wx-review*.py`（联图）、`wx-times.py`、`dengye-*.py`。
- 账号/群：文件传输助手 attach hash `9e20f478899dc29eb19741386f9343c8`（旧）/ 新西区目录为 `filehelper-2026-12-21-west`；邓爷 hash `f6a9dfe122c80487a67a0047b8e09b01`。
- 主仓库：`git -C "E:\AI\DSH\workspaces\food map" status` 显示 main 领先 origin 2 个提交，工作区有未提交改动（新 sources、maps、scripts）；推送走 CONNECT 代理（`.scratch/connect-proxy.mjs`，20.205.243.166/140.82.113.3）+ `git -c http.version=HTTP/1.1`，直连常失败。
