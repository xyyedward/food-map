import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const base = 'http://127.0.0.1:5174/projects/food-map-v2/app/index.html?demo=1&clock=12:10&rated=1';
const browser = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
for (const route of ['#/home', '#/map', '#/mine', '#/rank', '#/dish/' + encodeURIComponent('s16|招牌鲜肉小笼包')]) {
  await page.goto(base + route, { waitUntil: 'networkidle0' });
  await sleep(250);
  const info = await page.evaluate(() => {
    const se = document.scrollingElement;
    const before = window.scrollY;
    window.scrollTo(0, 400);
    const after = window.scrollY;
    const tab = document.querySelector('.tabbar');
    return {
      scrollH: se.scrollHeight, innerH: innerHeight, before, after,
      bodyOverflow: getComputedStyle(document.body).overflow,
      appOverflow: getComputedStyle(document.getElementById('app')).overflow,
      tabbar: tab ? getComputedStyle(tab).display + '/' + getComputedStyle(tab).zIndex : 'none',
    };
  });
  console.log(route, JSON.stringify(info));
}
await browser.close();
