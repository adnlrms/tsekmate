/* Scoring and class analysis. Pure functions, no screen code. */
import { listItems } from './layout.js';
export const single = (m) => m > 0 && (m & (m - 1)) === 0;
export const bitOf = (m) => Math.log2(m);
export const letters = (m, labels) => [...labels].filter((_, i) => (m >> i) & 1).join('');

export function maxScore(test) { return listItems(test.spec).reduce((s, i) => s + (i.type === 'points' ? i.labels.length - 1 : i.points), 0); }
export function keyReady(test, set = 0) { const k = test.keys?.[set] || []; return listItems(test.spec).every((it, i) => it.type === 'points' || (k[i] > 0 && k[i] < 1 << it.labels.length)); }
export function itemScore(it, ans, key) { if (it.type === 'points') return single(ans) ? bitOf(ans) : 0; return single(ans) && key && (key & ans) ? it.points : 0; }
export function score(test, res) { const k = test.keys?.[res.set || 0] || []; return listItems(test.spec).reduce((s, it, i) => s + itemScore(it, res.ans[i] || 0, k[i]), 0); }

/* Grade descriptors of DepEd Order 015, s. 2026, applied here to the percentage score of one test. */
export const BANDS = [{ min: 90, name: 'Advancing', fil: 'Namumukod-tangi' }, { min: 80, name: 'Benchmarking', fil: 'Napamamalas' }, { min: 75, name: 'Connecting', fil: 'Natutungo' }, { min: 65, name: 'Developing', fil: 'Napauunlad' }, { min: 0, name: 'Emerging', fil: 'Nagsisimula' }];
export const band = (pct) => BANDS.find(b => pct >= b.min - 1e-9) || BANDS[4];
export const mastery = (p) => p >= 0.75 ? 'Mastered' : p >= 0.5 ? 'Nearly mastered' : 'Least mastered';
export const difficulty = (p) => p > 0.85 ? 'Very easy' : p > 0.7 ? 'Easy' : p >= 0.4 ? 'Average' : p >= 0.15 ? 'Difficult' : 'Very difficult';
export function advice(p, d) { if (d < 0) return 'Check the key'; if (d < 0.2) return p > 0.85 ? 'Very easy, keep a few' : 'Revise or replace'; if (d < 0.3) return 'Improve'; return p > 0.85 || p < 0.15 ? 'Revise' : 'Keep'; }

const mean = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0;
export function describe(scores, max) {
  const s = scores.slice().sort((a, b) => a - b), n = s.length, m = mean(s), sd = n > 1 ? Math.sqrt(s.reduce((t, v) => t + (v - m) ** 2, 0) / (n - 1)) : 0;
  return { n, mean: m, sd, mps: max ? m / max * 100 : 0, hi: n ? s[n - 1] : 0, lo: n ? s[0] : 0, median: n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : 0, pass: s.filter(v => v / max * 100 >= 75 - 1e-9).length, bands: BANDS.map(b => s.filter(v => band(v / max * 100) === b).length) };
}
/** set: null = every set together (only the scores), or a set index for item analysis */
export function analyze(test, results, set = 0) {
  const items = listItems(test.spec), max = maxScore(test), all = results.map(r => ({ r, s: score(test, r) })), sum = describe(all.map(a => a.s), max);
  const pool = all.filter(a => (a.r.set || 0) === set).sort((a, b) => b.s - a.s), n = pool.length, k = n < 2 ? 0 : Math.max(1, Math.round(n * 0.27)), key = test.keys?.[set] || [];
  const up = pool.slice(0, k), low = k ? pool.slice(-k) : [];
  const out = items.map((it, i) => {
    const full = it.type === 'points' ? it.labels.length - 1 : it.points, rate = (g) => g.length ? mean(g.map(a => itemScore(it, a.r.ans[i] || 0, key[i]) / full)) : 0;
    const counts = it.labels.map((_, o) => pool.filter(a => a.r.ans[i] === 1 << o).length), blank = pool.filter(a => !a.r.ans[i]).length, p = rate(pool), d = rate(up) - rate(low);
    return { n: i + 1, it, key: key[i] || 0, p, d, counts, blank, multi: n - blank - counts.reduce((x, y) => x + y, 0), right: pool.filter(a => itemScore(it, a.r.ans[i] || 0, key[i]) === full).length, comp: test.comp?.[i] || '' };
  });
  // KR-20 for right/wrong items; Cronbach's alpha gives the same value and also covers teacher-scored items
  let rel = null;
  if (n > 2 && items.length > 1) { const v = (a) => { const m = mean(a); return mean(a.map(x => (x - m) ** 2)); }, tot = v(pool.map(a => a.s)); if (tot > 0) rel = items.length / (items.length - 1) * (1 - items.reduce((s, it, i) => s + v(pool.map(a => itemScore(it, a.r.ans[i] || 0, key[i]))), 0) / tot); }
  const comps = {}; out.forEach(o => { if (o.comp) (comps[o.comp] ||= []).push(o); });
  return { max, ...sum, setN: n, items: out, rel, all, comps: Object.entries(comps).map(([name, a]) => ({ name, p: mean(a.map(x => x.p)), items: a.map(x => x.n) })).sort((a, b) => a.p - b.p) };
}
export const relWord = (r) => r == null ? '' : r >= 0.9 ? 'Excellent' : r >= 0.8 ? 'Very good' : r >= 0.7 ? 'Good for a class test' : r >= 0.6 ? 'Fair, some items need work' : 'Low, review the items';

/** Reads a typed or pasted key. Returns {key} or {why}: when the layout of the text could be understood in more than one way,
    nothing is filled in and the reason is told, because a wrong key that looks complete is worse than no key.
    Understood: ABCDA BCD, "1. A 2. C", one column of answers (an empty row stays an empty item), item numbers beside answers in any order,
    several such pairs of columns side by side, "A/C" for two accepted answers and "*" for a bonus item. */
export function readKey(text, items) {
  const src = String(text).toUpperCase().replace(/\r/g, ''), key = Array(items.length).fill(0), seq = items.map((_, i) => i).filter(i => items[i].type !== 'points'), num = items.some(i => i.type !== 'points' && /\d/.test(i.labels.join('')));
  const ANS = /^(\*|[A-Z0-9](\/[A-Z0-9])*)$/, NO = /^\d{1,3}$/, no = (why) => ({ key: null, why });
  const mask = (tok, it) => { if (tok === '*') return (1 << it.labels.length) - 1; let m = 0; for (const c of tok.split('/')) { const k = it.labels.indexOf(c); if (k < 0) return 0; m |= 1 << k; } return m; }, good = (tok) => ANS.test(tok) && seq.some(i => mask(tok, items[i]));
  const clean = src.replace(/\s*\/\s*/g, '/'); if (!clean.trim()) return no('Type or paste the answers first.');
  const place = (pairs) => { const seen = new Set(); for (const [n, a] of pairs) { if (n < 1 || n > items.length) return no(`The text has item ${n}, but this test has items 1 to ${items.length}.`); if (seen.has(n)) return no(`Item ${n} appears more than once.`); seen.add(n); if (!a || items[n - 1].type === 'points') continue; const m = ANS.test(a) ? mask(a, items[n - 1]) : 0; if (!m) return no(`“${a}” is not one of the choices of item ${n}.`); key[n - 1] = m; } return seen.size ? { key } : no('No answers were found in that text.'); };
  const line = (list) => { if (list.length > seq.length) return no(`There are ${list.length} answers but only ${seq.length} items.`); for (let j = 0; j < list.length; j++) { if (!list[j]) continue; const m = mask(list[j], items[seq[j]]); if (!m) return no(`“${list[j]}” is not one of the choices of item ${seq[j] + 1}.`); key[seq[j]] = m; } return key.some(Boolean) ? { key } : no('No answers were found in that text.'); };
  let rows = clean.split('\n').map(r => (r.includes('\t') ? r.split('\t') : r.trim().split(/\s*[,;]\s*|\s+/)).map(c => c.trim())); const empty = (r) => r.every(c => !c); while (rows.length && empty(rows[0])) rows.shift(); while (rows.length && empty(rows[rows.length - 1])) rows.pop();
  // "1." "1)" "1-A" "1.A": a number with a mark is certainly an item number
  const dotted = clean.match(/(?:^|[\s,;])\d{1,3}\s*[.):-]\s*(?:\*|[A-Z0-9](?:\/[A-Z0-9])*)(?=[\s,;]|$)/g) || [];
  if (dotted.length && (dotted.length > 1 || rows.length === 1)) { const rest = clean.replace(/(^|[\s,;])\d{1,3}\s*[.):-]\s*(?:\*|[A-Z0-9](?:\/[A-Z0-9])*)(?=[\s,;]|$)/g, ' ').replace(/(^|[\s,;])\d{1,3}\s*[.):-](?=[\s,;]|$)/g, ' ').replace(/^[^\n\d]*(ITEM|ANSWER|KEY)[^\n]*/gm, '').replace(/[\s,;]+/g, ''); if (rest) return no(`Some of the text could not be read: “${rest.slice(0, 20)}”. Paste only item numbers and answers.`); return place(dotted.map(d => { const m = d.match(/(\d{1,3})\s*[.):-]\s*(.+)$/); return [+m[1], m[2].trim()]; })); }
  if (rows.length === 1) { const c = rows[0].filter(Boolean); if (c.every(good)) return line(c); const flat = c.join(''); if (!c.some(x => /[*/]/.test(x)) && [...flat].every(good)) return line([...flat]); const t = clean.match(/\*|[A-Z0-9](?:\/[A-Z0-9])*/g) || []; if (t.join('') === clean.replace(/[\s,;]/g, '') && t.every(good)) return line(t); return no('Some letters are not choices in this test. Check the text and try again.'); }
  const headed = rows.length > 1 && !rows[0].some(c => c && [...c].every(good)) && !rows[0].some(c => NO.test(c)); if (headed) rows = rows.slice(1); rows = rows.map(r => r.slice()); while (rows.length && empty(rows[0])) rows.shift();
  const w = Math.max(...rows.map(r => r.length)), col = (i) => rows.map(r => r[i] || ''), filled = (c) => c.filter(Boolean), cols = []; for (let i = 0; i < w; i++) if (filled(col(i)).length) cols.push(col(i));
  const counts = (c) => { const v = filled(c).map(Number); return filled(c).every(x => NO.test(x)) && new Set(v).size === v.length && (v.length > 1 ? v.filter((x, i) => i && x === v[i - 1] + 1).length >= (v.length - 1) * 0.5 || Math.max(...v) > 6 : true); }, answers = (c) => filled(c).every(x => ANS.test(x) && !(NO.test(x) && !num));
  if (cols.length === 1) {
    const c = cols[0]; if (c.every(x => !x || ANS.test(x)) && !(!num && c.some(x => NO.test(x)))) return line(c); // one answer on each row
    if (filled(c).every(x => !/[*/]/.test(x) && [...x].every(good))) return line([...filled(c).join('')]); return no('Some rows are not answers. Paste only the column of answers, or item numbers with answers.');
  }
  if (cols.length % 2 === 0 && cols.every((c, i) => (i % 2 ? answers(c) : counts(c)))) { const p = []; for (let i = 0; i < cols.length; i += 2) rows.forEach((_, j) => { if (cols[i][j]) p.push([+cols[i][j], cols[i + 1][j]]); else if (cols[i + 1][j]) p.push([-1, '']); }); if (p.some(x => x[0] < 0)) return no('An answer has no item number beside it.'); return place(p); }
  if (counts(cols[0])) return no('There is more than one column after the item numbers. Paste only the item numbers and the answers of one set.');
  const every = rows.flatMap(r => r.filter(Boolean)); if (every.every(x => good(x) || (!/[*/]/.test(x) && [...x].every(good)))) {
    if (rows.length >= seq.length * 0.8 && cols.length > 1 && every.every(good)) return no('This looks like the keys of several sets side by side. Paste one column at a time.');
    const all = every.flatMap(x => (good(x) ? [x] : [...x])); if (all.length === seq.length) return line(all); return no(`The rows hold ${all.length} answers but the test has ${seq.length} items, so it is not clear which answer goes where. Paste one column of answers, or item numbers with answers.`);
  }
  return no('The layout of this text is not clear. Paste one column of answers, or item numbers with answers.');
}
export const parseKey = (text, items) => readKey(text, items).key || Array(items.length).fill(0);
/** Moves an answer key to a changed design, part by part. Choices that no longer exist are cleared, so the item asks for an answer again. */
export function moveKey(key, from, to) {
  const start = (secs, k) => secs.slice(0, k).reduce((n, q) => n + q.count, 0), out = [];
  to.forEach((q) => { const j = from.findIndex(o => o.sid && o.sid === q.sid), o = from[j], a = j < 0 ? 0 : start(from, j); for (let i = 0; i < q.count; i++) { let m = 0; if (o && i < o.count && o.type === q.type && q.type !== 'points') { const v = key?.[a + i] || 0; m = v === (1 << o.labels.length) - 1 ? (1 << q.labels.length) - 1 : v < 1 << q.labels.length ? v : 0; } out.push(m); } });
  return out;
}
export function moveList(list, from, to) { const start = (k) => from.slice(0, k).reduce((n, q) => n + q.count, 0); return to.flatMap(q => { const j = from.findIndex(o => o.sid && o.sid === q.sid); return Array.from({ length: q.count }, (_, i) => j >= 0 && i < from[j].count ? list?.[start(j) + i] || '' : ''); }); }
/** Reads names pasted from Excel, SF1 or a list. Uses the heading row when there is one; joins separate last and first name columns.
    A leading number is used as the class number. Class numbers go up to 99. */
export function parseNames(text) {
  let no = 0, head = null; const out = []; out.over = 0;
  const KIND = [['no', /^(no|no\.|#|num|number|blg\.?|class no\.?|cn)$/i], ['skip', /^(lrn|learner reference|birth|date of|age\b|address|religion|mother|father|guardian|parent|contact|remarks|ethnic|relationship|barangay|municipality|province|house)/i], ['name', /^(name|learner'?s? name|full name)\b.*\(/i], ['last', /^(last|family|sur|apelyido).*$/i], ['first', /^(first|given|unang).*$/i], ['mid', /^(middle|mi|m\.i\.|gitnang).*$/i], ['sex', /^(sex|gender|kasarian|m\/f)\b.{0,8}$/i], ['name', /^((full|complete|learner'?s?|student'?s?|pupil'?s?) )?(names?|pangalan)( (of|ng) .*)?$|^(learners?|students?|pupils?|mag-aaral)$/i]];
  for (const line of String(text).normalize('NFC').split(/\r?\n/)) {
    const cells = line.split(/\t|;|\|/).map(q => q.trim()); if (!cells.some(Boolean)) continue;
    if (!out.length) { const k = cells.map(q => (KIND.find(([, re]) => q.length < 70 && re.test(q)) || [])[0]), n = k.filter(Boolean).length; if (n > 1 || (n && n === cells.filter(Boolean).length)) { head = k; continue; } }
    if (/^(male|female|boys|girls|lalaki|babae)( learners)?$/i.test(cells.filter(Boolean).join(' '))) continue; // SF1 group rows
    let n = null, sex = '', name = ''; const isSex = (q) => /^(m|f|male|female|lalaki|babae)$/i.test(q), sx = (q) => (/^(m|male|lalaki)$/i.test(q) ? 'M' : 'F'), word = (q) => /\p{L}/u.test(q);
    if (head) { const g = (k) => cells[head.indexOf(k)] || ''; if (/^\d{1,3}\.?$/.test(g('no'))) n = parseInt(g('no'), 10); if (isSex(g('sex'))) sex = sx(g('sex')); name = g('last') || g('first') ? [g('last'), [g('first'), g('mid')].filter(Boolean).join(' ')].filter(Boolean).join(', ') : g('name'); if (n === null) { const q = name.match(/^(\d{1,3})[.)]\s*(.+)$/); if (q) { n = +q[1]; name = q[2]; } } }
    else {
      const c = cells.filter(Boolean), m = c[0].match(/^(\d{1,3})[.)]?(?:\s+(.*))?$/); if (m) { n = +m[1]; if (m[2]) c[0] = m[2]; else c.shift(); }
      const s = c.length > 1 ? c.findIndex(isSex) : -1; if (s >= 0) sex = sx(c.splice(s, 1)[0]); const w = c.filter(word); name = w.length > 1 && !w[0].includes(',') ? w[0] + ', ' + w.slice(1, 3).join(' ') : w[0] || '';
    }
    name = name.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80); if (!word(name)) continue;
    no = n && n > no ? n : no + 1; if (no > 99) { out.over++; continue; } out.push({ no, name, sex });
  }
  return out;
}
