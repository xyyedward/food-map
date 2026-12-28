import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const BASE = 'http://127.0.0.1:5174/projects/food-map-v2/app/index.html?demo=1&clock=12:10&rated=1#/mine';
const browser = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
const issues = [];
page.on('console', (m) => { if (m.type() === 'error') issues.push('console: ' + m.text()); });
page.on('pageerror', (e) => issues.push('pageerror: ' + e.message));
await page.goto(BASE, { waitUntil: 'networkidle0' });
await sleep(300);

const state = () => page.evaluate(() => ({
  tabbar: document.querySelector('.tabbar') ? getComputedStyle(document.querySelector('.tabbar')).display : 'none',
  count: (document.querySelector('[data-testid="mine-count"]') || {}).textContent,
  groups: [...document.querySelectorAll('main .group-label')].map((e) => e.textContent.trim()),
  rows: document.querySelectorAll('main .list .row[data-go]').length,
  dots: document.querySelectorAll('[data-mine-dot]').length,
  mineMap: !!document.querySelector('.mine-map svg'),
  scrollH: document.scrollingElement.scrollHeight,
}));
console.log('DEFAULT/time', JSON.stringify(await state()));
await page.screenshot({ path: 'projects/food-map-v2/screenshots/mine.png' });

// 按地区
await page.click('[data-act="mine-sort"][data-sort="region"]');
await sleep(200);
console.log('REGION', JSON.stringify(await state()));
await page.screenshot({ path: 'projects/food-map-v2/screenshots/mine-region.png' });

// 地图模式
await page.click('[data-act="mine-view"][data-view="map"]');
await sleep(250);
console.log('MAP', JSON.stringify(await state()));
await page.screenshot({ path: 'projects/food-map-v2/screenshots/mine-map.png' });

// 点标注筛选
await page.evaluate(() => document.querySelector('[data-mine-dot="s11"]').scrollIntoView({ block: 'center' }));
await sleep(150);
await page.click('[data-mine-dot="s11"]');
await sleep(200);
const sel = await page.evaluate(() => ({
  active: document.querySelectorAll('.my-dot.active').length,
  rows: [...document.querySelectorAll('main .list .row[data-go] .title')].map((e) => e.textContent),
  heading: [...document.querySelectorAll('main .group-label')].map((e) => e.textContent.trim()),
}));
console.log('MAP_SELECT', JSON.stringify(sel));
await page.screenshot({ path: 'projects/food-map-v2/screenshots/mine-map-active.png' });

console.log('ISSUES', JSON.stringify(issues));
await browser.close();
