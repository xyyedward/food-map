import puppeteer from 'puppeteer-core';

const BASE = 'http://127.0.0.1:5174/projects/food-map-v2/app/index.html?demo=1&clock=12:10';
const browser = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
const out = {};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = async (sel) => page.$eval(sel, (n) => n.textContent.trim()).catch(() => null);
const click = async (sel, wait = 350) => {
  await page.waitForSelector(sel, { visible: true, timeout: 5000 });
  await page.click(sel);
  await sleep(wait);
};

await page.goto(BASE + '#/home', { waitUntil: 'networkidle2' });
await page.waitForSelector('[data-testid="rec-name"]');
out.step1_rec = await text('[data-testid="rec-name"]');
out.step1_score = await text('.rec-card .meta');
const toast = async () => text('.toast.show');

await click('[data-testid="btn-shuffle"]', 450);
out.step2_after_shuffle = await text('[data-testid="rec-name"]');

await click('[data-testid="btn-menu"]', 450);
out.step3_stall = await text('[data-testid="stall-name"]');

const dishRow = await page.$('.list button.row[data-go]');
out.step3_menu_rows = await page.$$eval('.list button.row[data-go]', (ns) => ns.length);
if (dishRow) { await dishRow.click(); await new Promise((r) => setTimeout(r, 450)); }
out.step4_dish = await text('[data-testid="dish-name"]');

await click('[data-testid="btn-rate"]', 450);
out.step5_sheet_open = await page.$eval('#sheet-root', (n) => (n.querySelector('.sheet')?.classList.contains('open') ? 'open' : 'closed'));
await click('[data-tier="4"]', 150);
await click('[data-act="submit-rating"]', 600);
out.step5_toast = await toast();

const hashAfter = await page.evaluate(() => location.hash);
out.after_submit_hash = hashAfter;

await page.goto(BASE + '#/mine', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 300));
out.step6_mine_count = await text('[data-testid="mine-count"]');
out.step6_mine_rows = await page.$$eval('.list .row', (ns) => ns.length);

await page.goto(BASE + '#/rank', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 300));
out.step8_rank_rows = await page.$$eval('.rank-row', (ns) => ns.length);
out.step8_first = await page.$eval('.rank-row', (n) => n.textContent.replace(/\s+/g, ' ').trim()).catch(() => null);

await page.goto(BASE + '#/map', { waitUntil: 'networkidle2' });
await new Promise((r) => setTimeout(r, 400));
out.step7_dots = await page.$$eval('.map-dot', (ns) => ns.length);
out.step7_cards = await page.$$eval('.stall-card', (ns) => ns.length);
await click('.stall-card', 200).catch(() => {});
out.step7_active = await page.$$eval('.stall-card.active', (ns) => ns.length);
out.step7_tip = await page.$eval('.map-tip', (n) => n.textContent.trim()).catch(() => null);

out.console_or_http = [];
page.on('console', (m) => { if (m.type() === 'error') out.console_or_http.push(m.text()); });

console.log(JSON.stringify(out, null, 2));
await browser.close();

