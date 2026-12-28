/* 吃什么 · 共享评价 + 匿名反馈（CloudBase JS SDK v3 / PG）
   评价：匿名读取 visible 评价 + 通过 submit_review RPC 提交/修改本设备评价。
   反馈：只写不读，通过 submit_feedback RPC 追加一行；没有公开的 select 权限。
   失败/未配置时静默降级，页面继续使用本机 localStorage。 */
(function () {
  'use strict';
  const cfg = window.__FOODMAP_CLOUD || null;
  const DEVICE_KEY = 'chiShenme.v3.device';

  function getDeviceId() {
    try {
      let id = localStorage.getItem(DEVICE_KEY);
      if (!id || id.length < 8) {
        const bytes = new Uint8Array(12);
        (window.crypto || window.msCrypto).getRandomValues(bytes);
        id = 'd-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
        localStorage.setItem(DEVICE_KEY, id);
      }
      return id;
    } catch (e) {
      // localStorage 不可用（file:///无痕）时退化为内存 ID
      if (!getDeviceId._mem) {
        const bytes = new Uint8Array(12);
        (window.crypto || window.msCrypto).getRandomValues(bytes);
        getDeviceId._mem = 'd-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      }
      return getDeviceId._mem;
    }
  }

  function normalize(row) {
    if (!row) return null;
    const mineFlag = row.mine === true || row.mine === 'true' || row.mine === 1 || row.mine === 't';
    return {
      id: row.id,
      dishKey: row.dish_key,
      area: row.area,
      rating: Number(row.rating),
      body: row.body || '',
      nickname: row.nickname || '',
      /* list_reviews() 不返回 device_id，只回 mine；submit_review() 的返回行用本地 id 比对一次。 */
      mine: mineFlag || (row.device_id !== undefined && row.device_id === getDeviceId()),
      status: row.status,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  let app = null;
  let db = null;
  let initPromise = null;

  function init() {
    if (initPromise) return initPromise;
    initPromise = new Promise((resolve) => {
      if (!cfg || !cfg.env || !cfg.accessKey) return resolve({ ready: false, reason: 'no-config' });
      if (!window.cloudbase || typeof window.cloudbase.init !== 'function') return resolve({ ready: false, reason: 'no-sdk' });
      // 免费体验版不能把第三方 Web 域名加进跨域白名单，所以只在 CloudBase 默认域名（或 ?cloud=1）上启用共享评价；
      // 其它来源（本地 5174 / GitHub Pages）静默回退到本机数据，避免控制台 CORS 报错。
      const hostOk = /(^|\.)tcloudbaseapp\.com$/i.test(location.hostname)
        || /(^|\.)tcloudbase\.com$/i.test(location.hostname)
        || /[?&]cloud=1(&|$)/.test(location.search);
      if (!hostOk) return resolve({ ready: false, reason: 'host-not-allowed' });
      try {
        app = window.cloudbase.init({ env: cfg.env, region: cfg.region || 'ap-shanghai', accessKey: cfg.accessKey });
        db = app.rdb();
        resolve({ ready: true });
      } catch (e) {
        resolve({ ready: false, reason: String(e && e.message || e) });
      }
    });
    return initPromise;
  }

  async function listAll() {
    if (!db) throw new Error('not-ready');
    const res = await db.rpc('list_reviews', { p_device_id: getDeviceId() });
    if (res && res.error) throw res.error;
    const data = res && (res.data || res.rows);
    const rows = Array.isArray(data) ? data : (data ? [data] : []);
    return rows.map(normalize).filter(Boolean);
  }

  async function submitReview({ dishKey, area, rating, body, nickname, deviceId }) {
    if (!db) return { ok: false, error: 'not-ready' };
    const res = await db.rpc('submit_review', {
      p_dish_key: dishKey,
      p_area: area,
      p_rating: Number(rating),
      p_body: body || '',
      p_nickname: nickname || '',
      p_device_id: deviceId || getDeviceId(),
    });
    if (res && res.error) return { ok: false, error: res.error };
    const data = normalize((res && (res.data || res)) || null);
    return { ok: true, data };
  }

  /* 反馈只写不读：kind = 'app'（App 内「写几句」）或 'page'（独立反馈页）。 */
  async function submitFeedback({ kind, content }) {
    if (!db) return { ok: false, error: 'not-ready' };
    const res = await db.rpc('submit_feedback', {
      p_kind: kind === 'page' ? 'page' : 'app',
      p_device_id: getDeviceId(),
      p_content: content || {},
    });
    if (res && res.error) return { ok: false, error: res.error };
    const data = res && res.data;
    const row = Array.isArray(data) ? data[0] : data;
    return { ok: true, data: row ? { id: row.id, createdAt: row.created_at } : null };
  }

  window.FoodMapShare = {
    getDeviceId,
    init,
    listAll,
    submitReview,
    submitFeedback,
    config: cfg ? { env: cfg.env, region: cfg.region || 'ap-shanghai' } : null,
  };
})();
