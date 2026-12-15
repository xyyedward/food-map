/* 吃什么 v2 demo · 纯静态单页（无构建）
   路由：#/home #/stall/:id #/dish/:key #/rate/:key #/rank #/map #/mine #/profile #/onboarding
   key = 档口 id + "|" + 菜名 */
(() => {
  'use strict';

  const D = window.FOODMAP_DATA;
  const S = window.FOODMAP_SEED;
  const APP = document.getElementById('app');
  const SHEET = document.getElementById('sheet-root');
  const TOAST = document.getElementById('toast');

  const PHOTO = '../../food-map/map-assets/';
  const K = {
    profile: 'chiShenme.v2.profile',
    ratings: 'chiShenme.v2.ratings',
    prefs: 'chiShenme.v2.prefs',
    rec: 'chiShenme.v2.rec',
  };

  /* ---------- 存储：localStorage 不可用（file://）时退回内存 ---------- */
  const mem = new Map();
  const store = {
    get(k, fallback) {
      try {
        const v = localStorage.getItem(k);
        return v ? JSON.parse(v) : fallback;
      } catch { return mem.has(k) ? mem.get(k) : fallback; }
    },
    set(k, v) {
      mem.set(k, v);
      try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 超配额：保留内存态 */ }
    },
    del(k) { mem.delete(k); try { localStorage.removeItem(k); } catch { /* ignore */ } },
  };

  const DEFAULT_PROFILE = {
    spicy: '微辣', staple: '不限', budget: '不限',
    avoid: [], sd: '不限', mv: '不限',
  };
  const SPICY_MAX = { 不辣: 0, 微辣: 1, 中辣: 2, 重辣: 4 };
  const BUDGET_MAX = { '≤10': 10, '10-15': 15, '15-25': 25, 不限: Infinity };
  const BUDGETS = ['≤10', '10-15', '15-25', '不限'];
  const STAPLES = ['饭', '面', '粉', '小吃', '不限'];
  const SPICIES = ['不辣', '微辣', '中辣', '重辣'];
  const AVOIDS = ['香菜', '葱蒜', '内脏', '牛肉', '羊肉', '海鲜'];
  const SD = ['汤', '干', '不限'];
  const MV = ['荤', '素', '不限'];

  const profile = () => store.get(K.profile, null);
  const prefs = () => store.get(K.prefs, { clock: null });
  const userRatings = () => store.get(K.ratings, {});
  const saveRatings = (r) => store.set(K.ratings, r);

  /* ---------- 数据索引 ---------- */
  const stallsById = new Map(D.stalls.map((s) => [s.id, s]));
  const dishByKey = new Map();
  D.stalls.forEach((s) => s.dishes.forEach((d) => {
    dishByKey.set(`${s.id}|${d.name}`, {
      key: `${s.id}|${d.name}`, stallId: s.id, stall: s,
      name: d.name, rawPrice: d.price, price: numPrice(d.price),
    });
  }));
  const candByKey = new Map(S.candidates.map((c) => [`${c.s}|${c.n}`, { ...c, key: `${c.s}|${c.n}` }]));
  const samples = S.samples || {};

  /* ---------- 区域（按平面图分区推导，后续有真实地区字段可替换这里） ---------- */
  const REGIONS = [
    { id: 'north', name: '北侧窗口', ids: ['s4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 's12', 's13', 's14', 's15', 's16'] },
    { id: 'west', name: '西侧品牌区', ids: ['zl', 'wzf', 'kudi', 'cake'] },
    { id: 'east', name: '东侧档口区', ids: ['s18', 's19', 'tea'] },
  ];
  function regionOf(stallId) {
    return REGIONS.find((r) => r.ids.includes(stallId)) || { id: 'other', name: '其他' };
  }

  function numPrice(p) {
    const m = String(p).match(/^(\d+(?:\.\d+)?)$/);
    return m ? Number(m[1]) : null;
  }

  /* ---------- 时间 / 营业 / 时段 ---------- */
  function nowDate() {
    const p = prefs();
    if (p.clock) {
      const [h, m] = p.clock.split(':').map(Number);
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return d;
    }
    return new Date();
  }
  function minutesOf(d) { return d.getHours() * 60 + d.getMinutes(); }
  function parseHHMM(t) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(t.trim());
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }
  function isOpen(stall, d = nowDate()) {
    const segs = String(stall.hours || '').split('·').map((x) => x.trim()).filter(Boolean);
    if (!segs.length) return false;
    const cur = minutesOf(d);
    return segs.some((seg) => {
      const parts = seg.split('–');
      if (parts.length !== 2) return false;
      const a = parseHHMM(parts[0]); const b = parseHHMM(parts[1]);
      return a !== null && b !== null && cur >= a && cur < b;
    });
  }
  function mealSlot(d = nowDate()) {
    const h = d.getHours();
    if (h >= 5 && h < 10) return '早餐';
    if (h >= 10 && h < 16) return '午餐';
    if (h >= 16 && h < 21) return '晚餐';
    return '夜宵';
  }
  const clockText = (d) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

  /* ---------- 评分 ---------- */
  function ratingsOf(key) {
    const arr = (samples[key] || []).map((x) => ({ r: x.r, t: x.t || '', at: x.at, sample: true }));
    const u = userRatings()[key];
    if (u) arr.push({ r: u.r, t: u.t || '', at: u.at, img: u.img, mine: true });
    return arr.sort((a, b) => String(b.at).localeCompare(String(a.at)));
  }
  function scoreOf(key) {
    const arr = ratingsOf(key);
    const n = arr.length;
    const sum = arr.reduce((a, x) => a + x.r, 0);
    const bayes = (sum + 4 * 2.0) / (n + 4);
    return { n, sum, bayes, tier: n ? tierOfScore(bayes) : null };
  }
  function tierOfScore(v) {
    if (v >= 3.4) return 4;
    if (v >= 2.5) return 3;
    if (v >= 1.8) return 2;
    return 1;
  }
  const TIER = { 1: '难吃', 2: '一般', 3: '还行', 4: '好吃' };

  /* ---------- 过滤 / 加权 ---------- */
  function passesTags(c, p) {
    if (!c) return false;
    if (c.sp > SPICY_MAX[p.spicy]) return false;
    if (c.price != null && p.budget !== '不限' && c.price > BUDGET_MAX[p.budget] * 1.2) return false;
    if (p.mv === '素' && c.mv !== '素') return false;
    if (c.al.some((a) => p.avoid.includes(a))) return false;
    return true;
  }
  function prefBonus(c, p) {
    let b = 1;
    const stapleOK = p.staple === '小吃'
      ? ['小吃', '饮品', '甜品'].includes(c.cat)
      : p.staple === c.cat;
    if (p.staple !== '不限' && stapleOK) b += 0.10;
    if (p.staple === '不限') b += 0;
    if (p.sd !== '不限' && c.sd === p.sd) b += 0.05;
    if (p.mv !== '不限' && c.mv === p.mv) b += 0.05;
    return Math.min(1.15, Math.max(0.85, b));
  }

  const QUICKS = [
    { id: 'spicy', label: '想吃辣', test: (c) => c.sp >= 2 },
    { id: 'noodle', label: '想吃面', test: (c) => c.cat === '面' },
    { id: 'light', label: '清淡点', test: (c) => c.sp === 0 },
  ];
  let quick = null;
  let recKey = null;
  let mineSort = 'time';   // time | region
  let mineView = 'list';   // list | map
  let mineSel = null;      // 地图模式里选中的档口

  function candidateList() {
    return [...candByKey.values()].map((c) => {
      const dish = dishByKey.get(c.key);
      return { ...c, dish };
    }).filter((c) => c.dish);
  }
  function validCandidate(c, p, d) {
    return isOpen(stallsById.get(c.s), d)
      && !userRatings()[c.key]
      && passesTags(c, p)
      && (!quick || QUICKS.find((q) => q.id === quick).test(c));
  }
  function pickWeighted(pool, p) {
    if (!pool.length) return null;
    const list = pool.length > 1 ? pool : pool;
    const weights = list.map((c) => Math.max(0.01, scoreOf(c.key).bayes * prefBonus(c, p)));
    const total = weights.reduce((a, b) => a + b, 0);
    let t = Math.random() * total;
    for (let i = 0; i < list.length; i++) {
      t -= weights[i];
      if (t <= 0) return list[i];
    }
    return list[list.length - 1];
  }
  function currentRec() {
    const p = profile() || DEFAULT_PROFILE;
    const d = nowDate();
    const cands = candidateList().filter((c) => validCandidate(c, p, d));
    let c = recKey ? cands.find((x) => x.key === recKey) : null;
    if (!c) {
      const ranked = cands.slice().sort((a, b) =>
        scoreOf(b.key).bayes * prefBonus(b, p) - scoreOf(a.key).bayes * prefBonus(a, p));
      const rated = ranked.filter((x) => scoreOf(x.key).n >= 2);
      c = (rated.length ? rated : ranked)[0] || null;
      recKey = c ? c.key : null;
    }
    return c ? { ...c, score: scoreOf(c.key) } : null;
  }
  function shuffle() {
    const p = profile() || DEFAULT_PROFILE;
    const d = nowDate();
    const cands = candidateList().filter((c) => validCandidate(c, p, d));
    if (!cands.length) return false;
    const pool = cands.filter((c) => c.key !== recKey);
    const next = pickWeighted(pool.length ? pool : cands, p);
    if (next) recKey = next.key;
    return !!next;
  }

  /* ---------- 格式化 ---------- */
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const one = (v) => (Math.round(v * 10) / 10).toFixed(1);
  function dateText(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const now = new Date();
    const sameDay = d.toDateString() === now.toDateString();
    const hm = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    if (sameDay) return `今天 ${hm}`;
    return `${d.getMonth() + 1} 月 ${d.getDate()} 日`;
  }
  function photoOf(stall) {
    return stall && stall.photo ? `${PHOTO}${stall.photo}.jpg` : null;
  }
  const mediaHTML = (stall, cls = '') => {
    const src = photoOf(stall);
    return src
      ? `<img class="${cls}" src="${src}" alt="${esc(stall.name)}门头" loading="lazy">`
      : `<div class="${cls} photo-missing">照片待补</div>`;
  };
  const scorePill = (score) => score.n >= 2
    ? `<span class="pill-score t${score.tier}">${one(score.bayes)} / 4</span>`
    : `<span class="pill-score pill-muted">评价不足</span>`;

  /* ---------- 页面：首页 ---------- */
  function homeHTML() {
    const p = profile() || DEFAULT_PROFILE;
    const d = nowDate();
    const openCount = D.stalls.filter((s) => isOpen(s, d)).length;
    const slot = mealSlot(d);
    const rec = currentRec();

    let recBlock;
    if (!rec) {
      recBlock = `
        <article class="rec-card">
          <div class="rec-body" style="padding:24px 16px">
            <h3 style="font-size:17px">今天这些都吃过了</h3>
            <p class="why" style="margin-top:4px">换一个口味，或者去排行榜看看别人怎么打的分。</p>
            <div class="rec-actions" style="grid-template-columns:1fr">
              <button class="btn secondary" data-go="#/rank">去排行榜</button>
            </div>
          </div>
        </article>`;
    } else {
      const dish = rec.dish;
      const stall = stallsById.get(rec.s);
      const why = [
        rec.cat,
        rec.sd === '汤' ? '带汤' : (rec.sd === '干' ? '干拌' : ''),
        rec.sp === 0 ? '不辣' : `辣度 ${rec.sp}`,
      ].filter(Boolean).join(' · ');
      recBlock = `
        <article class="rec-card" data-testid="rec-card">
          <div class="rec-media">
            ${mediaHTML(stall)}
            <span class="pill-open"><i></i>营业中</span>
          </div>
          <div class="rec-body">
            <h3 data-testid="rec-name">${esc(dish.name)}</h3>
            <p class="stall-line">${esc(stall.name)} · 窗口 ${esc(stall.no)}</p>
            ${rec.score.n >= 2
              ? `<div class="meta">
              <span class="score">${one(rec.score.bayes)}</span>
              <span>/ 4</span>
              <span class="tier t${rec.score.tier}">${TIER[rec.score.tier]}</span>
              <span class="tail"><span>${rec.score.n} 人评过</span><i></i><span>¥${esc(dish.rawPrice)}</span></span>
            </div>`
              : `<div class="meta">
              <span class="score" style="color:var(--label-3)">—</span>
              <span class="of">还没有评价，去当第一个</span>
              <span class="tail"><span>¥${esc(dish.rawPrice)}</span></span>
            </div>`}
            <p class="why">${esc(why)}</p>
            <div class="rec-actions">
              <button class="btn primary" data-act="shuffle" data-testid="btn-shuffle">换一个</button>
              <button class="btn secondary" data-go="#/stall/${stall.id}" data-testid="btn-menu">看看菜单</button>
            </div>
          </div>
        </article>`;
    }

    const chips = QUICKS.map((q) => `
      <button class="chip" data-act="quick" data-quick="${q.id}" aria-pressed="${quick === q.id}">${q.label}</button>`).join('');

    const rankRows = candidateList()
      .map((c) => ({ c, s: scoreOf(c.key) }))
      .filter((x) => x.s.n >= 2)
      .sort((a, b) => b.s.bayes - a.s.bayes)
      .slice(0, 3)
      .map((x, i) => rankRowHTML(x, i + 1))
      .join('');

    return `
      <header class="nav-large">
        <div class="nav-large-row">
          <div>
            <h1>吃什么</h1>
            <p class="sub">东区食堂一楼 · ${slot} · ${openCount} 家营业中</p>
          </div>
          <button class="avatar" data-go="#/profile" aria-label="口味设置">匿名</button>
        </div>
      </header>
      <main>
        <h2 class="group-label">今日推荐</h2>
        ${recBlock}
        <h2 class="group-label">按口味找</h2>
        <div class="chips">${chips}</div>
        <div class="group-head">
          <h2 class="group-label">东区一楼菜品榜</h2>
          <button class="text-btn" data-go="#/rank">全部
            <svg class="chevron" viewBox="0 0 7 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 1l5 5-5 5"/></svg>
          </button>
        </div>
        <ul class="list">${rankRows || '<li class="empty">还没有够 2 条评价的菜。</li>'}</ul>
      </main>
      ${tabbarHTML('home')}`;
  }

  function stallLabel(stall, dishName) {
    return stall.short && !dishName.includes(stall.short) ? stall.short : stall.name;
  }
  function rankRowHTML({ c, s }, rank) {
    const stall = stallsById.get(c.s);
    return `
      <li>
        <button class="row" data-go="#/dish/${encodeURIComponent(c.key)}">
          <span class="rank-no">${rank}</span>
          <span class="row-main">
            <span class="title">${esc(c.n)}</span>
            <span class="sub">${esc(stallLabel(stall, c.n))} · ${s.n} 人评过</span>
          </span>
          <span class="right">${scorePill(s)}</span>
          <svg class="chevron" viewBox="0 0 7 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 1l5 5-5 5"/></svg>
        </button>
      </li>`;
  }

  /* ---------- 页面：档口 ---------- */
  function stallHTML(stall) {
    const open = isOpen(stall);
    const rows = stall.dishes.map((d) => {
      const key = `${stall.id}|${d.name}`;
      const s = scoreOf(key);
      const isCand = candByKey.has(key);
      const sub = isCand ? `${esc(d.price)} · ${isCand ? '已上架' : '未上架'}` : `${esc(d.price)} · 未打标`;
      return `
        <li>
          <button class="row" data-go="#/dish/${encodeURIComponent(key)}">
            <span class="row-main">
              <span class="title">${esc(d.name)}</span>
              <span class="sub">${sub}</span>
            </span>
            <span class="right">${s.n ? scorePill(s) : '<span class="pill-score pill-muted">评价不足</span>'}</span>
            <svg class="chevron" viewBox="0 0 7 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 1l5 5-5 5"/></svg>
          </button>
        </li>`;
    }).join('');

    return `
      ${navDetailHTML(stall.name)}
      <main>
        <div class="stall-hero">
          ${mediaHTML(stall)}
          <span class="pill-open ${open ? '' : 'closed'}" style="left:10px;top:10px"><i></i>${open ? '营业中' : '已打烊'}</span>
        </div>
        <div class="page-head">
          <h1 data-testid="stall-name">${esc(stall.name)}</h1>
          <p class="sub">${esc(stall.tag)} · ${esc(stall.hours)}</p>
        </div>
        <ul class="list" style="margin-top:14px">
          <li><div class="row" style="cursor:default">
            <span class="row-main"><span class="title">位置</span><span class="sub">东区食堂一楼 · ${esc(stall.no)} 号窗口</span></span>
          </div></li>
          ${stall.note ? `<li><div class="row" style="cursor:default"><span class="row-main"><span class="title">说明</span><span class="sub">${esc(stall.note)}</span></span></div></li>` : ''}
        </ul>
        <h2 class="group-label">菜单（${stall.dishes.length}）</h2>
        <ul class="list">${rows || '<li class="empty">这家还没人录菜单。</li>'}</ul>
      </main>`;
  }

  /* ---------- 页面：菜品 ---------- */
  function dishHTML(key) {
    const dish = dishByKey.get(key);
    if (!dish) return emptyPage('找不到这道菜');
    const stall = stallsById.get(dish.stallId);
    const s = scoreOf(key);
    const isCand = candByKey.has(key);
    const mine = userRatings()[key];
    const reviews = ratingsOf(key);

    const counts = [1, 2, 3, 4].map((r) => reviews.filter((x) => x.r === r).length);
    const dist = reviews.length
      ? `<div class="dist" aria-label="四档占比">${counts.map((n, i) => `<span class="t${i + 1}" style="width:${(n / reviews.length) * 100}%"></span>`).join('')}</div>`
      : `<p class="dist-empty">还没有评分。第一条评价直接影响推荐。</p>`;

    const myBanner = mine ? `
      <ul class="list" style="margin-top:14px">
        <li><button class="row" data-act="rate">
          <span class="row-main">
            <span class="title">你打了：${TIER[mine.r]}</span>
            <span class="sub">${dateText(mine.at)} · 点这里改</span>
          </span>
          <span class="right"><span class="pill-score t${mine.r}">${TIER[mine.r]}</span></span>
          <svg class="chevron" viewBox="0 0 7 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 1l5 5-5 5"/></svg>
        </button></li>
      </ul>` : '';

    const reviewHTML = reviews.length
      ? reviews.map((r) => `
        <div class="review">
          <div class="review-head">
            <b>${r.mine ? '我' : '匿名'}</b>
            <span class="pill-score t${r.r}">${TIER[r.r]}</span>
            <time>${dateText(r.at)}</time>
          </div>
          ${r.t ? `<p>${esc(r.t)}</p>` : ''}
          ${r.img ? `<img src="${r.img}" alt="评价配图">` : ''}
        </div>`).join('')
      : '<div class="empty" style="padding:20px 0">还没有人评价，来当第一个。</div>';

    return `
      ${navDetailHTML(stall.short)}
      <div class="dish-hero">${mediaHTML(stall)}</div>
      <main style="padding-bottom:96px">
        <div class="page-head">
          <h1 data-testid="dish-name">${esc(dish.name)}</h1>
          <p class="sub">${esc(stall.name)} · 窗口 ${esc(stall.no)} · ¥${esc(dish.rawPrice)}</p>
          <div class="score-line">
            ${s.n >= 2
              ? `<span class="big">${one(s.bayes)}</span><span class="of">/ 4</span><span class="pill-score t${s.tier} tier">${TIER[s.tier]}</span>`
              : `<span class="big" style="color:var(--label-3)">—</span><span class="of">评价不足，快来打分</span>`}
            <span class="n">${s.n} 人评过</span>
          </div>
          ${dist}
          ${!isCand ? '<p class="dist-empty" style="font-size:12px">未打标，暂不进推荐池，但可以评价。</p>' : ''}
        </div>
        ${myBanner}
        <h2 class="group-label">评价（${reviews.length}）</h2>
        <div class="list review-list" style="padding:0 16px">${reviewHTML}</div>
      </main>
      <div class="sticky-cta">
        <button class="btn primary" data-act="rate" data-testid="btn-rate">${mine ? '更新评分' : '打分'}</button>
      </div>`;
  }

  /* ---------- 页面：排行榜 ---------- */
  function rankHTML() {
    const all = candidateList().map((c) => ({ c, s: scoreOf(c.key) }));
    const shown = all.filter((x) => x.s.n >= 2).sort((a, b) => b.s.bayes - a.s.bayes);
    const low = all.filter((x) => x.s.n < 2).sort((a, b) => b.s.n - a.s.n).slice(0, 6);
    const d = nowDate();

    const rows = shown.map((x, i) => `
      <li>
        <button class="row rank-row" data-go="#/dish/${encodeURIComponent(x.c.key)}">
          <span class="rank-num">${i + 1}</span>
          <span class="row-main">
            <span class="title">${esc(x.c.n)}</span>
            <span class="sub">${esc(stallLabel(stallsById.get(x.c.s), x.c.n))} · ${x.s.n} 人评过 · ¥${esc(dishByKey.get(x.c.key)?.rawPrice ?? '')}</span>
            ${rankBarHTML(x.c.key, x.s.n)}
          </span>
          <span class="right">${scorePill(x.s)}</span>
          <svg class="chevron" viewBox="0 0 7 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 1l5 5-5 5"/></svg>
        </button>
      </li>`).join('');

    const lowRows = low.map((x) => `
      <li>
        <button class="row muted-row" data-go="#/dish/${encodeURIComponent(x.c.key)}">
          <span class="rank-num">—</span>
          <span class="row-main">
            <span class="title">${esc(x.c.n)}</span>
            <span class="sub">${esc(stallLabel(stallsById.get(x.c.s), x.c.n))} · ${x.s.n} 人评过</span>
          </span>
          <span class="right"><span class="pill-score pill-muted">评价不足</span></span>
        </button>
      </li>`).join('');

    return `
      ${navDetailHTML('菜品榜')}
      <p class="page-sub">按菜品排 · ${mealSlot(d)} · 只有 ≥2 条评价才上榜</p>
      <h2 class="group-label">上榜 ${shown.length} 道</h2>
      <ul class="list">${rows || '<li class="empty">还没有够 2 条评价的菜，先去打几个分。</li>'}</ul>
      ${low.length ? `<h2 class="group-label">评价不足，快来打分</h2><ul class="list">${lowRows}</ul>` : ''}`;
  }

  function rankBarHTML(key, n) {
    const arr = ratingsOf(key);
    const counts = [1, 2, 3, 4].map((r) => arr.filter((x) => x.r === r).length);
    return `<span class="rank-bar" aria-hidden="true">${counts.map((c, i) => `<span class="t${i + 1}" style="width:${(c / Math.max(1, n)) * 100}%"></span>`).join('')}</span>`;
  }

  /* ---------- 页面：我的地图 ---------- */
  function mineRowHTML(key, mine) {
    const dish = dishByKey.get(key);
    const stall = stallsById.get(key.split('|')[0]);
    if (!dish) return '';
    return `
      <li>
        <button class="row has-thumb" data-go="#/dish/${encodeURIComponent(key)}">
          ${mediaHTML(stall, 'thumb')}
          <span class="row-main">
            <span class="title">${esc(dish.name)}</span>
            <span class="sub">${esc(stall.short)} · ${dateText(mine[key].at)}</span>
          </span>
          <span class="right"><span class="pill-score t${mine[key].r}">${TIER[mine[key].r]}</span></span>
          <svg class="chevron" viewBox="0 0 7 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 1l5 5-5 5"/></svg>
        </button>
      </li>`;
  }

  function mineListHTML(mine, keys) {
    if (mineSort === 'region') {
      const groups = REGIONS
        .map((r) => ({ ...r, keys: keys.filter((k) => r.ids.includes(k.split('|')[0])) }))
        .filter((g) => g.keys.length);
      const known = new Set(REGIONS.flatMap((r) => r.ids));
      const rest = keys.filter((k) => !known.has(k.split('|')[0]));
      if (rest.length) groups.push({ id: 'other', name: '其他', keys: rest });
      return groups.map((g) => `
        <h2 class="group-label">${esc(g.name)}<span class="count">${g.keys.length} 道</span></h2>
        <ul class="list">${g.keys.map((k) => mineRowHTML(k, mine)).join('')}</ul>`).join('');
    }
    return `<h2 class="group-label">按时间</h2>
      <ul class="list">${keys.map((k) => mineRowHTML(k, mine)).join('')}</ul>`;
  }

  function mineMapHTML(mine, keys) {
    const rated = new Set(keys.map((k) => k.split('|')[0]));
    const sel = mineSel && rated.has(mineSel) ? mineSel : null;
    const selStall = sel ? stallsById.get(sel) : null;
    const rows = keys.filter((k) => !sel || k.split('|')[0] === sel);
    return `
      <div class="mine-map">
        <svg viewBox="0 0 1000 680" preserveAspectRatio="xMidYMid meet" role="img" aria-label="我的地图标注">
          ${floorplanSVG({ only: rated, mine, sel })}
        </svg>
      </div>
      <p class="page-sub">点亮的是你评过的档口 · 点档口看对应菜品</p>
      ${selStall ? `<h2 class="group-label">${esc(selStall.short)}<span class="count">${rows.length} 道</span></h2>` : ''}
      <ul class="list">${rows.map((k) => mineRowHTML(k, mine)).join('')}</ul>`;
  }

  function mineHTML() {
    const mine = userRatings();
    const keys = Object.keys(mine).sort((a, b) => String(mine[b].at).localeCompare(String(mine[a].at)));
    const stalls = new Set(keys.map((k) => k.split('|')[0]));
    const seg = (act, value, options) => `
      <div class="segmented" role="tablist" aria-label="${act === 'mine-sort' ? '排序方式' : '查看方式'}">
        ${options.map(([v, label]) => `<button class="seg-btn" data-act="${act}" data-${act === 'mine-sort' ? 'sort' : 'view'}="${v}" aria-pressed="${value === v}">${label}</button>`).join('')}
      </div>`;
    return `
      <header class="nav-large">
        <div class="nav-large-row">
          <div>
            <h1>我的地图</h1>
            <p class="sub" data-testid="mine-count">评过 ${keys.length} 道 · 覆盖 ${stalls.size} 个档口</p>
          </div>
          ${seg('mine-view', mineView, [['list', '列表'], ['map', '地图']])}
        </div>
      </header>
      <main>
        ${keys.length
          ? (mineView === 'map'
            ? mineMapHTML(mine, keys)
            : `<div class="mine-toolbar">${seg('mine-sort', mineSort, [['time', '按时间'], ['region', '按地区']])}</div>${mineListHTML(mine, keys)}`)
          : `<div class="empty">你还没评过菜。打分之后，菜会自动进这里。</div>`}
        <h2 class="group-label">设置</h2>
        <ul class="list">
          <li><button class="row" data-go="#/profile">
            <span class="row-main"><span class="title">口味设置</span><span class="sub">${esc(profileSummary())}</span></span>
            <svg class="chevron" viewBox="0 0 7 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 1l5 5-5 5"/></svg>
          </button></li>
        </ul>
      </main>
      ${tabbarHTML('mine')}`;
  }

  function profileSummary() {
    const p = profile() || DEFAULT_PROFILE;
    const parts = [p.spicy, p.staple === '不限' ? '' : p.staple, p.budget === '不限' ? '' : `预算 ${p.budget}`].filter(Boolean);
    return parts.join(' · ');
  }

  /* ---------- 页面：地图 ---------- */
  function mapHTML() {
    const d = nowDate();
    const openCount = D.stalls.filter((s) => isOpen(s, d)).length;
    return `
      <header class="nav-large map-head">
        <div class="nav-large-row">
          <div>
            <h1>地图</h1>
            <p class="sub">东区食堂一楼 · ${openCount} 家营业中</p>
          </div>
        </div>
      </header>
      <div class="map-page">
        <div class="map-stage">
          <svg viewBox="0 0 1000 680" preserveAspectRatio="xMidYMid meet" role="img" aria-label="东区食堂一楼平面图">
            <g id="zoomG">${floorplanSVG()}</g>
          </svg>
          <div class="map-status">
            <span class="pill-open glass"><i></i>${openCount} 家营业中</span>
            <span class="map-hint glass">点位颜色 = 加权分</span>
          </div>
          <div class="map-controls">
            <button data-act="zoom" data-dir="1" aria-label="放大">+</button>
            <button data-act="zoom" data-dir="-1" aria-label="缩小">−</button>
          </div>
          <div class="map-tip" id="mapTip" hidden></div>
        </div>
        <section class="map-sheet" id="mapSheet">
          <div class="map-legend">
            <span>评分色阶</span>
            <i style="background:#c9d4dd"></i><i style="background:#9db0c0"></i><i style="background:#3f7fae"></i><i style="background:#025394"></i>
            <span>由低到高 · 点卡片高亮</span>
          </div>
          <div class="map-cards">${mapCardsHTML()}</div>
          <div class="map-list">${mapListHTML()}</div>
        </section>
      </div>
      ${tabbarHTML('map')}`;
  }

  function mapListHTML() {
    const d = nowDate();
    const rows = D.stalls.map((s) => {
      const best = bestScoreOfStall(s.id);
      const open = isOpen(s, d);
      return `
        <li><button class="row" data-go="#/stall/${s.id}">
          <span class="row-main"><span class="title">${esc(s.short)}</span><span class="sub">${s.no} 号窗口 · ${esc(s.tag)} · ${open ? '营业中' : '已打烊'}</span></span>
          <span class="right">${best ? scorePill(best) : '<span class="pill-score pill-muted">评价不足</span>'}</span>
          <svg class="chevron" viewBox="0 0 7 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M1 1l5 5-5 5"/></svg>
        </button></li>`;
    }).join('');
    return `<h2 class="group-label">全部档口（${D.stalls.length}）</h2><ul class="list">${rows}</ul>`;
  }

  function floorplanSVG(opts = null) {
    const P = D.plan;
    const only = opts && opts.only;
    const mine = opts && opts.mine;
    const sel = opts && opts.sel;
    const topIds = ['s4', 's5', 's6', 's7', 's8', 's9', 's10', 's11', 's12', 's13', 's14', 's15', 's16'];
    const blocks = [
      ['zl', P.blocks.zl], ['wzf', P.blocks.wzf], ['kudi', P.blocks.kudi], ['cake', P.blocks.cake],
      ['s19', P.blocks.s19], ['s18', P.blocks.s18], ['tea', P.blocks.tea],
    ];
    const dots = [];
    const pushDot = (id, x, y, no) => {
      if (only) {
        if (only.has(id)) {
          const ks = Object.keys(mine).filter((k) => k.split('|')[0] === id);
          const avg = ks.reduce((a, k) => a + mine[k].r, 0) / Math.max(1, ks.length);
          const tier = Math.max(1, Math.min(4, Math.round(avg)));
          const stall = stallsById.get(id);
          dots.push(`
            <g class="map-dot my-dot${sel === id ? ' active' : ''}" data-mine-dot="${id}">
              <circle cx="${x}" cy="${y}" r="42" fill="transparent"></circle>
              <circle cx="${x}" cy="${y}" r="24" fill="var(--t${tier}-fg)" stroke="#fff" stroke-width="4"></circle>
              <text x="${x}" y="${y + 9}" text-anchor="middle" font-size="26" font-weight="700" fill="#fff">${ks.length}</text>
              <text x="${x}" y="${y + 54}" text-anchor="middle" font-size="22" fill="var(--map-label)">${esc(stall.short || '')}</text>
            </g>`);
        } else {
          dots.push(`<circle cx="${x}" cy="${y}" r="9" fill="#dfe4df"/>`);
        }
        return;
      }
      dots.push(dotSVG(id, x, y, no));
    };
    topIds.forEach((id, i) => {
      const s = stallsById.get(id);
      if (!s) return;
      const x = P.top.x + (i + 0.5) * (P.top.w / P.top.slots);
      const y = P.top.y + P.top.h * 0.62;
      pushDot(id, x, y, s.no);
    });
    blocks.forEach(([id, b]) => {
      const s = stallsById.get(id);
      if (!s || !b) return;
      pushDot(id, b.x + b.w / 2, b.y + b.h / 2, s.no);
    });
    const tables = (P.tables || []).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="28" fill="var(--map-table)" stroke="#d5dfd6"/>`).join('');
    return `
      <rect x="${P.hall.x}" y="${P.hall.y}" width="${P.hall.w}" height="${P.hall.h}" rx="14" fill="none" stroke="var(--map-wall)" stroke-width="3"/>
      <rect x="${P.top.x}" y="${P.top.y}" width="${P.top.w}" height="${P.top.h}" rx="6" fill="var(--map-counter)" stroke="var(--map-counter-line)"/>
      <rect x="${P.tlRecycle.x}" y="${P.tlRecycle.y}" width="${P.tlRecycle.w}" height="${P.tlRecycle.h}" rx="6" fill="none" stroke="var(--map-wall)" stroke-dasharray="5 4"/>
      <text x="${P.tlRecycle.x + 8}" y="${P.tlRecycle.y + 20}" font-size="26" fill="var(--map-label)">餐具回收</text>
      <rect x="${P.rRecycle.x}" y="${P.rRecycle.y}" width="${P.rRecycle.w}" height="${P.rRecycle.h}" rx="6" fill="none" stroke="var(--map-wall)" stroke-dasharray="5 4"/>
      <text x="${P.rRecycle.x + 10}" y="${P.rRecycle.y + 16}" font-size="26" fill="var(--map-label)" writing-mode="tb">回收</text>
      ${Object.entries(P.blocks).filter(([id]) => !['staff'].includes(id)).map(([id, b]) => `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="7" fill="var(--map-counter)" stroke="var(--map-counter-line)"/>`).join('')}
      <rect x="${P.blocks.staff.x}" y="${P.blocks.staff.y}" width="${P.blocks.staff.w}" height="${P.blocks.staff.h}" rx="4" fill="none" stroke="var(--map-wall)" stroke-dasharray="5 4"/>
      <text x="${P.blocks.staff.x + 12}" y="${P.blocks.staff.y + 19}" font-size="24" fill="var(--map-label)">教职工就餐区</text>
      <line x1="${P.leftDoor.y1 ? 18 : 18}" y1="${P.leftDoor.y1}" x2="18" y2="${P.leftDoor.y2}" stroke="var(--map-door)" stroke-width="6" stroke-linecap="round"/>
      <line x1="982" y1="${P.rightDoor.y1}" x2="982" y2="${P.rightDoor.y2}" stroke="var(--map-door)" stroke-width="6" stroke-linecap="round"/>
      <line x1="${P.mainDoor.x1}" y1="668" x2="${P.mainDoor.x2}" y2="668" stroke="var(--map-door)" stroke-width="8" stroke-linecap="round"/>
      <text x="26" y="${P.leftDoor.y2 + 18}" font-size="26" fill="var(--map-label)">左门</text>
      <text x="952" y="${P.rightDoor.y2 + 18}" font-size="26" fill="var(--map-label)">右门</text>
      <text x="470" y="656" font-size="26" fill="var(--map-label)">大门 · 主入口</text>
      <text x="${P.top.x + 12}" y="${P.top.y - 8}" font-size="26" fill="var(--map-label)">北侧窗口</text>
      ${tables}
      <text x="470" y="300" font-size="28" fill="var(--map-label)">就餐区</text>
      ${dots.join('')}`;
  }

  function dotSVG(id, x, y, no) {
    const s = bestScoreOfStall(id);
    const color = stallColor(s);
    return `
      <g class="map-dot" data-dot="${id}">
        <circle cx="${x}" cy="${y}" r="36" fill="transparent"></circle>
        <circle cx="${x}" cy="${y}" r="20" fill="${color}" stroke="#fff" stroke-width="3"></circle>
        <text x="${x}" y="${y - 40}" text-anchor="middle" font-size="${String(no).length > 3 ? 22 : 28}" fill="var(--map-label)">${esc(no)}</text>
      </g>`;
  }
  function bestScoreOfStall(id) {
    let best = null;
    candidateList().filter((c) => c.s === id).forEach((c) => {
      const s = scoreOf(c.key);
      if (s.n >= 2 && (!best || s.bayes > best.bayes)) best = s;
    });
    return best;
  }
  function stallColor(s) {
    if (!s) return '#c9d4dd';
    if (s.bayes >= 3.0) return '#025394';
    if (s.bayes >= 2.7) return '#3f7fae';
    if (s.bayes >= 2.4) return '#9db0c0';
    return '#c9d4dd';
  }
  function mapCardsHTML() {
    return D.stalls.map((s) => {
      const best = bestScoreOfStall(s.id);
      const open = isOpen(s);
      return `
        <button class="stall-card" data-highlight="${s.id}">
          ${mediaHTML(s, 'thumb')}
          <span style="min-width:0;flex:1">
            <b>${esc(s.short)}</b>
            <small>${open ? '营业中' : '已打烊'}${best ? ` · ${one(best.bayes)} / 4` : ' · 评价不足'}</small>
          </span>
        </button>`;
    }).join('');
  }

  /* ---------- 页面：我的 / 设置 / 引导 ---------- */
  function profileHTML(isOnboard = false) {
    const p = getDraft();
    const d = nowDate();
    const group = (label, opts, value, field, required, multi = false) => `
      <h2 class="group-label">${label}${required ? '<span class="req">必填</span>' : ''}</h2>
      <div class="chips" data-field="${field}">
        ${opts.map((o) => {
          const on = multi ? value.includes(o) : value === o;
          return `<button class="chip" data-pick="${field}" data-value="${esc(o)}" aria-pressed="${on}">${o}</button>`;
        }).join('')}
      </div>`;
    return `
      ${isOnboard ? '' : navDetailHTML('口味设置', '#/mine')}
      <header class="nav-large" style="padding-top:${isOnboard ? 20 : 6}px">
        <h1 style="font-size:${isOnboard ? 30 : 26}px">${isOnboard ? '先认识一下' : '口味设置'}</h1>
        <p class="sub">${isOnboard ? '三个必填项，填完推荐立刻按你的口味来。' : '改完保存，推荐立刻重算。'}</p>
      </header>
      <div class="${isOnboard ? 'onboard' : ''}">
        <main>
          ${group('辣度承受', SPICIES, p.spicy, 'spicy', true)}
          ${group('主食偏好', STAPLES, p.staple, 'staple', true)}
          ${group('单餐预算', BUDGETS, p.budget, 'budget', true)}
          ${group('忌口（可多选）', AVOIDS, p.avoid, 'avoid', false, true)}
          ${group('汤 / 干', SD, p.sd, 'sd', false)}
          ${group('荤 / 素', MV, p.mv, 'mv', false)}
          <h2 class="group-label">演示时段</h2>
          <div class="chips">
            ${[['跟随系统', ''], ['早餐 07:30', '07:30'], ['午餐 12:10', '12:10'], ['晚餐 18:00', '18:00'], ['夜宵 22:40', '22:40']]
              .map(([label, v]) => `<button class="chip" data-clock="${v}" aria-pressed="${(prefs().clock || '') === v}">${label}</button>`).join('')}
          </div>
          <p style="margin:10px 16px 0;font-size:11px;color:var(--label-2)">演示时段只影响"营业中"与推荐池，方便非饭点试用；正式版跟随系统时间。</p>
        </main>
      </div>
      <div class="${isOnboard ? 'cta' : ''}" style="${isOnboard ? '' : 'padding:18px 16px 8px'}">
        <button class="btn primary" data-act="save-profile" data-testid="btn-start">${isOnboard ? '开始' : '保存'}</button>
        ${isOnboard ? '<button class="btn ghost" data-act="default-profile">先用默认设置看看</button>' : ''}
      </div>`;
  }

  let draft = null;
  function getDraft() {
    if (!draft) draft = { ...(profile() || DEFAULT_PROFILE) };
    return draft;
  }

  function emptyPage(msg) {
    return `${navDetailHTML('')}<div class="empty">${esc(msg)}</div>`;
  }

  /* ---------- 公共片段 ---------- */
  function navDetailHTML(title, back = '#/home') {
    return `
      <header class="nav-detail">
        <button class="nav-btn" data-go="${back}" aria-label="返回">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>
        </button>
        <h1>${esc(title)}</h1>
        <span></span>
      </header>`;
  }
  function tabbarHTML(active) {
    const item = (id, href, label, icon) => `
      <button class="tab" data-go="${href}" ${active === id ? 'aria-current="page"' : ''}>
        ${icon}<span>${label}</span>
      </button>`;
    return `
      <nav class="tabbar" aria-label="主导航">
        ${item('home', '#/home', '吃什么', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 12h16M6 12v7m12-7v7"/><path d="M7 12c0-2.2 1.5-3.4 3-2.5l2 1.2 2-1.2c1.5-.9 3 .3 3 2.5"/></svg>')}
        ${item('map', '#/map', '地图', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M12 21s-7-5.4-7-11a7 7 0 1 1 14 0c0 5.6-7 11-7 11z"/><circle cx="12" cy="10" r="2.4"/></svg>')}
        ${item('mine', '#/mine', '我的', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="8" r="3.4"/><path d="M5 20c1.4-3.4 4-5 7-5s5.6 1.6 7 5"/></svg>')}
        <span class="home-indicator"></span>
      </nav>`;
  }

  /* ---------- 打分 sheet ---------- */
  let sheetState = null;
  function openSheet(key) {
    const dish = dishByKey.get(key);
    if (!dish) return;
    const mine = userRatings()[key];
    const stall = stallsById.get(dish.stallId);
    sheetState = { key, tier: mine ? mine.r : 0, text: mine ? mine.t || '' : '', img: mine ? mine.img || '' : '' };
    SHEET.innerHTML = `
      <div class="mask" data-close></div>
      <section class="sheet" role="dialog" aria-modal="true" aria-label="给这道菜打分">
        <div class="handle"></div>
        <h2>${esc(dish.name)}</h2>
        <p class="sheet-sub">${esc(stall.short)} · 四档单选${mine ? ' · 可改分' : ''}</p>
        <div class="tier-grid">
          ${[1, 2, 3, 4].map((r) => `<button class="tier-opt t${r}" data-tier="${r}" aria-pressed="${sheetState.tier === r}">${TIER[r]}</button>`).join('')}
        </div>
        <label class="field-label" for="rate-text">一句话（可选，最多 60 字）</label>
        <textarea id="rate-text" maxlength="60" placeholder="比如：皮薄，现包现蒸。">${esc(sheetState.text)}</textarea>
        <span class="counter" data-counter>${sheetState.text.length} / 60</span>
        <div class="img-row">
          ${sheetState.img ? `<span class="img-preview"><img src="${sheetState.img}" alt="预览"><button data-act="rm-img" aria-label="移除图片">✕</button></span>` : ''}
          <label class="img-add">加一张图（可选）
            <input type="file" accept="image/*" data-img-input hidden>
          </label>
        </div>
        <button class="btn primary" data-act="submit-rating" disabled>${mine ? '更新评分' : '提交评分'}</button>
        <button class="btn ghost" data-close>取消</button>
      </section>`;
    SHEET.querySelector('.mask').classList.add('open');
    requestAnimationFrame(() => SHEET.querySelector('.sheet').classList.add('open'));
    syncSheet();
  }
  function syncSheet() {
    if (!sheetState) return;
    const s = SHEET.querySelector('.sheet');
    if (!s) return;
    s.querySelectorAll('[data-tier]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.tier) === sheetState.tier)));
    s.querySelector('[data-counter]').textContent = `${sheetState.text.length} / 60`;
    s.querySelector('[data-act="submit-rating"]').disabled = !sheetState.tier;
  }
  function closeSheet() {
    const s = SHEET.querySelector('.sheet');
    if (!s) return;
    s.classList.remove('open');
    SHEET.querySelector('.mask')?.classList.remove('open');
    setTimeout(() => { SHEET.innerHTML = ''; sheetState = null; }, 260);
  }
  async function compressImage(file) {
    const url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    URL.revokeObjectURL(url);
    const maxEdge = 1280;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    let q = 0.72;
    let data = canvas.toDataURL('image/jpeg', q);
    while (data.length > 200 * 1024 && q > 0.4) {
      q -= 0.06;
      data = canvas.toDataURL('image/jpeg', q);
    }
    if (data.length > 200 * 1024) {
      const small = document.createElement('canvas');
      small.width = Math.round(canvas.width * 0.75);
      small.height = Math.round(canvas.height * 0.75);
      small.getContext('2d').drawImage(canvas, 0, 0, small.width, small.height);
      data = small.toDataURL('image/jpeg', 0.6);
    }
    if (data.length > 200 * 1024) throw new Error('too-large');
    return data;
  }

  /* ---------- 路由 ---------- */
  function parse() {
    const raw = location.hash.replace(/^#/, '') || '/home';
    const [path] = raw.split('?');
    const parts = path.split('/').filter(Boolean);
    return parts.map((x) => { try { return decodeURIComponent(x); } catch { return x; } });
  }

  function render() {
    const parts = parse();
    const page = parts[0] || 'home';
    let html = '';

    if (page !== 'profile' && page !== 'onboarding' && page !== 'rate') draft = null;

    if (page === 'onboarding') {
      if (profile()) { location.hash = '#/home'; return; }
      html = profileHTML(true);
    } else if (!profile()) {
      location.hash = '#/onboarding';
      return;
    } else if (page === 'stall') {
      const stall = stallsById.get(parts[1]);
      html = stall ? stallHTML(stall) : emptyPage('找不到这家档口');
    } else if (page === 'dish') {
      html = dishHTML(parts.slice(1).join('/'));
    } else if (page === 'rate') {
      html = dishHTML(parts.slice(1).join('/'));
    } else if (page === 'rank') {
      html = rankHTML();
    } else if (page === 'map') {
      html = mapHTML();
    } else if (page === 'mine') {
      html = mineHTML();
    } else if (page === 'profile') {
      html = profileHTML(false);
    } else {
      html = homeHTML();
    }

    const y = window.scrollY;
    APP.innerHTML = html;
    if (!page || page === 'home' || page === 'mine') window.scrollTo(0, y || 0);
    else window.scrollTo(0, 0);

    if (page === 'map') {
      mapState = { k: 1, tx: 0, ty: 0 };
      activeMapId = null;
      requestAnimationFrame(() => applyZoom());
    }
    if (page === 'rate') {
      const key = parts.slice(1).join('/');
      if (dishByKey.has(key)) requestAnimationFrame(() => openSheet(key));
    }
  }

  /* ---------- 事件 ---------- */
  document.addEventListener('click', (e) => {
    const go = e.target.closest('[data-go]');
    if (go) { location.hash = go.dataset.go; return; }

    const pick = e.target.closest('[data-pick]');
    if (pick) {
      const field = pick.dataset.pick; const value = pick.dataset.value;
      const d = getDraft();
      if (field === 'avoid') {
        d.avoid = d.avoid.includes(value) ? d.avoid.filter((x) => x !== value) : [...d.avoid, value];
      } else {
        d[field] = value;
      }
      render(); return;
    }
    const clock = e.target.closest('[data-clock]');
    if (clock) {
      draft = null;
      store.set(K.prefs, { ...prefs(), clock: clock.dataset.clock || null });
      recKey = null;
      render(); return;
    }
    const quickBtn = e.target.closest('[data-act="quick"]');
    if (quickBtn) {
      quick = quick === quickBtn.dataset.quick ? null : quickBtn.dataset.quick;
      recKey = null;
      render(); return;
    }
    const act = e.target.closest('[data-act]');
    if (act) {
      const a = act.dataset.act;
      if (a === 'shuffle') {
        if (shuffle()) render(); else toast('今天没有可换的菜了');
        return;
      }
      if (a === 'save-profile') {
        const d = getDraft();
        store.set(K.profile, d);
        draft = null; recKey = null;
        toast('已保存，推荐按新口味重算');
        if (location.hash.startsWith('#/onboarding')) location.hash = '#/home';
        else render();
        return;
      }
      if (a === 'default-profile') {
        store.set(K.profile, { ...DEFAULT_PROFILE });
        draft = null; recKey = null;
        location.hash = '#/home';
        return;
      }
      if (a === 'rate') {
        const key = parse()[0] === 'dish' ? parse().slice(1).join('/') : null;
        if (key) openSheet(key);
        return;
      }
      if (a === 'zoom') {
        const dir = Number(act.dataset.dir);
        zoomBy(dir);
        return;
      }
      if (a === 'mine-sort') {
        mineSort = act.dataset.sort;
        render(); return;
      }
      if (a === 'mine-view') {
        mineView = act.dataset.view;
        mineSel = null;
        render(); return;
      }
      if (a === 'submit-rating' && sheetState) {
        if (!sheetState.tier) return;
        const ratings = userRatings();
        const prev = ratings[sheetState.key];
        ratings[sheetState.key] = {
          r: sheetState.tier,
          t: sheetState.text.trim(),
          img: sheetState.img || '',
          at: new Date().toISOString(),
          prev: prev ? prev.r : null,
        };
        saveRatings(ratings);
        const key = sheetState.key;
        closeSheet();
        toast(prev ? '已更新，我的地图同步变了' : '已记录，已进我的地图');
        if (parse()[0] === 'rate') location.hash = `#/dish/${encodeURIComponent(key)}`;
        else render();
        return;
      }
      if (a === 'rm-img' && sheetState) {
        sheetState.img = '';
        const row = SHEET.querySelector('.img-row');
        row.querySelector('.img-preview')?.remove();
        return;
      }
    }

    const hl = e.target.closest('[data-highlight]');
    if (hl) { highlightStall(hl.dataset.highlight); return; }

    const mineDot = e.target.closest('[data-mine-dot]');
    if (mineDot) {
      const id = mineDot.dataset.mineDot;
      mineSel = mineSel === id ? null : id;
      render();
      return;
    }

    const dot = e.target.closest('[data-dot]');
    if (dot) {
      if (Date.now() - mapMovedAt < 300) return;
      const id = dot.dataset.dot;
      location.hash = `#/stall/${id}`;
      return;
    }

    if (e.target.closest('[data-close]')) { closeSheet(); return; }
  });

  /* 打分 sheet 内部 */
  SHEET.addEventListener('click', (e) => {
    const tier = e.target.closest('[data-tier]');
    if (tier && sheetState) { sheetState.tier = Number(tier.dataset.tier); syncSheet(); return; }
  });
  SHEET.addEventListener('input', (e) => {
    if (!sheetState) return;
    if (e.target.id === 'rate-text') {
      sheetState.text = e.target.value;
      const c = SHEET.querySelector('[data-counter]');
      if (c) c.textContent = `${sheetState.text.length} / 60`;
    }
  });
  SHEET.addEventListener('change', async (e) => {
    if (!sheetState || e.target.dataset.imgInput === undefined) return;
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const data = await compressImage(file);
      sheetState.img = data;
      const row = SHEET.querySelector('.img-row');
      row.querySelector('.img-preview')?.remove();
      const box = document.createElement('span');
      box.className = 'img-preview';
      box.innerHTML = `<img src="${data}" alt="预览"><button data-act="rm-img" aria-label="移除图片">✕</button>`;
      row.prepend(box);
    } catch {
      toast('图太大，换一张');
    }
    e.target.value = '';
  });

  /* 地图：平移 / 缩放 / 高亮 */
  let mapState = { k: 1, tx: 0, ty: 0 };
  let activeMapId = null;
  let mapMovedAt = 0;

  function applyZoom() {
    const g = document.getElementById('zoomG');
    if (!g) return;
    g.setAttribute('transform', `translate(${mapState.tx} ${mapState.ty}) scale(${mapState.k})`);
    if (activeMapId) positionTip(activeMapId);
  }
  function clampMap() {
    const k = mapState.k;
    if (k <= 1.001) { mapState.k = 1; mapState.tx = 0; mapState.ty = 0; return; }
    mapState.tx = Math.min(0, Math.max(1000 * (1 - k), mapState.tx));
    mapState.ty = Math.min(0, Math.max(680 * (1 - k), mapState.ty));
  }
  function svgPoint(svg, clientX, clientY) {
    const p = svg.createSVGPoint();
    p.x = clientX; p.y = clientY;
    return p.matrixTransform(svg.getScreenCTM().inverse());
  }
  function setZoom(k, pt) {
    const k2 = Math.max(1, Math.min(3, k));
    if (Math.abs(k2 - mapState.k) < 0.001) return;
    const ux = (pt.x - mapState.tx) / mapState.k;
    const uy = (pt.y - mapState.ty) / mapState.k;
    mapState.k = k2;
    mapState.tx = pt.x - k2 * ux;
    mapState.ty = pt.y - k2 * uy;
    clampMap();
    applyZoom();
  }
  function zoomBy(dir) {
    const svg = document.querySelector('.map-stage svg');
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    setZoom(mapState.k * (dir > 0 ? 1.35 : 1 / 1.35), svgPoint(svg, r.left + r.width / 2, r.top + r.height / 2));
  }
  function positionTip(id) {
    const tip = document.getElementById('mapTip');
    const g = id ? document.querySelector(`[data-dot="${id}"]`) : null;
    const stage = document.querySelector('.map-stage');
    if (!tip || !g || !stage) return;
    const c = g.querySelectorAll('circle')[1];
    if (!c) return;
    const r = c.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    tip.style.left = `${r.left - sr.left + r.width / 2}px`;
    tip.style.top = `${r.top - sr.top + r.height / 2}px`;
    tip.hidden = false;
  }
  function highlightStall(id) {
    activeMapId = id || null;
    const tip = document.getElementById('mapTip');
    document.querySelectorAll('.map-dot.active').forEach((n) => n.classList.remove('active'));
    document.querySelectorAll('.stall-card.active').forEach((n) => n.classList.remove('active'));
    const g = id ? document.querySelector(`[data-dot="${id}"]`) : null;
    if (g) g.classList.add('active');
    if (id) document.querySelector(`[data-highlight="${id}"]`)?.classList.add('active');
    const stall = id ? stallsById.get(id) : null;
    if (!tip) return;
    if (!g || !stall) { tip.hidden = true; return; }
    tip.textContent = `${stall.short} · ${stall.no} 号窗口`;
    positionTip(id);
  }

  const mapPointers = new Map();
  let mapGesture = null;
  document.addEventListener('pointerdown', (e) => {
    const svg = e.target.closest && e.target.closest('.map-stage svg');
    if (!svg) return;
    mapPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try { svg.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    if (mapPointers.size === 1) {
      mapGesture = { type: 'pan', svg, sx: e.clientX, sy: e.clientY, tx: mapState.tx, ty: mapState.ty };
    } else if (mapPointers.size === 2) {
      const [a, b] = [...mapPointers.values()];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const pt = svgPoint(svg, mid.x, mid.y);
      mapGesture = {
        type: 'pinch', svg,
        d: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)),
        k: mapState.k,
        ux: (pt.x - mapState.tx) / mapState.k,
        uy: (pt.y - mapState.ty) / mapState.k,
      };
    }
  });
  document.addEventListener('pointermove', (e) => {
    if (!mapPointers.has(e.pointerId)) return;
    mapPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const g = mapGesture;
    if (!g) return;
    if (g.type === 'pan' && mapPointers.size === 1) {
      const dx = e.clientX - g.sx; const dy = e.clientY - g.sy;
      if (Math.abs(dx) + Math.abs(dy) > 6) mapMovedAt = Date.now();
      const a = svgPoint(g.svg, g.sx, g.sy);
      const b = svgPoint(g.svg, e.clientX, e.clientY);
      mapState.tx = g.tx + (b.x - a.x);
      mapState.ty = g.ty + (b.y - a.y);
      clampMap();
      applyZoom();
    } else if (g.type === 'pinch' && mapPointers.size >= 2) {
      const [p1, p2] = [...mapPointers.values()];
      const d = Math.hypot(p1.x - p2.x, p1.y - p2.y);
      const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
      const pt = svgPoint(g.svg, mid.x, mid.y);
      const k2 = Math.max(1, Math.min(3, g.k * d / g.d));
      mapState.k = k2;
      mapState.tx = pt.x - k2 * g.ux;
      mapState.ty = pt.y - k2 * g.uy;
      clampMap();
      mapMovedAt = Date.now();
      applyZoom();
    }
  });
  const endMapPointer = (e) => {
    if (!mapPointers.has(e.pointerId)) return;
    mapPointers.delete(e.pointerId);
    if (mapPointers.size === 0) { mapGesture = null; return; }
    if (mapGesture && mapGesture.type === 'pinch' && mapPointers.size === 1) {
      const [p] = [...mapPointers.values()];
      mapGesture = { type: 'pan', svg: mapGesture.svg, sx: p.x, sy: p.y, tx: mapState.tx, ty: mapState.ty };
    }
  };
  document.addEventListener('pointerup', endMapPointer);
  document.addEventListener('pointercancel', endMapPointer);
  document.addEventListener('wheel', (e) => {
    const svg = e.target.closest && e.target.closest('.map-stage svg');
    if (!svg) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.15 : 1 / 1.15;
    setZoom(mapState.k * factor, svgPoint(svg, e.clientX, e.clientY));
  }, { passive: false });

  /* ---------- toast ---------- */
  let toastTimer = null;
  function toast(msg) {
    TOAST.textContent = msg;
    TOAST.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => TOAST.classList.remove('show'), 1900);
  }

  /* ---------- 启动 ---------- */
  const qp = new URLSearchParams(location.search);
  if (qp.get('demo') === '1') {
    if (!profile()) store.set(K.profile, { ...DEFAULT_PROFILE });
    if (!prefs().clock) store.set(K.prefs, { ...prefs(), clock: qp.get('clock') || '12:10' });
    if (qp.get('rated') === '1' && !Object.keys(userRatings()).length) {
      const now = Date.now();
      const iso = (ms) => new Date(ms).toISOString();
      store.set(K.ratings, {
        's11|热干面': { r: 4, t: '芝麻酱给得足，拌开很香。', at: iso(now - 2 * 3600e3), mine: true },
        'wzf|子夫鸡柳（份）': { r: 3, t: '外酥，撒料偏咸。', at: iso(now - 86400e3), mine: true },
        's19|手工牛肉拉面': { r: 4, t: '汤头清，牛肉给得多。', at: iso(now - 2 * 86400e3), mine: true },
      });
    }
  }
  window.addEventListener('hashchange', render);
  render();
  window.__foodmap = { route: () => location.hash, scoreOf, userRatings, candidates: () => [...candByKey.values()] };
})();

