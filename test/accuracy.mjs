// node test/accuracy.mjs dir  : reads simulated photos and reports accuracy
import { readFileSync, writeFileSync } from 'node:fs';
import { buildLayout } from '../docs/app/js/core/layout.js';
import { scan } from '../docs/app/js/core/omr.js';
import { SPECS as S0, SHAPED } from './make-pdf.mjs';
const SPECS = process.argv.includes('shaped') ? SHAPED : S0;
const dir = process.argv[2], T = JSON.parse(readFileSync(dir + '/truth.json')), lay = {}; let c = 1000;
for (const k in SPECS) lay[++c] = { k, L: buildLayout(SPECS[k]) };
const pgm = (f) => { const b = readFileSync(f); let p = 0, t = []; while (t.length < 4) { let s = ''; while (b[p] > 32) s += String.fromCharCode(b[p++]); p++; if (s) t.push(s); } return [new Uint8Array(b.buffer, b.byteOffset + p, t[1] * t[2]), +t[1], +t[2]]; };
let items = 0, silent = 0, flagged = 0, needless = 0, read = 0, idBad = 0, ms = [], st = {}, bad = [], byK = {};
for (const t of T) {
  const [g, w, h] = pgm(t.f), a = performance.now(), r = scan(g, w, h, (id) => lay[id], { live: process.argv[3] === 'live' }); ms.push(performance.now() - a);
  st[r.status] = (st[r.status] || 0) + 1; byK[t.k] ||= [0, 0]; byK[t.k][1]++;
  if (r.status !== 'ok') { bad.push([t.f.slice(-8), t.k, r.status, r.sheets[0] && 'blur ' + r.sheets[0].blur.toFixed(2) + ' ppm ' + r.sheets[0].ppm.toFixed(1), t.pxmm.toFixed(1)].join(' ')); continue; }
  const s = r.sheets[0]; read++; byK[t.k][0]++;
  s.answers.forEach((v, i) => { items++; const want = t.ans['q' + i]; if (v !== want) { if (s.flags[i]) flagged++; else { silent++; bad.push(`${t.f.slice(-8)} ${t.k} item ${i + 1} want ${want} got ${v} T ${s.T.toFixed(2)} dark ${t.dark.toFixed(2)} cov ${t.cover.toFixed(2)} x ` + s.L.bubbles.map((b, j) => b.k === 'q' && b.i === i ? s.x[j].toFixed(2) : '').filter(Boolean)); } } else if (s.flags[i] && s.flags[i] !== 'double' && s.flags[i] !== 'blank' && !(t.era.includes(i) && s.flags[i] === 'erased')) needless++; });
  s.digits.forEach((v, d) => { if (v < 0 ? !s.idFlag : (1 << v) !== t.ans['id' + d]) idBad++; });
}
ms.sort((a, b) => a - b);
console.log({ photos: T.length, status: st, items, silentErrors: silent, wrongButFlagged: flagged, needlessFlags: needless, idErrors: idBad, accuracyUnflagged: (100 * (1 - silent / items)).toFixed(4) + '%', msMedian: ms[ms.length >> 1].toFixed(0), msP95: ms[Math.floor(ms.length * .95)].toFixed(0) }, JSON.stringify(byK));
console.log(bad.slice(0, 25).join('\n'));
