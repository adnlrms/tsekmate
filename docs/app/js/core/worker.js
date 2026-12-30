import { buildLayout } from './layout.js';
import { scan, flatten } from './omr.js';
const tests = new Map(); let last = [], cv = null;
const layout = (code) => { const t = tests.get(code); if (!t) return null; t.L ||= buildLayout(t.spec); return t; };
function grey(d, n) { const g = new Uint8Array(n); for (let i = 0, p = 0; i < n; i++, p += 4) g[i] = (d[p] * 77 + d[p + 1] * 150 + d[p + 2] * 29) >> 8; return g; }
/* A small, blurred copy of the name line, to tell two papers apart in the live view. */
function nameOf({ v, L }) { const n = L.nameAt, W = 44, H = 7, o = new Float32Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { let s = 0; for (const [a, b] of [[0, 0], [.7, 0], [-.7, 0], [0, .5], [0, -.5]]) s += v.sample(n.x + (i + 0.5) * n.max / W + a, n.y - 6.2 + j * 0.95 + b); o[j * W + i] = s / 5; }
  const m = o.reduce((a, b) => a + b) / o.length, sd = Math.sqrt(o.reduce((a, b) => a + (b - m) ** 2, 0) / o.length); return { ink: sd > 5.5, v: o.map(x => (x - m) / (sd || 1)) }; }
self.onmessage = async ({ data: m }) => {
  try {
    if (m.type === 'tests') { tests.clear(); for (const t of m.list) tests.set(t.code, { spec: t.spec }); return; }
    if (m.type === 'picture') {
      const s = last[m.i]; if (!s) return self.postMessage({ id: m.id, pic: null });
      const f = flatten(s.v, s.L, m.ppm || 4); return self.postMessage({ id: m.id, pic: { w: f.w, h: f.h, data: f.data.buffer } }, [f.data.buffer]);
    }
    const t0 = performance.now(); let { w, h } = m, g;
    if (m.bitmap) {
      w = m.bitmap.width; h = m.bitmap.height; if (!cv || cv.width !== w || cv.height !== h) cv = new OffscreenCanvas(w, h);
      const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(m.bitmap, 0, 0); m.bitmap.close(); g = grey(c.getImageData(0, 0, w, h).data, w * h);
    } else g = grey(new Uint8ClampedArray(m.rgba), w * h);
    const r = scan(g, w, h, layout, { many: m.many, live: m.live }); last = r.sheets;
    self.postMessage({ id: m.id, w, h, ms: performance.now() - t0, status: r.status, corners: r.corners, code: r.code, sheets: r.sheets.map(({ v, L, used, x, off, ...s }) => (m.live && s.status === 'ok' ? { ...s, name: nameOf({ v, L }) } : s)) });
  } catch (e) { self.postMessage({ id: m.id, error: String(e && e.message || e) }); }
};
