/* Uses the device camera as a document scanner: right lens, sharp focus, light, and a steady flow of frames. */
const BAD = /ultra|macro|depth|tele|infrared|\bir\b|truedepth|triple|dual|desk view/i, REAR = /back|rear|environment|trasera|likod|arri/i;
const mem = { get: () => { try { return localStorage.getItem('lens'); } catch { return null; } }, set: (v) => { try { localStorage.setItem('lens', v); } catch { /* private window */ } } };

/** Best lens first. Phones list several rear cameras; the plain main one reads sheets best and does not switch by itself. */
export function rankLenses(devices) {
  const cams = devices.filter(d => d.kind === 'videoinput'), rear = cams.filter(d => REAR.test(d.label)), pool = rear.length ? rear : cams;
  const idx = (d) => { const m = d.label.match(/camera2? (\d+)/i); return m ? +m[1] : 50; };
  return pool.slice().sort((a, b) => BAD.test(a.label) - BAD.test(b.label) || idx(a) - idx(b));
}
export class Camera {
  constructor(video, onstate) { this.v = video; this.onstate = onstate || (() => {}); this.track = null; this.lenses = []; }
  async start(id) {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('unsupported'), { name: 'NotSupportedError' });
    const run = this.run = (this.run || 0) + 1, size = { width: { ideal: 1920 }, height: { ideal: 1440 }, frameRate: { ideal: 30 } }; id ||= mem.get();
    this.release(); let s;
    try { s = await navigator.mediaDevices.getUserMedia({ audio: false, video: id ? { deviceId: { exact: id }, ...size } : { facingMode: { ideal: 'environment' }, ...size } }); }
    catch (e) { if (!id || e.name === 'NotAllowedError') throw e; mem.set(''); s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, ...size } }); id = null; }
    if (run !== this.run) { s.getTracks().forEach(t => t.stop()); return; }
    // names of the lenses are visible only after permission; move to the main rear lens if we were given another one
    this.lenses = rankLenses(await navigator.mediaDevices.enumerateDevices().catch(() => [])); const cur = s.getVideoTracks()[0].getSettings().deviceId, best = this.lenses[0];
    if (!id && best?.label && best.deviceId && cur && best.deviceId !== cur) { s.getTracks().forEach(t => t.stop()); mem.set(best.deviceId); return this.start(best.deviceId); }
    this.stream = s; this.track = s.getVideoTracks()[0]; this.id = cur; this.v.srcObject = s; this.v.setAttribute('playsinline', ''); this.v.muted = true; await this.v.play().catch(() => {});
    this.track.addEventListener('ended', () => { if (run === this.run) this.onstate('lost'); });
    this.caps = this.track.getCapabilities?.() || {}; await this.tune(); this.onstate('on');
    try { this.wake = await navigator.wakeLock?.request('screen'); } catch { /* the screen may dim; scanning still works */ }
  }
  async set(o) { try { await this.track.applyConstraints({ advanced: [o] }); return true; } catch { return false; } }
  async tune() { const c = this.caps; if (c.focusMode?.includes('continuous')) await this.set({ focusMode: 'continuous' }); if (c.exposureMode?.includes('continuous')) await this.set({ exposureMode: 'continuous' }); if (c.whiteBalanceMode?.includes('continuous')) await this.set({ whiteBalanceMode: 'continuous' }); if (c.zoom && c.zoom.min < 1 && c.zoom.max >= 1) await this.set({ zoom: 1 }); }
  /** Tap to focus where the phone allows it. */
  async focus(x, y) { const c = this.caps || {}; if (!c.focusMode?.includes('single-shot')) return this.tune(); await this.set({ ...(c.pointsOfInterest !== undefined ? { pointsOfInterest: [{ x, y }] } : {}), focusMode: 'single-shot' }); clearTimeout(this.ft); this.ft = setTimeout(() => this.track && this.tune(), 2500); }
  get hasTorch() { return !!this.caps?.torch; }
  async torch(on) { return this.set({ torch: on }); }
  async next() { if (this.lenses.length < 2) return; const i = this.lenses.findIndex(l => l.deviceId === this.id), n = this.lenses[(i + 1) % this.lenses.length]; mem.set(n.deviceId); await this.start(n.deviceId); return n.label; }
  release() { clearTimeout(this.ft); this.stream?.getTracks().forEach(t => t.stop()); this.stream = this.track = null; this.v.srcObject = null; this.wake?.release?.().catch(() => {}); this.wake = null; }
  stop() { this.run = (this.run || 0) + 1; this.release(); }
}

/** Talks to the scanning worker. */
export class Reader {
  constructor() { this.w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); this.n = 0; this.wait = new Map(); this.w.onmessage = ({ data }) => { const p = this.wait.get(data.id); this.wait.delete(data.id); if (p) data.error ? p[1](new Error(data.error)) : p[0](data); }; this.w.onerror = () => { this.wait.forEach(p => p[1](new Error('worker'))); this.wait.clear(); }; }
  tests(list) { this.w.postMessage({ type: 'tests', list }); }
  ask(m, tr = []) { const id = ++this.n; return new Promise((ok, no) => { this.wait.set(id, [ok, no]); this.w.postMessage({ ...m, id }, tr); }); }
  /** source: video, canvas, image bitmap or image */
  async read(src, { live = false, many = false, max = live ? 1700 : 3000 } = {}) {
    const W = src.videoWidth || src.naturalWidth || src.width, H = src.videoHeight || src.naturalHeight || src.height; if (!W || !H) return null;
    const k = Math.min(1, max / Math.max(W, H)), w = Math.round(W * k), h = Math.round(H * k);
    if (Reader.off ??= !!(globalThis.OffscreenCanvas && globalThis.createImageBitmap)) { try { const b = await createImageBitmap(src, k < 1 ? { resizeWidth: w, resizeHeight: h, resizeQuality: 'medium' } : undefined); return await this.ask({ type: 'image', bitmap: b, live, many }, [b]); } catch (e) { if (e.message === 'closed') throw e; Reader.off = false; } } // older Safari: use a page canvas instead
    const c = this.c ||= document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(src, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data.buffer; return this.ask({ type: 'image', rgba: d, w, h, live, many }, [d]);
  }
  /** JPEG bytes of the flattened sheet number i of the last reading */
  async picture(i) { const { pic } = await this.ask({ type: 'picture', i, ppm: 4 }); if (!pic) return null; const c = document.createElement('canvas'); c.width = pic.w; c.height = pic.h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(pic.data), pic.w, pic.h), 0, 0); const b = await new Promise(ok => c.toBlob(ok, 'image/jpeg', 0.62)); return new Uint8Array(await b.arrayBuffer()); }
  close() { this.w.terminate(); this.wait.forEach(p => p[1](new Error('closed'))); this.wait.clear(); }
}
