/* TsekMate optical mark reader. Pure JavaScript, no dependencies, runs in a Web Worker.
   1 find the four corner squares  2 read the code strip (checksum) to know the test and orientation
   3 correct perspective, then paper curl with the edge marks, then each group of five with its printed rings
   4 measure how dark each circle is against the paper around it  5 decide, and say when it is not sure */
import { frame, decodeStrip, PAPERS } from './layout.js';

/* ---------- finding dark squares ---------- */
function shrink(g, w, h, max) {
  const k = Math.max(1, Math.max(w, h) / max);
  if (k <= 1.05) return { g, w, h, k: 1 };
  const W = Math.floor(w / k), H = Math.floor(h / k), o = new Uint8Array(W * H);
  const xs = new Int32Array(W + 1); for (let x = 0; x <= W; x++) xs[x] = Math.min(w, Math.floor(x * k));
  for (let y = 0; y < H; y++) {
    const y0 = Math.floor(y * k), y1 = Math.max(y0 + 1, Math.floor((y + 1) * k));
    for (let x = 0; x < W; x++) {
      let s = 0; const a = xs[x], b = Math.max(a + 1, xs[x + 1]);
      for (let yy = y0; yy < y1; yy++) for (let xx = a, p = yy * w + a; xx < b; xx++) s += g[p++];
      o[y * W + x] = s / ((b - a) * (y1 - y0));
    }
  }
  return { g: o, w: W, h: H, k };
}

function squares(im, winDiv, ratio) {
  const { g, w, h } = im, I = new Uint32Array((w + 1) * (h + 1));
  for (let y = 0, p = 0; y < h; y++) { let s = 0, q = (y + 1) * (w + 1) + 1; for (let x = 0; x < w; x++, q++) { s += g[p++]; I[q] = I[q - w - 1] + s; } }
  const R = Math.max(12, Math.round(Math.max(w, h) / winDiv)), bin = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1), A = y0 * (w + 1), B = y1 * (w + 1);
    for (let x = 0; x < w; x++) {
      const x0 = x - R < 0 ? 0 : x - R, x1 = x + R + 1 > w ? w : x + R + 1;
      const m = (I[B + x1] - I[B + x0] - I[A + x1] + I[A + x0]) / ((x1 - x0) * (y1 - y0)), v = g[y * w + x];
      if (v < m * ratio - 4) bin[y * w + x] = 1;
    }
  }
  const out = [], stack = new Int32Array(w * h), lim = w * h * 0.012;
  for (let i = 0; i < bin.length; i++) {
    if (bin[i] !== 1) continue;
    let n = 0, sp = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0; stack[sp++] = i; bin[i] = 2;
    const bx = i % w, by = (i / w) | 0;
    while (sp) {
      const p = stack[--sp], x = p % w, y = (p / w) | 0, dx = x - bx, dy = y - by;
      n++; sx += dx; sy += dy; sxx += dx * dx; syy += dy * dy; sxy += dx * dy;
      if (x > 0 && bin[p - 1] === 1) { bin[p - 1] = 2; stack[sp++] = p - 1; }
      if (x < w - 1 && bin[p + 1] === 1) { bin[p + 1] = 2; stack[sp++] = p + 1; }
      if (y > 0 && bin[p - w] === 1) { bin[p - w] = 2; stack[sp++] = p - w; }
      if (y < h - 1 && bin[p + w] === 1) { bin[p + w] = 2; stack[sp++] = p + w; }
    }
    if (n < 30 || n > lim) continue;
    const mx = sx / n, my = sy / n, a = sxx / n - mx * mx + 1 / 12, b = syy / n - my * my + 1 / 12, c = sxy / n - mx * my;
    const det = a * b - c * c, q = n / (12 * Math.sqrt(det));
    if (q < 0.86 || q > 1.1) continue;
    const tr = a + b, d = Math.sqrt(Math.max(0, tr * tr / 4 - det)), e = (tr / 2 + d) / Math.max(0.01, tr / 2 - d);
    if (e > 4.2) continue;
    out.push({ x: (bx + mx + 0.5) * im.k, y: (by + my + 0.5) * im.k, a: n * im.k * im.k, q, e });
  }
  return out;
}

/* ---------- geometry ---------- */
export function homography(src, dst) { // 4 point pairs, src->dst
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  for (let i = 0; i < 8; i++) {
    let p = i; for (let r = i + 1; r < 8; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]];[b[i], b[p]] = [b[p], b[i]];
    if (Math.abs(A[i][i]) < 1e-9) return null;
    for (let r = i + 1; r < 8; r++) { const f = A[r][i] / A[i][i]; if (f) { for (let c = i; c < 8; c++) A[r][c] -= f * A[i][c]; b[r] -= f * b[i]; } }
  }
  const h = new Float64Array(9); h[8] = 1;
  for (let i = 7; i >= 0; i--) { let s = b[i]; for (let c = i + 1; c < 8; c++) s -= A[i][c] * h[c]; h[i] = s / A[i][i]; }
  return h;
}
function quads(sq, w, h) {
  const c = sq.slice().sort((a, b) => b.a - a.a).slice(0, 40), out = [];
  const N = c.length;
  for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) for (let k = j + 1; k < N; k++) {
    if (c[k].a * 3.4 < c[i].a) break;
    for (let l = k + 1; l < N; l++) {
      if (c[l].a * 3.4 < c[i].a) break;
      const p = [c[i], c[j], c[k], c[l]], mx = (p[0].x + p[1].x + p[2].x + p[3].x) / 4, my = (p[0].y + p[1].y + p[2].y + p[3].y) / 4;
      p.sort((a, b) => Math.atan2(a.y - my, a.x - mx) - Math.atan2(b.y - my, b.x - mx));
      let ok = true, area = 0; const s = [];
      for (let t = 0; t < 4 && ok; t++) {
        const a = p[t], b = p[(t + 1) & 3], d = p[(t + 2) & 3];
        const ux = b.x - a.x, uy = b.y - a.y, vx = d.x - b.x, vy = d.y - b.y, cr = ux * vy - uy * vx, U = Math.hypot(ux, uy), V = Math.hypot(vx, vy);
        if (cr < 0.6 * U * V) ok = false; s.push(U); area += a.x * b.y - b.x * a.y;
      }
      if (!ok) continue; area = Math.abs(area) / 2;
      if (area < w * h * 0.035) continue;
      const r1 = s[0] / s[2], r2 = s[1] / s[3]; if (r1 > 1.9 || r1 < 0.53 || r2 > 1.9 || r2 < 0.53) continue;
      const m = Math.sqrt((c[i].a + c[j].a + c[k].a + c[l].a) / 4), short = Math.min(s[0] + s[2], s[1] + s[3]) / 2, long = Math.max(s[0] + s[2], s[1] + s[3]) / 2;
      const f = m / short; if (f < 0.02 || f > 0.085 || long / short > 2.4) continue;
      const odd = Math.max(...p.map(t => t.a)) / Math.min(...p.map(t => t.a)) - 1 + Math.abs(Math.log(r1)) + Math.abs(Math.log(r2)) + p.reduce((z, t) => z + Math.abs(t.q - 1) * 3, 0);
      out.push({ p, score: area / (w * h) * 1.2 - odd * 0.4, area });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 24);
}

/* ---------- sampling through the corrected geometry ---------- */
class View {
  constructor(g, w, h, H) { this.g = g; this.w = w; this.h = h; this.H = H; this.curl = null; }
  px(x, y) {
    if (this.curl) { const d = this.curl(x, y); x += d[0]; y += d[1]; }
    const H = this.H, z = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z];
  }
  at(u, v) {
    u -= 0.5; v -= 0.5; const w = this.w, x = Math.floor(u), y = Math.floor(v);
    if (x < 0 || y < 0 || x >= w - 1 || y >= this.h - 1) return 128;
    const a = u - x, b = v - y, g = this.g, p = y * w + x;
    return (g[p] * (1 - a) + g[p + 1] * a) * (1 - b) + (g[p + w] * (1 - a) + g[p + w + 1] * a) * b;
  }
  /** local linear frame around a point: image position + image vectors for 1 mm right / down */
  local(x, y) { const o = this.px(x, y), a = this.px(x + 1, y), b = this.px(x, y + 1); return [o[0], o[1], a[0] - o[0], a[1] - o[1], b[0] - o[0], b[1] - o[1]]; }
  sample(x, y) { const p = this.px(x, y); return this.at(p[0], p[1]); }
}

function readStrip(v, F) {
  const { x, y, cell, cols, rows } = F.strip, d = []; let lo = 255, hi = 0;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let s = 0; for (const [a, b] of [[.5, .5], [.3, .35], [.7, .35], [.3, .65], [.7, .65]]) s += v.sample(x + (c + a) * cell, y + (r + b) * cell);
    s /= 5; d.push(s); if (s < lo) lo = s; if (s > hi) hi = s;
  }
  if (hi - lo < 30) return null;
  // the light may change along the strip, so each cell is judged against its neighbours
  const bits = d.map((s, i) => {
    let l = 255, u = 0; const c = i % cols;
    for (let k = Math.max(0, c - 7); k <= Math.min(cols - 1, c + 7); k++) for (let r = 0; r < rows; r++) { const t = d[r * cols + k]; if (t < l) l = t; if (t > u) u = t; }
    const t = u - l > (hi - lo) * 0.45 ? (l + u) / 2 : (lo + hi) / 2; return s < t ? 1 : 0;
  });
  return decodeStrip(bits);
}

/** centre of a printed square near its expected place; mm offset or null */
function findMark(v, x, y, size, reach) {
  const f = v.local(x, y), st = 0.3, R = size / 2 + reach; let lo = 255, hi = 0; const n = Math.round(2 * R / st) + 1, s = new Float32Array(n * n);
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) {
    const a = i * st - R, b = j * st - R, q = v.at(f[0] + a * f[2] + b * f[4], f[1] + a * f[3] + b * f[5]); s[k] = q; if (q < lo) lo = q; if (q > hi) hi = q;
  }
  if (hi - lo < 35) return null;
  const mid = (lo + hi) / 2; let m = 0, sx = 0, sy = 0, cnt = 0;
  for (let j = 0, k = 0; j < n; j++) for (let i = 0; i < n; i++, k++) if (s[k] < mid) { const t = Math.min(1, (hi - s[k]) / (hi - lo)); m += t; sx += t * (i * st - R); sy += t * (j * st - R); cnt++; }
  const A = cnt * st * st, want = size * size; if (A < want * 0.6 || A > want * 1.55) return null;
  return [sx / m, sy / m, lo, hi];
}

const RING = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);
const DISC = [[0, 0]]; for (const [q, n] of [[.24, 6], [.46, 11], [.68, 16]]) for (let i = 0; i < n; i++) DISC.push([q * Math.cos(i * 2 * Math.PI / n + q * 9), q * Math.sin(i * 2 * Math.PI / n + q * 9)]);

/* ---------- reading one sheet ---------- */
function readSheet(v, L, tone) {
  const N = L.bubbles.length, dark = new Float32Array(N), halo = new Float32Array(N), rc = new Float32Array(N), off = [];
  let glare = 0, ringSum = 0;
  for (const [b0, b1] of L.blocks) {
    const F = []; for (let i = b0; i < b1; i++) F.push(v.local(L.bubbles[i].x, L.bubbles[i].y));
    const r = L.r, score = (dx, dy, step) => {
      let s = 0; for (const f of F) for (let k = 0; k < 16; k += step) {
        const c = RING[k][0], d = RING[k][1], x = c * r + dx, y = d * r + dy, X = c * r * 1.36 + dx, Y = d * r * 1.36 + dy;
        s += v.at(f[0] + X * f[2] + Y * f[4], f[1] + X * f[3] + Y * f[5]) - v.at(f[0] + x * f[2] + y * f[4], f[1] + x * f[3] + y * f[5]);
      } return s * step / (16 * F.length);
    };
    let bx = 0, by = 0, bs = score(0, 0, 2);
    for (let dy = -1.4; dy <= 1.41; dy += 0.47) for (let dx = -1.4; dx <= 1.41; dx += 0.47) { const s = score(dx, dy, 2) - 0.6 * (dx * dx + dy * dy); if (s > bs) { bs = s; bx = dx; by = dy; } }
    for (let st = 0.24; st > 0.05; st /= 2) { let cx = bx, cy = by; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const s = score(cx + i * st, cy + j * st, 1); if (s > bs || (i === 0 && j === 0 && st === 0.24)) { bs = s; bx = cx + i * st; by = cy + j * st; } } }
    off.push([bx, by]); const rel = bs / tone.span; ringSum += rel;
    // paper brightness around this block
    const near = []; for (const f of F) for (let k = 0; k < 16; k += 4) { const a = (RING[k][0] + RING[(k + 2) & 15][0]) * 0.74 * r * 1.02 + bx, b = (RING[k][1] + RING[(k + 2) & 15][1]) * 0.74 * r * 1.02 + by; near.push(v.at(f[0] + a * f[2] + b * f[4], f[1] + a * f[3] + b * f[5])); }
    near.sort((a, b) => a - b); const P = near[Math.floor(near.length * 0.75)];
    for (let i = b0; i < b1; i++) {
      const f = F[i - b0]; let s = 0, sat = 0;
      for (const [a, b] of DISC) { const x = a * r + bx, y = b * r + by, g = v.at(f[0] + x * f[2] + y * f[4], f[1] + x * f[3] + y * f[5]); s += g; if (g > 250) sat++; }
      // paper right at this circle, blended with the block so a neighbour's stray mark has little effect
      const loc = []; for (let k = 0; k < 16; k += 2) { const x = RING[k][0] * r * 1.42 + bx, y = RING[k][1] * r * 1.42 + by; loc.push(v.at(f[0] + x * f[2] + y * f[4], f[1] + x * f[3] + y * f[5])); }
      loc.sort((a, b) => a - b); const p = Math.max(P * 0.8, (loc[4] + loc[5] + loc[6]) / 3);
      let own = 0; for (let k = 0; k < 16; k += 2) { const x = RING[k][0] * r + bx, y = RING[k][1] * r + by; own += v.at(f[0] + x * f[2] + y * f[4], f[1] + x * f[3] + y * f[5]); }
      const K = tone.black(L.bubbles[i].x, L.bubbles[i].y), D = Math.max(25, p - K); rc[i] = (p - own / 8) / D;
      // a pencil line drawn AROUND the circle: darkest point in each direction from the printed ring outwards
      let hal = 0; for (let k = 0; k < 16; k++) { let m = 255; for (const q of [1.02, 1.14, 1.26, 1.38]) { const x = RING[k][0] * r * q + bx, y = RING[k][1] * r * q + by, g = v.at(f[0] + x * f[2] + y * f[4], f[1] + x * f[3] + y * f[5]); if (g < m) m = g; } hal += p - m; } halo[i] = hal / 16 / D;
      dark[i] = Math.max(0, Math.min(1.1, (p - s / DISC.length) / Math.max(25, p - K)));
      if (rc[i] < 0.045 && sat > DISC.length * 0.8) glare++;
    }
  }
  // a circle counts as seen only when its printed ring is about as clear as the others on this sheet; a finger, fold or glare hides it
  const mid = Array.from(rc).sort((a, b) => a - b)[N >> 1], ringOk = Uint8Array.from(rc, c => (c > Math.max(0.045, mid * 0.38) ? 1 : 0));
  return { dark, halo, ringOk, off, glare, ring: ringSum / L.blocks.length };
}

/** Turn darkness values into answers. Exported so several camera frames can be averaged and decided once. */
export function decide(L, dark, ringOk, halo = null) {
  const all = Array.from(dark).sort((a, b) => a - b), q = (a, f) => a[Math.min(a.length - 1, Math.floor(a.length * f))];
  const base = Math.min(0.3, q(all, 0.2)), by = {};
  L.bubbles.forEach((b, i) => (by[b.t] ||= []).push(dark[i]));
  for (const t in by) { by[t].sort((a, b) => a - b); by[t] = by[t].length > 4 ? Math.min(q(by[t], 0.25), base + 0.1) : base; }
  const x = Array.from(dark, (d, i) => { const b = by[L.bubbles[i].t]; return Math.max(0, (d - b) / (1 - b)); });
  const rows = new Map();
  L.bubbles.forEach((b, i) => { const k = b.k + b.i; if (!rows.has(k)) rows.set(k, []); rows.get(k).push(i); });
  // How dark is a typical mark on this sheet? The middle value of each item's darkest circle, so one very dark mark or the
  // pre-printed class number cannot move it. A circle counts as marked from half of that, within safe limits.
  const top = []; rows.forEach((r, k) => { if (k[0] !== 'q') return; const m = Math.max(...r.map(i => x[i])); if (m > 0.12) top.push(m); }); top.sort((a, b) => a - b);
  const typical = top.length > 3 ? top[top.length >> 1] : 0.6, T = Math.max(0.15, Math.min(0.36, typical * 0.5)), second = Math.min(T * 0.8, 0.2);
  const pick = (k) => {
    const r = rows.get(k); if (!r) return { mask: 0, flag: '' };
    const o = r.slice().sort((a, b) => x[b] - x[a]), a = x[o[0]], b = o.length > 1 ? x[o[1]] : 0, bit = (i) => 1 << L.bubbles[i].o;
    if (ringOk && r.some(i => !ringOk[i] && x[i] < T)) return { mask: a >= T ? bit(o[0]) : 0, flag: 'unread' };
    if (a < T) {
      if (a - b > 0.045) return { mask: bit(o[0]), flag: 'light' }; // ticks and faint marks: read, but ask
      if (halo && r.length > 1) { const z = r.slice().sort((p, q) => halo[q] - halo[p]); if (halo[z[0]] - halo[z[1]] > 0.115) return { mask: bit(z[0]), flag: 'ringed' }; } // the letter was circled, not shaded
      return { mask: 0, flag: a > T * 0.8 ? 'light' : 'blank' };
    }
    if (b < second && b < a * 0.6) return { mask: bit(o[0]), flag: a < typical * 0.62 || (a < T * 1.12 && a - b < 0.12) ? 'light' : '' }; // much paler than this learner's other marks: perhaps rubbed out
    if (b < a * 0.62) return { mask: bit(o[0]), flag: 'erased' };
    let m = 0; for (const i of o) if (x[i] >= second && x[i] > a * 0.55) m |= bit(i);
    return { mask: m, flag: 'double' };
  };
  const n = L.items.length, answers = new Array(n), flags = new Array(n);
  for (let i = 0; i < n; i++) { const p = pick('q' + i); answers[i] = p.mask; flags[i] = p.flag; }
  const one = (m) => (m && !(m & (m - 1)) ? Math.log2(m) : -1);
  let idFlag = ''; const dig = [];
  for (let d = 0; d < L.digits; d++) { const p = pick('id' + d); const v = one(p.mask); dig.push(v); if (v < 0 || p.flag) idFlag = v < 0 ? 'missing' : 'unsure'; }
  let set = 0, setFlag = '';
  if (L.sets > 1) { const p = pick('set0'); set = one(p.mask); if (set < 0 || p.flag) setFlag = set < 0 ? 'missing' : 'unsure'; }
  return { answers, flags, digits: dig, idFlag, set: Math.max(0, set), setFlag, T, x };
}

/**
 * Read an image. getLayout(code) returns {L} for a test the teacher owns, or null.
 * Returns {status, sheets:[...]}; status: ok | none | unknown | far | blur | glare
 */
export function scan(g, w, h, getLayout, { many = false, live = false, dbg = null } = {}) {
  const frames = scan.frames ||= Object.keys(PAPERS).flatMap(p => [1, 2, 4].map(n => frame(p, n)));
  const found = [], seen = []; let best = null, status = 'none', corners = null, weak = null;
  const passes = live ? [[900, 13, 0.72]] : [[1000, 13, 0.72], [1500, 14, 0.8], [1000, 24, 0.62], [700, 9, 0.8]];
  for (const [max, div, ratio] of passes) {
    const im = shrink(g, w, h, max), sq = squares(im, div, ratio), used = (p) => found.some(f => f.used.some(u => Math.hypot(u.x - p.x, u.y - p.y) < 6));
    if (dbg) dbg.push({ max, n: sq.length });
    const Q = quads(sq.filter(p => !used(p)), w, h);
    if (Q.length && !corners) corners = Q[0].p.map(p => [p.x, p.y]);
    for (const q of Q) {
      if (q.p.some(used)) continue;
      const hit = identify(g, w, h, q.p, frames, getLayout); if (!hit) continue;
      const key = hit.code.test + ':' + Math.round(hit.pts[0][0] / 20) + ':' + Math.round(hit.pts[0][1] / 20); if (seen.includes(key)) continue; seen.push(key);
      corners = hit.pts;
      const lay = getLayout(hit.code.test); if (!lay) { status = 'unknown'; best = { code: hit.code }; continue; }
      const L = lay.L, r = measure(hit.v, L, hit.code); r.corners = hit.pts; r.used = q.p; r.v = hit.v;
      // second proof: the small marks along both edges must be where this sheet has them, or a corner was mistaken
      if (r.edges !== undefined && r.edges < L.edges.length * 0.5) { seen.pop(); weak ||= r; continue; }
      found.push(r); if (!many) return { status: r.status, corners, sheets: found };
    }
    if (found.length && !(many && max === 1000 && div === 13)) break;
  }
  if (!found.length && weak) return { status: weak.status === 'ok' ? 'glare' : weak.status, corners: weak.corners, sheets: [{ ...weak, status: weak.status === 'ok' ? 'glare' : weak.status }] };
  return found.length ? { status: 'ok', corners, sheets: found } : { status, corners, ...(best || {}), sheets: found };
}

function identify(g, w, h, p, frames, getLayout) {
  for (let rot = 0; rot < 4; rot++) {
    const pts = [0, 1, 2, 3].map(i => [p[(i + rot) & 3].x, p[(i + rot) & 3].y]);
    const side = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]) + Math.hypot(pts[2][0] - pts[3][0], pts[2][1] - pts[3][1]);
    const tall = Math.hypot(pts[3][0] - pts[0][0], pts[3][1] - pts[0][1]) + Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);
    if (tall < side * 0.85) continue; // every sheet is taller than wide, allowing for a tilted camera
    const mk = Math.sqrt((p[0].a + p[1].a + p[2].a + p[3].a) / 4) / (side / 2);
    for (let F of frames) {
      const W = F.w - 2 * F.markers[0][0], f = F.ms / W; if (mk < f * 0.68 || mk > f * 1.45) continue;
      const H = homography(F.markers, pts); if (!H) continue;
      const v = new View(g, w, h, H), code = readStrip(v, F); if (!code) continue;
      // paper sizes are close to each other, so once the test is known use the exact size of that test
      const own = getLayout(code.test)?.L;
      if (own && own.key !== F.key) { F = own; v.H = homography(F.markers, pts); const again = readStrip(v, F); if (!again || again.test !== code.test) continue; }
      // sharpen the corners at full resolution
      const fine = F.markers.map(([x, y], i) => { const m = findMark(v, x, y, F.ms, 1.6); return m ? v.px(x + m[0], y + m[1]) : pts[i]; });
      const H2 = homography(F.markers, fine); if (H2) v.H = H2;
      return { F, v, code, pts: fine };
    }
  }
  return null;
}

function measure(v, L, code) {
  // black and white levels at the corners, for uneven light
  const c = L.markers.map(([x, y]) => { let s = 0; for (const [a, b] of [[0, 0], [.2, .2], [-.2, .2], [.2, -.2], [-.2, -.2]]) s += v.sample(x + a * L.ms, y + b * L.ms); const o = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => v.sample(x + a * L.ms * 0.8, y + b * L.ms * 0.8)).sort((p, q) => p - q); return [s / 5, o[2]]; });
  const mix = (k) => (x, y) => { const a = (x - L.markers[0][0]) / (L.markers[1][0] - L.markers[0][0]), b = (y - L.markers[0][1]) / (L.markers[3][1] - L.markers[0][1]); return (c[0][k] * (1 - a) + c[1][k] * a) * (1 - b) + (c[3][k] * (1 - a) + c[2][k] * a) * b; };
  const tone = { black: mix(0), white: mix(1), span: c.reduce((s, t) => s + t[1] - t[0], 0) / 4 };
  // image pixels per millimetre and edge sharpness
  const f = v.local(L.w / 2, L.h / 2), ppm = Math.sqrt(Math.abs(f[2] * f[5] - f[3] * f[4]));
  let slope = 0; for (const [x, y] of L.markers) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { let m = 0, prev = v.sample(x + a * L.ms * 0.2, y + b * L.ms * 0.2); for (let t = 0.2; t < 0.8; t += 0.03) { const s = v.sample(x + a * L.ms * (t + 0.08), y + b * L.ms * (t + 0.08)), p = v.sample(x + a * L.ms * t, y + b * L.ms * t); if (s - p > m) m = s - p; } slope += m; }
  const width = 0.08 * L.ms / Math.max(0.02, slope / 16 / Math.max(20, tone.span)); // mm needed to go from black to white
  const base = { code, ppm, blur: width, span: tone.span, L };
  if (ppm < 2.6) return { ...base, status: 'far' };
  if (tone.span < 40) return { ...base, status: 'dark' };
  if (width > L.r * 0.85) return { ...base, status: 'blur' };
  // paper curl from the marks along both edges
  const E = { l: [[L.markers[0][1], 0, 0]], r: [[L.markers[1][1], 0, 0]] }; let hit = 0;
  L.edges.forEach(([x, y], i) => { const m = findMark(v, x, y, L.es, 2.4); if (m) { E[i & 1 ? 'r' : 'l'].push([y, m[0], m[1]]); hit++; } });
  E.l.push([L.markers[3][1], 0, 0]); E.r.push([L.markers[2][1], 0, 0]);
  const at = (a, y, k) => { let i = 1; while (i < a.length - 1 && a[i][0] < y) i++; const p = a[i - 1], q = a[i], t = Math.max(-0.2, Math.min(1.2, (y - p[0]) / (q[0] - p[0]))); return p[k] + (q[k] - p[k]) * t; };
  const xl = L.markers[0][0], xr = L.markers[1][0];
  if (hit > 1) v.curl = (x, y) => { const t = (x - xl) / (xr - xl); return [at(E.l, y, 1) * (1 - t) + at(E.r, y, 1) * t, at(E.l, y, 2) * (1 - t) + at(E.r, y, 2) * t]; };
  const m = readSheet(v, L, tone), d = decide(L, m.dark, m.ringOk, m.halo);
  const unread = d.flags.filter(x => x === 'unread').length;
  const status = m.glare > L.bubbles.length * 0.012 || unread > L.items.length * 0.2 ? 'glare' : 'ok';
  return { ...base, status, dark: m.dark, halo: m.halo, ringOk: m.ringOk, ring: m.ring, unread, edges: hit, off: m.off, ...d };
}

/** Flattened greyscale picture of the sheet for the teacher's record. */
export function flatten(v, L, ppm = 4) {
  const W = Math.round(L.w * ppm), H = Math.round(L.h * ppm), o = new Uint8ClampedArray(W * H * 4), S = 16;
  for (let y0 = 0; y0 < H; y0 += S) for (let x0 = 0; x0 < W; x0 += S) {
    const a = v.px(x0 / ppm, y0 / ppm), b = v.px((x0 + S) / ppm, y0 / ppm), c = v.px(x0 / ppm, (y0 + S) / ppm), d = v.px((x0 + S) / ppm, (y0 + S) / ppm);
    for (let j = 0; j < S && y0 + j < H; j++) {
      const t = j / S, lx = a[0] + (c[0] - a[0]) * t, ly = a[1] + (c[1] - a[1]) * t, rx = b[0] + (d[0] - b[0]) * t, ry = b[1] + (d[1] - b[1]) * t; let p = ((y0 + j) * W + x0) * 4;
      for (let i = 0; i < S && x0 + i < W; i++, p += 4) { const s = i / S, g = v.at(lx + (rx - lx) * s, ly + (ry - ly) * s); o[p] = o[p + 1] = o[p + 2] = g; o[p + 3] = 255; }
    }
  }
  return { data: o, w: W, h: H };
}
