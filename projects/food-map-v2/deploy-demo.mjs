// 组装 GitHub Pages 用的独立静态站到 .scratch/demo-deploy（只含 demo，不含 PRD/文档）
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const app = path.join(root, 'projects/food-map-v2/app');
const assetsSrc = path.join(root, 'projects/food-map/map-assets');
const out = path.join(root, '.scratch/demo-deploy');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const f of ['styles.css', 'app.js', 'data.js', 'seed.js']) {
  fs.copyFileSync(path.join(app, f), path.join(out, f));
}
let html = fs.readFileSync(path.join(app, 'index.html'), 'utf8');
html = html.replace(
  '<script src="data.js"></script>',
  `<script>window.__PHOTO_BASE = './assets/';</script>\n  <script src="data.js"></script>`,
);
fs.writeFileSync(path.join(out, 'index.html'), html);
fs.mkdirSync(path.join(out, 'assets'));
for (const f of fs.readdirSync(assetsSrc)) {
  if (f.endsWith('.jpg')) fs.copyFileSync(path.join(assetsSrc, f), path.join(out, 'assets', f));
}
fs.writeFileSync(
  path.join(out, 'README.md'),
  '# 吃什么 · 校园美食地图 v3 可点 demo\n\n在线体验：https://xyyedward.github.io/food-map-demo/\n\n- 纯静态（HTML + CSS + 原生 JS），无后端，数据只存本机浏览器 localStorage。\n- 完整源码、PRD 与预测模型文档在私有仓库 `food-map`。\n- 手机浏览器直接打开即可；首次进入是 3 个必填项的引导。\n',
);
console.log(JSON.stringify({ out, files: fs.readdirSync(out), assets: fs.readdirSync(path.join(out, 'assets')).length }, null, 2));
