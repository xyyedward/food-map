// 组装 GitHub Pages 用的独立静态站到 .scratch/demo-deploy（只含 demo，不含 PRD/文档）
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const app = path.join(root, 'projects/food-map-v2/app');
const assetsSrc = path.join(root, 'projects/food-map/map-assets');
const out = path.join(root, '.scratch/demo-deploy');
// jsdmirror 对 @main 缓存很久（实测加 ?v= 也绕不过），必须钉到 GitHub 提交 SHA；发布时用 DEMO_REF=<sha>
const DEMO_REF = process.env.DEMO_REF || 'main';
const MIRROR = `https://cdn.jsdmirror.com/gh/xyyedward/food-map-demo@${DEMO_REF}/`;
const VERSION = process.env.DEMO_VERSION || String(Date.now());

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const f of ['styles.css', 'app.js', 'data.js', 'seed.js']) {
  fs.copyFileSync(path.join(app, f), path.join(out, f));
}
let html = fs.readFileSync(path.join(app, 'index.html'), 'utf8');
// GitHub Pages 只保留「纯本地版」回退：免费版 CloudBase 不允许把非 tcloudbaseapp.com 域名加入
// CORS 白名单，这里去掉共享评价所需的三个脚本（也不复制 vendor/、share.js、cloudbase-config.js），
// 避免入口页引用不存在的文件而 404。正式试用入口走 CloudBase 默认域名。
for (const f of ['vendor/cloudbase.full.js', 'cloudbase-config.js', 'share.js']) {
  const tag = `<script src="${f}"></script>`;
  if (!html.includes(tag)) throw new Error('index.html 缺少预期脚本标签: ' + tag);
  html = html.replace(tag + '\n  ', '').replace(tag, '');
}
html = html.replace('href="styles.css"', `href="${MIRROR}styles.css?v=${VERSION}"`);
html = html.replace('src="data.js"', `src="${MIRROR}data.js?v=${VERSION}"`);
html = html.replace('src="seed.js"', `src="${MIRROR}seed.js?v=${VERSION}"`);
html = html.replace('src="app.js"', `src="${MIRROR}app.js?v=${VERSION}"`);
html = html.replace(
  `<script src="${MIRROR}data.js?v=${VERSION}"></script>`,
  `<script>window.__PHOTO_BASE = '${MIRROR}assets/';</script>\n  <script src="${MIRROR}data.js?v=${VERSION}"></script>`,
);
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.mkdirSync(path.join(out, 'assets'));
for (const f of fs.readdirSync(assetsSrc)) {
  if (f.endsWith('.jpg')) fs.copyFileSync(path.join(assetsSrc, f), path.join(out, 'assets', f));
}
// 西区 / 求实苑档口缩略图（v4 多区域数据，photoUrl 为 thumbs/<id>.jpg，相对入口页解析）
const thumbsSrc = path.join(app, 'thumbs');
if (fs.existsSync(thumbsSrc)) {
  fs.cpSync(thumbsSrc, path.join(out, 'thumbs'), { recursive: true });
}
// 手册 / 反馈 / 收件箱页面（纯静态、内联 CSS/JS）
const pagesSrc = path.join(root, 'projects/food-map-v2/pages');
if (fs.existsSync(pagesSrc)) {
  for (const f of fs.readdirSync(pagesSrc)) {
    const from = path.join(pagesSrc, f);
    const to = path.join(out, f);
    if (fs.statSync(from).isDirectory()) {
      fs.cpSync(from, to, { recursive: true });
    } else {
      fs.copyFileSync(from, to);
    }
  }
}
fs.writeFileSync(
  path.join(out, 'README.md'),
  '# 吃什么 · 校园美食地图 v4 可点 demo（GitHub Pages · 纯本地版回退）\n\n' +
    '> 正式试用入口（CloudBase，含共享评分/评价）：https://food-map-d7gsbvcn21934e08a-1574900673.tcloudbaseapp.com/foodmap-web4/\n' +
    '> 使用手册：同上 `guide.html`。\n\n' +
    '- 本仓库只保留「纯本地版」回退：不含 CloudBase 共享评价（免费版 CloudBase 的 CORS 白名单不支持把 xyyedward.github.io 加进去，入口页已去掉共享评价脚本）。\n' +
    '- 入口页由 GitHub Pages 提供；脚本、样式、图片走国内 jsdmirror CDN（cdn.jsdmirror.com）。\n' +
    '- 纯静态（HTML + CSS + 原生 JS），无后端，数据只存本机浏览器 localStorage（评分只在当前浏览器可见，不同步给其他设备）。\n' +
    '- 目前收录：东区食堂一楼 20 档、西区食堂一/二楼 25 + 30 档、中区·求实苑 22 档，共 97 个档口 / 2077 道菜。\n' +
    '- 完整源码、PRD 与预测模型文档：https://github.com/xyyedward/food-map\n' +
    '- 手机浏览器直接打开即可；首次进入是 3 个必填项的引导。\n',
);
console.log(JSON.stringify({ out, files: fs.readdirSync(out), assets: fs.readdirSync(path.join(out, 'assets')).length }, null, 2));
