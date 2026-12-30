/* What the app knows: classes, tests, templates, results. Sits between the vault and the screens. */
import * as V from './vault.js';
import { buildLayout, itemCount } from './layout.js';
import { score, maxScore, keyReady, moveKey, moveList } from './stats.js';

export { TYPES, GRADES, TERMS, PRESETS, blankSpec } from './presets.js';
export const settings = () => V.get('settings') || { id: 'settings', t: 'set', teacher: V.info()?.name || '', school: '', idle: 15, sound: true };
export const saveSettings = (o) => V.put({ ...settings(), ...o });
export const tests = () => V.list('test').sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.made - a.made);
export const classes = () => V.list('class').sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
export const templates = () => V.list('tpl');
let idx = null, idxAt = -1; const NONE = { list: [], ask: new Map() };
export const same = (a, b) => a.reduce((n, v, i) => n + (v === b[i] ? 1 : 0), 0) / (a.length || 1);
/* Questions about whose sheet it is are worked out from the sheets themselves every time, never stored, so every device asks the same ones.
     the reading was not clear (missing, unsure, section, set, nolearner)
     dup    another sheet already counts for this learner
     again  it looks like a sheet the teacher already gave to someone else */
function group(list) {
  const ask = new Map(), first = (a, b) => (b.ok ? 1 : 0) - (a.ok ? 1 : 0) || a.at - b.at || (a.id < b.id ? -1 : 1), who = new Map(), from = new Map();
  list.sort(first);
  for (const r of list) { if (r.org) (from.get(r.org) || from.set(r.org, []).get(r.org)).push(r); if (r.idq) { ask.set(r.id, { q: r.idq }); continue; } const k = (r.cls || '') + '|' + (r.lrn || 'n' + r.no), m = who.get(k); if (m) ask.set(r.id, { q: 'dup', twin: m.id }); else who.set(k, r); }
  for (const g of from.values()) for (const r of g) { if (r.ok || ask.has(r.id)) continue; const o = g.find(x => x !== r && !ask.has(x.id) && (x.ok || first(x, r) < 0) && (x.cls !== r.cls || x.lrn !== r.lrn) && (x.set || 0) === (r.set || 0) && same(x.first, r.first) >= 0.9); if (o) ask.set(r.id, { q: 'again', twin: o.id }); }
  return { list, ask };
}
function groupOf(testId) { if (idxAt !== V.stamp()) { idx = new Map(); for (const r of V.list('res')) (idx.get(r.test) || idx.set(r.test, []).get(r.test)).push(r); idxAt = V.stamp(); } let g = idx.get(testId); if (!g) return NONE; if (Array.isArray(g)) idx.set(testId, g = group(g)); return g; }
export const results = (testId) => groupOf(testId).list.slice();
/** {q, twin}: the open question about whose sheet this is; q is '' when there is none */
export const ask = (r) => groupOf(r.test).ask.get(r.id) || { q: '' };
/** Sheets that count in scores and statistics: only those whose owner and set are settled. */
export const counted = (testId) => { const g = groupOf(testId); return g.list.filter(r => !g.ask.has(r.id)); };
export const blanks = (r) => (r.blk || []).length;
export const needsCheck = (r) => !!ask(r).q || r.chk.length > 0 || blanks(r) > 0;
export const toCheck = (r) => (ask(r).q ? 1 : 0) + r.chk.length + (blanks(r) ? 1 : 0);
export const learnerOf = (r) => V.get(r.cls)?.learners.find(l => l.id === r.lrn) || null;
export const whoIs = (r) => learnerOf(r)?.name || (r.no ? `Class No. ${r.no}` : 'Unknown learner');

/** The full sheet definition: the saved design plus what is printed in the heading. */
export function sheetSpec(t) {
  const s = settings(), names = t.classes.map(id => V.get(id)?.name || '');
  return { ...t.spec, title: t.title, school: t.spec.showSchool ? s.school : '', logo: t.spec.showSchool && !!s.logo && !!s.school, sub: [t.subject, t.grade, t.term].filter(Boolean).join(', '), classNames: names };
}
/** Once sheets are printed the geometry is frozen with the test, so later edits to names or settings cannot move a circle. */
export const frozen = (t) => t.sheet || sheetSpec(t);
/** The code printed on the sheets is worked out from the exact positions of the circles. Two different layouts can never share a code,
    even when one test is printed from two devices that have not synced yet. */
async function codeOf(t, spec, salt = 0) {
  const L = buildLayout(spec), sig = [t.id, salt, L.key, L.sets, L.digits, ...L.bubbles.map(b => [b.k, b.i, b.o, b.x.toFixed(1), b.y.toFixed(1)].join())].join('|');
  const h = new DataView(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sig))), c = h.getUint32(0) & 0xFFFFF; return c && !V.list('test').some(o => o.id !== t.id && prints(o)[c]) ? c : codeOf(t, spec, salt + 1);
}
/** Every layout of this test that may exist on paper: {code: sheet} */
const printed = (t) => Object.keys(t.prints || {}).length > 0;
export const prints = (t) => (printed(t) ? t.prints : t.sheet && t.code ? { [t.code]: t.sheet } : {});
export async function freeze(t) { if (!t.sheet) { const s = sheetSpec(t), c = await codeOf(t, s); t.sheet = s; t.code = c; t.prints = { ...prints(t), [c]: s }; await V.put(t); } return t; }
export const layoutOf = (t, r = null) => buildLayout((r?.code && prints(t)[r.code]) || frozen(t));

/** Remembers which learner each printed number belongs to, so renumbering the class later cannot move a score to someone else.
    When a number now means another learner, the new sheets get a new print batch. Returns the batch, or -1 when the four batches are used up. */
export async function namePrints(t, people) {
  const who = structuredClone(t.who || []); let b = printed(t) ? 0 : 1; // sheets printed before this record was kept stay in batch 0
  for (; b < 4; b++) { const m = who[b] || {}; if (people.every(p => !m[p.cls + ':' + p.no] || m[p.cls + ':' + p.no] === p.id)) break; } if (b > 3) return -1;
  who[b] = { ...(who[b] || {}) }; people.forEach(p => { who[b][p.cls + ':' + p.no] = p.id; }); t.who = who; await V.put(t); return b;
}
/** A copy to work on, or an edited design, keeps each answer with its own item. */
export function redesign(t, from) { const n = itemCount(t.spec); t.keys = Array.from({ length: t.spec.sets }, (_, i) => (from ? moveKey(from.keys[i], from.spec.sections, t.spec.sections) : Array(n).fill(0))); t.comp = from ? moveList(from.comp, from.spec.sections, t.spec.sections) : t.comp || []; t.sheet = null; t.code = 0; t.prints = {}; t.who = []; return t; }
export function copyTest(t) { const n = structuredClone(t); for (const k of ['id', 'u', 'c', 'fu']) delete n[k]; n.title += ' (copy)'; n.made = Date.now(); n.sheet = null; n.code = 0; n.prints = {}; n.who = []; return n; }
export async function deleteTest(t) { await V.del(t.id, ...results(t.id).map(r => r.id)); }
export async function deleteClass(c) { for (const t of tests()) if (t.classes.includes(c.id)) for (const r of results(t.id)) if (r.cls === c.id) { r.cls = null; r.lrn = null; r.idq = 'nolearner'; delete r.ok; await V.put(r); } await V.del(c.id); }
export function roster(t) { return t.classes.flatMap((id, i) => { const c = V.get(id); return c ? c.learners.map(l => ({ ...l, cls: c.id, clsName: c.name, idx: i + 1 })) : []; }); }
export function progress(t) { const g = groupOf(t.id), n = roster(t).length, d = g.list.filter(r => !['dup', 'again'].includes(ask(r).q)).length; return { done: d, of: Math.max(n, d), known: n > 0, all: g.list.length, check: g.list.filter(needsCheck).length }; }
export const isReady = (t) => Array.from({ length: t.spec.sets }, (_, i) => i).every(i => keyReady(t, i));

const mark = (v) => { let a = 0xdeadbeef, b = 0x41c6ce57; for (const c of JSON.stringify(v)) { const k = c.charCodeAt(0); a = Math.imul(a ^ k, 2654435761); b = Math.imul(b ^ k, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
/** Files one scanned sheet. Nothing that is already saved is ever replaced:
      - the same picture file again is skipped;
      - a sheet printed with a name, read again: the first reading stays, and items the two readings disagree on are put to the teacher;
      - every other sheet is saved on its own. If its owner already has one, `ask` turns it into a question.
    The record's name comes from what is on the paper, so one paper scanned on two devices becomes one record after a sync.
    fh: fingerprint of the uploaded picture. forClass is used only for blank sheets without a section column. */
export async function fileScan(t, sheet, { src, forClass = null, fh = '' }) {
  const all = results(t.id); if (fh) { const old = all.find(r => r.fh === fh); if (old) return { res: old, status: 'same' }; }
  const named = sheet.code.no > 0, sp = prints(t)[sheet.code.test] || frozen(t), digits = sheet.digits.slice(), batch = sheet.code.batch || 0; let idq = '', no = 0, idx = 0;
  if (named) { no = sheet.code.no; idx = sheet.code.cls || 1; }
  else {
    if (sp.classCol) idx = digits.shift(); else idx = t.classes.length === 1 ? 1 : forClass ? t.classes.indexOf(forClass) + 1 : 0;
    if (digits.some(d => d < 0)) idq = 'missing'; else no = digits[0] * 10 + digits[1];
    if (!idq && sheet.idFlag === 'unsure') idq = 'unsure';
    if (!idq && !no) idq = 'missing';
    if (t.classes.length && !(idx > 0)) idq ||= 'section';
  }
  const cls = idx > 0 ? t.classes[idx - 1] || null : null, list = (cls && V.get(cls)?.learners) || [], owner = named ? t.who?.[batch]?.[idx + ':' + no] : null;
  let lr = owner ? list.find(l => l.id === owner) || null : list.find(l => l.no === no) || null; if (owner === '?' || (named && !owner && t.who?.length && !Object.keys(t.who[batch] || {}).length)) { lr = null; idq = 'twoprints'; } // the second case: printed before this list was kept, then printed again
  if (!idq && t.classes.length && !lr) idq = 'nolearner'; if (lr) no = lr.no;
  const flg = {}, chk = [], blk = []; sheet.flags.forEach((f, i) => { if (f === 'blank') blk.push(i); else if (f) { flg[i] = f; chk.push(i); } });
  const set = t.spec.sets > 1 ? sheet.set : 0, first = sheet.answers.slice(); if (t.spec.sets > 1 && sheet.setFlag) idq ||= 'set';
  const org = named ? `n${idx}:${sheet.code.no}:${batch}` : idq === 'missing' || idq === 'unsure' ? '' : `s${sp.classCol ? idx : t.classes.length > 1 ? forClass || '' : ''}:${no}`;
  if (named) {
    const old = all.find(r => r.org === org && (r.set || 0) === set && same(r.first, first) >= 0.9);
    if (old) { const odd = first.map((v, i) => i).filter(i => first[i] !== old.first[i] && !(i in (old.fix || {})) && !old.chk.includes(i)); if (!odd.length) return { res: old, status: 'same' }; old.chk0 = [...(old.chk0 || []), ...odd]; old.chk = [...old.chk, ...odd]; old.flg = { ...old.flg }; odd.forEach(i => { old.flg[i] = 'differ'; }); await V.put(old); return { res: old, status: 'differ' }; }
  }
  const askBlank = settings().askBlank !== false, res = { t: 'res', test: t.id, code: sheet.code.test, org, named, src, at: Date.now(), cls, lrn: lr?.id || null, no, idq, set, first, ans: first.slice(), flg, chk0: chk, chk: chk.slice(), blk0: askBlank ? blk : [], blk: askBlank ? blk.slice() : [] }; if (fh) res.fh = fh;
  res.id = `${t.id}.${mark([org || 'lost', set, first])}`; if (V.get(res.id)) res.id += '~' + V.newId().slice(0, 5);
  await V.put(res); const q = ask(res).q; return { res, status: q === 'dup' || q === 'again' ? q : 'new' };
}
export const FLAG_TEXT = { light: 'Faint or partly shaded', ringed: 'Looks circled, not shaded', differ: 'Two scans of this sheet read it differently', erased: 'Looks erased', double: 'Two or more shaded', unread: 'Hidden by glare or a stray mark' };
export const ID_TEXT = { missing: 'The Class No. circles are blank or double-shaded', unsure: 'The Class No. circles are not clear', section: 'The section is not known', nolearner: 'No learner has this number in the class', dup: 'Another sheet already has this learner or class number', again: 'This looks like a sheet you already gave to another learner', twoprints: 'This sheet was printed more than once, maybe for different learners. Check the name', set: 'The Set circle is not clear' };

export function summaryFor(t, an, clsName, clsId) { return { id: t.id + (clsId ? '-' + clsId : ''), title: t.title, subject: t.subject, grade: t.grade, term: t.term, type: t.type, section: clsName || '', takers: an.n, items: itemCount(t.spec), max: an.max, mean: Math.round(an.mean * 100) / 100, mps: Math.round(an.mps * 100) / 100, bands: an.bands, rates: t.spec.sets === 1 ? an.items.map(i => i.p) : [], date: t.date }; }
export { score, maxScore };
