import test from 'node:test'; import assert from 'node:assert/strict';
import { buildLayout, encodeStrip, decodeStrip, maxItems } from '../docs/app/js/core/layout.js';
import { analyze, score, parseKey, parseNames, describe, band, keyReady } from '../docs/app/js/core/stats.js';
import { listItems } from '../docs/app/js/core/layout.js';
import { SPECS, SHAPED } from './make-pdf.mjs';
const T = { spec: { paper: 'a4', per: 1, sets: 1, lang: 'en', sections: [{ type: 'choice', count: 4, labels: 'ABCD', points: 1 }, { type: 'points', count: 1, labels: '0123', points: 1 }] }, keys: [[1, 2, 4, 8 | 1, 0]] };
test('code strip survives round trip and rejects any single damaged cell', () => {
  for (let i = 0; i < 500; i++) { const o = { test: Math.floor(Math.random() * 2 ** 20), cls: i % 10, no: 1 + i % 99, batch: i % 4 }, b = encodeStrip(o); assert.deepEqual(decodeStrip(b), o); for (let k = 0; k < 48; k++) { const c = b.slice(); c[k] ^= 1; assert.equal(decodeStrip(c), null); } }
});
test('every layout stays on the paper and no two circles touch', () => {
  for (const s of Object.values(SPECS)) { const L = buildLayout(s); assert.ok(L.ok); assert.equal(L.items.length, s.sections.reduce((a, b) => a + b.count, 0));
    for (const b of L.bubbles) assert.ok(b.x - L.r > L.s.m && b.x + L.r < L.w - L.s.m && b.y + L.r < L.h - L.s.m, 'off paper');
    for (let i = 0; i < L.bubbles.length; i++) for (let j = i + 1; j < L.bubbles.length; j++) assert.ok(Math.hypot(L.bubbles[i].x - L.bubbles[j].x, L.bubbles[i].y - L.bubbles[j].y) > 2 * L.r + 0.2); }
  assert.ok(!buildLayout({ ...SPECS.quiz20q, sections: [{ type: 'choice', count: 90, labels: 'ABCD' }] }).ok);
  assert.ok(maxItems(SPECS.te50) >= 60);
});
test('shaped sheets: every size either fits cleanly or says how many items do', () => {
  let fit = 0; for (const shape of ['wheel', 'fan', 'wave', 'heart', 'free']) for (const paper of ['a4', 'letter', 'long']) for (const per of [1, 2, 4]) for (const count of [5, 7, 10, 15, 20, 25, 30, 40, 50, 60, 80]) for (const labels of ['TF', 'ABCD', 'ABCDEF']) for (const sets of [1, 4]) {
    const L = buildLayout({ paper, per, sets, lang: 'both', classCol: sets > 1, classNames: ['A', 'B'], school: 'S', title: 'T', sub: 'x', shape, sections: [{ type: 'choice', title: '', count, labels, points: 1 }] }); if (!L.ok) { assert.ok(L.max >= 0 || L.clash); continue; } fit++;
    assert.equal(L.bubbles.filter(b => b.k === 'q').length, count * labels.length); const m = L.s.m;
    for (let i = 0; i < L.bubbles.length; i++) { const b = L.bubbles[i]; assert.ok(b.x - L.r > m && b.x + L.r < L.w - m && b.y + L.r < L.h - m && b.y - L.r > L.strip.y + 6, `${shape} ${paper} ${per} ${count} off paper`); for (const [ex, ey] of L.edges) assert.ok(Math.hypot(b.x - ex, b.y - ey) > L.r + 2.2, 'touches an edge mark'); for (let j = i + 1; j < L.bubbles.length; j++) assert.ok(Math.hypot(b.x - L.bubbles[j].x, b.y - L.bubbles[j].y) > 2 * L.r + 0.2, `${shape} ${paper} ${per} ${count} ${labels} circles touch`); }
  } assert.ok(fit > 400, 'fits ' + fit); for (const k in SHAPED) assert.ok(buildLayout(SHAPED[k]).ok, k);
});
test('scoring: right, wrong, blank, double, two accepted answers, teacher-scored', () => {
  assert.equal(score(T, { ans: [1, 2, 4, 8, 8] }), 7); assert.equal(score(T, { ans: [1, 2, 4, 1, 1] }), 4); assert.equal(score(T, { ans: [2, 0, 6, 9, 0] }), 0); assert.ok(keyReady(T));
});
test('MPS, spread and item statistics match hand computation', () => {
  const d = describe([10, 20, 30, 40], 50); assert.equal(d.mps, 50); assert.equal(d.median, 25); assert.ok(Math.abs(d.sd - 12.90994) < 1e-4); assert.equal(d.pass, 1);
  const q = { spec: { sections: [{ type: 'choice', count: 3, labels: 'AB', points: 1 }] }, keys: [[1, 1, 1]] };
  const a = analyze(q, [[1, 1, 1], [1, 1, 2], [1, 2, 2], [2, 2, 2]].map(ans => ({ ans })));
  assert.deepEqual(a.items.map(i => i.p), [0.75, 0.5, 0.25]); assert.deepEqual(a.items.map(i => i.d), [1, 1, 1]);
  assert.ok(Math.abs(a.rel - 0.75) < 1e-9); // KR-20 = 3/2 * (1 - (.1875+.25+.1875)/1.25)
  assert.equal(band(90).name, 'Advancing'); assert.equal(band(74.99).name, 'Developing'); assert.equal(band(75).name, 'Connecting');
});
test('answer keys can be typed or pasted in the usual ways', () => {
  const it = listItems({ sections: [{ type: 'choice', count: 5, labels: 'ABCD' }] });
  for (const s of ['abcda', 'A B C D A', '1. A 2. B 3. C 4. D 5. A', 'A\nB\nC\nD\nA', '1\tA\n2\tB\n3\tC\n4\tD\n5\tA', '1) a, 2) b, 3) c, 4) d, 5) a']) assert.deepEqual(parseKey(s, it), [1, 2, 4, 8, 1], s);
  assert.deepEqual(parseKey('A/C * B', it), [5, 15, 2, 0, 0]);
});
test('name lists from Excel, numbered lists and plain text', () => {
  assert.deepEqual([...parseNames('1\tDela Cruz, Juan\tM\n2\tSantos, Maria\tF')], [{ no: 1, name: 'Dela Cruz, Juan', sex: 'M' }, { no: 2, name: 'Santos, Maria', sex: 'F' }]);
  assert.deepEqual(parseNames('Name\nPeña, Ana\n\n5. Reyes, Leo').map(x => [x.no, x.name]), [[1, 'Peña, Ana'], [5, 'Reyes, Leo']]);
});

import { rankLenses } from '../docs/app/js/core/camera.js';
test('the main rear lens is chosen on common phones', () => {
  const v = (...l) => l.map((label, i) => ({ kind: 'videoinput', label, deviceId: 'd' + i })), pick = (...l) => rankLenses(v(...l))[0].label;
  assert.equal(pick('Front Camera', 'Back Ultra Wide Camera', 'Back Triple Camera', 'Back Camera', 'Back Telephoto Camera', 'Back Dual Wide Camera'), 'Back Camera');
  assert.equal(pick('camera2 1, facing front', 'camera2 2, facing back', 'camera2 0, facing back', 'camera2 4, facing back'), 'camera2 0, facing back');
  assert.equal(pick('FaceTime HD Camera'), 'FaceTime HD Camera'); assert.equal(pick('Front Camera', 'Back Camera'), 'Back Camera');
});

import { moveKey } from '../docs/app/js/core/stats.js'; import { decide } from '../docs/app/js/core/omr.js';
test('stress finding: pasted keys follow item numbers and never slide', () => {
  const d = listItems({ sections: [{ type: 'choice', count: 8, labels: '1234' }] }), a = listItems({ sections: [{ type: 'choice', count: 5, labels: 'ABCD' }] });
  assert.deepEqual(parseKey('1\t3\n2\t1\n3\t4\n4\t2\n5\t2\n6\t3\n7\t1\n8\t4', d), [4, 1, 8, 2, 2, 4, 1, 8]); assert.deepEqual(parseKey('A\nB\n\nD\nA', a), [1, 2, 0, 8, 1]); assert.deepEqual(parseKey('3\tC\n1\tA\n2\tB', a), [1, 2, 4, 0, 0]);
});
test('stress finding: class lists with headings and separate name columns', () => {
  assert.deepEqual([...parseNames('No.\tName\tSex\n1\tCruz, Ana\tF')], [{ no: 1, name: 'Cruz, Ana', sex: 'F' }]); assert.equal(parseNames('Last Name\tFirst Name\nCruz\tAna')[0].name, 'Cruz, Ana'); assert.equal(parseNames(Array.from({ length: 105 }, (_, i) => 'Learner ' + 'abcdefghij'[i % 10] + i).join('\n')).over, 6);
});
test('stress finding: a changed design keeps each answer with its item and drops choices that are gone', () => {
  const A = [{ sid: 'x', type: 'choice', count: 3, labels: 'ABCD' }, { sid: 'y', type: 'choice', count: 2, labels: 'TF' }];
  assert.deepEqual(moveKey([8, 2, 15, 1, 2], A, [{ ...A[0], count: 2, labels: 'ABC' }, A[1]]), [0, 2, 1, 2]); assert.deepEqual(moveKey([8, 2, 15, 1, 2], A, [A[1], { ...A[0], count: 4 }]), [1, 2, 8, 2, 15, 0]);
  assert.ok(!keyReady({ spec: { sections: [{ type: 'choice', count: 1, labels: 'ABC' }] }, keys: [[8]] }));
});
test('stress finding: faint sheets with one darker crossed-out mark, or black class numbers', () => {
  const L = buildLayout({ ...SPECS.te50, classCol: false }), ring = new Uint8Array(L.bubbles.length).fill(1);
  for (const m of [0.24, 0.3, 0.37, 0.5, 0.8]) { const d = L.bubbles.map(b => b.k === 'id' ? (b.o === 2 ? 1 : 0.03) : b.o === b.i % 4 ? m + (b.i % 7) * 0.005 : 0.03); L.bubbles.forEach((b, i) => { if (b.k === 'q' && b.i === 20) d[i] = b.o === 0 ? Math.min(1, m + 0.27) : b.o === 1 ? m : 0.03; });
    const r = decide(L, d, ring); assert.ok(r.flags[20], 'crossed-out item must be asked, mark ' + m); r.answers.forEach((v, i) => { if (i !== 20) { assert.equal(v, 1 << (i % 4)); assert.equal(r.flags[i], '', 'clean item flagged at ' + m); } }); }
});
