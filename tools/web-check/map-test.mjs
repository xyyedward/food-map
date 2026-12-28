import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = 'http://127.0.0.1:5174/projects/food-map-v2/app/index.html?demo=1&clock=12:10&rated=1#/map';
const browser = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
const issues = [];
page.on('console', (m) => { if (m.type() === 'error') issues.push('console: ' + m.text()); });
page.on('pageerror', (e) => issues.push('pageerror: ' + e.message));
await page.goto(BASE, { waitUntil: 'networkidle0' });
await sleep(300);

const measure = () => page.evaluate(() => {
  const r = (s) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return { top: Math.round(b.top), bottom: Math.round(b.bottom), h: Math.round(b.height) }; };
  const tab = document.querySelector('.tabbar');
  const se = document.scrollingElement;
  return { sheet: r('.map-sheet'), card: r('.stall-card'), stage: r('.map-stage'), tabbar: tab ? getComputedStyle(tab).display : 'none', scrollH: se.scrollHeight, innerH: innerHeight };
});
console.log('MEASURE', JSON.stringify(await measure()));
await page.screenshot({ path: 'projects/food-map-v2/screenshots/map.png' });

// 卡片高亮 + tooltip
await page.evaluate(() => document.querySelector('.stall-card')?.scrollIntoView({ block: 'center', inline: 'center' }));
await sleep(200);
await page.click('.stall-card');
await sleep(250);
const hl = await page.evaluate(() => {
  const tip = document.getElementById('mapTip'); const dot = document.querySelector('.map-dot.active');
  const r = tip.getBoundingClientRect();
  return { dots: document.querySelectorAll('.map-dot.active').length, cards: document.querySelectorAll('.stall-card.active').length, tip: tip.textContent, x: Math.round(r.x), y: Math.round(r.y) };
});
console.log('HIGHLIGHT', JSON.stringify(hl));
await page.screenshot({ path: 'projects/food-map-v2/screenshots/map-active.png' });

// 缩放 + 拖拽，tip 跟随
await page.click('[data-act="zoom"][data-dir="1"]');
await page.click('[data-act="zoom"][data-dir="1"]');
await sleep(150);
const before = await page.evaluate(() => { const r = document.getElementById('mapTip').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), t: document.getElementById('zoomG').getAttribute('transform') }; });
const svg = await page.$('.map-stage svg');
const sb = await svg.boundingBox();
await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
await page.mouse.down();
await page.mouse.move(sb.x + sb.width / 2 - 60, sb.y + sb.height / 2 - 40, { steps: 6 });
await page.mouse.up();
await sleep(150);
const after = await page.evaluate(() => { const r = document.getElementById('mapTip').getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), t: document.getElementById('zoomG').getAttribute('transform') }; });
console.log('ZOOM/PAN', JSON.stringify({ before, after }));

// 页面可滚动 + 三分导航固定在最前往
await page.reload({ waitUntil: 'networkidle0' });
await sleep(300);
await page.evaluate(() => window.scrollTo(0, 900));
await sleep(200);
const scrolled = await page.evaluate(() => {
  const tab = document.querySelector('.tabbar');
  const r = tab.getBoundingClientRect();
  const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  return { scrollY: Math.round(window.scrollY), tabbarFixed: getComputedStyle(tab).position, onTop: !!(hit && hit.closest('.tabbar')), rows: document.querySelectorAll('.map-list .row').length };
});
console.log('SCROLLED', JSON.stringify(scrolled));
await page.screenshot({ path: 'projects/food-map-v2/screenshots/map-scrolled.png' });

console.log('ISSUES', JSON.stringify(issues));
await browser.close();
