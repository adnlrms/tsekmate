import test from 'node:test'; import assert from 'node:assert/strict'; import { change, join } from '../docs/app/js/core/records.js'; import { readKey, parseNames } from '../docs/app/js/core/stats.js'; import { listItems } from '../docs/app/js/core/layout.js';
let seed = 7; const R = (n) => (seed = (seed * 16807) % 2147483647) % n, C = (x) => JSON.parse(JSON.stringify(x)), norm = (r) => JSON.stringify(r, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
const base = { test: () => ({ id: 't', t: 'test', title: 'T', subject: 'S', spec: { sets: 2 }, classes: ['c'], keys: [[1, 1, 1], [2, 2, 2]], prints: { 11: { a: 1 } }, who: [{ '1:3': 'x' }] }), class: () => ({ id: 'c', t: 'class', name: 'Rizal', learners: [{ id: 'a', no: 1, name: 'A' }, { id: 'b', no: 2, name: 'B' }] }), res: () => ({ id: 'r', t: 'res', test: 't', first: [1, 2, 4, 0], ans: [1, 2, 4, 0], chk0: [1], chk: [1], blk0: [3], blk: [3], flg: { 1: 'light' }, cls: 'c', lrn: 'a', no: 1, idq: '', set: 0, at: 5 }) };
function edit(r) { if (r.t === 'test') [() => { r.title = 'T' + R(9); }, () => { r.keys[R(2)][R(3)] = 1 << R(4); }, () => { r.subject = 'S' + R(9); }, () => { r.prints[R(3) + 20] = { a: R(3) }; }, () => { r.prints = {}; }, () => { (r.who[R(2)] ||= {})['1:' + R(4)] = 'l' + R(3); r.who = Array.from(r.who, x => x || {}); }][R(6)](); else if (r.t === 'class') [() => { r.learners.push({ id: 'n' + R(50), no: R(90), name: 'N' + R(9) }); r.learners = [...new Map(r.learners.map(l => [l.id, l])).values()]; }, () => { r.learners.pop(); }, () => { r.name = 'R' + R(9); }, () => { if (r.learners[0]) r.learners[0].name = 'Z' + R(9); }][R(4)](); else [() => { const i = R(4); r.ans[i] = 1 << R(4); r.chk = r.chk.filter(c => c !== i); r.blk = r.blk.filter(c => c !== i); }, () => { r.lrn = 'l' + R(4); r.ok = 1 + R(99); r.idq = ''; }, () => { r.blk = []; }][R(3)](); return r; }
test('joining copies gives the same result in any order, on any number of devices, with wrong clocks', () => {
  for (const kind of ['test', 'class', 'res']) for (let run = 0; run < 1500; run++) {
    const s0 = change(base[kind](), null, null, 100), dev = [C(s0), C(s0), C(s0)], skew = [0, R(2) ? 5000 : 0, R(2) ? -90 : 0]; let clock = 200;
    for (let k = 0; k < 8; k++) { const d = R(3); clock += R(5); if (R(4) === 0) dev[d] = C(join(dev[d], dev[R(3)])); else { const was = C(dev[d]); dev[d] = change(edit(C(dev[d])), was, dev[d], clock + skew[d]); } }
    const [a, b, c] = dev, x = join(join(a, b), c), y = join(a, join(c, b)), z = join(c, join(b, a)); assert.equal(norm(x), norm(y), kind); assert.equal(norm(x), norm(z), kind); assert.equal(norm(join(x, a)), norm(x)); assert.equal(norm(join(x, x)), norm(x));
  }
});
test('an open screen saves only what was touched on it', () => {
  const s0 = change(base.test(), null, null, 100), mine = C(s0), was = C(s0), other = change({ ...C(s0), title: 'New', keys: [[1, 1, 1], [8, 8, 8]] }, s0, s0, 200); mine.keys[0][1] = 4; const r = change(mine, was, other, 300); assert.deepEqual(r.keys, [[1, 4, 1], [8, 8, 8]]); assert.equal(r.title, 'New');
});
test('corrections on two devices are both kept, and a rescan cannot undo them', () => {
  const s0 = change(base.res(), null, null, 100), a = C(s0), b = C(s0); a.ans[0] = 8; b.ans[2] = 2; b.blk = []; const j = join(change(a, s0, s0, 200), change(b, s0, s0, 150)); assert.deepEqual(j.ans, [8, 2, 2, 0]); assert.deepEqual(j.blk, []); assert.deepEqual(j.chk, [1]);
});
test('dropped print layouts stay dropped; one printed number for two learners becomes a question', () => {
  const s0 = change(base.test(), null, null, 100), e = change({ ...C(s0), prints: {} }, s0, s0, 200); assert.deepEqual(join(e, s0).prints, {}); const p = change({ ...C(s0), who: [{ '1:3': 'x', '1:4': 'q' }] }, s0, s0, 200), q = change({ ...C(s0), who: [{ '1:3': 'x', '1:4': 'z' }] }, s0, s0, 300); assert.equal(join(p, q).who[0]['1:4'], '?'); assert.equal(join(q, p).who[0]['1:3'], 'x');
});
test('a key is filled in only when the text has one meaning', () => {
  const A = (n) => listItems({ sections: [{ type: 'choice', count: n, labels: 'ABCD' }] }), N = (n) => listItems({ sections: [{ type: 'choice', count: n, labels: '1234' }] }), L = (t, i) => { const r = readKey(t, i); return r.key ? r.key.map(m => (m ? [...i[0].labels].filter((_, k) => m >> k & 1).join('') : '-')).join('') : 'NO'; };
  assert.equal(L('1\tA\t5\tB\n2\tB\t6\tA\n3\tC\t7\tD\n4\tD\t8\tC', A(8)), 'ABCDBADC'); assert.equal(L('1 A 5 B\n2 B 6 A\n3 C 7 D\n4 D 8 C', A(8)), 'ABCDBADC'); assert.equal(L('1\t3\t5\t2\n2\t1\t6\t4\n3\t4\t7\t1\n4\t2\t8\t3', N(8)), '31422413');
  assert.equal(L('1\tA\tB\n2\tB\tC\n3\tC\tD\n4\tD\tA', A(4)), 'NO'); assert.equal(L('A\tB\nB\tC\nC\tD\nD\tA', A(4)), 'NO'); assert.equal(L('1\t3\t1\n2\t1\t1\n3\t4\t1\n4\t2\t1', N(4)), 'NO'); assert.equal(L('1\tA\n2\tB\n2\tC', A(4)), 'NO'); assert.equal(L('A E C D', A(4)), 'NO'); assert.equal(L('ABCDA', A(4)), 'NO'); assert.equal(L('1. A 2. B extra', A(4)), 'NO');
  assert.equal(L('A B C D\nB C D A', A(8)), 'ABCDBCDA'); assert.equal(L('ABCDA\nBCD', A(8)), 'ABCDABCD'); assert.equal(L('No.\tAnswer\n1\tA\n2\t\n3\tC', A(3)), 'A-C');
});
test('SF1 headings', () => {
  const r = parseNames('LRN\tNAME (Last Name, First Name, Middle Name)\tSex (M/F)\tBIRTH DATE (mm/dd/yyyy)\tAGE as of October 31\tRELIGION\n123456789012\tCRUZ,ANA,PEREZ\tF\t01/02/2014\t12\tCatholic\n123456789013\tREYES,LEO,TAN\tM\t03/04/2014\t12\tIslam'); assert.deepEqual([...r].map(x => [x.no, x.name, x.sex]), [[1, 'CRUZ,ANA,PEREZ', 'F'], [2, 'REYES,LEO,TAN', 'M']]);
});
