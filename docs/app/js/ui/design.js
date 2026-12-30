/* The sheet designer: parts, shape, paper and a live preview. Used for a teacher's test and for official templates. */
import { h, mount, btn, field, input, select, choice, toggle, toast, plural, fromSvg, svgEl } from './dom.js';
import { newId } from '../core/crypto.js';
import { buildLayout, itemCount, maxItems, PAPERS, PER_PAGE, LABEL_SETS } from '../core/layout.js';
import { SHAPES } from '../core/shapes.js';
import { sheetSvg } from '../core/draw.js';
const LABEL_NAMES = { ABCD: 'A to D', ABCDE: 'A to E', ABC: 'A to C', AB: 'A or B', ABCDEF: 'A to F', 1234: '1 to 4', TF: 'True / False (T F)', TM: 'Tama / Mali (T M)' };

/** t holds the design in t.spec. sheet() returns the full sheet definition with its heading. */
export function designer(t, { sheet, logo = null, school = '', onColumn }) {
  const prev = h('div.paper'), msg = h('p.fit', { role: 'status' }), opts = h('div.opts-panel'), secs = h('div'); let tm; const later = () => { clearTimeout(tm); tm = setTimeout(paint, 120); };
  let picked = 0;
  function paint() {
    const sp = sheet(), L = buildLayout(sp), free = t.spec.shape === 'free' && L.groups; prev.replaceChildren();
    if (L.ok || free) prev.append(fromSvg(sheetSvg(L, { code: t.code || 0, logo: logo && sp.logo ? { url: logo } : null })));
    if (free) { t.spec.places = L.places.map(p => p.slice()); arrange(prev.firstChild, L); }
    prev.className = 'paper ' + (L.ok || free ? 'per' + L.per : 'none');
    if (L.ok) { msg.className = 'fit'; msg.textContent = `${plural(itemCount(t.spec), 'item')}, ${PAPERS[t.spec.paper].name}, ${PER_PAGE[t.spec.per].toLowerCase()}`; }
    else {
      const m = L.clash ? 0 : t.spec.sections.length === 1 && (t.spec.shape || 'list') === 'list' ? maxItems(sp) : L.max; msg.className = 'fit bad';
      msg.textContent = free ? 'Groups in red overlap or sit outside the answer area. Move them apart.' : m > 0 ? `These items do not fit. This design holds about ${m}. Use fewer items, fewer sheets per page, or another shape.` : 'There is no room for this shape. Use fewer items, fewer sheets per page, or another shape.';
    }
    return L.ok;
  }
  /* Drag groups of five on the preview. Arrow keys move the selected group, too. */
  function arrange(svg, L) {
    const P = t.spec.places, bad = new Set(L.clash || []), pt = (e) => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()); return [p.x, p.y]; }; svg.classList.add('arrange'); picked = Math.min(picked, P.length - 1);
    L.groups.forEach((g, k) => {
      const r = svgEl('rect', { x: -g.w / 2 - 1.5, y: -g.h / 2 - 1.5, width: g.w + 3, height: g.h + 3, rx: 2, class: 'grp' + (bad.has(k) ? ' clash' : '') + (k === picked ? ' on' : ''), transform: `translate(${g.p[0]} ${g.p[1]}) rotate(${g.p[2] || 0})`, tabindex: 0, role: 'button', 'aria-label': `Items ${g.a + 1} to ${g.a + g.n}. Drag or use the arrow keys to move.` });
      r.addEventListener('pointerdown', (e) => { e.preventDefault(); picked = k; svg.querySelectorAll('.grp').forEach(x => x.classList.toggle('on', x === r)); r.setPointerCapture(e.pointerId); const a = pt(e), o = P[k].slice(); const move = (m) => { const b = pt(m); P[k] = [Math.round(o[0] + b[0] - a[0]), Math.round(o[1] + b[1] - a[1]), o[2] || 0]; r.setAttribute('transform', `translate(${P[k][0]} ${P[k][1]}) rotate(${P[k][2]})`); }; r.addEventListener('pointermove', move); const end = () => { r.removeEventListener('pointermove', move); paint(); }; r.addEventListener('pointerup', end, { once: true }); r.addEventListener('pointercancel', end, { once: true }); });
      r.addEventListener('keydown', (e) => { const d = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key]; if (!d) return; e.preventDefault(); picked = k; P[k] = [P[k][0] + d[0], P[k][1] + d[1], P[k][2] || 0]; paint(); prev.querySelectorAll('.grp')[k].focus(); });
      svg.append(r);
    });
  }
  const turn = (d) => { const p = t.spec.places[picked]; if (!p) return; p[2] = d ? ((p[2] || 0) + d) % 360 : 0; paint(); };
  const startFrom = (shape) => { if (shape === 'list') t.spec.places = []; else { const L = buildLayout({ ...sheet(), shape }); if (!L.places) return toast('There is no room for that shape. Use fewer items or bigger paper.', { kind: 'bad' }); t.spec.places = L.places.map(p => p.slice()); } paint(); };
  function shapeBox() {
    const s = t.spec, cur = s.shape || 'list'; return h('div', choice('Shape of the answer area', Object.entries(SHAPES), cur, (v) => { if (v === 'free' && !s.places?.length && cur !== 'free' && cur !== 'list') { const L = buildLayout({ ...sheet(), shape: cur }); if (L.places) s.places = L.places.map(p => p.slice()); } s.shape = v; drawOpts(); later(); }),
      cur === 'free' && h('div.note', h('p', h('b', 'Drag the groups on the preview'), ' into any shape you like. Select a group, then turn it.'), h('div.row', btn('Turn left', () => turn(-15), { ic: 'rotate' }), btn('Turn right', () => turn(15), { ic: 'refresh' }), btn('Straighten', () => turn(0))), h('div.row', h('span', 'Start from:'), btn('Columns', () => startFrom('list')), btn('Ring', () => startFrom('ring')), btn('Heart', () => startFrom('heart')))));
  }
  function drawOpts() {
    const s = t.spec, up = (k) => (v) => { s[k] = v; if (k === 'per') s.per = +v; later(); };
    mount(secs, ...s.sections.map((x, i) => h('div.sec', h('div.row',
      field(s.sections.length > 1 ? `Part ${i + 1}: items` : 'Number of items', h('input', { type: 'number', inputmode: 'numeric', min: 1, max: 150, value: x.count, class: 'short', oninput: (e) => { const n = parseInt(e.target.value, 10); if (n > 0 && n <= 150) { x.count = n; later(); } } , onchange: (e) => { e.target.value = x.count; } })),
      field('Kind', select([['choice', 'Choices'], ['points', 'Teacher gives points']], x.type, (v) => { x.type = v; x.labels = v === 'points' ? '012345' : 'ABCD'; x.points = 1; drawOpts(); later(); })),
      x.type === 'choice' ? field('Choices', select(LABEL_SETS.map(l => [l, LABEL_NAMES[l]]), x.labels, (v) => { x.labels = v; later(); })) : field('Highest points', select([[1, '1'], [2, '2'], [3, '3'], [4, '4'], [5, '5']], x.labels.length - 1, (v) => { x.labels = '012345'.slice(0, +v + 1); later(); })),
      x.type === 'choice' && field('Points each', select([1, 2, 3, 4, 5].map(n => [n, String(n)]), x.points, (v) => { x.points = +v; }))),
      s.sections.length > 1 && h('div.row', field('Heading on the sheet', input({ value: x.title, maxlength: 40, placeholder: 'I. Multiple choice', oninput: (e) => { x.title = e.target.value; later(); } })), btn('Remove part', () => { s.sections.splice(i, 1); drawOpts(); later(); }, { ic: 'x', kind: 'quiet' })))),
      s.sections.length < 5 && btn('Add a part', () => { s.sections.push({ sid: newId(), type: 'choice', title: '', count: 10, labels: 'TF', points: 1 }); drawOpts(); later(); }, { ic: 'plus', kind: 'quiet' }));
    mount(opts, secs, shapeBox(),
      choice('Sheets on one page', [[1, 'One'], [2, 'Two'], [4, 'Four']], s.per, up('per')), choice('Paper', Object.entries(PAPERS).map(([k, v]) => [k, k === 'a4' ? 'A4' : k === 'letter' ? 'Short' : 'Long']), s.paper, up('paper')),
      choice('Test sets', [[1, 'One'], [2, 'A, B'], [3, 'A to C'], [4, 'A to D']], s.sets, (v) => { s.sets = +v; later(); }), choice('Words on the sheet', [['en', 'English'], ['fil', 'Filipino'], ['both', 'Both']], s.lang, up('lang')),
      toggle('Large circles', s.big, (v) => { s.big = v; later(); }, 'Easier for Grades 1 to 3'),
      toggle('Section column', s.classCol, (v) => { s.classCol = v; onColumn?.(); later(); }, 'For blank sheets used by more than one section'),
      toggle('Show the school name', s.showSchool, (v) => { s.showSchool = v; later(); }, school));
  }
  return { prev, msg, opts, paint, later, draw: drawOpts, use: (spec) => { t.spec = spec; picked = 0; drawOpts(); paint(); } };
}
