import puppeteer from 'puppeteer-core';

const url = process.argv[2];
const browser = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
await page.goto(url, { waitUntil: 'networkidle2' });
const info = await page.evaluate(() => {
  const pick = (sel) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height) };
  };
  return {
    scrollHeight: document.documentElement.scrollHeight,
    innerHeight: window.innerHeight,
    nav: pick('.nav-large'),
    rec: pick('.rec-card'),
    chips: pick('.chips'),
    list: pick('.list'),
    tab: pick('.tabbar'),
  };
});
console.log(JSON.stringify(info, null, 2));
await browser.close();
