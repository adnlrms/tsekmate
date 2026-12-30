/* Talking to the division server. The password never leaves the device: only a value derived from it does. */
import { stretch } from './crypto.js';
const te = new TextEncoder();
export async function post(server, token, action, data = {}) {
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(server) && !/^http:\/\/(localhost|127\.0\.0\.1)[:/]/.test(server)) throw new Error('server');
  let r; try { r = await fetch(server, { method: 'POST', body: JSON.stringify({ action, token, ...data }), headers: { 'Content-Type': 'text/plain;charset=utf-8' }, redirect: 'follow', credentials: 'omit', referrerPolicy: 'no-referrer' }); } catch { throw new Error('offline'); }
  let j; try { j = await r.json(); } catch { throw new Error('server'); }
  if (!j.ok) throw Object.assign(new Error(j.error || 'server'), j); return j;
}
/** auth goes to the server; rest (32 bytes) stays here and locks the teacher's data key. */
export async function derive(user, password) {
  const salt = new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode('tsekmate|' + user.trim().toLowerCase()))), b = await stretch(password, salt, 512);
  return { auth: Array.from(b.subarray(0, 32), x => x.toString(16).padStart(2, '0')).join(''), rest: b.subarray(32) };
}
