/* Shaped answer areas: round, half round, wave, heart, and "arrange it yourself".
   Each function returns rows [{i, x, y (number position), at:[[x,y] for every choice]}] in groups of up to five, or null when it does not fit. */
export const SHAPES = { list: 'Columns', wheel: 'Round', fan: 'Half round', wave: 'Wave', heart: 'Heart', free: 'My own' };

/** The free area: under the name lines, but beside and below the number circles. */
function biggest(area, test) { let best = null; for (let r = Math.min(area.x1 - area.x0, area.y1 - area.y0) ; r > 18; r -= 1) { best = test(r); if (best) return best; } return null; }
const hitsBox = (cx, cy, r, b) => { const x = Math.max(b.x0, Math.min(cx, b.x1)), y = Math.max(b.y0, Math.min(cy, b.y1)); return Math.hypot(cx - x, cy - y) < r; };

/** Items as spokes of a wheel (or a half wheel), in as many rings as needed. */
export function spokes(items, area, o, half) {
  const { r, px, num } = o, opts = Math.max(...items.map(i => i.labels.length)), pitch = 2 * r + 1.05, gap = 1.5, band = opts * px, n = items.length;
  const place = biggest(area, (d) => {
    const R = half ? d : d / 2, w = half ? 2 * R : 2 * R; if (w > area.x1 - area.x0) return null;
    for (let cy = half ? area.y1 - r - 1 : area.y1 - R; cy >= area.y0 + R - 0.01; cy -= 1.5) for (const cx of [(area.x0 + area.x1) / 2, area.x0 + R]) if (cx + R <= area.x1 + 0.01 && !hitsBox(cx, cy, R, area.avoid)) return { cx, cy, R };
    return null;
  });
  if (!place) return { rows: null, max: 0 };
  const sweep = half ? Math.PI : 2 * Math.PI, rings = []; let out = place.R, cap = 0;
  while (out - num - band > r * 2.2) { const rin = out - num - band + px / 2, per = 5 * pitch + gap, room = sweep * rin + (half ? gap : 0), c = Math.floor(room / per) * 5 + (n < 5 ? Math.floor((room % per) / pitch) : 0); if (c > 0) rings.push({ out, rin, c }); cap += c; out = rin - px / 2 - 3; }
  if (cap < n) return { rows: null, max: cap };
  let use = 1, sum = rings[0].c; while (sum < n) sum += rings[use++].c;
  const rows = [], circles = []; let left = n, i = 0;
  for (let k = 0; k < use; k++) {
    const rest = rings.slice(k, use).reduce((s, q) => s + q.c, 0), take = k === use - 1 ? left : Math.min(rings[k].c, Math.ceil(left * rings[k].c / rest / 5) * 5); let R = rings[k];
    // few items: pull the ring in so the wheel does not look empty
    if (use === 1 && !half) { const need = (Math.ceil(take / 5) * (5 * pitch + gap)) / sweep, rin = Math.min(R.rin, Math.max(need * 1.22, r * 6)); R = { rin, out: rin - px / 2 + band + num }; }
    const g = Math.ceil(take / 5), unit = sweep / (take + g * 0.42 * (half ? (g - 1) / g : 1)), a0 = half ? Math.PI : -Math.PI / 2;
    for (let j = 0; j < take; j++, i++) { const a = a0 + (j + Math.floor(j / 5) * 0.42 + 0.5) * unit, c = Math.cos(a), s = Math.sin(a), rn = R.rin + (items[i].labels.length - 1) * px + r + num * 0.55; rows.push({ i, g: Math.floor(j / 5) + k * 100, x: place.cx + c * rn, y: place.cy + s * rn, at: items[i].labels.map((_, q) => [place.cx + c * (R.rin + q * px), place.cy + s * (R.rin + q * px)]) }); }
    if (!half) { circles.push(R.rin - px / 2 - 0.9); if (k === 0) circles.push(R.out + 0.6); } left -= take;
  }
  return { rows, max: cap, center: [place.cx, place.cy], hole: rings[use - 1].rin - px / 2 - 2, circles: circles.filter(c => c > 3 && c <= place.R + 0.7) };
}

/** A straight group of five, turned by `deg` and centred at x, y. Letters stay upright. */
export function groupRows(items, first, count, [x, y, deg = 0], o) {
  const { px, py, num } = o, a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), w = Math.max(...items.slice(first, first + count).map(i => i.labels.length)) * px + num, h = count * py, P = (u, v) => [x + u * c - v * s, y + u * s + v * c], rows = [];
  for (let k = 0; k < count; k++) { const v = -h / 2 + (k + 0.5) * py, n = P(-w / 2 + num * 0.42, v); rows.push({ i: first + k, x: n[0], y: n[1], at: items[first + k].labels.map((_, q) => P(-w / 2 + num + (q + 0.5) * px, v)) }); }
  return rows;
}
export function groupsOf(items) { const g = []; for (let i = 0; i < items.length; i += 5) g.push([i, Math.min(5, items.length - i)]); return g; }

/** Starting places for groups around a heart outline. */
export function heartPlaces(n, area, size) {
  const pts = [], X0 = area.x0 + size.w / 2, X1 = area.x1 - size.w / 2, top = Math.max(area.y0, area.avoid.y1) + size.h / 2 + 1, bottom = area.y1 - size.h / 2, cx = (X0 + X1) / 2;
  for (let i = 0; i <= 400; i++) { const t = -Math.PI / 2 * 0 + i / 400 * 2 * Math.PI, hx = 16 * Math.sin(t) ** 3, hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t); pts.push([cx + hx / 16 * (X1 - X0) / 2, top + (11.95 - hy) / 28.95 * (bottom - top)]); }
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const at = (d) => { let i = len.findIndex(l => l >= d); if (i < 0) i = pts.length - 1; return pts[i]; };
  // starting off-centre keeps groups out of the notch and the tip
  let best = null, score = -1; for (let o = 0; o < 1; o += 0.05) { const p = Array.from({ length: n }, (_, k) => at(((k + o) / n) * len[400])); let m = 1e9; for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) m = Math.min(m, Math.max(Math.abs(p[a][0] - p[b][0]) / size.w, Math.abs(p[a][1] - p[b][1]) / size.h)); if (m > score) { score = m; best = p; } }
  return best.map(([x, y]) => [+x.toFixed(1), +y.toFixed(1), 0]);
}

/** Starting places for groups around an oval. */
export function ringPlaces(n, area, size) {
  const y0 = Math.max(area.y0, area.avoid.y1) + size.h / 2 + 1, y1 = area.y1 - size.h / 2, cx = (area.x0 + area.x1) / 2, cy = (y0 + y1) / 2, rx = (area.x1 - area.x0 - size.w) / 2, ry = (y1 - y0) / 2;
  const pts = [], len = [0]; for (let i = 0; i <= 360; i++) { const a = -Math.PI / 2 + i / 180 * Math.PI; pts.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]); if (i) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
  return Array.from({ length: n }, (_, k) => { const p = pts[len.findIndex(l => l >= k / n * len[360])] || pts[0]; return [+p[0].toFixed(1), +p[1].toFixed(1), 0]; });
}
