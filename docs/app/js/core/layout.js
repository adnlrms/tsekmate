/* TsekMate sheet geometry. One source of truth for the PDF, the preview and the scanner.
   Units are millimetres, origin at the top-left corner of one answer sheet (one "form"). */

import { spokes, groupRows, groupsOf, heartPlaces, ringPlaces } from './shapes.js';

export const PAPERS = {
  a4: { name: 'A4', w: 210, h: 297 },
  letter: { name: 'Letter (short bond)', w: 215.9, h: 279.4 },
  long: { name: 'Long bond, 8.5 × 13 in', w: 215.9, h: 330.2 },
};
export const PER_PAGE = { 1: 'One sheet per page', 2: 'Two sheets per page', 4: 'Four sheets per page' };
export const LABEL_SETS = ['ABCD', 'ABCDE', 'ABC', 'AB', 'ABCDEF', '1234', 'TF', 'TM'];
export const MAX_OPTIONS = 6;

const SCALE = {
  1: { m: 8, ms: 6.5, r: 2.2, px: 6.2, py: 6.3, gap: 1.8, title: 13, text: 8.5, edges: 5 },
  2: { m: 7, ms: 5.5, r: 2.1, px: 5.8, py: 5.7, gap: 1.5, title: 11, text: 7.5, edges: 4 },
  4: { m: 6, ms: 5, r: 1.95, px: 5.2, py: 5.05, gap: 1.2, title: 9, text: 6.5, edges: 3 },
};

export const WORDS = {
  en: { name: 'Name', section: 'Section', date: 'Date', score: 'Score', no: 'Class No.', sec: 'Section', set: 'Set', item: 'item',
    how: 'Shade the circle fully with a dark pencil. Erase cleanly. Do not write on the black squares.' },
  fil: { name: 'Pangalan', section: 'Seksiyon', date: 'Petsa', score: 'Iskor', no: 'Blg. sa Klase', sec: 'Seksiyon', set: 'Set', item: 'aytem',
    how: 'Itiman nang buo ang bilog gamit ang lapis. Burahin nang malinis. Huwag sulatan ang mga itim na parisukat.' },
  both: { name: 'Pangalan / Name', section: 'Seksiyon / Section', date: 'Petsa / Date', score: 'Iskor / Score', no: 'Class No.', sec: 'Section', set: 'Set', item: 'item',
    how: 'Itiman nang buo ang bilog. Shade the circle fully with a dark pencil. Huwag sulatan ang mga itim na parisukat.' },
};

export function itemCount(spec) { return spec.sections.reduce((n, s) => n + s.count, 0); }

/** Flat list of items: {n, sec, labels, type, points} */
export function listItems(spec) {
  const out = [];
  spec.sections.forEach((s, si) => {
    for (let i = 0; i < s.count; i++) out.push({ n: out.length + 1, sec: si, labels: [...s.labels], type: s.type, points: s.points || 1 });
  });
  return out;
}

export function formSize(paper, per) {
  const p = PAPERS[paper];
  if (per == 2) return { w: p.h / 2, h: p.w };
  if (per == 4) return { w: p.w / 2, h: p.h / 2 };
  return { w: p.w, h: p.h };
}

/** The part of the geometry that does not depend on the questions. The scanner uses it to find and read the code strip. */
export function frame(paper, per) {
  const { w, h } = formSize(paper, per);
  const s = SCALE[per], c = s.m + s.ms / 2;
  const markers = [[c, c], [w - c, c], [w - c, h - c], [c, h - c]];
  const edges = [];
  for (let i = 1; i <= s.edges; i++) {
    const y = c + (h - 2 * c) * i / (s.edges + 1);
    edges.push([c, y], [w - c, y]);
  }
  const cell = 3, cols = 24, rows = 2;
  const strip = { x: (w - cols * cell) / 2, y: s.m, cell, cols, rows };
  return { key: paper + per, paper, per, w, h, ms: s.ms, es: 2.6, markers, edges, strip, s };
}

/**
 * Build the whole sheet.
 * @returns layout {ok, items, bubbles[], blocks[], need, max ...}
 *   bubble: {k:'q'|'id'|'set', i, o, x, y, t}   blocks: groups of bubbles that are aligned together by the scanner
 */
export function buildLayout(spec) {
  const f = frame(spec.paper, spec.per), big = spec.big ? 1.18 : 1;
  const r = f.s.r * big, px = f.s.px * big, py = f.s.py * big, gap = f.s.gap;
  const items = listItems(spec), W = WORDS[spec.lang] || WORDS.en;
  const x0 = f.s.m + f.ms + 2, x1 = f.w - x0, fs = f.s.text;
  const L = { ...f, r, px, py, items, bubbles: [], blocks: [], texts: [], lines: [], rects: [], digits: 0, sets: spec.sets, ok: true };
  const block = (list) => { const b = L.bubbles.length; L.bubbles.push(...list); L.blocks.push([b, L.bubbles.length]); };
  const text = (x, y, t, size, o = {}) => L.texts.push({ x, y, t: String(t), size, ...o });

  // --- heading ---
  let y = f.strip.y + f.strip.rows * f.strip.cell + 2.2;
  const mid = f.w / 2, lh = fs * 0.3528 * 1.35;
  if (spec.logo) L.logo = { x: x0, y: y - 0.5, s: f.s.title * 0.3528 * 2 + lh + 1 };
  if (spec.school) { y += lh; text(mid, y - 0.8, spec.school, fs, { a: 'c', max: x1 - x0 - (spec.logo ? 28 : 0) }); }
  y += f.s.title * 0.3528 * 1.25;
  text(mid, y - 0.9, spec.title || 'Untitled test', f.s.title, { a: 'c', b: 1, max: x1 - x0 - (spec.logo ? 28 : 0) });
  if (spec.sub) { y += lh; text(mid, y - 0.8, spec.sub, fs, { a: 'c', max: x1 - x0 }); }
  y += 2.2;

  // --- learner number and set, on the right; name lines on the left ---
  const digits = (spec.classCol ? 1 : 0) + 2, top = y;
  L.digits = digits;
  const idW = digits * px + (spec.classCol ? 2 : 0), setW = spec.sets > 1 ? px + 3 : 0;
  const idX = x1 - idW + px / 2, boxH = px * 0.95;
  const head = top + lh, rowY = head + boxH + 1.2 + py * 0.5;
  const list = [];
  for (let d = 0; d < digits; d++) {
    const x = idX + d * px + (spec.classCol && d > 0 ? 2 : 0);
    L.rects.push({ x: x - px * 0.44, y: head, w: px * 0.88, h: boxH });
    const from = spec.classCol && d === 0 ? 1 : 0;
    for (let v = from; v <= 9; v++) list.push({ k: 'id', i: d, o: v, x, y: rowY + (v - 0) * py * 0.94, t: String(v) });
  }
  block(list);
  const noX = idX + (spec.classCol ? px + 2 : 0) + px / 2;
  text(noX, head - 0.9, W.no, fs * 0.82, { a: 'c' });
  if (spec.classCol) text(idX, head - 0.9 - (f.per == 1 ? 0 : 0), spec.per == 1 ? W.sec : 'Sec.', fs * 0.82, { a: 'c', max: px + 6 });
  L.noBoxes = { x: idX, y: head + boxH * 0.74, px, classCol: !!spec.classCol, size: fs * 1.25 };
  if (spec.sets > 1) {
    const x = idX - px / 2 - setW + px / 2 - 1;
    text(x, head - 0.9, W.set, fs * 0.82, { a: 'c' });
    block(Array.from({ length: spec.sets }, (_, v) => ({ k: 'set', i: 0, o: v, x, y: rowY + v * py * 0.94, t: 'ABCD'[v] })));
  }
  const idBottom = rowY + 9 * py * 0.94 + py * 0.6;

  // name lines
  const nx1 = idX - px / 2 - setW - 4;
  const lineGap = Math.max(lh * 2, (f.per == 1 ? 9.5 : f.per == 2 ? 8.5 : 7.4));
  let ny = head + boxH * 0.9;
  const line = (label, a, b, yy) => { L.lines.push([a, yy, b, yy]); text(a, yy + lh * 0.92, label, fs * 0.82); };
  L.nameAt = { x: x0 + 1, y: ny - 1, size: fs * 1.25, max: nx1 - x0 - 2 };
  line(W.name, x0, nx1, ny); ny += lineGap;
  const half = x0 + (nx1 - x0) * 0.58;
  L.sectionAt = { x: x0 + 1, y: ny - 1, size: fs * 1.15, max: half - x0 - 3 };
  line(W.section, x0, half, ny); line(W.date, half + 3, nx1, ny); ny += lineGap;
  if (spec.classCol && spec.classNames && spec.classNames.length) {
    const s = spec.classNames.slice(0, 9).map((c, i) => `${i + 1} ${c}`).join('   ');
    text(x0, ny - lineGap * 0.28, s, fs * 0.85, { wrap: nx1 - x0, lh: lh }); ny += lh * (f.per == 1 ? 1.6 : 2.4);
  }
  // how to shade
  text(x0, ny + 0.6, W.how, fs * 0.85, { wrap: nx1 - x0, lh });
  const sy = Math.min(idBottom - py * 0.9, ny + lh * (f.per == 1 ? 3 : 4.6));
  L.samples = [{ x: x0 + r, y: sy, on: 1 }, { x: x0 + r + px, y: sy, on: 0, v: 1 }, { x: x0 + r + px * 2, y: sy, on: 0, x_: 1 }, { x: x0 + r + px * 3, y: sy, on: 0, half: 1 }];

  // --- questions ---
  const bodyTop = idBottom + 1.5, bodyBottom = f.h - f.s.m - (f.per == 1 ? 7 : 6);
  const maxOpts = Math.max(1, ...spec.sections.map(s => s.labels.length));
  const numW = f.per == 4 ? 6 : 7.4, colW = numW + maxOpts * px, minGap = f.per == 1 ? 5 : 3.2;
  const cmax = Math.max(1, Math.floor((x1 - x0 + minGap) / (colW + minGap)));
  const headH = py * 0.95, many = spec.sections.length > 1;
  // groups of five stay together
  const groups = [];
  let n = 0;
  spec.sections.forEach((s, si) => {
    for (let k = 0; k < s.count; k += 5) {
      const c = Math.min(5, s.count - k);
      groups.push({ si, first: n, c, head: k === 0 && (many || s.title), h: c * py + (k === 0 && (many || s.title) ? headH : 0) });
      n += c;
    }
  });
  const flow = (H, cap) => {
    const cols = [[]]; let used = 0;
    for (const g of groups) {
      const need = (used ? gap : 0) + g.h;
      if (used && used + need > H + 0.01) { if (cols.length === cap) return null; cols.push([]); used = 0; }
      if (g.h > H + 0.01) return null;
      used += (used ? gap : 0) + g.h; cols[cols.length - 1].push(g);
    }
    return cols;
  };
  const H = bodyBottom - bodyTop, total = items.length;
  const shape = spec.shape && spec.shape !== 'list' ? spec.shape : '';
  if (shape && shape !== 'wave') {
    const setLeft = idX - px / 2 - setW - 3, area = { x0, x1, y0: sy + r * 2.6 + 2, y1: bodyBottom, avoid: { x0: setLeft, y0: 0, x1: f.w, y1: idBottom } };
    const rows = shape === 'wheel' || shape === 'fan' ? spokeBody(area, shape === 'fan') : placedBody(area, shape); if (!rows) return L;
    text(mid, f.h - f.s.m - 1.4, 'TsekMate', fs * 0.8, { a: 'c', g: 1 }); return L;
  }
  function addRows(rows) { for (const w of rows) text(w.x, w.y, w.i + 1, fs * (f.per === 1 ? 1 : 0.95), { a: 'c', b: 1, mid: 1 }); block(rows.flatMap(w => w.at.map(([x, yy], o) => ({ k: 'q', i: w.i, o, x, y: yy, t: items[w.i].labels[o] })))); }
  function spokeBody(area, half) {
    const S = spokes(items, area, { r, px, num: f.per === 4 ? 4.6 : 5.6 }, half); if (!S.rows) { L.ok = false; L.max = S.max; return null; }
    const g = {}; S.rows.forEach(w => (g[w.g] ||= []).push(w)); Object.values(g).forEach(addRows);
    L.circles = S.circles.map(c => [S.center[0], S.center[1], c]);
    if (many) { let n = 0; const lines = spec.sections.map((q, k) => { const a = n + 1; n += q.count; return `${a} to ${n}: ${q.title || 'Part ' + (k + 1)}`; }), w = S.hole * 1.7, yy = half ? S.center[1] - lines.length * lh * 0.6 : S.center[1] - (lines.length - 1) * lh / 2; if (S.hole > 12) lines.forEach((q, k) => text(S.center[0], yy + k * lh, q, fs * 0.85, { a: 'c', max: w })); }
    return true;
  }
  function placedBody(area, kind) {
    const G = groupsOf(items), size = { w: maxOpts * px + numW * 0.8, h: 5 * py }, o = { px, py, num: numW * 0.8 }; let P = kind === 'free' ? spec.places || [] : (kind === 'ring' ? ringPlaces : heartPlaces)(G.length, area, size);
    if (P.length < G.length) { const base = buildLayout({ ...spec, shape: 'list' }); if (!base.ok) { L.ok = false; L.max = base.max; return null; } const c = G.map(([a, n]) => { const b = base.bubbles.filter(q => q.k === 'q' && q.i >= a && q.i < a + n); return [(Math.min(...b.map(q => q.x)) + Math.max(...b.map(q => q.x))) / 2 - o.num / 2, (Math.min(...b.map(q => q.y)) + Math.max(...b.map(q => q.y))) / 2, 0]; }); P = [...P, ...c.slice(P.length)]; }
    L.places = P.slice(0, G.length); L.groups = G.map(([a, n], k) => ({ a, n, p: L.places[k], w: size.w, h: n * py }));
    const from = L.bubbles.length; G.forEach(([a, n], k) => addRows(groupRows(items, a, n, L.places[k], o)));
    const bad = new Set(), q = L.bubbles.slice(from), fixed = L.bubbles.slice(0, from), need = 2 * r + 0.55;
    for (const b of q) { const g = Math.floor(b.i / 5); if (b.x - r < x0 - 1 || b.x + r > x1 + 1 || b.y + r > bodyBottom + 1 || b.y - r < area.y0 - r * 2 || (b.x + r > area.avoid.x0 && b.y - r < idBottom - py * 0.4)) bad.add(g); for (const c of q) if (c !== b && Math.hypot(b.x - c.x, b.y - c.y) < need) { bad.add(g); bad.add(Math.floor(c.i / 5)); } for (const c of fixed) if (Math.hypot(b.x - c.x, b.y - c.y) < need) bad.add(g); }
    // item numbers must stay clear of other circles too
    for (const t of L.texts) if (t.mid) for (const b of q) if (Math.floor(b.i / 5) !== Math.floor((t.t - 1) / 5) && Math.hypot(b.x - t.x, b.y - t.y) < r + 2) bad.add(Math.floor(b.i / 5));
    if (bad.size) { L.ok = false; L.clash = [...bad]; L.max = 0; if (kind !== 'free') return null; } return true;
  }
  let cols = null;
  const start = Math.min(cmax, Math.max(1, total > 10 ? 2 : 1, Math.ceil(total / 25)));
  for (let c = start; c <= cmax && !cols; c++) {
    for (let hh = 5 * py; hh <= H + 0.01 && !cols; hh += py / 2) cols = flow(Math.min(hh, H), c);
    if (!cols) cols = flow(H, c);
  }
  if (!cols) {
    const perCol = Math.floor((H + gap) / (5 * py + gap)) * 5;
    L.ok = false; L.max = Math.max(0, perCol * cmax - (many ? spec.sections.length * 5 : 0));
    return L;
  }
  L.columns = cols.length;
  const sway = shape === 'wave' ? Math.min(f.per === 1 ? 8 : 4.5, Math.max(0, ((x1 - x0) - cols.length * colW) / (cols.length + 1) / 1.6)) : 0;
  if (shape === 'wave' && sway < 2) { L.ok = false; L.max = Math.floor(total / 5) * 5 - 5; return L; }
  const span = x1 - x0, space = cols.length > 1 ? Math.min(f.per === 1 ? 24 : 14, (span - 2 * sway - cols.length * colW) / (cols.length - 1)) : 0;
  let cx = x0 + (span - cols.length * colW - (cols.length - 1) * space) / 2;
  for (const col of cols) {
    let gy = bodyTop + 1;
    for (const g of col) {
      const sec = spec.sections[g.si];
      if (g.head) { text(cx + 0.5, gy + headH * 0.62, sec.title || `Part ${g.si + 1}`, fs * 0.95, { b: 1, max: colW + space * 0.7 }); gy += headH; }
      const bl = [];
      for (let k = 0; k < g.c; k++) {
        const i = g.first + k, yy = gy + (k + 0.5) * py, sx = sway * Math.sin((yy - bodyTop) / (py * 10.6) * 2 * Math.PI);
        text(cx + sx + numW - 2.6, yy, i + 1, fs * 1.08, { a: 'r', b: 1, mid: 1 });
        [...sec.labels].forEach((t, o) => bl.push({ k: 'q', i, o, x: cx + sx + numW + (o + 0.5) * px, y: yy, t }));
      }
      block(bl);
      gy += g.c * py + gap;
    }
    cx += colW + space;
  }
  text(mid, f.h - f.s.m - 1.4, 'TsekMate', fs * 0.8, { a: 'c', g: 1 });
  return L;
}

/** Largest single-section item count that still fits, for the message to the teacher. */
export function maxItems(spec) {
  const one = { ...spec, sections: [{ ...spec.sections[0], count: 200 }] };
  let lo = 5, hi = 200;
  while (lo < hi) { const m = Math.ceil((lo + hi) / 10) * 5; if (m <= lo) break; one.sections[0].count = m; if (buildLayout(one).ok) lo = m; else hi = m - 5; }
  return lo;
}

/* ---------- code strip: 48 cells = version 3, test 20, class 4, number 7, print batch 2, CRC 12 ---------- */
const MASK = [0xA5, 0x3C, 0x96, 0x5A, 0xC3, 0x69];
function crc12(bits) {
  let c = 0xABC;
  for (const b of bits) { const f = ((c >> 11) & 1) ^ b; c = (c << 1) & 0xFFF; if (f) c ^= 0x80F; }
  return c;
}
export function encodeStrip({ test, cls = 0, no = 0, batch = 0 }) {
  const bits = [], put = (v, n) => { for (let i = n - 1; i >= 0; i--) bits.push((v >> i) & 1); };
  put(5, 3); put(test, 20); put(cls, 4); put(no, 7); put(batch, 2);
  put(crc12(bits), 12);
  return bits.map((b, i) => b ^ ((MASK[i >> 3] >> (7 - (i & 7))) & 1));
}
export function decodeStrip(cells) {
  const bits = cells.map((b, i) => b ^ ((MASK[i >> 3] >> (7 - (i & 7))) & 1));
  const get = (a, n) => { let v = 0; for (let i = a; i < a + n; i++) v = v * 2 + bits[i]; return v; };
  if (get(0, 3) !== 5 || crc12(bits.slice(0, 36)) !== get(36, 12)) return null;
  const o = { test: get(3, 20), cls: get(23, 4), no: get(27, 7), batch: get(34, 2) }; return o.no > 99 || o.cls > 9 || (!o.no && (o.cls || o.batch)) ? null : o; // impossible values are damage, not data
}
