/* One scanned sheet: the picture, what was read, and a way to correct it. */
import { h, mount, icon, btn, svgEl, select, toast, confirmBox, input, dialog, plural } from './dom.js';
import * as M from '../core/model.js';
import * as V from '../core/vault.js';
import { itemScore, letters, single } from '../core/stats.js';

export function reviewScreen({ id }, go) {
  let r = V.get(id); if (!r) return h('p.note', 'This result is no longer here.'); const t = V.get(r.test), L = M.layoutOf(t, r), url = [];
  const box = h('div.review'), pic = h('div.sheetpic'); let img = null;
  V.getPic(r.id).then(b => { if (!b) return; img = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); url.push(img); draw(); }).catch(() => {});
  const rs = () => M.results(t.id).filter(M.needsCheck).sort((a, b) => a.at - b.at), key = () => t.keys?.[r.set || 0] || [];
  let moving = false; const open = () => (moving ? { q: 'move' } : M.ask(r)), own = () => { r.idq = ''; r.ok = Date.now(); moving = false; }; // the owner is settled by the teacher
  const save = async (next) => { r.edited = true; await V.put(r); next?.(); draw(); };
  const setAns = (i, o) => { const it = L.items[i], m = 1 << o; r.ans[i] = r.ans[i] === m ? 0 : m; r.chk = r.chk.filter(c => c !== i); r.blk = (r.blk || []).filter(c => c !== i); if (it) save(); };
  const keepAsRead = (l) => { l.forEach(i => { r.chk = r.chk.filter(c => c !== i); r.blk = (r.blk || []).filter(c => c !== i); }); save(); };
  /* The handwritten name from both papers, side by side, settles most questions about a number used twice. */
  const nameCut = (src, lay, label) => { const n = lay.nameAt, w = n.max + 4, s = svgEl('svg', { viewBox: `${n.x - 3} ${n.y - 9} ${w} 13`, class: 'crop wide', role: 'img', 'aria-label': label }); s.append(svgEl('image', { href: src, width: lay.w, height: lay.h, preserveAspectRatio: 'none' })); return h('div', h('small', label), s); };
  let twinPic = null; const twin = () => { const a = open(); return a.twin ? V.get(a.twin) : null; };
  if (twin()) V.getPic(twin().id).then(b => { if (!b) return; twinPic = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })); url.push(twinPic); draw(); }).catch(() => {});

  function drawPic() {
    const k = key(), s = svgEl('svg', { viewBox: `0 0 ${L.w} ${L.h}`, role: 'group', 'aria-label': 'Scanned sheet. Select a circle to correct an answer.' });
    if (img) s.append(svgEl('image', { href: img, width: L.w, height: L.h, preserveAspectRatio: 'none' })); else s.append(svgEl('rect', { width: L.w, height: L.h, fill: '#fff' }));
    for (const b of L.bubbles) {
      if (b.k !== 'q') continue; const it = L.items[b.i], on = r.ans[b.i] >> b.o & 1, right = it.type !== 'points' && k[b.i] >> b.o & 1, ask = r.chk.includes(b.i) || (r.blk || []).includes(b.i), ok = it.type === 'points' || itemScore(it, r.ans[b.i], k[b.i]);
      const c = svgEl('circle', { cx: b.x, cy: b.y, r: L.r + 0.35, class: 'b' + (on ? (it.type === 'points' ? ' pts' : ok ? ' ok' : ' no') : right && !ok ? ' key' : '') + (ask ? ' ask' : '') + (img ? '' : ' bare') }); if (!img) s.append(svgEl('text', { x: b.x, y: b.y + 0.9, 'font-size': 2.4, 'text-anchor': 'middle' }, b.t));
      const g = svgEl('circle', { cx: b.x, cy: b.y, r: L.r + 0.6, class: 'hit', onclick: () => setAns(b.i, b.o) }); g.append(svgEl('title', {}, `Item ${b.i + 1}, ${b.t}`)); s.append(c, g);
    }
    mount(pic, s);
  }
  function crop(i) { if (!img) return null; const bs = L.bubbles.filter(b => b.k === 'q' && b.i === i), xs = bs.map(b => b.x), ys = bs.map(b => b.y), flat = Math.max(...ys) - Math.min(...ys) < 1, x0 = Math.min(...xs) - (flat ? 11 : 7), y0 = Math.min(...ys) - (flat ? 4.5 : 7), w = Math.max(...xs) + (flat ? 5 : 7) - x0, hh = Math.max(...ys) + (flat ? 4.5 : 7) - y0; const s = svgEl('svg', { viewBox: `${x0} ${y0} ${w} ${hh}`, class: 'crop' + (flat ? '' : ' tall'), 'aria-hidden': 'true' });  s.append(svgEl('image', { href: img, width: L.w, height: L.h, preserveAspectRatio: 'none' })); if (!flat) bs.forEach(b => s.append(svgEl('circle', { cx: b.x, cy: b.y, r: L.r + 0.8, class: 'ring' }))); return s; }
  function who() {
    const cls = t.classes.map(c => V.get(c)).filter(Boolean); let c = r.cls || cls[0]?.id || null;
    const pick = () => { const l = V.get(c)?.learners || [], got = new Set(M.results(t.id).filter(x => x.id !== r.id && x.lrn && !M.ask(x).q).map(x => x.lrn)); return select([['', 'Choose the learner'], ...l.map(x => [x.id, `${x.no}. ${x.name}${got.has(x.id) ? ' (has a sheet)' : ''}`])], ['dup', 'again'].includes(open().q) ? '' : r.lrn || '', async (v) => { if (!v) return; const x = V.get(c).learners.find(q => q.id === v), other = M.results(t.id).find(q => q.id !== r.id && q.lrn === v && !M.ask(q).q); if (other && !(await confirmBox('Replace the other sheet?', `${x.name} already has a sheet with a score of ${M.score(t, other)}. Keep only this one?`, 'Replace'))) return draw(); if (other) await V.del(other.id); r.cls = c; r.lrn = v; r.no = x.no; own(); save(() => toast('Saved to ' + x.name)); }, { 'aria-label': 'Learner' }); };
    if (!cls.length) { const i = input({ inputmode: 'numeric', value: r.no || '', maxlength: 2, 'aria-label': 'Class number', class: 'short' }); return h('div.row', i, btn('Set number', () => { const n = parseInt(i.value, 10); if (!(n > 0 && n < 100)) return i.focus(); if (M.results(t.id).some(q => q.id !== r.id && q.no === n && !M.ask(q).q)) return toast(`Class No. ${n} already has a sheet. Remove one of them first, or use another number.`, { kind: 'bad' }); r.no = n; own(); save(); }, { kind: 'main' })); }
    const holder = h('span', pick()); return h('div.row', cls.length > 1 && select(cls.map(x => [x.id, x.name]), c, (v) => { c = v; mount(holder, pick()); }, { 'aria-label': 'Section' }), holder);
  }
  let fix = 0, openFix = false;
  function draw(keep = false) {
    if (keep) openFix = true;
    r = V.get(id); if (!r) return go('test-' + t.id + '-results'); const max = M.maxScore(t), q = rs(), nxt = q.find(x => x.id !== r.id), sc = M.score(t, r), q1 = open().q, all = M.results(t.id).sort((a, b) => (a.cls || '').localeCompare(b.cls || '') || (a.no || 999) - (b.no || 999)), at = all.findIndex(x => x.id === r.id);
    mount(box, 
      h('header.bar', h('a.back', { href: `#test-${t.id}-results` }, icon('arrow-left'), t.title), h('div.row', h('a.btn.icon', { href: at > 0 ? '#check-' + all[at - 1].id : null, 'aria-label': 'Previous sheet', 'aria-disabled': at <= 0 }, icon('chevron-left')), h('a.btn.icon', { href: at < all.length - 1 ? '#check-' + all[at + 1].id : null, 'aria-label': 'Next sheet', 'aria-disabled': at >= all.length - 1 }, icon('chevron-right')))),
      h('div.cols', pic, h('section.side',
        h('div.latest', h('div.top', h('div', h('strong', M.whoIs(r)), h('small', [q1 && q1 !== 'move' && 'NOT COUNTED YET', V.get(r.cls)?.name, r.no && 'No. ' + r.no, t.spec.sets > 1 && 'Set ' + 'ABCD'[r.set]].filter(Boolean).join(', '))), h('div.big', String(sc), h('small', ' / ' + max)))),
        q1 && h('div.askcard', h('h2', q1 === 'set' ? 'Which set is this?' : 'Whose sheet is this?'), h('p', (M.ID_TEXT[q1] || 'Choose the right learner') + '.'), twin() && h('div.pair', img && nameCut(img, L, 'This sheet, score ' + sc), twinPic && nameCut(twinPic, M.layoutOf(t, twin()), `Saved sheet, score ${M.score(t, twin())}`), h('div.row', btn('Same paper. Remove this copy', async () => { const o = twin(); await V.del(r.id); toast('Copy removed'); go('check-' + o.id); }, { ic: 'copy' }), h('a.btn', { href: '#check-' + twin().id }, 'Open the saved sheet')), h('p', 'A different learner? Choose who it is:')), q1 === 'set' ? h('div.row', Array.from({ length: t.spec.sets }, (_, s) => btn('Set ' + 'ABCD'[s], () => { r.set = s; r.idq = t.classes.length && !r.lrn ? 'nolearner' : ''; save(); }, { kind: r.set === s ? 'main' : '' }))) : who()),
        r.chk.length > 0 && h('div.askcard', h('h2', plural(r.chk.length, 'item') + ' to check'), r.chk.map(i => h('div.q', h('div', h('b', 'Item ' + (i + 1)), h('small', M.FLAG_TEXT[r.flg[i]] || '')), crop(i), h('div.pick', { role: 'group', 'aria-label': `Answer to item ${i + 1}` }, L.items[i].labels.map((l, o) => h('button.bub', { type: 'button', 'aria-pressed': !!(r.ans[i] >> o & 1), onclick: () => { r.ans[i] = 1 << o; r.chk = r.chk.filter(c => c !== i); save(); } }, l)), h('button.bub.none', { type: 'button', 'aria-pressed': !single(r.ans[i]), onclick: () => { if (single(r.ans[i])) r.ans[i] = 0; r.chk = r.chk.filter(c => c !== i); save(); } }, 'No answer')))), btn('Keep all as read', () => keepAsRead(r.chk.slice()), { ic: 'check' })),
        M.blanks(r) > 0 && h('div.askcard', h('h2', `${plural(M.blanks(r), 'item')} read as blank`), h('p', 'If the learner marked one in another way, tap the answer.'), r.blk.map(i => h('div.q', h('b', 'Item ' + (i + 1)), crop(i), h('div.pick', { role: 'group', 'aria-label': `Answer to item ${i + 1}` }, L.items[i].labels.map((l, o) => h('button.bub', { type: 'button', 'aria-pressed': false, onclick: () => { r.ans[i] = 1 << o; keepAsRead([i]); } }, l))))), btn(M.blanks(r) > 1 ? 'Yes, all blank' : 'Yes, blank', () => keepAsRead(r.blk.slice()), { ic: 'check', kind: 'main' })),
        !M.needsCheck(r) && h('p.fine', icon('circle-check', 20), 'Nothing left to check on this sheet.'),
        nxt && h('a.btn.main', { href: '#check-' + nxt.id }, `Next to check (${q.filter(x => x.id !== r.id).length} left)`, icon('chevron-right', 18)),
        h('details', h('summary', 'Correct an answer, or see them as text'), h('div.row', (() => { const n = select(L.items.map((it, i) => [i, 'Item ' + (i + 1)]), fix, (v) => { fix = +v; draw(true); }, { 'aria-label': 'Item to correct' }); return n; })(), h('div.pick', { role: 'group', 'aria-label': `Answer to item ${fix + 1}` }, L.items[fix].labels.map((l, o) => h('button.bub', { type: 'button', 'aria-pressed': !!(r.ans[fix] >> o & 1), onclick: () => { openFix = true; setAns(fix, o); } }, l)))), h('p.mono', L.items.map((it, i) => `${i + 1}. ${letters(r.ans[i] || 0, it.labels) || '-'}`).join('   '))),
        h('div.row', !q1 && btn('Change learner', () => { moving = true; draw(); }, { ic: 'user-plus' }), btn('Delete sheet', async () => { if (await confirmBox('Delete this sheet?', 'The score and the picture will be removed. You can scan the paper again.', 'Delete')) { await V.del(r.id); go(`test-${t.id}-results`); } }, { ic: 'trash', kind: 'quiet' })),
        h('p.legend', h('i.ok'), 'right', h('i.no'), 'wrong', h('i.key'), 'correct answer', h('i.ask'), 'to check'))));
    if (openFix) { box.querySelector('details').open = true; openFix = false; }
    drawPic();
  }
  draw(); box.leave = () => url.forEach(u => URL.revokeObjectURL(u)); return box;
}
