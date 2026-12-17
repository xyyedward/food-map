import puppeteer from 'puppeteer-core';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = 'http://127.0.0.1:5174/projects/food-map-v2/app/index.html';
const OUT = 'projects/food-map-v2/screenshots/v3';
const browser = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
const issues = [];
page.on('console', (m) => { if (m.type() === 'error') issues.push('console: ' + m.text()); });
page.on('pageerror', (e) => issues.push('pageerror: ' + e.message));
const out = {};
const text = (s) => page.$eval(s, (n) => n.textContent.replace(/\s+/g, ' ').trim()).catch(() => null);
const click = async (s, w = 350) => { await page.waitForSelector(s, { visible: true, timeout: 6000 }); await page.click(s); await sleep(w); };
const shot = async (n) => { await page.screenshot({ path: `${OUT}/${n}.png` }); };

// 1. 全新用户 → 引导页（无演示时段）→ 开始
await page.goto(`${ROOT}?clean=1&clock=12:10#/home`, { waitUntil: 'networkidle2' });
await sleep(400);
out.onboard_hash = await page.evaluate(() => location.hash);
out.onboard_has_clock = await page.evaluate(() => !!document.querySelector('[data-clock]'));
await shot('01-onboarding');
await click('[data-testid="btn-start"]', 500);
out.home_cold_hash = await page.evaluate(() => location.hash);
out.cold_rec = await text('[data-testid="rec-name"]');
out.cold_options = await page.$$eval('.opt-card', (ns) => ns.map((n) => n.textContent.replace(/\s+/g, ' ').trim().slice(0, 50)));
out.cold_last = await text('[data-testid="last-meal"]');
await shot('02-home-cold');

// 2. demo=1 有历史 → 4 张卡 + 上一餐
await page.goto(`${ROOT}?demo=1&clock=12:10#/home`, { waitUntil: 'networkidle2' });
await sleep(300);
out.home_rec = await text('[data-testid="rec-name"]');
out.home_meta = await text('.v3-rec .meta');
out.home_why = await text('.v3-rec .why');
out.home_last = await text('[data-testid="last-meal"]');
out.shuffles = [];
for (let i = 0; i < 2; i++) {
  const before = await text('[data-testid="rec-name"]');
  await click('[data-testid="btn-shuffle"]', 400);
  const after = await text('[data-testid="rec-name"]');
  const keys = await page.$$eval('.v3-rec[data-select], .opt-card[data-select]', (ns) => ns.map((n) => n.dataset.select));
  out.shuffles.push({ before, after, unique: new Set(keys).size, cards: keys.length });
}
await shot('03-home-shuffled');

// 3. 选一个选项 → 就吃它 → 记录 + toast
await click('.opt-card', 250);
out.selected_after_click = await page.$eval('.opt-card.selected .opt-name', (n) => n.textContent).catch(() => null);
await click('[data-testid="btn-eat"]', 600);
out.toast = await text('.toast.show');
out.banner = await text('[data-testid="recorded-banner"]');
await shot('04-home-recorded');
await page.reload({ waitUntil: 'networkidle2' });
await sleep(400);
out.banner_after_reload = await text('[data-testid="recorded-banner"]');

// 4. 改一下：加豆浆 + 评价
await page.evaluate(() => localStorage.removeItem('chiShenme.v3.rec'));
await page.goto(`${ROOT}?demo=1&clock=12:10#/home`, { waitUntil: 'networkidle2' });
await sleep(400);
await click('[data-testid="recorded-banner"] [data-ms-open]', 400);
out.sheet_open = await page.$eval('#sheet-root', (n) => !!n.querySelector('[data-testid="meal-sheet"]'));
await page.type('#ms-q', '豆浆', { delay: 30 });
await sleep(300);
out.search_results = await page.$$eval('.ms-result', (ns) => ns.map((n) => n.textContent.replace(/\s+/g, ' ').trim()));
await click('.ms-result', 400);
out.items_after_add = await page.$$eval('.ms-item', (ns) => ns.map((n) => n.textContent.replace(/\s+/g, ' ').trim()));
await click('[data-ms-tier="4"]', 200);
await page.type('#ms-note', '这顿吃得很舒服', { delay: 10 });
await click('[data-ms-save]', 400);
await shot('05-meal-sheet');
await click('[data-ms-close]', 400);

// 5. 我的：时间线 / 常吃 / 地图
await page.goto(`${ROOT}?demo=1&clock=12:10#/mine`, { waitUntil: 'networkidle2' });
await sleep(300);
out.mine_count = await text('[data-testid="mine-count"]');
out.mine_groups = await page.$$eval('main .group-label', (ns) => ns.map((n) => n.textContent.replace(/\s+/g, ' ').trim()));
out.mine_meals = await page.$$eval('.meal-timeline .row', (ns) => ns.length);
await shot('06-mine');

// 6. 记一餐 / 库外菜
await page.goto(`${ROOT}?demo=1&clock=12:10#/record`, { waitUntil: 'networkidle2' });
await sleep(300);
await page.type('#rec-q', '宿舍楼下煎饼', { delay: 20 });
await sleep(300);
await click('[data-rec-custom-open]', 300);
await click('[data-rec-csave]', 300);
out.record_items = await page.$$eval('.ms-item', (ns) => ns.map((n) => n.textContent.replace(/\s+/g, ' ').trim()));
await shot('07-record');
await click('[data-testid="btn-record-save"]', 500);
out.after_record_hash = await page.evaluate(() => location.hash);

// 7. 模式切换
await page.goto(`${ROOT}?demo=1&clock=12:10#/home`, { waitUntil: 'networkidle2' });
await sleep(300);
out.mode_before = await text('[data-testid="mode-chip"]');
await click('[data-testid="mode-chip"]', 350);
await click('[data-mode="增肌"]', 450);
out.mode_after = await text('[data-testid="mode-chip"]');
out.mode_closed = await page.$eval('#sheet-root', (n) => !n.querySelector('.sheet.open'));
await click('[data-testid="recorded-banner"] [data-act="reopen-rec"]', 450);
out.mode_rec = await text('[data-testid="rec-name"]');
await shot('08-mode');

// 8. 非饭点 15:00
await page.goto(`${ROOT}?demo=1&clock=15:00#/home`, { waitUntil: 'networkidle2' });
await sleep(300);
await page.evaluate(() => localStorage.setItem('chiShenme.v3.prefs', JSON.stringify({ clock: '15:00' })));
await page.reload({ waitUntil: 'networkidle2' });
await sleep(300);
out.nonmeal = await text('.nonmeal');
out.nonmeal_buttons = await page.$$eval('.nonmeal button', (ns) => ns.map((n) => n.textContent.trim()));
await shot('09-nonmeal');

// 9. 地图 / 榜 / 菜页 回归
await page.goto(`${ROOT}?demo=1&clock=12:10&rated=1#/map`, { waitUntil: 'networkidle2' });
await sleep(400);
out.map_dots = await page.$$eval('.map-dot', (ns) => ns.length);
out.map_cards = await page.$$eval('.stall-card', (ns) => ns.length);
await page.goto(`${ROOT}?demo=1&clock=12:10#/rank`, { waitUntil: 'networkidle2' });
await sleep(300);
out.rank_rows = await page.$$eval('.rank-row', (ns) => ns.length);
await page.goto(`${ROOT}?demo=1&clock=12:10#/dish/${encodeURIComponent('s16|招牌鲜肉小笼包')}`, { waitUntil: 'networkidle2' });
await sleep(300);
out.dish_name = await text('[data-testid="dish-name"]');
out.dish_eat = await text('[data-testid="dish-eat"]');
out.issues = issues;
console.log(JSON.stringify(out, null, 2));
await browser.close();
