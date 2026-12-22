// 校对 data.js 与 seed.js 是否对得上（改完菜单后跑：node projects/food-map-v2/scripts/check-dishes.mjs）
// 用法：在仓库根（E:\AI\DSH\workspaces\food map）执行
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const dataSrc = fs.readFileSync(path.join(root, 'app/data.js'), 'utf8');
const seedSrc = fs.readFileSync(path.join(root, 'app/seed.js'), 'utf8');

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(dataSrc, ctx);
vm.runInContext(seedSrc, ctx);

const D = ctx.window.FOODMAP_DATA;
const S = ctx.window.FOODMAP_SEED;

let dishCount = 0;
const problems = [];
const seen = new Map();
const keys = new Set();

const allStalls = [];
const seenIds = new Set();
const addStall = (stall, from) => {
  if (!stall || !stall.id) { problems.push(`无 id 档口（${from}）`); return; }
  if (seenIds.has(stall.id)) return;
  seenIds.add(stall.id);
  allStalls.push(stall);
};
for (const area of D.areas || []) {
  for (const stall of area.stalls || []) addStall(stall, `area:${area.id}`);
}
for (const stall of D.stalls || []) addStall(stall, 'D.stalls');

for (const stall of allStalls) {
  const perStall = new Map();
  for (const dish of stall.dishes || []) {
    dishCount++;
    const key = stall.id + '|' + dish.name;
    keys.add(key);
    if (!dish.name || !dish.name.trim()) problems.push(`空菜名: ${stall.id}`);
    if (perStall.has(dish.name)) problems.push(`同档口重名: ${key}`);
    perStall.set(dish.name, true);
    if (dish.price === undefined || dish.price === null || String(dish.price).trim() === '') {
      problems.push(`没有价格: ${key}`);
    }
  }
  if (!stall.dishes || stall.dishes.length === 0) {
    if (!stall.noMenu) problems.push(`空菜单: ${stall.id}`);
  }
}

for (const c of S.candidates || []) {
  const key = c.s + '|' + c.n;
  if (!keys.has(key)) problems.push(`seed 里找不到菜品: ${key}`);
}

for (const [key] of Object.entries(S.ratings || {})) {
  if (!keys.has(key)) problems.push(`样例评价找不到菜品: ${key}`);
}

console.log(JSON.stringify({
  areas: (D.areas || []).length,
  stalls: allStalls.length,
  dishes: dishCount,
  seedCandidates: (S.candidates || []).length,
  problems,
}, null, 2));

if (problems.length) process.exitCode = 1;
