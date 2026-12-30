/* App start, navigation and the frame around every screen. */
import { h, mount, icon, btn, link, toast, plural, dialog } from './dom.js';
import * as V from '../core/vault.js';
import * as M from '../core/model.js';
import * as C from '../core/cloud.js';
import { CONFIG } from '../../config.js';
import { gate, says, mustChange } from './auth.js';
import { testsScreen, testScreen, designScreen, testRow } from './tests.js';
import { classesScreen, classScreen } from './classes.js';
import { scanScreen } from './scan.js';
import { reviewScreen } from './review.js';
import { settingsScreen } from './setup.js';
import { onInstall, installButton, worker } from './install.js';
import { helpScreen, privacyScreen } from './help.js';

const app = document.getElementById('app'); let screen = null, bar = null, main = null, skip = false;
const ROUTES = { home: homeScreen, tests: testsScreen, test: testScreen, new: designScreen, edit: designScreen, scan: scanScreen, check: reviewScreen, classes: classesScreen, class: classScreen, setup: settingsScreen, help: helpScreen, privacy: privacyScreen };
const NAV = [['home', 'home', 'Home'], ['tests', 'file-text', 'Tests'], ['scan', 'scan', 'Scan'], ['classes', 'users', 'Classes'], ['setup', 'settings', 'Settings']];
const parse = () => { const [name, a, b] = (location.hash.slice(1) || 'home').split('-'); return { name: ROUTES[name] ? name : 'home', id: a, mode: b }; };
export function go(to, replace) { if (replace && location.hash === '#' + to) return render(); if (replace) { history.replaceState(null, '', '#' + to); return render(); } if (location.hash === '#' + to) render(); else location.hash = to; }

function shell() {
  bar = h('nav.side', { 'aria-label': 'Main' }, h('a.brand', { href: '#home' }, h('img', { src: 'icons/icon.svg', alt: '', width: 34, height: 34 }), h('b', 'TsekMate')), h('div.navs', NAV.map(([k, i, n]) => h('a', { href: '#' + k, 'data-k': k }, h('span.nb', icon(i, 20)), h('span', n)))), h('div.foot', h('p', { id: 'sync' }), h('p', CONFIG.credit)));
  main = h('main', { id: 'main', tabindex: -1 }); mount(app, h('a.skip', { href: '#main', onclick: (e) => { e.preventDefault(); main.focus(); } }, 'Skip to content'), bar, main, h('footer.credit', CONFIG.credit)); syncText();
}
function syncText(t) { const e = document.getElementById('sync'); if (e) e.textContent = t ?? (C.linked() ? C.signedIn() ? 'Account connected' : 'Working offline' : ''); }
const top = { test: 'tests', new: 'tests', edit: 'tests', check: 'tests', class: 'classes', help: 'setup', privacy: 'setup' };
function render() {
  if (!V.isOpen()) return; const r = parse(); screen?.leave?.(); const y = skip ? scrollY : 0; screen = ROUTES[r.name](r, go); mount(main, screen); document.body.dataset.screen = r.name;
  bar.querySelectorAll('[data-k]').forEach(a => { const on = a.dataset.k === (top[r.name] || r.name); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  document.title = (screen.querySelector('h1')?.textContent || 'Home') + ' | TsekMate'; scrollTo(0, y);
}
addEventListener('hashchange', () => { document.querySelectorAll('dialog').forEach(d => d.dispatchEvent(new Event('cancel', { cancelable: true }))); render(); if (V.isOpen()) main.focus({ preventScroll: true }); });

function homeScreen() {
  const all = M.tests(), prog = new Map(all.map(t => [t.id, M.progress(t)])), busyT = all.filter(t => { const p = prog.get(t.id); return !M.isReady(t) || p.check || !p.done || (p.known && p.done < p.of); }).slice(0, 8), rest = all.filter(t => !busyT.includes(t)).slice(0, 5), check = all.reduce((n, t) => n + prog.get(t.id).check, 0), ft = all.find(t => prog.get(t.id).check), first = ft && M.results(ft.id).find(M.needsCheck), s = M.settings();
  const stale = all.length > 0 && !C.linked() && (!s.backupAt || Date.now() - s.backupAt > 14 * 864e5) && all.some(t => M.results(t.id).length > 0);
  if (!all.length) return h('div.first', h('header.bar', h('h1', 'Your first test')), h('ol.steps', h('li', h('b', 'Add your class list'), h('span', M.classes().length ? 'Done. ' + plural(M.classes().length, 'class', 'classes') + ' saved.' : 'Paste names from Excel or SF1. You can skip this.'), link(M.classes().length ? 'Classes' : 'Add a class', 'classes', { ic: 'users' })), h('li', h('b', 'Make a test'), h('span', 'Pick a template, type the title, print the sheets.'), link('New test', 'new', { ic: 'plus', kind: 'main' })), h('li', h('b', 'Scan'), h('span', 'Point the camera at each sheet. The score shows at once.'))), installCard());
  return h('div', h('header.bar', h('h1', check ? plural(check, 'sheet') + ' to check' : busyT.length ? 'Tests in progress' : 'All caught up'), h('div.row', link('New test', 'new', { ic: 'plus' }), link('Scan sheets', 'scan', { ic: 'scan', kind: 'main' }))),
    first && h('a.callout', { href: '#check-' + first.id }, icon('alert-triangle'), h('span', 'Some marks were faint, erased or double-shaded. ', h('b', 'Your answer settles the score.')), h('span.go', 'Check now', icon('chevron-right', 18))),
    busyT.length > 0 && h('ul.testlist', busyT.map(testRow)), rest.length > 0 && h('section', h('h2', 'Finished'), h('ul.testlist', rest.map(testRow))), stale && h('p.note', 'Your records are only on this device. ', h('a', { href: '#setup' }, 'Download a backup'), ' so a lost phone does not mean lost scores.'), installCard());
}

/* ---------- install ---------- */
onInstall((done) => { if (done) toast('TsekMate is installed', { kind: 'good' }); else if (V.isOpen() && parse().name === 'home') render(); });
function installCard() { const b = installButton('TsekMate'); return b && h('div.note.install', h('span', 'Put TsekMate on this device. It opens faster and works without internet.'), b); }

/* ---------- lock ---------- */
let last = Date.now(); for (const e of ['pointerdown', 'keydown', 'touchstart']) addEventListener(e, () => { last = Date.now(); }, { passive: true, capture: true });
const lock = async (why) => { try { await screen?.keep?.(); await V.settle(); } catch { /* lock anyway */ } screen?.leave?.(); screen = null; document.querySelectorAll('dialog').forEach(d => d.remove()); if (C.signedIn()) C.signOut(); V.lock(); history.replaceState(null, '', location.pathname); start(); if (why) toast(why); };
addEventListener('tm-lock', () => lock()); setInterval(() => { if (V.isOpen() && document.body.dataset.screen !== 'scan' && Date.now() - last > (M.settings().idle || 15) * 60000) lock('Locked because it was not used for a while.'); if (document.body.dataset.screen === 'scan' && !document.hidden) last = Math.max(last, Date.now() - 60000); }, 5000);

/* Another device changed something: show it, unless the person is in the middle of typing, scanning or a question. */
V.onJoin(() => { if (V.isOpen() && !['gate', 'new', 'edit', 'scan', 'setup'].includes(document.body.dataset.screen) && !document.querySelector('dialog[open]') && !/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) { skip = true; render(); skip = false; } });
let syncTimer; V.onChange(() => { if (!C.signedIn()) return; clearTimeout(syncTimer); syncTimer = setTimeout(async () => { if (!V.isOpen()) return; syncText('Syncing'); try { await C.sync(); syncText('Synced'); } catch { syncText('Will sync later'); } }, 8000); });
/* Anything that could not be saved is said out loud, and the screen goes back to what is really stored. */
addEventListener('unhandledrejection', (e) => { const m = e.reason?.message; if (m === 'closed' || m === 'locked') return e.preventDefault(); if (m !== 'save') return; e.preventDefault(); toast('NOT SAVED. This device is out of storage or blocked TsekMate from saving. Free some space, then try again.', { kind: 'bad', ms: 12000 }); if (V.isOpen() && !['new', 'edit', 'scan'].includes(document.body.dataset.screen) && !document.querySelector('dialog[open]')) render(); });
async function enter(pw) {
  await V.claim(() => { if (V.isOpen()) lock('TsekMate was opened in another window, so this one was closed to protect your records.'); });
  if (V.damage()) dialog('Some records could not be opened', h('div', h('p', `${plural(V.damage(), 'record')} on this device ${V.damage() === 1 ? 'is' : 'are'} damaged and left out. Everything else is fine.`), h('p', 'Restore your latest backup, or sync with your division account, to bring them back.')), [['Close', null], ['Open Settings', () => { go('setup'); }, 'main']]);
  if (!V.get('settings')) await M.saveSettings({ teacher: V.info().name, school: C.profile()?.school || '' }); last = Date.now(); shell(); render();
  if (pw && C.linked() && navigator.onLine) { syncText('Connecting'); try { const r = await C.resume(pw); if (r === 'change') await mustChange(pw); shell(); render(); } catch (e) { syncText(e.message === 'admin-account' ? 'Not syncing' : 'Working offline'); if (['login', 'wait', 'expired', 'admin-account'].includes(e.message)) toast(e.message === 'login' ? 'Your division password was changed. Use “I forgot my password”, then “Sign in again”.' : says(e), { kind: 'bad', ms: e.message === 'admin-account' ? 15000 : 9000 }); } }
}
async function start() { let s; try { s = V.secure() ? await V.status() : 'new'; } catch { mount(app, h('div.empty', h('h1', 'Storage is blocked'), h('p', 'TsekMate needs this browser’s storage. Leave private browsing, or open it in Chrome, Edge or Safari.'))); return; } document.body.dataset.screen = 'gate'; mount(app, gate(s, enter)); document.title = 'TsekMate'; }
worker().then(r => { r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) toast('A new version is ready.', { action: ['Update', () => { w.postMessage('go'); setTimeout(() => location.reload(), 400); }] }); }); }); }).catch(() => {});
start();
