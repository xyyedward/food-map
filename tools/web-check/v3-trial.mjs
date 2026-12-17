import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ROOT = 'http://127.0.0.1:5174/projects/food-map-v2/app/index.html';
const OUT = 'projects/food-map-v2/screenshots/v3';
const DL = path.resolve('.scratch/downloads');
fs.mkdirSync(DL, { recursive: true });
for (const f of fs.readdirSync(DL)) fs.rmSync(path.join(DL, f), { force: true });

const h = new Date().getHours();
const m = new Date().getMinutes();
const cur = h * 60 + m;
const WINDOWS = [[390, 570, '早餐'], [630, 810, '午餐'], [990, 1170, '晚餐'], [1230, 1350, '夜宵']];
const expectedWindow = WINDOWS.find(([a, b]) => cur >= a && cur < b);
const expectedSlot = expectedWindow ? expectedWindow[2] : (h >= 5 && h < 10 ? '早餐' : h >= 10 && h < 16 ? '午餐' : h >= 16 && h < 21 ? '晚餐' : '夜宵');

const browser = await puppeteer.launch({ channel: 'chrome', headless: 'new', args: ['--no-sandbox'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
const client = await page.target().createCDPSession();
await client.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: DL });

const issues = [];
page.on('console', (msg) => { if (msg.type() === 'error') issues.push('console: ' + msg.text()); });
page.on('pageerror', (e) => issues.push('pageerror: ' + e.message));
page.on('requestfailed', (req) => issues.push('requestfailed: ' + req.url()));

const out = {};
const text = (s) => page.$eval(s, (n) => n.textContent.replace(/\s+/g, ' ').trim()).catch(() => null);
const click = async (s, w = 350) => { await page.waitForSelector(s, { visible: true, timeout: 6000 }); await page.click(s); await sleep(w); };
const shot = async (n) => { await page.screenshot({ path: `${OUT}/${n}.png` }); };

// 1. 全新访问（无 demo、无 clock）：引导页，且没有开发项
await page.goto(`${ROOT}?clean=1#/home`, { waitUntil: 'networkidle2' });
await sleep(500);
out.onboard_hash = await page.evaluate(() => location.hash);
out.onboard_has_dev_clock = await page.evaluate(() => !!document.querySelector('[data-clock]'));
out.onboard_has_dev_text = ((await text('main')) || '').includes('演示时段');
await click('[data-pick="spicy"][data-value="微辣"]', 220);
await click('[data-pick="staple"][data-value="面"]', 220);
await click('[data-pick="budget"][data-value="10-15"]', 220);
await click('[data-testid="btn-start"]', 600);

// 2. 首页跟随系统时间（无 demo 参数）
out.home_hash = await page.evaluate(() => location.hash);
out.system_head = await text('.v3-head .sub');
out.expected_slot = expectedSlot;
out.slot_matches_system = (out.system_head || '').includes(expectedSlot);
out.home_mode = (await page.$('.nonmeal')) ? 'nonmeal' : 'rec';
out.sys_clock = h + ':' + String(m).padStart(2, '0');
if (out.home_mode === 'rec') {
  out.rec = await text('[data-testid="rec-name"]');
  out.last = await text('[data-testid="last-meal"]');
  await shot('11-trial-home');
  await click('[data-testid="btn-eat"]', 700);
  out.banner = await text('[data-testid="recorded-banner"]');
  out.quick_fb_btns = await page.$$eval('[data-testid="quick-fb"] [data-quick-fb]', (ns) => ns.map((n) => n.textContent.trim()));
  if (out.quick_fb_btns.length) {
    await click('[data-quick-fb="不准"]', 500);
    out.banner_after_fb = await text('[data-testid="recorded-banner"]');
  }
}

// 3. 我的：试用入口可见，开发项隐藏
await page.goto(`${ROOT}#/mine`, { waitUntil: 'networkidle2' });
await sleep(350);
out.mine_has_dev_clock = await page.evaluate(() => !!document.querySelector('[data-clock]'));
out.mine_entry = await text('[data-testid="feedback-entry"]');
await shot('11-mine-trial');

// 4. 反馈页：统计、写几句、复制、下载
await click('[data-testid="feedback-entry"]', 450);
out.feedback_hash = await page.evaluate(() => location.hash);
out.fb_stats = await text('[data-testid="fb-stats"]');
await page.type('#fb-text', '晚饭我其实只想喝碗粥；还有“还行”我分不清。', { delay: 12 });
await click('[data-testid="fb-save"]', 500);
out.fb_save_toast = await text('.toast.show');
await click('[data-testid="fb-copy"]', 700);
const exp = await page.$eval('#fb-export-text', (n) => ({ hidden: n.hidden, value: n.value }));
out.fb_export_hidden = exp.hidden;
out.fb_export_chars = exp.value.length;
let data = null;
try { data = JSON.parse(exp.value); } catch { /* leave null */ }
out.export = data && {
  app: data.app,
  meals: data.meals.length,
  feedback: data.feedback,
  staple: data.profile && data.profile.staple,
  clock: (data.prefs || {}).clock || null,
  firstMeal: data.meals[0] && {
    slot: data.meals[0].slot,
    feedback: data.meals[0].feedback,
    hasImage: data.meals[0].hasImage,
    leakedImageUrl: 'imageUrl' in data.meals[0],
  },
  events: [...new Set((data.events || []).map((e) => e.name))],
  ratings: Object.keys(data.ratings || {}).length,
};
await shot('12-feedback');

await click('[data-testid="fb-download"]', 1200);
out.downloaded = fs.readdirSync(DL);
if (out.downloaded.length) {
  const raw = fs.readFileSync(path.join(DL, out.downloaded[0]), 'utf8');
  try { const d = JSON.parse(raw); out.download_ok = { bytes: raw.length, meals: d.meals.length, feedback: d.feedback }; } catch { out.download_ok = 'parse-failed'; }
}

out.issues = issues;
console.log(JSON.stringify(out, null, 2));
await browser.close();
