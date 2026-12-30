/* Admin console: sign-in, navigation and the frame around every page. */
import { h, mount, icon, btn, field, input, pwField, toast, dialog, when } from '../../app/js/ui/dom.js';
import { strong, says, busy } from '../../app/js/ui/words.js';
import { installButton, onInstall, standalone, worker } from '../../app/js/ui/install.js';
import { CONFIG } from '../../app/config.js';
import * as A from './api.js';
import { S } from './api.js';
import { overview, resultsPage, activity, settingsPage } from './pages.js';
import { accounts, addMany, schoolsPage } from './people.js';
import { templatesPage, templateEditor } from './templates.js';

const app = document.getElementById('app'), LOGO = new URL('../icons/icon.svg', import.meta.url).href;
const PAGES = { overview, accounts, addmany: addMany, schools: schoolsPage, results: resultsPage, templates: templatesPage, template: templateEditor, activity, settings: settingsPage };
const NAV = [['overview', 'home', 'Overview'], ['accounts', 'users', 'Accounts'], ['schools', 'school', 'Schools'], ['results', 'chart-bar', 'Results'], ['templates', 'template', 'Templates'], ['activity', 'history', 'Activity'], ['settings', 'settings', 'Settings']], TOP = { addmany: 'accounts', template: 'templates' };
let main = null, bar = null, screen = null, open = false;
const parse = () => { const [name, ...rest] = (location.hash.slice(1) || 'overview').split('-'); return { name: PAGES[name] ? name : 'overview', arg: decodeURIComponent(rest.join('-')) }; };
export function go(to) { if (location.hash === '#' + to) render(); else location.hash = to; }

function shell() {
  bar = h('nav.side', { 'aria-label': 'Main' }, h('a.brand', { href: '#overview' }, h('img', { src: LOGO, alt: '', width: 34, height: 34 }), h('b', 'TsekMate', h('small', 'Admin console'))), h('div.navs', NAV.map(([k, i, n]) => h('a', { href: '#' + k, 'data-k': k }, h('span.nb', icon(i, 20)), h('span', n)))), h('div.foot', h('p', A.me().name), h('p', btn('Sign out', () => leave(), { ic: 'logout', kind: 'quiet' })), h('p', CONFIG.credit)));
  main = h('main', { id: 'main', tabindex: -1 }); mount(app, h('a.skip', { href: '#main', onclick: (e) => { e.preventDefault(); main.focus(); } }, 'Skip to content'), bar, main, h('footer.credit', CONFIG.credit));
}
export function render() {
  if (!open) return; const r = parse(); screen = PAGES[r.name](r.arg, go); mount(main, screen); document.body.dataset.screen = r.name;
  bar.querySelectorAll('[data-k]').forEach(a => { const on = a.dataset.k === (TOP[r.name] || r.name); if (on) { a.setAttribute('aria-current', 'page'); const n = a.parentNode; if (n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - 60; } else a.removeAttribute('aria-current'); });
  document.title = (screen.querySelector('h1')?.textContent || 'Admin') + ' | TsekMate Admin'; scrollTo(0, 0);
}
/** Page heading with the time of the last update, since other administrators may be working too. */
export const head = (title, sub, ...actions) => h('header.bar', h('div', h('h1', title), sub && h('p.sub', sub)), h('div.row', h('div.fresh', 'Updated ' + when(S.at), h('button.icon', { type: 'button', 'aria-label': 'Refresh', title: 'Refresh', onclick: async (e) => { const b = e.currentTarget; b.disabled = true; try { await A.load(); render(); } catch (x) { oops(x); } b.disabled = false; } }, icon('refresh', 18))), ...actions));
export const oops = (e) => { if (!['session', 'denied'].includes(e.message)) toast(says(e), { kind: 'bad', ms: 7000 }); };
let last = location.hash; addEventListener('hashchange', async () => {
  const to = location.hash; if (screen?.unsaved?.() && to !== last) { history.replaceState(null, '', last || '#overview'); if (!(await dialog(screen.unsavedTitle || 'Leave without saving?', h('p', screen.unsavedText || 'What you typed on this page will be lost.'), [['Stay on this page', null], ['Leave', true, 'danger']]))) return; screen.unsaved = null; location.hash = to; return; }
  last = to; document.querySelectorAll('dialog').forEach(d => d.dispatchEvent(new Event('cancel', { cancelable: true }))); render(); if (open) main.focus({ preventScroll: true });
});
addEventListener('beforeunload', (e) => { if (open && screen?.unsaved?.()) e.preventDefault(); });

/* ---------- sign-in ---------- */
const frame = (...k) => h('div.gate', h('div.deck', { 'aria-hidden': 'true' }, h('h2', 'For the people who run TsekMate, not for checking papers.'), h('ul', [['users', 'Teacher and administrator accounts'], ['school', 'Schools and districts'], ['chart-bar', 'Results from every school'], ['template', 'Official answer sheet templates'], ['settings', 'System settings and server copies']].map(([i, t]) => h('li', icon(i, 22), t)))), h('main.gatebox', h('div.brand', h('img', { src: LOGO, alt: '', width: 44, height: 44 }), h('b', 'TsekMate Admin')), k, h('p.credit', CONFIG.credit)));
const address = () => field('Server address', input({ type: 'url', value: A.known().server, placeholder: 'https://script.google.com/macros/s/.../exec' }), 'The web app address from Apps Script. Put it in config.js so nobody has to type it.');
/** The install button appears here as soon as the browser allows it. */
const spot = h('div.alt'), offer = () => mount(spot, installButton('TsekMate Admin'));
onInstall((done) => { offer(); if (done) toast('TsekMate Admin is installed', { kind: 'good' }); else if (open && parse().name === 'settings' && !screen?.unsaved?.()) render(); }); worker().catch(() => {});
function signIn(note) {
  open = false; screen = null; offer(); document.querySelectorAll('dialog').forEach(d => d.remove()); document.body.dataset.screen = 'gate'; document.title = 'TsekMate Admin';
  if (!globalThis.crypto?.subtle) return mount(app, frame(h('h1', 'Open the console from its https address'), h('p', 'Your password cannot be protected on this page.')));
  const k = A.known(), srv = address(), u = field('Username', input({ autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', value: k.user })), p = pwField('Password', {}), first = h('div.alt', { hidden: !!k.server }, btn('First administrator? Use the setup code', firstAdmin, { kind: 'quiet' }));
  mount(app, frame(h('h1', 'Administrator sign-in'), note && h('p.note', note), h('form', { onsubmit: (e) => { e.preventDefault(); [srv, u, p].forEach(x => x.error('')); busy(e.submitter, async () => {
    try { await A.login((CONFIG.server || srv.input.value).trim(), u.input.value, p.input.value); if (A.me().mustChange && !(await ownPassword(p.input.value))) { await A.logout(); return p.error('Choose your own password to continue.'); } await start(); }
    catch (x) { const need = x.message === 'server' && !CONFIG.server; (need ? srv : x.message === 'username' ? u : p).error(x.message === 'expired' ? 'This temporary password has expired. Ask another administrator for a new one.' : says(x)); } }); } }, !CONFIG.server && srv, u, p, h('button.btn.main.full', { type: 'submit' }, 'Sign in')), first, spot, !standalone() && h('div.alt', h('a.btn.quiet', { href: A.appAddress() }, icon('arrow-left', 18), 'Open the teacher app'))));
  (k.user ? p : k.server ? u : srv).input.focus(); if (k.server) A.ping(k.server).then(r => { first.hidden = !r.needsAdmin; }).catch(() => {});
}
function firstAdmin() {
  const srv = address(), c = field('Setup code', input({ class: 'codein', spellcheck: 'false' }), 'Shown in the execution log after you run setup in Apps Script. It works once.'), n = field('Your name', input({ maxlength: 60, autocomplete: 'name' })), u = field('Username', input({ autocapitalize: 'none', spellcheck: 'false', autocomplete: 'username' })), p = pwField('Password', { autocomplete: 'new-password' }, 'At least 10 characters.');
  mount(app, frame(h('h1', 'First administrator'), h('form', { onsubmit: (e) => { e.preventDefault(); [srv, c, n, u, p].forEach(x => x.error('')); const w = strong(p.input.value); if (w) return p.error(w); busy(e.submitter, async () => { const at = (CONFIG.server || srv.input.value).trim(); try { await A.bootstrap(at, c.input.value, u.input.value, n.input.value, p.input.value); await A.login(at, u.input.value, p.input.value); await start(); toast('You are now the administrator', { kind: 'good' }); } catch (x) { ({ code: c, name: n, username: u, taken: u, server: CONFIG.server ? c : srv }[x.message] || p).error(says(x)); } }); } }, !CONFIG.server && srv, c, n, u, p, h('button.btn.main.full', { type: 'submit' }, 'Create administrator')), h('div.alt', btn('Back', () => signIn(), { ic: 'arrow-left', kind: 'quiet' }))));
}
/** Changing one's own password. `old` is known right after signing in with a temporary password. */
export async function ownPassword(old) {
  const o = old === undefined && pwField('Current password', {}), p = pwField('New password', { autocomplete: 'new-password' }, 'At least 10 characters. A short sentence works well.'), q = pwField('New password again', { autocomplete: 'new-password' });
  return dialog(old === undefined ? 'Change password' : 'Choose your own password', h('div', o, p, q), [old === undefined && ['Cancel', null], ['Change password', async () => { [o, p, q].forEach(x => x && x.error('')); const s = strong(p.input.value); if (s) { p.error(s); return false; } if (p.input.value !== q.input.value) { q.error('The two passwords are not the same.'); return false; } try { await A.changePassword(o ? o.input.value : old, p.input.value); } catch (x) { (o && x.message !== 'samepw' ? o : p).error(says(x)); return false; } toast('Password changed', { kind: 'good' }); return true; }, 'main']].filter(Boolean));
}
export async function leave() { if (screen?.unsaved?.() && !(await dialog('Sign out without saving?', h('p', 'What you typed on this page will be lost.'), [['Stay', null], ['Sign out', true, 'danger']]))) return; await A.logout(); history.replaceState(null, '', location.pathname); last = ''; signIn(); }
A.onEnd((why) => { if (open) signIn(why); });
async function start() { await A.load(); open = true; shell(); render(); }
if (A.resume()) start().catch((e) => { if (e.message === 'offline' || e.message === 'server') mount(app, h('div.empty.gatebox', h('h1', 'The division server is not answering'), h('p', says(e)), btn('Try again', () => location.reload(), { ic: 'refresh', kind: 'main' }))); else signIn(e.message === 'session' ? '' : says(e)); }); else signIn();
