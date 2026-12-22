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
  '# 吃什么 · 校园美食地图 v4 可点 demo（东区一楼 / 西区一、二楼 / 中区·求实苑）\n\n在线体验：https://xyyedward.github.io/food-map-demo/\n使用手册：https://xyyedward.github.io/food-map-demo/guide.html\n反馈：https://xyyedward.github.io/food-map-demo/feedback.html\n\n- 入口页由 GitHub Pages 提供；脚本、样式、图片走国内 jsdmirror CDN（cdn.jsdmirror.com），国内加载更快。\n- 纯静态（HTML + CSS + 原生 JS），无后端，数据只存本机浏览器 localStorage。\n- 目前收录：东区食堂一楼 20 档、西区食堂一/二楼 25 + 30 档、中区·求实苑 22 档，共 97 个档口 / 2077 道菜。\n- 完整源码、PRD 与预测模型文档：https://github.com/xyyedward/food-map\n- 手机浏览器直接打开即可；首次进入是 3 个必填项的引导。\n',
);
console.log(JSON.stringify({ out, files: fs.readdirSync(out), assets: fs.readdirSync(path.join(out, 'assets')).length }, null, 2));
