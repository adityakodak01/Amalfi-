// Connects the Cortona app (index.html) to its Base44 backend.
// The app looks for window.APOLLO_AI and window.APOLLO_FEEDBACK; when they exist,
// AI features run through the apolloAI function and feedback goes to BetaFeedback.
import { createClient, getAccessToken } from '@base44/sdk';

const appId = import.meta.env.VITE_BASE44_APP_ID;

function shrink(file, max = 1600) {
  return new Promise((resolve, reject) => {
    if (typeof file === 'string') { resolve(file); return; }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * s);
      c.height = Math.round(img.height * s);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('image')); };
    img.src = url;
  });
}

function unwrap(res) {
  const d = res && res.data !== undefined ? res.data : res;
  if (d && d.error) {
    const e = new Error(d.error);
    e.code = d.code || 'failed';
    throw e;
  }
  return d;
}

if (appId) {
  const base44 = createClient({
    appId,
    token: getAccessToken(),
    functionsVersion: import.meta.env.VITE_BASE44_FUNCTIONS_VERSION,
    serverUrl: '',
    appBaseUrl: import.meta.env.VITE_BASE44_APP_BASE_URL,
  });

  // ---- usage events: batched, sent every 15 s and when the app is hidden
  let queue = [];
  let tid = '';
  let timer = null;
  const flush = () => {
    clearTimeout(timer); timer = null;
    if (!queue.length || !tid) return;
    const events = queue.splice(0, 50);
    base44.functions.invoke('trackEvents', { tid, events }).catch(() => {});
  };
  window.APOLLO_TRACK = (id, e, p, s) => {
    tid = id;
    queue.push({ e, p, s, t: Date.now() });
    if (queue.length >= 40) flush();
    else if (!timer) timer = setTimeout(flush, 15000);
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });

  const track = (e, p) => { if (tid) window.APOLLO_TRACK(tid, e, p, ''); };

  // ---- AI
  window.APOLLO_AI = {
    async limits() { return { images: true }; },
    async json(prompt, opts = {}) {
      const t0 = Date.now();
      const images = await Promise.all((opts.images || []).slice(0, 2).map((f) => shrink(f)));
      let res;
      try {
        res = await base44.functions.invoke('apolloAI', { prompt, images });
        const out = unwrap(res).result;
        track('ai', { ok: true, images: images.length, ms: Date.now() - t0 });
        return out;
      } catch (err) {
        track('ai', { ok: false, images: images.length, code: (err && err.code) || 'failed' });
        if (err && err.code) throw err;
        const e = new Error('AI request failed');
        e.code = err && err.status === 429 ? 'rate_limited' : 'failed';
        throw e;
      }
    },
  };

  // ---- feedback
  window.APOLLO_FEEDBACK = async (report) => unwrap(await base44.functions.invoke('submitFeedback', report));

  // ---- barcode lookup (Open Food Facts, server side)
  window.APOLLO_FOOD = {
    async lookup(code) {
      const r = unwrap(await base44.functions.invoke('foodLookup', { code }));
      return r && r.found ? r : null;
    },
  };

  // ---- cloud backup
  window.APOLLO_SYNC = {
    async save(id, data) { return unwrap(await base44.functions.invoke('cloudBackup', { action: 'save', tid: id, data })); },
    async load(id) { return unwrap(await base44.functions.invoke('cloudBackup', { action: 'load', tid: id })).data; },
    async del(id) { return unwrap(await base44.functions.invoke('cloudBackup', { action: 'delete', tid: id })); },
  };

  window.APOLLO_BACKEND = 'base44';
  if (typeof window.APOLLO_READY === 'function') window.APOLLO_READY();
}
