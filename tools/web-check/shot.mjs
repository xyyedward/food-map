// Screenshot + console/network self-check for web pages.
// Usage: node shot.mjs <url> [out.png] [width] [height] [viewport|full]
// Uses the locally installed Chrome (channel: "chrome"), so no browser download is needed.
// Prints a JSON summary: status, title, any console errors, page errors, failed requests, >=400 responses.
import puppeteer from 'puppeteer-core';
import path from 'node:path';

const [, , url = '', out = 'screenshot.png', width = '1440', height = '900', mode = 'full'] = process.argv;

if (!url) {
  console.error('usage: node shot.mjs <url> [out.png] [width] [height]');
  process.exit(2);
}

const issues = [];
const browser = await puppeteer.launch({
  channel: 'chrome',
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: Number(width), height: Number(height), deviceScaleFactor: 1 });

  page.on('console', (msg) => {
    if (msg.type() === 'error') issues.push(`console: ${msg.text()}`);
  });
  page.on('pageerror', (err) => issues.push(`pageerror: ${err.message}`));
  page.on('requestfailed', (req) => {
    const err = req.failure()?.errorText ?? 'unknown';
    issues.push(`requestfailed: ${req.url()} (${err})`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) issues.push(`http ${res.status()}: ${res.url()}`);
  });

  const response = await page.goto(url, { waitUntil: 'networkidle2', timeout: 45000 });
  const title = await page.title();
  const outPath = path.resolve(out);
  await page.screenshot({ path: outPath, fullPage: mode !== 'viewport' });

  console.log(JSON.stringify({
    url,
    status: response ? response.status() : null,
    title,
    out: outPath,
    issues,
  }, null, 2));
} finally {
  await browser.close();
}
