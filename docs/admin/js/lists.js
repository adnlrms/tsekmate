/* Reading lists pasted from Excel, and small facts worked out from the division data. No screens here, so it can be tested alone. */
import { rand } from '../../app/js/core/crypto.js';

const WORDS = ['bangka', 'mangga', 'bituin', 'kawayan', 'dagat', 'palay', 'tala', 'bundok', 'lapis', 'papel', 'ilog', 'araw', 'ulan', 'kahoy', 'silid', 'aklat', 'gabi', 'tulay', 'bato', 'dahon', 'hangin', 'isda', 'sampaguita', 'narra', 'kalabaw', 'bahay', 'tubig', 'pinto', 'bintana', 'saging', 'niyog', 'walis'];
export const tempPass = () => { const b = rand(6), w = (i) => WORDS[b[i] % 32]; return `${w(0)}-${w(1)}-${w(2)}-${w(3)}-${1000 + (b[4] * 256 + b[5]) % 9000}`; };

const clean = (s) => String(s ?? '').replace(/[\s\u00a0]+/g, ' ').trim(), plain = (s) => clean(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const table = (text) => text.replace(/\r/g, '').split('\n').map(l => l.split(/\t|;/).map(c => clean(c.replace(/^"|"$/g, '')))).filter(r => r.some(Boolean));
const isMail = (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s), SCHOOLISH = /\b(elementary|high school|national|integrated|school|academy|college|e\/?s|c\/?es|nhs|shs|jhs|is|ps|mes|ces)\b\.?$/i;

/** A username from a name: "Dela Cruz, Juan P." becomes juan.delacruz. Numbers are added when it is already used. */
export function userFor(name, used) {
  const [last, first] = name.includes(',') ? name.split(',').map(clean) : [name.split(' ').slice(1).join(' '), name.split(' ')[0]], w = (s) => plain(s).replace(/[^a-z0-9 ]/g, '');
  const skip = /^(jr|sr|ii|iii|iv|mr|mrs|ms|dr)$/, f = w(first).split(' ').filter(x => x && !skip.test(x))[0] || '', l = w(last).split(' ').filter(x => !skip.test(x)); if (!name.includes(',')) while (l.length > 1 && l[0].length === 1) l.shift();
  let u = [f, l.join('')].filter(Boolean).join('.').slice(0, 50); if (u.length < 3) u = (u + '.guro').replace(/^\./, ''); let n = 2, x = u; while (used.has(x)) x = u + n++; return x;
}

/** People pasted from Excel. With headings the columns may be in any order; without them they are recognized by what they hold. */
export function readPeople(text, schools = [], taken = []) {
  const rows = table(text); if (!rows.length) return []; const known = new Map(schools.map(s => [plain(s.name), s.name])), used = new Set(taken), n = Math.max(...rows.map(r => r.length)), col = {};
  const KIND = [['user', /^(user ?name|e-?mail|email address|deped ?e-?mail|account)/], ['last', /^(last|family|sur)[ -]?name/], ['first', /^(first|given)[ -]?name/], ['ext', /^(ext|suffix|name ext)/], ['mid', /^(middle|m\.? ?i\.?)/], ['school', /^(school( name)?|station|name of school|office|assignment)$/], ['name', /^(name|full ?name|teacher|name of teacher|teacher'?s? name|complete name)/]];
  const at = rows.findIndex(r => r.filter(c => KIND.some(([, re]) => re.test(plain(c)))).length >= Math.min(2, r.filter(Boolean).length)), body = at >= 0 && at < 6 ? rows.slice(at + 1) : rows;
  if (body !== rows) rows[at].forEach((c, i) => { const k = KIND.find(([k, re]) => re.test(plain(c)) && col[k] === undefined); if (k) col[k[0]] = i; });
  else {
    const share = (i, f) => { const v = body.map(r => r[i]).filter(Boolean); return v.length ? v.filter(f).length / v.length : 0; }, left = [];
    for (let i = 0; i < n; i++) { if (col.user === undefined && share(i, isMail) > 0.5) col.user = i; else if (col.school === undefined && share(i, v => known.has(plain(v)) || SCHOOLISH.test(v)) > 0.5) col.school = i; else if (share(i, v => /\p{L}{2}/u.test(v)) > 0.5) left.push(i); }
    if (left.length === 1 || body.some(r => (r[left[0]] || '').includes(','))) col.name = left[0]; else if (left.length > 1) { col.last = left[0]; col.first = left[1]; }
  }
  const get = (r, k) => (col[k] === undefined ? '' : r[col[k]] || ''), out = [];
  for (const r of body) {
    const name = col.last !== undefined && col.first !== undefined ? clean([get(r, 'last'), [get(r, 'first'), get(r, 'ext'), get(r, 'mid')].filter(Boolean).join(' ')].filter(Boolean).join(', ')) : clean(get(r, 'name')); if (!name || !/\p{L}/u.test(name)) continue;
    const raw = get(r, 'user').toLowerCase(), user = raw || userFor(name, used), sc = get(r, 'school'); used.add(user); out.push({ name: name.slice(0, 80), user, school: known.get(plain(sc)) || sc.slice(0, 100) });
  }
  return out;
}
export const badUser = (u) => !/^[a-z0-9._@-]{3,60}$/.test(u);

/** Schools pasted from Excel: name, school ID and district, in any order. */
export function readSchools(text) {
  const rows = table(text); if (!rows.length) return []; const n = Math.max(...rows.map(r => r.length)), col = {}, KIND = [['code', /^(school ?id|id|beis)/], ['district', /^(district|municipality|cluster)/], ['name', /^(school( name)?|name)/]];
  const head = rows[0].filter(c => KIND.some(([, re]) => re.test(plain(c)) && plain(c).length < 24)).length >= Math.min(2, rows[0].filter(Boolean).length), body = head ? rows.slice(1) : rows;
  if (head) rows[0].forEach((c, i) => { const k = KIND.find(([k, re]) => re.test(plain(c)) && col[k] === undefined); if (k) col[k[0]] = i; });
  else { const v = (i) => body.map(r => r[i]).filter(Boolean), score = (i, f) => (v(i).length ? v(i).filter(f).length / v(i).length : 0), words = []; for (let i = 0; i < n; i++) if (col.code === undefined && score(i, x => /^\d{5,7}$/.test(x)) > 0.5) col.code = i; else if (score(i, x => /\p{L}{2}/u.test(x)) > 0.5) words.push(i); words.sort((a, b) => score(b, x => SCHOOLISH.test(x)) - score(a, x => SCHOOLISH.test(x)) || a - b); col.name = words[0]; col.district = words[1]; }
  const seen = new Set(), out = []; for (const r of body) { const g = (k) => (col[k] === undefined ? '' : r[col[k]] || ''), name = g('name').slice(0, 100), k = plain(name); if (!name || seen.has(k)) continue; seen.add(k); out.push({ name, code: g('code').slice(0, 20), district: g('district').slice(0, 80) }); } return out;
}

/** School years start in June. A result belongs to the year its test was given. */
export const yearOf = (r) => { const d = /^\d{4}-\d{2}/.test(r.testDate) ? r.testDate : new Date(new Date(r.when).getTime() + 8 * 3600e3).toISOString(), y = +d.slice(0, 4), a = +d.slice(5, 7) >= 6 ? y : y - 1; return `${a}-${a + 1}`; };
export const thisYear = (now = Date.now()) => yearOf({ testDate: '', when: now });
/** MPS weighted by the number of takers. */
export const mpsOf = (list) => { const t = list.reduce((s, x) => s + x.takers, 0); return { t, mps: t ? list.reduce((s, x) => s + x.mps * x.takers, 0) / t : 0 }; };
export const groupBy = (list, k) => { const m = new Map(); for (const x of list) { const g = x[k] || 'Not stated'; (m.get(g) || m.set(g, []).get(g)).push(x); } return [...m].map(([name, l]) => ({ name, n: l.length, ...mpsOf(l) })).sort((a, b) => a.mps - b.mps); };
/** waiting: has a temporary password; expired: it no longer works; old accounts: no school on the list. */
export const stateOf = (u, now = Date.now()) => (!u.active ? 'inactive' : !u.mustChange ? 'active' : u.tempUntil && u.tempUntil < now ? 'expired' : 'waiting');
