/* Draws a sheet layout on any surface: PDF (print), SVG (preview). */
import { encodeStrip } from './layout.js';
import { Pdf, textWidth } from './pdf.js';

const MM = 72 / 25.4;

function fit(t, size, max, bold) {
  if (!max) return { t, size };
  let s = size;
  while (s > size * 0.72 && textWidth(t, s, bold) / MM > max) s -= 0.25;
  while (t.length > 3 && textWidth(t, s, bold) / MM > max) t = t.slice(0, -2).trimEnd() + '…';
  return { t, size: s };
}
function wrap(t, size, w) {
  const lines = ['']; 
  for (const word of t.split(' ')) {
    const cur = lines[lines.length - 1], next = cur ? cur + ' ' + word : word;
    if (cur && textWidth(next, size) / MM > w) lines.push(word); else lines[lines.length - 1] = next;
  }
  return lines;
}

/** person: {name, section, cls, no} or null for a blank sheet; code: 20-bit test code */
export function drawSheet(s, L, { code = 0, person = null, logo = null, key = null } = {}) {
  const box = (cx, cy, z) => s.rect(cx - z / 2, cy - z / 2, z, z, 0);
  L.markers.forEach(([x, y]) => box(x, y, L.ms));
  L.edges.forEach(([x, y]) => box(x, y, L.es));
  const bits = encodeStrip({ test: code, cls: person?.cls || 0, no: person?.no || 0, batch: person?.batch || 0 });
  const { x, y, cell, cols, rows } = L.strip;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols;) {
    let e = c; while (e < cols && bits[r * cols + e]) e++;
    if (e > c) s.rect(x + c * cell, y + r * cell, (e - c) * cell, cell, 0);
    c = Math.max(e, c + 1);
  }
  s.line(x, y + rows * cell + 0.05, x + cols * cell, y + rows * cell + 0.05, 0.12, 0.6);
  if (logo && L.logo) s.image(logo, L.logo.x, L.logo.y, L.logo.s, L.logo.s);

  for (const t of L.texts) {
    const gray = t.g ? 0.5 : 0.08;
    if (t.wrap) { wrap(t.t, t.size, t.wrap).forEach((l, i) => s.text(t.x, t.y + i * t.lh, l, t.size, 'l', 0, 0.3)); continue; }
    const f = fit(t.t, t.size, t.max, t.b);
    s.text(t.x, t.y + (t.mid ? f.size * 0.3528 * 0.36 : 0), f.t, f.size, t.a || 'l', t.b, gray);
  }
  for (const [a, b, c, d] of L.lines) s.line(a, b, c, d, 0.25, 0.2);
  for (const r of L.rects) s.box(r.x, r.y, r.w, r.h, 0.25, 0.2);

  for (const [cx, cy, c] of L.circles || []) s.circle(cx, cy, c, 0.2, 0.55, null);

  const ts = L.r * 2 / 0.3528 * 0.56;
  const on = new Set();
  if (person?.no) {
    const d = [...String(person.no).padStart(2, '0')]; if (L.noBoxes.classCol) d.unshift(String(person.cls || ''));
    d.forEach((v, i) => { on.add('id' + i + ':' + v); s.text(L.noBoxes.x + i * L.noBoxes.px + (L.noBoxes.classCol && i ? 2 : 0), L.noBoxes.y, v, L.noBoxes.size, 'c', 1, 0.05); });
    const n = fit(person.name || '', L.nameAt.size, L.nameAt.max, 1); s.text(L.nameAt.x, L.nameAt.y, n.t, n.size, 'l', 1, 0.05);
    const c = fit(person.section || '', L.sectionAt.size, L.sectionAt.max); s.text(L.sectionAt.x, L.sectionAt.y, c.t, c.size, 'l', 0, 0.05);
  }
  for (const b of L.bubbles) {
    const fill = on.has(b.k + b.i + ':' + b.o) || (key && b.k === 'q' && (key[b.i] >> b.o) & 1);
    s.circle(b.x, b.y, L.r, 0.28, 0.25, fill ? 0.05 : null);
    if (!fill) s.text(b.x, b.y + ts * 0.3528 * 0.36, b.t, ts, 'c', 0, 0.42);
  }
  for (const m of L.samples) {
    s.circle(m.x, m.y, L.r * 0.8, 0.28, 0.25, m.on ? 0.05 : null);
    const q = L.r * 0.5;
    if (m.v) { s.line(m.x - q, m.y, m.x - q * 0.2, m.y + q * 0.8, 0.35, 0.2); s.line(m.x - q * 0.2, m.y + q * 0.8, m.x + q, m.y - q, 0.35, 0.2); }
    if (m.x_) { s.line(m.x - q, m.y - q, m.x + q, m.y + q, 0.35, 0.2); s.line(m.x - q, m.y + q, m.x + q, m.y - q, 0.35, 0.2); }
    if (m.half) s.circle(m.x, m.y, q * 0.6, 0.1, 0.2, 0.2);
  }
  const [a, b] = [L.samples[0], L.samples[1]];
  s.text(a.x, a.y + L.r * 1.75, '✓', 7, 'c', 1, 0.05);
  s.line(b.x - L.r * 0.7, b.y + L.r * 1.25, L.samples[3].x + L.r * 0.7, b.y + L.r * 1.25, 0.15, 0.4);
  s.text(L.samples[2].x, b.y + L.r * 2.35, 'X', 6, 'c', 1, 0.3);
}

/** A PDF with one sheet per person (or `copies` blank sheets), laid out `per` to a page, with cut lines. */
export function sheetsPdf(L, { code, people = null, copies = 1, logo = null, title = 'Answer sheets', key = null }) {
  const W = L.per === 1 ? L.w : L.w * 2, H = L.per === 4 ? L.h * 2 : L.h;
  const pdf = new Pdf(title), list = people || Array(copies).fill(null);
  for (let i = 0; i < list.length; i += L.per) {
    const page = pdf.page(W, H);
    for (let k = 0; k < L.per && i + k < list.length; k++) {
      const ox = (k % 2) * L.w, oy = Math.floor(k / 2) * L.h;
      drawSheet(page.at(L.per > 1 ? ox : 0, L.per > 1 ? oy : 0), L, { code, person: list[i + k], logo, key });
    }
    const p = page.at(0, 0);
    if (L.per > 1) p.dash(W / 2, 0, W / 2, H);
    if (L.per === 4) p.dash(0, H / 2, W, H / 2);
  }
  return pdf.bytes();
}

/** SVG text for the on-screen preview. */
export function sheetSvg(L, opt = {}) {
  const o = [], e = (v) => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), n = (v) => +v.toFixed(2);
  const g = (v) => `rgb(${Math.round(v * 255)} ${Math.round(v * 255)} ${Math.round(v * 255)})`;
  const s = {
    rect: (x, y, w, h, c) => o.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="${g(c)}"/>`),
    box: (x, y, w, h, lw, c) => o.push(`<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="none" stroke="${g(c)}" stroke-width="${lw}"/>`),
    line: (a, b, c, d, lw, col) => o.push(`<path d="M${n(a)} ${n(b)}L${n(c)} ${n(d)}" stroke="${g(col)}" stroke-width="${lw}"/>`),
    circle: (x, y, r, lw, c, f) => o.push(`<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${f == null ? 'none' : g(f)}" stroke="${g(c)}" stroke-width="${lw}"/>`),
    text: (x, y, t, size, a, b, c) => o.push(`<text x="${n(x)}" y="${n(y)}" font-size="${n(size * 0.3528)}" text-anchor="${{ l: 'start', c: 'middle', r: 'end' }[a]}"${b ? ' font-weight="700"' : ''} fill="${g(c)}">${e(t)}</text>`),
    image: (im, x, y, w, h) => o.push(`<image href="${e(im.url)}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"/>`),
  };
  drawSheet(s, L, opt);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n(L.w)} ${n(L.h)}" font-family="Helvetica, Arial, sans-serif" role="img" aria-label="Answer sheet preview">${o.join('')}</svg>`;
}
