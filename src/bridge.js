// Connects the Apollo app (index.html) to its Base44 backend.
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

  window.APOLLO_AI = {
    async limits() { return { images: true }; },
    async json(prompt, opts = {}) {
      const images = await Promise.all((opts.images || []).slice(0, 2).map((f) => shrink(f)));
      let res;
      try {
        res = await base44.functions.invoke('apolloAI', { prompt, images });
      } catch (err) {
        const e = new Error('AI request failed');
        e.code = err && err.status === 429 ? 'rate_limited' : 'failed';
        throw e;
      }
      return unwrap(res).result;
    },
  };

  window.APOLLO_FEEDBACK = async (report) => unwrap(await base44.functions.invoke('submitFeedback', report));
  window.APOLLO_BACKEND = 'base44';
}
