/* The administrator's session and the division data shown on every page. Nothing is kept on this device after signing out,
   except the server address, the username and a device mark that stops strangers from locking the account. */
import { post, derive } from '../../app/js/core/net.js';
import { CONFIG } from '../../app/config.js';

export const S = { users: [], schools: [], results: [], templates: [], settings: {}, backupAt: '', at: 0 }; // filled by load()
const KEY = 'tsekmate-admin', read = (s) => { try { return JSON.parse(s.getItem(KEY)) || {}; } catch { return {}; } }, write = (s, o) => { try { o ? s.setItem(KEY, JSON.stringify(o)) : s.removeItem(KEY); } catch { /* storage is blocked: a reload will ask for the password again */ } };
let ses = null, ended = () => {};
export const onEnd = (f) => { ended = f; };
export const me = () => ses?.me || null;
export const known = () => { const k = read(localStorage); return { server: CONFIG.server || k.server || '', user: k.user || '' }; };
/** The teacher app's address: beside this one on the web, or the online one when this runs as an Android app. */
export const appAddress = () => (CONFIG.address ? new URL('app/', CONFIG.address).href : /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !location.port ? '' : new URL('../../app/', import.meta.url).href);
const idleMs = () => (S.settings.idle || ses?.idle || 15) * 60000;

export async function call(action, data) {
  try { const r = await post(ses.server, ses.token, action, data); return r; }
  catch (e) { if (['session', 'denied'].includes(e.message)) { drop(); ended('You were signed out. Sign in again.'); } throw e; }
}
/** Runs an administrator action and takes over the lists the server sends back. */
export async function act(what, data) { const r = await call('admin.' + what, data); for (const k of ['users', 'schools', 'templates', 'settings', 'backupAt']) if (r[k] !== undefined) S[k] = r[k]; return r; }
export async function load() { const r = await act('load'); S.results = r.results; S.at = Date.now(); touch(); }

export async function login(server, user, password) {
  user = user.trim().toLowerCase(); const k = read(localStorage), d = await derive(user, password), r = await post(server, null, 'login', { user, auth: d.auth, device: k.user === user && k.server === server ? k.device : undefined });
  if (r.me.role !== 'admin') { post(server, r.token, 'logout').catch(() => {}); throw new Error('not-admin'); }
  write(localStorage, { server, user, device: r.device || k.device }); ses = { server, token: r.token, me: r.me, at: Date.now() }; keep();
}
export const authFor = async (user, password) => (await derive(user, password)).auth;
export async function changePassword(old, next) { await call('password', { auth: await authFor(ses.me.user, old), next: await authFor(ses.me.user, next) }); ses.me.mustChange = false; keep(); }
export const bootstrap = async (server, code, user, name, password) => post(server, null, 'bootstrap', { code, user, name, auth: await authFor(user, password) });
export const ping = (server) => post(server, null, 'ping');

/* The session survives a reload of this tab only, and ends after the idle time set in System settings. */
const keep = () => write(sessionStorage, ses && { ...ses, idle: S.settings.idle });
function drop() { ses = null; write(sessionStorage, null); Object.assign(S, { users: [], schools: [], results: [], templates: [], settings: {}, backupAt: '', at: 0 }); }
export function resume() { const s = read(sessionStorage); if (!s.token || Date.now() - s.at > (s.idle || 15) * 60000) { write(sessionStorage, null); return false; } ses = s; return true; }
let saved = 0; export const touch = () => { if (!ses) return; ses.at = Date.now(); if (ses.at - saved > 5000) { saved = ses.at; keep(); } };
export async function logout() { const s = ses; drop(); if (s) await post(s.server, s.token, 'logout').catch(() => {}); }
for (const e of ['pointerdown', 'keydown']) addEventListener(e, touch, { passive: true, capture: true });
setInterval(() => { if (ses && Date.now() - ses.at > idleMs()) { logout(); ended('Signed out because the console was not used for a while.'); } }, 5000);
