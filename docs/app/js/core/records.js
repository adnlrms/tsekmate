/* How records are saved and joined. Each record is a set of small parts, and every part remembers when it was last changed.
   Joining two copies keeps the newer version of each part, so the result is the same on every device, in any order.
     test    one part per setting, per answer key set, per printed layout, per printed number
     class   one part per learner
     result  the first reading never changes; the owner, the set and each corrected item are separate parts */
const J = (v) => (v === undefined ? '' : JSON.stringify(v));
const HEAD = new Set(['id', 't', 'u', 'c', 'fu', 'del']), LIVE = new Set(['ans', 'chk', 'blk', 'cls', 'lrn', 'no', 'idq', 'ok', 'fix']);

/** Finds what the teacher changed by comparing a result with its earlier version. */
function fixes(r, was) {
  const f = { ...(was?.fix || {}), ...(r.fix || {}) }, a0 = was ? was.ans : r.first, gone = (k) => new Set((was?.[k] || []).filter(i => !(r[k] || []).includes(i))), g1 = gone('chk'), g2 = gone('blk');
  r.first.forEach((_, i) => { if (r.ans[i] !== a0[i] || g1.has(i) || g2.has(i)) f[i] = r.ans[i]; }); return f;
}
const whole = (r) => (r.first && r.chk0 && r.blk0 ? r : { ...r, first: r.first || r.ans.slice(), chk0: r.chk0 || r.chk || [], blk0: r.blk0 || r.blk || [] });
export function parts(r, was = null) {
  const o = new Map(); if (!r || r.del) return o; if (r.t === 'res') { r = whole(r); was = was && !was.del ? whole(was) : null; }
  if (r.t === 'res') {
    for (const k in r) if (!HEAD.has(k) && !LIVE.has(k)) o.set(k, r[k]);
    o.set('w', [r.cls ?? null, r.lrn ?? null, r.no || 0, r.idq || '', r.ok || 0]); const f = fixes(r, was); for (const i in f) o.set('fix/' + i, f[i]); return o;
  }
  for (const k in r) {
    if (HEAD.has(k) || r[k] === undefined) continue;
    if (r.t === 'test' && k === 'keys') r.keys.forEach((v, i) => o.set('keys/' + i, v));
    else if (r.t === 'test' && k === 'prints') for (const c in r.prints) o.set('prints/' + c, r.prints[c]);
    else if (r.t === 'test' && k === 'who') (r.who || []).forEach((m, b) => { for (const n in m || {}) o.set(`who/${b}/${n}`, m[n]); });
    else if (r.t === 'class' && k === 'learners') r.learners.forEach(l => o.set('learners/' + l.id, l));
    else o.set(k, r[k]);
  }
  return o;
}
export function build(head, o) {
  const r = { id: head.id, t: head.t }; if (r.t === 'test') Object.assign(r, { keys: [], prints: {}, who: [] }); if (r.t === 'class') r.learners = [];
  const fix = {}; for (const [p, v] of o) { if (v === undefined) continue; const [k, a, b] = p.split('/'); if (a === undefined) r[k] = v; else if (k === 'keys') r.keys[+a] = v; else if (k === 'prints') r.prints[a] = v; else if (k === 'who') (r.who[+a] ||= {})[b] = v; else if (k === 'learners') r.learners.push(v); else if (k === 'fix') fix[a] = v; }
  if (r.t === 'test') { const n = r.spec?.sets || 1; r.keys = Array.from({ length: n }, (_, i) => r.keys[i] || []); r.who = Array.from(r.who, x => x || {}); }
  if (r.t === 'class') r.learners.sort((a, b) => a.no - b.no || (a.id < b.id ? -1 : 1));
  if (r.t === 'res') { const w = r.w || []; delete r.w; Object.assign(r, { cls: w[0], lrn: w[1], no: w[2], idq: w[3] }); if (w[4]) r.ok = w[4]; r.fix = fix; r.ans = (r.first || []).map((v, i) => fix[i] ?? v); r.chk = (r.chk0 || []).filter(i => !(i in fix)); r.blk = (r.blk0 || []).filter(i => !(i in fix)); }
  Object.assign(r, { u: head.u, c: head.c }); if (head.fu && Object.keys(head.fu).length) r.fu = head.fu; return r;
}
const born = (r) => r.c ?? r.u, stamp = (r, o, p) => r.fu?.[p] ?? (o.has(p) ? born(r) : 0);

/** Applies what changed in `now` (compared with `was`, the version the screen started from) to `cur`, the version saved at this moment. */
export function change(now, was, cur, clock) {
  const live = cur && !cur.del ? cur : null, u = Math.max(clock, (cur?.u || 0) + 1), a = parts(now, was || live); if (!live) return build({ id: now.id, t: now.t, u, c: u }, a);
  const b = was ? parts(was) : parts(live), o = parts(live), fu = { ...(live.fu || {}) }; let n = 0;
  for (const p of new Set([...a.keys(), ...b.keys()])) {
    let v = a.get(p); if (J(v) === J(b.get(p))) continue;
    if (p.startsWith('keys/') && was) { const x = b.get(p) || [], y = o.get(p); if (y && v && y.length === v.length && x.length === v.length) v = v.map((q, i) => (q !== x[i] ? q : y[i])); } // only the circles touched here
    v === undefined ? o.delete(p) : o.set(p, v); fu[p] = u; n++;
  }
  return build({ id: live.id, t: live.t, u: n ? u : live.u, c: born(live), fu }, o);
}
/** Joins two copies of one record. The order of the arguments does not matter. */
export function join(x, y) {
  if (x.del || y.del) { if (x.u !== y.u) return x.u > y.u ? x : y; return x.del ? x : y; }
  if (x.t !== y.t) return x.u > y.u || (x.u === y.u && J(x) > J(y)) ? x : y;
  const a = parts(x), b = parts(y), c = Math.max(born(x), born(y)), o = new Map(), fu = {};
  for (const p of new Set([...a.keys(), ...b.keys(), ...Object.keys(x.fu || {}), ...Object.keys(y.fu || {})])) {
    const s = stamp(x, a, p), z = stamp(y, b, p), va = a.get(p), vb = b.get(p); let v = s > z || (s === z && J(va) >= J(vb)) ? va : vb;
    if (p.startsWith('who/') && va !== undefined && vb !== undefined && va !== vb) v = '?'; // printed twice for different learners: ask, never guess
    if (v !== undefined) o.set(p, v); const m = Math.max(s, z); if (m !== c || v === undefined) fu[p] = m;
  }
  return build({ id: x.id, t: x.t, u: Math.max(x.u, y.u), c, fu }, o);
}
export const text = J;
