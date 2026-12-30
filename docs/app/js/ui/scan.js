/* Scanning: live camera and uploads. The sheet says which test and learner it belongs to. */
import { h, mount, icon, btn, link, toast, select, pickFile, dialog, plural } from './dom.js';
import { Camera, Reader } from '../core/camera.js';
import { decide } from '../core/omr.js';
import { buildLayout } from '../core/layout.js';
import * as M from '../core/model.js';
import { keyReady } from '../core/stats.js';
import * as V from '../core/vault.js';

const SAY = { none: 'Fit the whole sheet in view, with all four black corners', far: 'Move closer to the sheet', blur: 'Hold still, the picture is blurred', dark: 'Too dark. Turn on the light', glare: 'Part of the sheet is not clear. Tilt the phone away from the glare', unknown: 'This sheet belongs to a test that is not on this device', wait: 'Reading, hold still' };
const WHY = { none: 'No complete answer sheet was found. All four black corners must be visible', far: 'The sheet is too small in the picture', blur: 'The picture is blurred', dark: 'The picture is too dark', glare: 'Glare or shadow hides some circles', unknown: 'It belongs to a test that is not on this device' };

let audio;
function beep(ok) { if (!M.settings().sound) return; try { audio ||= new AudioContext(); const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime; o.frequency.setValueAtTime(ok ? 880 : 330, t); if (ok) o.frequency.setValueAtTime(1318, t + 0.07); g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2); o.connect(g).connect(audio.destination); o.start(t); o.stop(t + 0.2); } catch { /* no sound */ } navigator.vibrate?.(ok ? 60 : [40, 60, 40]); }

/* Is the paper in view the one just read? Answers may only differ where a mark was doubtful; a clearly different mark means another paper. */
const alike = (a, b) => { let odd = 0; for (let i = 0; i < b.answers.length; i++) if (a.answers[i] !== b.answers[i]) { const x = a.flags[i], y = b.flags[i]; if ((!x || x === 'blank') && (!y || y === 'blank')) return false; odd++; } return odd <= b.answers.length * 0.1; };
/* Handwriting on the name line: 1 = same strokes, about 0 = different, null = nothing written. */
const hand = (a, b) => { if (!a?.ink || !b?.ink) return a?.ink || b?.ink ? 0 : null; let s = 0; for (let i = 0; i < a.v.length; i++) s += a.v[i] * b.v[i]; return s / a.v.length; };
function samePaper(a, b, away) { if (!alike(a, b)) return false; const h1 = hand(a.name, b.name); if (h1 !== null && h1 < 0.35) return false; return !away || b.code.no > 0 || (h1 !== null && h1 > 0.6); }

export function scanScreen({ id, mode }, go) {
  const only = id ? V.get(id) : null, keyMode = mode === 'key', reader = new Reader(), specs = new Map();
  const list0 = []; for (const t of keyMode ? [only] : M.tests()) for (const [c, spec] of Object.entries(M.prints(t))) { specs.set(+c, t); list0.push({ code: +c, spec }); }
  reader.tests(list0);
  const lay = new Map(), L = (t, code = t.code) => { if (!lay.has(code)) lay.set(code, buildLayout(M.prints(t)[code] || M.frozen(t))); return lay.get(code); };
  let forClass = null, alive = true, working = false, read = 0;

  const video = h('video', { muted: true, playsinline: true, 'aria-label': 'Camera view' }), over = h('canvas.over', { 'aria-hidden': 'true' }), tip = h('p.tip', { role: 'status', 'aria-live': 'polite' }, 'Starting the camera');
  const bLight = h('button.cam', { type: 'button', hidden: true, 'aria-pressed': 'false', onclick: async () => { const on = bLight.getAttribute('aria-pressed') !== 'true'; if (await cam.torch(on)) bLight.setAttribute('aria-pressed', on); } }, icon('bulb', 22), 'Light');
  const bLens = h('button.cam', { type: 'button', hidden: true, onclick: async () => { const n = await cam.next().catch(() => null); if (n) toast('Lens: ' + n); } }, icon('camera-rotate', 22), 'Lens');
  const card = h('div.latest', { 'aria-live': 'polite' }), list = h('ol.scans'), view = h('div.view', video, over, tip, h('div.cams', bLight, bLens));
  const extra = h('div.ask');
  const cam = new Camera(video, (s) => { if (s === 'lost' && alive && !document.hidden) begin(); if (s === 'on') { bLight.hidden = !cam.hasTorch; bLens.hidden = cam.lenses.length < 2; } });
  video.addEventListener('click', (e) => { const r = video.getBoundingClientRect(); cam.focus((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); });

  async function begin() {
    view.classList.remove('off');
    try { await cam.start(); tip.textContent = SAY.none; }
    catch (e) {
      if (!alive) return; view.classList.add('off'); const m = { NotAllowedError: 'Camera access is off. Allow the camera for this site in your browser settings, then try again.', NotFoundError: 'No camera was found on this device.', NotReadableError: 'Another app is using the camera. Close it, then try again.', NotSupportedError: 'The camera works only when TsekMate is opened from its https address or as an installed app.' }[e.name] || 'The camera could not start.';
      mount(tip, m, h('span.row', btn('Try again', begin, { ic: 'refresh' }), btn('Upload pictures', upload, { ic: 'upload', kind: 'main' })));
    }
  }
  function outline(r) {
    const W = video.videoWidth, H = video.videoHeight, c = over.getContext('2d'); if (over.width !== W) { over.width = W; over.height = H; } c.clearRect(0, 0, W, H); if (!r?.corners) return;
    const k = W / r.w, p = r.corners.map(([x, y]) => [x * k, y * k]); c.lineWidth = Math.max(4, W / 200); c.lineJoin = 'round'; c.strokeStyle = r.good ? '#37B26C' : '#FFC629'; c.beginPath(); p.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); c.stroke();
  }
  /* Frames of the same sheet are averaged. A score counts only after two good frames agree. */
  let stack = null, done = null, doneAt = 0, missing = 0, missing0 = false;
  async function loop() {
    while (alive) {
      if (!cam.track || document.hidden || view.classList.contains('hold') || video.readyState < 2) { await sleep(120); continue; }
      let r; try { r = await reader.read(video, { live: true }); } catch { await sleep(200); continue; }
      if (!alive) return; if (!r) { await sleep(60); continue; }
      const s = r.sheets[0]; r.good = s?.status === 'ok'; outline(r);
      if (!r.good) { missing++; if (missing > 2) stack = null; if (missing > 14) missing0 = true; if (Date.now() - doneAt > 1200) tip.textContent = SAY[r.status] || SAY.none; await sleep(15); continue; }
      missing = 0; const t = specs.get(s.code.test), who = s.code.test + '|' + s.code.cls + '|' + s.code.no + '|' + s.digits + '|' + s.set, sig = (d) => s.code.test + '|' + s.code.cls + '|' + s.code.no + '|' + d.digits + '|' + d.set + '|' + d.answers;
      // the paper already filed is still in view, or came back right after: a wobbling reading of it is not a new sheet
      if (done && done.who === who && samePaper(done, s, missing0)) { stack = null; tip.textContent = missing0 ? 'Already scanned' : 'Done. Next sheet'; await sleep(60); continue; }
      // another paper took its place: never mix the two
      if (!stack || stack.code !== s.code.test || stack.no !== s.code.no || stack.who !== who || !alike(stack, s)) stack = { code: s.code.test, no: s.code.no, who, answers: s.answers, flags: s.flags, name: s.name, sum: new Float64Array(s.dark.length), halo: new Float64Array(s.dark.length), ring: new Uint8Array(s.dark.length), n: 0, seen: [] };
      stack.sum.forEach((v, i) => { stack.sum[i] = v + s.dark[i]; stack.halo[i] += s.halo[i]; }); s.ringOk.forEach((v, i) => { stack.ring[i] |= v; }); stack.n++; stack.seen.push(sig(s));
      const agree = stack.seen.filter(x => x === sig(s)).length; if (stack.n < 2 || (agree < 2 && stack.n < 5)) { tip.textContent = SAY.wait; continue; }
      const avg = decide(L(t, s.code.test), stack.sum.map(v => v / stack.n), stack.ring, stack.halo.map(v => v / stack.n)); let pic = null; try { pic = await reader.picture(0); } catch { /* the score matters more than the picture */ }
      if (!alive) return; stack = null;
      try { await accept(t, { ...s, ...avg }, pic, 'camera'); done = { who, answers: avg.answers, flags: avg.flags, name: s.name }; missing0 = false; doneAt = Date.now(); }
      catch { beep(false); tip.textContent = 'NOT SAVED. This device is out of storage. Free some space, then scan this sheet again'; card.replaceChildren(); await sleep(3500); }
    }
  }
  async function accept(t, s, pic, src, quiet, fh = '') {
    if (keyMode) return takeKey(t, s);
    const { res, status } = await M.fileScan(t, s, { src, forClass, fh }); if (pic && !['same', 'differ'].includes(status)) await V.putPic(res.id, pic).catch(() => toast('Storage is full, so the picture was not kept. The score is saved.', { kind: 'bad' }));
    if (!quiet) beep(!M.needsCheck(res)); show(t, res, status); return { res, status };
  }
  function show(t, r, status) {
    const max = M.maxScore(t), sc = M.score(t, r), n = M.toCheck(r), key = keyReady(t, r.set || 0);
    const word = { same: 'Already scanned', differ: 'Scanned before. The two readings differ, please check', again: 'Looks like a sheet you already gave to someone else. Not counted until you check it', dup: 'Second sheet with this number. Not counted until you check it', new: '' }[status];
    const main = [h('div', h('strong', M.whoIs(r)), h('small', [V.get(r.cls)?.name, t.title].filter(Boolean).join(', '))), h('div.big', key ? [String(sc), h('small', ' / ' + max)] : h('small', 'No key yet'))];
    mount(card, h('div.top', main), (word || n > 0 || M.blanks(r) > 0) && h('div.row', word && h('span.tag', { class: status === 'new' || status === 'same' ? '' : 'warn' }, word), r.ans.filter(a => !a).length > 0 && h('span.tag', plural(r.ans.filter(a => !a).length, 'blank')), n > 0 && h('a.tag.warn', { href: '#check-' + r.id }, icon('alert-triangle', 16), plural(n, 'thing') + ' to check')));
    card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
    list.querySelector(`[data-id="${r.id}"]`)?.remove(); list.prepend(h('li', { 'data-id': r.id }, h('a', { href: '#check-' + r.id }, h('span', M.whoIs(r)), n > 0 ? h('span.tag.warn', `${n} to check`) : '', h('b', key ? `${sc}` : '')))); if (list.children.length > 60) list.lastChild.remove();
  }
  async function takeKey(t, s) {
    const un = s.flags.map((f, i) => (!s.answers[i] || f === 'light' || f === 'erased') && L(t, s.code.test).items[i].type !== 'points' ? i + 1 : 0).filter(Boolean), set = t.spec.sets > 1 ? s.set : 0;
    view.classList.add('hold'); beep(!un.length);
    const ok = await dialog(`Use this sheet as the key${t.spec.sets > 1 ? ' for Set ' + 'ABCD'[set] : ''}?`, h('div', h('p', L(t).items.map((it, i) => it.type === 'points' ? '' : `${i + 1}. ${[...it.labels].filter((_, o) => s.answers[i] >> o & 1).join('/') || '?'}`).filter(Boolean).join('   ')), un.length > 0 && h('p.note.warn', 'Check these on the next screen: ' + un.join(', '))), [['Scan again', false], ['Use as key', true, 'main']]);
    view.classList.remove('hold'); if (!ok) return; t.keys[set] = s.answers.map((a, i) => L(t).items[i].type === 'points' ? 0 : a); await V.put(t); toast('Answer key saved'); go('test-' + t.id + '-key');
  }

  /* ---------- upload ---------- */
  async function upload(files) {
    files = Array.isArray(files) ? files : await pickFile('image/*,application/pdf,.pdf', true); if (!files.length) return;
    view.classList.add('hold'); working = true; const bar = h('p', { role: 'status' }, 'Opening the files'), bad = h('ul.bad'); let ok = 0, fail = 0, check = 0; const box = h('div.uploading', bar, bad); mount(extra, box);
    let few = 0, twice = 0, dup = 0; const one = async (src, name, fh) => {
      bar.textContent = `Reading ${name}. ${plural(ok, 'sheet')} done`; let r; try { r = await reader.read(src, { many: !keyMode }); } catch { r = { status: 'none', sheets: [] }; } if (!alive) return;
      const good = r?.sheets.filter(s => s.status === 'ok') || [], q0 = good[0]; if (q0 && !keyMode) { const per = M.frozen(specs.get(q0.code.test)).per, c = q0.corners, a = Math.abs(c.reduce((z, [x, y], i) => z + x * c[(i + 1) & 3][1] - c[(i + 1) & 3][0] * y, 0)) / 2 / (r.w * r.h); if (per > good.length && a < (per === 2 ? 0.42 : 0.2) && r.sheets.length === good.length) { few++; bad.append(h('li', h('b', name), ` ${plural(good.length, 'sheet')} read. If this picture shows more sheets, photograph the others one by one.`)); } } if (!r?.sheets.length || good.length < r.sheets.length) { fail++; const why = r?.sheets.find(s => s.status !== 'ok')?.status || r?.status || 'none'; bad.append(h('li', h('b', name), ' ' + (WHY[why] || WHY.none) + '.')); }
      for (let i = 0; i < r.sheets.length; i++) { const s = r.sheets[i]; if (s.status !== 'ok') continue; const t = specs.get(s.code.test); let pic = null; try { pic = await reader.picture(i); } catch { /* keep the score */ } let o; try { o = await accept(t, s, pic, 'upload', true, fh + '.' + i); } catch { fail++; bad.append(h('li', h('b', name), ' was read but NOT SAVED. This device is out of storage.')); continue; } if (['same', 'differ'].includes(o?.status)) { twice++; if (o.status === 'differ') check++; continue; } ok++; read++; if (o && M.needsCheck(o.res)) check++; if (['dup', 'again'].includes(o?.status)) dup++; if (keyMode) return; }
    };
    const mark = async (f) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', await f.arrayBuffer())).subarray(0, 9), b => b.toString(16).padStart(2, '0')).join('');
    for (const f of files) {
      if (!alive) return;
      try {
        const fh = await mark(f);
        if (/pdf$/i.test(f.type) || /\.pdf$/i.test(f.name)) {
          const pdfjs = await import('../../vendor/pdfjs/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = new URL('../../vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
          const doc = await pdfjs.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false, enableXfa: false }).promise, c = document.createElement('canvas');
          for (let n = 1; n <= doc.numPages && alive; n++) { const p = await doc.getPage(n), v0 = p.getViewport({ scale: 1 }), v = p.getViewport({ scale: 2300 / Math.max(v0.width, v0.height) }); c.width = v.width; c.height = v.height; await p.render({ canvasContext: c.getContext('2d'), viewport: v }).promise; await one(c, `${f.name}, page ${n} of ${doc.numPages}`, fh + ':' + n); p.cleanup(); }
          await doc.destroy();
        } else { const b = await createImageBitmap(f, { imageOrientation: 'from-image' }).catch(() => null); if (!b) { fail++; bad.append(h('li', h('b', f.name), ' This picture type cannot be opened here. Use JPG, PNG or PDF.')); continue; } await one(b, f.name, fh); b.close?.(); }
      } catch { fail++; bad.append(h('li', h('b', f.name), ' The file could not be opened.')); }
    }
    working = false; if (keyMode && !fail) return; view.classList.remove('hold'); if (!alive) return; mount(bar, h('b', `${plural(ok, 'sheet')} read`), check ? `, ${check} to check` : '', dup ? ` (${plural(dup, 'number')} used twice)` : '', twice ? `, ${twice} already scanned before` : '', fail || few ? `, ${plural(fail + few, 'picture')} with a problem:` : '.'); if (!files.length) return; if (check && only) bar.append(' ', h('a', { href: '#test-' + only.id + '-results' }, 'See results'));
  }
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const vague = [...specs.values()].filter(t => t.classes.length > 1 && !M.frozen(t).classCol), ask = !keyMode && vague.length > 0;
  if (ask) { const ids = [...new Set((only && vague.includes(only) ? [only] : vague).flatMap(t => t.classes))]; forClass = ids[0]; }
  const root = h('div.scan', h('header.bar', h('a.back', { href: '#' + (only ? 'test-' + only.id + (keyMode ? '-key' : '') : 'home') }, icon('arrow-left'), 'Done'), h('h1', keyMode ? 'Scan the answer key' : 'Scan sheets'), btn('Upload', () => upload(), { ic: 'upload' })),
    h('div.cols', view, h('section.side',
      keyMode ? h('p', `Shade one sheet of “${only.title}” with the right answers${only.spec.sets > 1 ? ' and its Set' : ''}, then hold it under the camera.`) : specs.size === 0 ? h('div.note', 'There is no printed test on this device yet. Make a test, download its sheets, then scan.', link('New test', 'new', { ic: 'plus', kind: 'main' })) : null,
      ask && h('label.field', 'Section now being scanned', select([...new Set((only && vague.includes(only) ? [only] : vague).flatMap(t => t.classes))].map(i => [i, V.get(i)?.name || '']), forClass, (v) => { forClass = v; })),
      card, extra, list)));
  root.addEventListener('dragover', (e) => e.preventDefault()); root.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) upload([...e.dataTransfer.files]); });
  const warn = (e) => { if (working) e.preventDefault(); }; addEventListener('beforeunload', warn);
  const vis = () => { if (!alive) return; if (document.hidden) cam.stop(); else if (!cam.track) begin(); }; document.addEventListener('visibilitychange', vis);
  begin(); loop();
  root.leave = () => { if (working && alive) toast(`Upload stopped. ${plural(read, 'sheet')} saved; add the rest again and the saved ones are skipped.`, { kind: 'bad', ms: 9000 }); alive = false; cam.stop(); reader.close(); document.removeEventListener('visibilitychange', vis); removeEventListener('beforeunload', warn); };
  return root;
}
