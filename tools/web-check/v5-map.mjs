// v5 体验点回归：推荐依据标签 / 撤销 / 地图深链 / 搜索筛选 / 圆点小卡 / 视图记忆与复位
import puppeteer from 'puppeteer-core';
import assert from 'node:assert/strict';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = process.env.FOODMAP_URL || 'http://127.0.0.1:5174/projects/food-map-v2/app/index.html';
const browser = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
const errs = [];
page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text()); });
const out = {};

const go = async (url) => { await page.goto(url, { waitUntil: 'networkidle2' }); await sleep(350); };
const txt = (sel) => page.$eval(sel, (e) => e.textContent.replace(/\s+/g, ' ').trim());
const mapView = () => page.evaluate(() => ({
  transform: document.getElementById('zoomG')?.getAttribute('transform') || null,
  saved: JSON.parse(localStorage.getItem('chiShenme.v3.mapViews') || '{}'),
}));
const mapCounts = () => page.evaluate(() => ({
  rows: document.querySelectorAll('.map-list .row').length,
  cards: document.querySelectorAll('.stall-card').length,
  dots: document.querySelectorAll('.map-dot').length,
  countText: document.querySelector('[data-testid="map-count"]')?.textContent.replace(/\s+/g, ' ').trim() || '',
  query: document.getElementById('map-q')?.value ?? null,
}));

try {
  // 1. 推荐依据标签 + 撤销（首页）
  await go(`${ROOT}?demo=1&clock=12:10#/home`);
  out.recName = await txt('[data-testid="rec-name"]');
  out.why = await page.$eval('[data-testid="rec-why-tags"]', (e) => ({
    label: e.querySelector('.why-tags-label')?.textContent.trim(),
    tags: [...e.querySelectorAll('.why-tag')].map((n) => n.textContent.trim()),
    aria: e.getAttribute('aria-label'),
  }));
  assert.equal(out.why.label, '为什么推它');
  assert.ok(out.why.tags.length >= 3, 'tags should have at least 3 items');
  assert.ok(out.why.tags.includes('营业中'), 'open tag expected on east1f at 12:10');
  assert.ok(out.why.tags.includes('没评过') || out.why.tags.includes('已评过'));

  const mealsBefore = await page.evaluate(() => window.__foodmap.meals().length);
  await page.click('[data-testid="btn-eat"]');
  await sleep(220);
  out.undoToast = await txt('#toast');
  assert.equal(await page.evaluate(() => window.__foodmap.meals().length), mealsBefore + 1);
  assert.ok(out.undoToast.includes('撤销'), 'undo action should be in toast');
  await page.click('[data-toast-act="toast-undo-meal"]');
  await sleep(280);
  out.afterUndo = {
    meals: await page.evaluate(() => window.__foodmap.meals().length),
    toast: await txt('#toast'),
    hasRec: !!(await page.$('[data-testid="rec-name"]')),
    banner: !!(await page.$('[data-testid="recorded-banner"]')),
  };
  assert.equal(out.afterUndo.meals, mealsBefore, 'undo should restore previous meals');
  assert.ok(out.afterUndo.toast.includes('已撤销'));
  assert.equal(out.afterUndo.hasRec, true, 'home should show recommendation after undo');
  await page.screenshot({ path: '.scratch/v5-home-undo.png' });

  // 2. 地图搜索 / 筛选：点位、卡片、列表一致；清除筛选
  await go(`${ROOT}?demo=1&clock=12:10&rated=1#/map`);
  out.initialMap = await mapCounts();
  assert.equal(out.initialMap.rows, 20);
  assert.equal(out.initialMap.cards, 20);
  assert.equal(out.initialMap.dots, 20);
  assert.equal(await page.$$eval('.map-chips .chip', (ns) => ns.length), 4);

  await page.focus('#map-q');
  await page.keyboard.type('热干面', { delay: 40 });
  await sleep(250);
  out.searchMap = await mapCounts();
  assert.ok(out.searchMap.query === '热干面', `search input should keep typed value, got ${JSON.stringify(out.searchMap.query)}`);
  assert.ok(out.searchMap.rows > 0 && out.searchMap.rows < 20, 'search should narrow the list');
  assert.equal(out.searchMap.cards, out.searchMap.rows);
  assert.equal(out.searchMap.dots, out.searchMap.rows);
  assert.ok(out.searchMap.countText.includes(`筛出 ${out.searchMap.rows} / 20 家`));

  await page.click('[data-testid="map-clear-filters"]');
  await sleep(200);
  out.clearedMap = await mapCounts();
  assert.equal(out.clearedMap.rows, 20);
  assert.equal(out.clearedMap.query, '');
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'map-q', 'clear should return focus to the search input');

  await page.click('[data-act="map-filter"][data-filter="high"]');
  await sleep(200);
  out.highMap = await mapCounts();
  assert.ok(out.highMap.rows > 0 && out.highMap.rows < 20, 'high-score filter should narrow the list');
  assert.equal(out.highMap.cards, out.highMap.rows);
  assert.equal(out.highMap.dots, out.highMap.rows);
  assert.ok(out.highMap.countText.includes('筛出'));

  await page.click('[data-act="map-filter"][data-filter="untried"]');
  await sleep(200);
  out.untriedMap = await mapCounts();
  assert.equal(out.untriedMap.rows, 17, 'three rated stalls should be excluded from 20');
  assert.equal(out.untriedMap.dots, 17);

  // 点卡片出小卡；切到一个不包含当前选中档口的筛选时，小卡和高亮应被清掉
  await page.click('[data-act="map-filter"][data-filter="all"]');
  await sleep(200);
  await page.evaluate(() => document.querySelector('.stall-card[data-highlight="s11"]')?.scrollIntoView({ block: 'center', inline: 'center' }));
  await sleep(200);
  const peekCard = await page.$('.stall-card[data-highlight="s11"]');
  await peekCard.click();
  await sleep(250);
  assert.ok(await page.$('[data-testid="map-peek"]'), 'peek should appear after clicking a stall card');
  assert.equal(await page.$eval('[data-testid="map-peek"]', (n) => n.dataset.peekId), 's11');
  await page.click('[data-act="map-filter"][data-filter="untried"]');
  await sleep(250);
  assert.equal(await page.$('[data-testid="map-peek"]'), null, 'peek should clear when its stall is filtered out');
  assert.equal(await page.$$eval('.stall-card.active', (ns) => ns.length), 0);

  // 3. 从档口页 / 菜品页的「在地图上看这家 ›」进入地图并高亮
  await go(`${ROOT}?demo=1&clock=12:10&rated=1#/stall/s16`);
  assert.ok(await page.$('[data-testid="stall-map-link"]'), 'stall page should have map link');
  await page.click('[data-testid="stall-map-link"]');
  await sleep(700);
  out.stallToMap = await page.evaluate(() => ({
    hash: location.hash,
    area: document.querySelector('[data-testid="area-btn"]')?.textContent.trim(),
    peek: document.querySelector('[data-testid="map-peek"]')?.innerText.replace(/\s+/g, ' ').trim() || null,
    activeDot: document.querySelector('.map-dot.active')?.dataset.dot || null,
    activeCard: document.querySelector('.stall-card.active')?.dataset.highlight || null,
    tip: document.getElementById('mapTip')?.hidden === false ? document.getElementById('mapTip').textContent : null,
    scrollY: Math.round(scrollY),
    cardRect: (() => { const n = document.querySelector('.stall-card.active'); if (!n) return null; const r = n.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; })(),
  }));
  assert.equal(out.stallToMap.hash, '#/map', 'stall param should be cleaned from the hash after deep link');
  assert.equal(out.stallToMap.area, '东区一楼 ▾');
  assert.ok(out.stallToMap.peek && out.stallToMap.peek.includes('可晨包子'));
  assert.equal(out.stallToMap.activeDot, 's16');
  assert.equal(out.stallToMap.activeCard, 's16');
  assert.ok(out.stallToMap.tip && out.stallToMap.tip.includes('可晨包子'));
  assert.ok(out.stallToMap.cardRect && out.stallToMap.cardRect.bottom > 0 && out.stallToMap.cardRect.top < 844, 'active card should be scrolled into view');
  await page.screenshot({ path: '.scratch/v5-map-deeplink.png' });
  await page.click('[data-testid="map-peek-go"]');
  await sleep(500);
  assert.ok((await page.evaluate(() => location.hash)).startsWith('#/stall/s16'));

  await go(`${ROOT}?demo=1&clock=12:10&rated=1#/dish/${encodeURIComponent('s16|招牌鲜肉小笼包')}`);
  assert.ok(await page.$('[data-testid="dish-map-link"]'), 'dish page should have map link');
  await page.click('[data-testid="dish-map-link"]');
  await sleep(700);
  out.dishToMap = await page.evaluate(() => ({
    hash: location.hash,
    peekId: document.querySelector('[data-testid="map-peek"]')?.dataset.peekId || null,
    activeDot: document.querySelector('.map-dot.active')?.dataset.dot || null,
  }));
  assert.equal(out.dishToMap.hash, '#/map');
  assert.equal(out.dishToMap.peekId, 's16');
  assert.equal(out.dishToMap.activeDot, 's16');

  // 4. 跨区域深链：切到西区二楼、无图区降级但仍显示小卡与卡片；关闭小卡
  await go(`${ROOT}?demo=1&clock=12:10&rated=1&area=east1f#/map?stall=west2f-01`);
  await sleep(600);
  out.crossArea = await page.evaluate(() => ({
    hash: location.hash,
    area: document.querySelector('[data-testid="area-btn"]')?.textContent.trim(),
    savedArea: localStorage.getItem('chiShenme.v3.area'),
    noPlan: !!document.querySelector('.map-stage.no-plan'),
    peekId: document.querySelector('[data-testid="map-peek"]')?.dataset.peekId || null,
    peekText: document.querySelector('[data-testid="map-peek"]')?.innerText.replace(/\s+/g, ' ').trim() || null,
    activeCard: document.querySelector('.stall-card.active')?.dataset.highlight || null,
    activeDotCount: document.querySelectorAll('.map-dot.active').length,
    cardRect: (() => { const n = document.querySelector('.stall-card.active'); if (!n) return null; const r = n.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom) }; })(),
  }));
  assert.equal(out.crossArea.hash, '#/map');
  assert.equal(out.crossArea.area, '西区二楼 ▾');
  assert.equal(out.crossArea.savedArea, '"west2f"');
  assert.equal(out.crossArea.noPlan, true);
  assert.equal(out.crossArea.peekId, 'west2f-01');
  assert.ok(out.crossArea.peekText && out.crossArea.peekText.includes('川北狼鸡公煲'));
  assert.ok(out.crossArea.peekText.includes('营业时间待确认'));
  assert.equal(out.crossArea.activeCard, 'west2f-01');
  assert.equal(out.crossArea.activeDotCount, 0);
  assert.ok(out.crossArea.cardRect && out.crossArea.cardRect.top < 844 && out.crossArea.cardRect.bottom > 0);
  await page.click('[data-testid="map-peek-close"]');
  await sleep(250);
  out.closedPeek = await page.evaluate(() => ({
    peek: !!document.querySelector('[data-testid="map-peek"]'),
    activeCard: document.querySelectorAll('.stall-card.active').length,
  }));
  assert.equal(out.closedPeek.peek, false);
  assert.equal(out.closedPeek.activeCard, 0);

  // 5. 点圆点出小卡（用真实鼠标坐标命中，不靠 g 的 bounding box）
  await go(`${ROOT}?demo=1&clock=12:10&rated=1&area=east1f#/map`);
  await page.evaluate(() => { localStorage.removeItem('chiShenme.v3.mapViews'); window.scrollTo(0, 0); });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(300);
  await page.evaluate(() => { const s = document.querySelector('.map-stage'); window.scrollTo(0, s.getBoundingClientRect().top + window.scrollY - 8); });
  await sleep(150);
  const dotPoint = await page.evaluate(() => {
    const c = document.querySelector('.map-dot[data-dot="s11"] circle:nth-of-type(2)');
    const r = c.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.click(dotPoint.x, dotPoint.y);
  await sleep(500);
  out.dotClick = await page.evaluate(() => ({
    peekId: document.querySelector('[data-testid="map-peek"]')?.dataset.peekId || null,
    activeDots: [...document.querySelectorAll('.map-dot.active')].map((n) => n.dataset.dot),
    activeCards: [...document.querySelectorAll('.stall-card.active')].map((n) => n.dataset.highlight),
    tipHidden: document.getElementById('mapTip')?.hidden,
    tip: document.getElementById('mapTip')?.textContent || null,
  }));
  assert.equal(out.dotClick.peekId, 's11');
  assert.deepEqual(out.dotClick.activeDots, ['s11']);
  assert.deepEqual(out.dotClick.activeCards, ['s11']);
  assert.equal(out.dotClick.tipHidden, false);
  assert.ok(out.dotClick.tip.includes('热干面'));
  await page.screenshot({ path: '.scratch/v5-map-dot.png' });
  await page.keyboard.press('Escape');

  // 6. 视图记忆：缩放 + 拖拽 → 离开再回来仍保留；复位 → 回到全图并持久化
  await go(`${ROOT}?demo=1&clock=12:10&rated=1&area=east1f#/map`);
  await page.evaluate(() => { localStorage.removeItem('chiShenme.v3.mapViews'); });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(300);
  out.viewInitial = await mapView();
  await page.click('[data-act="zoom"][data-dir="1"]');
  await page.click('[data-act="zoom"][data-dir="1"]');
  await sleep(350);
  const svg = await page.$('.map-stage svg');
  const sb = await svg.boundingBox();
  await page.mouse.move(sb.x + sb.width / 2, sb.y + sb.height / 2);
  await page.mouse.down();
  await page.mouse.move(sb.x + sb.width / 2 - 40, sb.y + sb.height / 2 - 24, { steps: 5 });
  await page.mouse.up();
  await sleep(400);
  out.viewZoomed = await mapView();
  assert.ok(!/scale\(1\)/.test(out.viewZoomed.transform || ''), 'zoom should change the transform');
  const savedEast = out.viewZoomed.saved?.east1f;
  assert.ok(savedEast && savedEast.k > 1, 'zoom/pan should be saved for the area');

  await page.click('.tabbar .tab[data-go="#/home"]');
  await sleep(300);
  await page.click('.tabbar .tab[data-go="#/map"]');
  await sleep(400);
  out.viewReturned = await mapView();
  const readTr = (s) => { const m = /translate\(([-\d.]+) ([-\d.]+)\) scale\(([-\d.]+)\)/.exec(s || ''); return m ? { tx: +m[1], ty: +m[2], k: +m[3] } : null; };
  const a = readTr(out.viewZoomed.transform), b = readTr(out.viewReturned.transform);
  assert.ok(a && b && Math.abs(a.tx - b.tx) < 0.2 && Math.abs(a.ty - b.ty) < 0.2 && Math.abs(a.k - b.k) < 0.01, 'map view should be restored after leaving and coming back (saved values are rounded to 0.1px/0.001x)');

  await page.click('[data-act="map-reset"]');
  await sleep(350);
  out.viewReset = await mapView();
  assert.equal(out.viewReset.transform, 'translate(0 0) scale(1)');
  assert.deepEqual(out.viewReset.saved?.east1f, { k: 1, tx: 0, ty: 0 });
  await page.reload({ waitUntil: 'networkidle2' });
  await sleep(300);
  out.viewResetReload = await mapView();
  assert.equal(out.viewResetReload.transform, 'translate(0 0) scale(1)');

  out.issues = errs;
  assert.deepEqual(errs, [], 'console/page errors should be empty');
  console.log(JSON.stringify(out, null, 2));
  console.log('V5 MAP: PASS');
} catch (err) {
  console.log(JSON.stringify(out, null, 2));
  console.log('ISSUES', JSON.stringify(errs));
  console.error(err);
  process.exitCode = 1;
} finally {
  await browser.close();
}
