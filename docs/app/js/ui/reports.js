/* Excel workbook, printable PDF report, learner slips. */
import { Pdf, textWidth } from '../core/pdf.js';
import { xlsx } from '../core/xlsx.js';
import { analyze, score, letters, band, BANDS, mastery, difficulty, advice, relWord, itemScore } from '../core/stats.js';
import * as M from '../core/model.js';
import { divisionName } from '../core/cloud.js';
import { CONFIG } from '../../config.js';
import { day, num, ranges } from './dom.js';
const ansText = (it, a) => !a ? '-' : letters(a, it.labels);
const secName = (r) => r.cls ? M.classes().find(c => c.id === r.cls)?.name || '' : '';
const order = (a, b) => secName(a.r).localeCompare(secName(b.r), undefined, { numeric: true }) || (a.r.no || 999) - (b.r.no || 999);
const v2 = (n) => Math.round(n * 100) / 100;

export function workbook(t, rs, scope) {
  const st = M.settings(), A = analyze(t, rs, 0), items = A.items.map(i => i.it), rows = A.all.slice().sort(order);
  const info = [[{ v: t.title, s: 'b' }], [[st.school, t.subject, t.grade, t.term, t.type, day(t.date), scope].filter(Boolean).join(' | ')], []];
  const sheets = [
    { name: 'Scores', rows: [...info, ['Section', 'No.', 'Learner', ...(t.spec.sets > 1 ? ['Set'] : []), 'Score', 'Out of', 'Percent', 'Band', 'To check'], ...rows.map(({ r, s }) => [secName(r), r.no || '', M.whoIs(r), ...(t.spec.sets > 1 ? ['ABCD'[r.set]] : []), s, A.max, { v: s / A.max, s: 'pct' }, band(s / A.max * 100).name, M.needsCheck(r) ? 'Yes' : ''])], head: 3, freeze: 4, widths: [16, 6, 32, 8, 8, 10, 14, 10, 10] },
    { name: 'Summary', rows: [...info, ['Measure', 'Value'], ['Learners', A.n], ['Mean score', v2(A.mean)], ['MPS', v2(A.mps)], ['Highest', A.hi], ['Lowest', A.lo], ['Median', A.median], ['Standard deviation', v2(A.sd)], ['Scored 75% or higher', A.pass], ...(A.rel == null ? [] : [['Reliability (KR-20 / alpha)', v2(A.rel)]]), [], [{ v: 'Percentage band (DO 015, s. 2026 descriptors)', s: 'b' }, { v: 'Learners', s: 'b' }], ...BANDS.map((b, i) => [`${b.name} (${b.fil}), ${b.min} and up`, A.bands[i]])], head: 3, widths: [46, 14] },
  ];
  for (let s = 0; s < t.spec.sets; s++) {
    const a = s ? analyze(t, rs, s) : A; if (!a.setN) continue; const L = [...new Set(items.flatMap(i => i.labels))], tag = t.spec.sets > 1 ? ' Set ' + 'ABCD'[s] : '';
    sheets.push({ name: 'Item analysis' + tag, rows: [...info, ['Item', 'Key', 'Correct', '% correct', 'Mastery', 'Difficulty', 'Discrimination', 'What to do', ...L.map(l => 'Chose ' + l), 'Blank', 'Double', 'Competency'], ...a.items.map(i => [i.n, i.it.type === 'points' ? 'Teacher' : letters(i.key, i.it.labels), i.right, { v: i.p, s: 'pct' }, mastery(i.p), difficulty(i.p), v2(i.d), advice(i.p, i.d), ...L.map(l => { const k = i.it.labels.indexOf(l); return k < 0 ? '' : i.counts[k]; }), i.blank, i.multi, i.comp])], head: 3, freeze: 4, freezeCol: 1, widths: [6, 8, 9, 10, 16, 14, 14, 20, ...L.map(() => 8), 8, 8, 40] });
    const g = rows.filter(x => (x.r.set || 0) === s), key = t.keys?.[s] || [];
    sheets.push({ name: 'Answers' + tag, rows: [...info, ['Section', 'No.', 'Learner', 'Score', ...items.map((_, i) => i + 1)], ['', '', { v: 'Answer key', s: 'b' }, '', ...items.map((it, i) => it.type === 'points' ? '' : letters(key[i] || 0, it.labels))], ...g.map(({ r, s: sc }) => [secName(r), r.no || '', M.whoIs(r), sc, ...items.map((it, i) => ({ v: ansText(it, r.ans[i]), s: it.type === 'points' ? '' : itemScore(it, r.ans[i], key[i]) ? 'good' : 'bad' }))])], head: 3, freeze: 5, freezeCol: 4, widths: [16, 6, 30, 7, ...items.map(() => 4.5)] });
  }
  return xlsx(sheets);
}

/* ---------- PDF ---------- */
function paper(title) {
  const pdf = new Pdf(title), W = 210, H = 297, m = 15; let p, y, n = 0;
  const o = {
    pdf, m, W, get y() { return y; }, set y(v) { y = v; }, get p() { return p; },
    page() { p = pdf.page(W, H).at(0, 0); n++; y = m; p.line(m, H - 13, W - m, H - 13, 0.15, 0.6); p.text(m, H - 9, CONFIG.credit, 7, 'l', 0, 0.4); p.text(W - m, H - 9, `TsekMate, page ${n}`, 7, 'r', 0, 0.4); },
    need(h) { if (y + h > H - 17) { o.page(); return true; } return false; },
    para(t, size = 10, b = 0, gray = 0.1) { let line = ''; for (const w of String(t).split(' ')) { if (line && textWidth(line + ' ' + w, size, b) * 0.3528 > W - 2 * m) { o.need(size * 0.5); y += size * 0.46; p.text(m, y, line, size, 'l', b, gray); line = w; } else line = line ? line + ' ' + w : w; } o.need(size * 0.5); y += size * 0.46; p.text(m, y, line, size, 'l', b, gray); },
    table(cols, rows, size = 8.5) {
      const rh = size * 0.56, head = () => { p.rect(m, y, W - 2 * m, rh + 0.6, 0.9); let x = m; for (const c of cols) { p.text(c.r ? x + c.w - 1.5 : x + 1.5, y + rh * 0.74, c.t, size, c.r ? 'r' : 'l', 1, 0.05); x += c.w; } y += rh + 0.6; };
      o.need(rh * 3); head();
      for (const r of rows) { if (o.need(rh)) head(); let x = m; cols.forEach((c, i) => { let t = String(r[i] ?? ''); while (t.length > 2 && textWidth(t, size) * 0.3528 > c.w - 2.5) t = t.slice(0, -2) + '…'; p.text(c.r ? x + c.w - 1.5 : x + 1.5, y + rh * 0.74, t, size, c.r ? 'r' : 'l', 0, 0.05); x += c.w; }); y += rh; p.line(m, y, W - m, y, 0.08, 0.8); }
    },
  };
  o.page(); return o;
}
function heading(o, t, scope, logo) {
  const st = M.settings(), c = o.W / 2; if (logo) o.p.image(logo, o.m, o.y, 20, 20); o.y += 4;
  if (divisionName()) { o.p.text(c, o.y, divisionName(), 9, 'c', 0, 0.25); o.y += 4.6; } if (st.school) { o.p.text(c, o.y, st.school, 11, 'c', 1, 0.05); o.y += 6.5; }
  o.p.text(c, o.y, t.title, 14, 'c', 1, 0); o.y += 5.2; o.p.text(c, o.y, [t.subject, t.grade, t.term, t.type, day(t.date), scope].filter(Boolean).join('  |  '), 9, 'c', 0, 0.25); o.y += 7;
}
export function reportPdf(t, rs, scope, logo) {
  const A = analyze(t, rs, 0), o = paper('Test report: ' + t.title); heading(o, t, scope, logo);
  const w = (o.W - 2 * o.m) / 5; [['MPS', num(A.mps, 2)], ['Mean', `${num(A.mean, 2)} / ${A.max}`], ['Learners', A.n], ['75% and up', A.pass], ['High / low', `${A.hi} / ${A.lo}`]].forEach(([l, v], i) => { o.p.text(o.m + w * i, o.y + 4, l, 8, 'l', 0, 0.35); o.p.text(o.m + w * i, o.y + 10, v, 13, 'l', 1, 0); }); o.y += 17;
  if (A.rel != null) o.para(`Reliability (KR-20 / alpha): ${num(A.rel, 2)}. ${relWord(A.rel)}.`, 9);
  o.y += 4; o.para('Percentage scores by DO 015, s. 2026 descriptor', 10.5, 1); o.y += 2.5;
  o.table([{ t: 'Descriptor', w: 70 }, { t: 'Percent', w: 40 }, { t: 'Learners', w: 30, r: 1 }, { t: 'Share', w: 40, r: 1 }], BANDS.map((b, i) => [`${b.name} (${b.fil})`, `${b.min} to ${i ? num(BANDS[i - 1].min - 0.01, 2) : 100}`, A.bands[i], A.n ? num(A.bands[i] / A.n * 100) + '%' : '']));
  for (let s = 0; s < t.spec.sets; s++) {
    const a = s ? analyze(t, rs, s) : A; if (!a.setN) continue; o.y += 6; o.need(30); o.para('Item analysis' + (t.spec.sets > 1 ? ', Set ' + 'ABCD'[s] : ''), 10.5, 1); o.y += 2.5;
    o.table([{ t: 'Item', w: 11, r: 1 }, { t: 'Key', w: 13 }, { t: 'Correct', w: 16, r: 1 }, { t: '%', w: 14, r: 1 }, { t: 'Mastery', w: 28 }, { t: 'Difficulty', w: 24 }, { t: 'Discr.', w: 14, r: 1 }, { t: 'What to do', w: 36 }, { t: 'Most chosen wrong', w: 24 }], a.items.map(i => { let k = -1; i.counts.forEach((c, j) => { if (!((i.key >> j) & 1) && c && (k < 0 || c > i.counts[k])) k = j; }); return [i.n, i.it.type === 'points' ? 'Teacher' : letters(i.key, i.it.labels), i.right, num(i.p * 100, 0), mastery(i.p), difficulty(i.p), num(i.d, 2), advice(i.p, i.d), i.it.type === 'points' || k < 0 ? '' : `${i.it.labels[k]} (${i.counts[k]})`]; }), 8);
  }
  if (A.comps.length) { o.y += 6; o.need(30); o.para('By competency, weakest first', 10.5, 1); o.y += 2.5; o.table([{ t: 'Competency', w: 110 }, { t: 'Items', w: 40 }, { t: '% correct', w: 30, r: 1 }], A.comps.map(c => [c.name, ranges(c.items), num(c.p * 100)])); }
  o.y += 6; o.need(30); o.para('Scores', 10.5, 1); o.y += 2.5;
  o.table([{ t: 'No.', w: 12, r: 1 }, { t: 'Learner', w: 72 }, { t: 'Section', w: 34 }, { t: 'Score', w: 18, r: 1 }, { t: '%', w: 16, r: 1 }, { t: 'Band', w: 28 }], A.all.slice().sort(order).map(({ r, s }) => [r.no || '', M.whoIs(r), secName(r), s, num(s / A.max * 100, 0), band(s / A.max * 100).name]));
  o.need(28); o.y += 16; o.p.line(o.m, o.y, o.m + 65, o.y, 0.2, 0.2); o.p.text(o.m, o.y - 1.2, st0(), 10, 'l', 1, 0.05); o.p.text(o.m, o.y + 4, 'Teacher', 8, 'l', 0, 0.3); o.p.line(120, o.y, 185, o.y, 0.2, 0.2); o.p.text(120, o.y + 4, 'School Head', 8, 'l', 0, 0.3);
  return o.pdf.bytes();
}
const st0 = () => M.settings().teacher || '';
/** Six result slips to a page, to cut and hand back. */
export function slipsPdf(t, rs) {
  const pdf = new Pdf('Result slips: ' + t.title), max = M.maxScore(t), items = analyze(t, [], 0).items.map(i => i.it), list = rs.map(r => ({ r })).sort(order), W = 210, H = 297, cw = W / 2, ch = H / 3;
  for (let i = 0; i < list.length; i += 6) {
    const p = pdf.page(W, H).at(0, 0); p.dash(cw, 0, cw, H); p.dash(0, ch, W, ch); p.dash(0, 2 * ch, W, 2 * ch);
    list.slice(i, i + 6).forEach(({ r }, k) => {
      const x = (k % 2) * cw + 9, w = cw - 18; let y = Math.floor(k / 2) * ch + 12; const s = score(t, r), key = t.keys?.[r.set || 0] || [], cut = (v, z, b, m = w) => { v = String(v); while (v.length > 3 && textWidth(v, z, b) * 0.3528 > m) v = v.slice(0, -2) + '…'; return v; };
      p.text(x, y, cut(t.title, 10, 1), 10, 'l', 1, 0); y += 4.4; p.text(x, y, cut([t.subject, t.term, day(t.date)].filter(Boolean).join(', '), 8), 8, 'l', 0, 0.35); y += 8;
      p.text(x, y, cut(M.whoIs(r), 11, 1), 11, 'l', 1, 0); y += 4.4; p.text(x, y, [secName(r), r.no && 'No. ' + r.no].filter(Boolean).join(', '), 8, 'l', 0, 0.35); y += 11;
      p.text(x, y, `${s} / ${max}`, 20, 'l', 1, 0); p.text(x + w, y, `${num(s / max * 100, 0)}%  ${band(s / max * 100).name}`, 10, 'r', 0, 0.1); y += 7;
      const wrong = items.map((it, j) => it.type !== 'points' && !itemScore(it, r.ans[j], key[j]) ? `${j + 1}: ${ansText(it, r.ans[j])} (${letters(key[j] || 0, it.labels)})` : null).filter(Boolean);
      p.text(x, y, wrong.length ? 'To review. Your answer, then the right one:' : 'Every item is correct.', 8, 'l', 1, 0.15); y += 4.2; const col = 4, z = wrong.length > 40 ? 6 : 7.5, lh = z * 0.44;
      wrong.slice(0, 4 * Math.floor((Math.floor(k / 2) * ch + ch - 5 - y) / lh)).forEach((v, j) => p.text(x + (j % col) * (w / col), y + Math.floor(j / col) * lh, v, z, 'l', 0, 0.1));
    });
  }
  return pdf.bytes();
}
