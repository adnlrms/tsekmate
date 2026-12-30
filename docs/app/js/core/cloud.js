/* Division account: sign-in, encrypted sync, results submission.
   The server never sees the password (only a value derived from it) and never sees learner data (only sealed bytes). */
import * as V from './vault.js';
import { post, derive as rawDerive } from './net.js';
import { CONFIG } from '../../config.js';
let token = null, me = null, busy = null;
export const profile = () => me;
export const signedIn = () => !!token;
export const serverUrl = () => V.info()?.cloud?.server || CONFIG.server;
export const linked = () => !!V.info()?.cloud;

const call = async (action, data, server = serverUrl()) => { try { return await post(server, token, action, data); } catch (e) { if (e.message === 'session') token = null; throw e; } };
async function derive(user, password) { const d = await rawDerive(user, password); return { auth: d.auth, kek: await V.aes(d.rest) }; }
/** What the division office set: its name, a sign-in notice, a privacy contact and the official templates. config.js is used until the first sign-in. */
export const site = () => V.info()?.site || {};
export const divisionName = () => site().division || CONFIG.division;
export const privacyContact = () => site().contact || CONFIG.privacyContact;
export const official = () => (linked() && site().templates) || [];
async function getSite() { try { const r = await call('site', { stamp: V.info()?.site?.stamp }); if (r.site) await V.patchMeta({ site: { ...r.site, stamp: r.stamp } }); } catch (e) { if (['session', 'offline'].includes(e.message)) throw e; /* an older server has no such action */ } }
const wrap = async (kek) => V.b64(await V.seal(kek, await V.rawKey(), 'account'));

/** Step 1: check the account. Returns a ticket used by the next steps. */
export async function login(server, user, password) {
  user = user.trim().toLowerCase(); const c = V.info()?.cloud, d = await derive(user, password), r = await call('login', { user, auth: d.auth, device: c?.user === user ? c.device : undefined }, server);
  token = r.token; me = r.me; if (me.role === 'admin') { await signOut(); throw new Error('admin-account'); } return { server, user, password, ...d, r };
}
/** Step 2: set this device up with the account. `recovery` is needed only after an administrator reset the password. */
export async function attach(t, { recovery = '' } = {}) {
  const { r } = t; let ck = null, code = null;
  if (r.wrapped) { try { ck = await V.unseal(t.kek, V.unb64(r.wrapped), 'account'); } catch { if (!recovery) throw new Error('recovery'); try { ck = await V.openKey(r.rec, V.cleanCode(recovery)); } catch { throw new Error('recovery-wrong'); } } }
  const cloud = { server: t.server, user: t.user, rev: 0, device: r.device || V.info()?.cloud?.device }, st = await V.status();
  // this device is locked but still holds work: open it with the account's key and keep everything, including scans that never synced
  if (st === 'locked') { if (!ck) throw new Error('other-key'); await V.unlockRaw(ck, t.password, r.rec); await V.patchMeta({ cloud }); }
  else if (st === 'new') { code = await V.create({ password: t.password, name: r.me.name, raw: ck, rec: ck ? r.rec : null, cloud }); }
  else { if (ck) await V.rekey(ck, r.rec, t.password); else await V.changePassword(t.password); await V.patchMeta({ cloud }); }
  await call('key', { wrapped: await wrap(t.kek), rec: V.info().rec }); await sync(); return code;
}
/** Quiet sign-in after unlocking, when the device is online. */
export async function resume(password) { const c = V.info()?.cloud; if (!c) return false; const t = await login(c.server, c.user, password); if (t.r.device) await V.patchMeta({ cloud: { ...c, device: t.r.device } }); if (t.r.me.mustChange) return 'change'; await sync(); return true; }
export async function changePassword(oldPw, newPw) {
  const user = V.info().cloud.user, a = await derive(user, oldPw), b = await derive(user, newPw);
  await call('password', { auth: a.auth, next: b.auth, wrapped: await wrap(b.kek) }); await V.changePassword(newPw); if (me) me.mustChange = false;
}
export function sync() { return busy ||= doSync().finally(() => { busy = null; }); }
async function doSync() {
  let changed = 0; await getSite();
  for (let i = 0; i < 4; i++) {
    const c = V.info().cloud, p = await call('pull', { rev: c.rev });
    if (p.data) changed += await V.merge(await V.openAll(V.unb64(p.data)));
    try { const q = await call('push', { base: p.rev, data: V.b64(await V.sealAll()) }); await V.patchMeta({ cloud: { ...c, rev: q.rev, at: Date.now() } }); return changed; }
    catch (e) { if (e.message !== 'conflict') throw e; }
  }
  throw new Error('conflict');
}
export async function signOut() { try { await call('logout'); } catch { /* the token also expires by itself */ } token = null; me = null; }
export const submit = (summary) => call('submit', { summary });
export const ping = (server) => call('ping', {}, server);
