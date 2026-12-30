/* A screen may hold one list inside a record (a key, a learner). After any save it must still be the real one. */
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const s = readFileSync(new URL('../docs/app/js/core/vault.js', import.meta.url), 'utf8'), a = s.indexOf('const obj = (v)'), b = s.indexOf('/** Saves. A screen may hold');
const refill = new Function('arr', s.slice(a, b) + '; return refill;')(Array.isArray);
test('lists held by a screen stay part of the record', () => {
  const t = { keys: [[1, 1], [2, 2]], spec: { sections: [{ count: 2 }] } }, k = t.keys[0]; refill(t, { keys: [[4, 1], [8, 2]], spec: { sections: [{ count: 2 }] }, u: 5 });
  assert.equal(t.keys[0], k); k[1] = 8; assert.deepEqual(t.keys, [[4, 8], [8, 2]]);
});
test('a held learner never turns into someone else when the order changes', () => {
  const c = { learners: [{ id: 'a', no: 1 }, { id: 'b', no: 2 }] }, x = c.learners[0]; refill(c, { learners: [{ id: 'n', no: 1 }, { id: 'a', no: 2 }] });
  assert.equal(x.id, 'a'); assert.equal(x.no, 2); assert.equal(c.learners[1], x); assert.deepEqual(c.learners.map(l => l.id), ['n', 'a']);
});
test('random shapes always end up equal to the saved version', () => {
  let z = 7; const R = (n) => (z = (z * 48271) % 2147483647) % n, mk = (d) => { const q = R(d > 2 ? 2 : 5); return q === 0 ? R(9) : q === 1 ? 'x' + R(3) : q === 2 ? Array.from({ length: R(4) }, () => mk(d + 1)) : q === 3 ? Object.fromEntries(Array.from({ length: R(4) }, () => ['k' + R(4), mk(d + 1)])) : Array.from(new Set(Array.from({ length: R(5) }, () => R(5))), id => ({ id: 'i' + id, v: mk(d + 1) })); };
  for (let i = 0; i < 5000; i++) { const o = { a: mk(0), b: mk(0) }, r = { a: mk(0), c: mk(0) }, want = JSON.parse(JSON.stringify(r)); refill(o, r); assert.deepEqual(o, want); }
});
test('one list used for two answer keys is split when saved', () => {
  const K = [1, 2], t = { keys: [K, K] }; refill(t, { keys: [[1, 2], [1, 2]] }); t.keys[0][0] = 8; assert.deepEqual(t.keys, [[8, 2], [1, 2]]);
});
