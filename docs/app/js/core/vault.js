/* Encrypted database. Everything is AES-256-GCM encrypted in IndexedDB with a random data key.
   The data key itself is locked twice: with the password and with the recovery code. Neither is stored. */
import { change, join } from './records.js';
import { rand, b64, unb64, newId, AL, stretch, aes } from './crypto.js';
export { rand, b64, unb64, newId, stretch, aes };
const DB = 'tsekmate', ITER = 600000, te = new TextEncoder(), td = new TextDecoder(), S = () => crypto.subtle;
let idb = null, dek = null, meta = null, mem = new Map(); const subs = new Set();
const req = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
async function open() {
  if (idb) return idb;
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('meta'); r.result.createObjectStore('recs', { keyPath: 'id' }); r.result.createObjectStore('pics', { keyPath: 'id' }); };
  idb = await req(r); idb.onversionchange = () => { idb.close(); idb = null; }; return idb;
}
const tx = async (s, m = 'readonly') => (await open()).transaction(s, m).objectStore(s);

/* ---------- keys ---------- */
export async function seal(key, data, aad = '') { const iv = rand(12); const c = await S().encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(aad) }, key, data); const o = new Uint8Array(12 + c.byteLength); o.set(iv); o.set(new Uint8Array(c), 12); return o; }
export async function unseal(key, box, aad = '') { return new Uint8Array(await S().decrypt({ name: 'AES-GCM', iv: box.subarray(0, 12), additionalData: te.encode(aad) }, key, box.subarray(12))); }
export async function lockKey(raw, secret, iter = ITER) { const salt = rand(16), k = await aes(await stretch(secret, salt, 256, iter)); return { salt: b64(salt), iter, box: b64(await seal(k, raw, 'key')) }; }
export async function openKey(w, secret) { const k = await aes(await stretch(secret, unb64(w.salt), 256, w.iter)); return unseal(k, unb64(w.box), 'key'); }
const cleanCode = (c) => c.toLowerCase().replace(/[^a-z0-9]/g, '');
const newCode = () => Array.from(rand(24), b => AL[b % AL.length]).join('').replace(/(.{4})(?=.)/g, '$1-').toUpperCase();

/* The raw data key is needed only when a password changes or a backup is made, so it is kept sealed under a session key. */
let session = null, rawBox = null;
async function adopt(raw) { dek = await aes(raw); session = await S().generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); rawBox = await seal(session, raw); raw.fill(0); }
export const rawKey = async () => unseal(session, rawBox);

/* ---------- state ---------- */
export const secure = () => !!(globalThis.crypto?.subtle && globalThis.indexedDB);
export async function status() { meta = await req((await tx('meta')).get('m')) || null; return !meta ? 'new' : dek ? 'open' : 'locked'; }
export const info = () => meta;
async function saveMeta() { await req((await tx('meta', 'readwrite')).put(meta, 'm')); }
export async function patchMeta(o) { Object.assign(meta, o); await saveMeta(); }

export async function create({ password, name, raw = null, rec = null, cloud = null }) {
  raw = raw ? raw.slice() : rand(32); const code = rec ? null : newCode();
  meta = { v: 1, name, pw: await lockKey(raw, password), rec: rec || await lockKey(raw, cleanCode(code), 100000), fail: 0, until: 0, cloud };
  await saveMeta(); await adopt(raw); mem = new Map(); shadow = new Map(); navigator.storage?.persist?.().catch(() => {}); return code;
}
/** seconds to wait before another try, 0 when allowed */
export const wait = () => Math.max(0, Math.ceil(((meta?.until || 0) - Date.now()) / 1000));
async function attempt(fn) {
  meta = await req((await tx('meta')).get('m')) || meta; // another window may have changed the password
  if (wait()) throw Object.assign(new Error('wait'), { wait: wait() });
  let raw; try { raw = await fn(); } catch { meta.fail = (meta.fail || 0) + 1; if (meta.fail >= 5) meta.until = Date.now() + Math.min(3600, 30 * 2 ** (meta.fail - 5)) * 1000; await saveMeta(); throw new Error('wrong'); }
  meta.fail = 0; meta.until = 0; await saveMeta(); return raw;
}
export async function unlock(password) { await adopt(await attempt(() => openKey(meta.pw, password))); await load(); }
export async function unlockRecovery(code, password) { const raw = await attempt(() => openKey(meta.rec, cleanCode(code))); meta.pw = await lockKey(raw, password); await saveMeta(); await adopt(raw); await load(); }
export async function checkPassword(password) { try { await attempt(() => openKey(meta.pw, password)); return true; } catch { return false; } }
export async function changePassword(password) { const raw = await rawKey(); meta.pw = await lockKey(raw, password); await saveMeta(); }
export async function newRecovery() { const c = newCode(); meta.rec = await lockKey(await rawKey(), cleanCode(c), 100000); await saveMeta(); return c; }
export function lock() { dek = session = rawBox = null; mem = new Map(); shadow = new Map(); version++; letGo?.(); letGo = null; }
export const isOpen = () => !!dek;
export async function wipe() { lock(); meta = null; (await open()).close(); idb = null; await new Promise((ok, no) => { const r = indexedDB.deleteDatabase(DB); r.onsuccess = ok; r.onerror = no; r.onblocked = ok; }); }

/* ---------- records ---------- */
/* A record that does not have the right shape could freeze a screen, so it is set aside instead of loaded. */
const arr = Array.isArray, int = (v, a, b) => Number.isInteger(v) && v >= a && v <= b, text = (v) => v == null || typeof v === 'string';
const SPEC = (p) => p && typeof p === 'object' && ['a4', 'letter', 'long'].includes(p.paper) && [1, 2, 4].includes(p.per) && (p.sets === undefined || int(p.sets, 1, 4)) && arr(p.sections) && p.sections.length > 0 && p.sections.length < 9 && p.sections.every(q => q && int(q.count, 1, 200) && typeof q.labels === 'string' && q.labels.length > 0 && q.labels.length < 7 && text(q.title));
const SHAPE = {
  test: (r) => SPEC(r.spec) && int(r.spec.sets, 1, 4) && arr(r.classes) && arr(r.keys) && r.keys.length >= r.spec.sets && r.keys.every(arr) && text(r.title) && (!r.sheet || SPEC(r.sheet)) && (!r.prints || Object.values(r.prints).every(SPEC)),
  class: (r) => typeof r.name === 'string' && arr(r.learners) && r.learners.every(l => l && typeof l.id === 'string' && typeof l.name === 'string' && int(l.no, 0, 999)),
  res: (r) => typeof r.test === 'string' && arr(r.ans) && arr(r.first) && r.first.length === r.ans.length && r.ans.length <= 400 && [...r.ans, ...r.first].every(v => int(v, 0, 63)) && arr(r.chk) && r.flg && typeof r.flg === 'object' && int(r.set || 0, 0, 3), tpl: (r) => typeof r.name === 'string' && SPEC(r.spec), set: (r) => r.id === 'settings', draft: (r) => r.id === 'draft',
};
const valid = (r) => r && typeof r.id === 'string' && /^[A-Za-z0-9][\w.~-]{0,79}$/.test(r.id) && Number.isSafeInteger(r.u) && r.u > 0 && r.u < 8e15 && (r.del === 1 || (Object.hasOwn(SHAPE, r.t) && !!SHAPE[r.t](r)));
let shadow = new Map(), damaged = 0; export const damage = () => damaged;
async function load() {
  mem = new Map(); shadow = new Map(); damaged = 0;
  for (const r of await req((await tx('recs')).getAll())) { try { const v = JSON.parse(td.decode(await unseal(dek, r.d, r.id))); if (!valid(v)) throw 0; keep(v); } catch { damaged++; } }
  version++; return damaged;
}
const START = new WeakMap(); // what a record looked like when a screen received it
const keep = (r) => { const j = JSON.stringify(r); mem.set(r.id, r); shadow.set(r.id, j); START.set(r, j); };
const saved = (id) => { const j = shadow.get(id); return j ? JSON.parse(j) : null; };
let version = 0; export const stamp = () => version;
export const get = (id) => { const r = mem.get(id); return r && !r.del ? r : null; };
export const list = (t) => { const o = []; for (const r of mem.values()) if (r.t === t && !r.del) o.push(r); return o; };
export const raw = () => [...shadow.values()].map(x => JSON.parse(x));
export const onChange = (f) => (subs.add(f), () => subs.delete(f));
const tell = () => subs.forEach(f => f());
/* One writer at a time. Memory changes only after the disk has the data. */
let line = Promise.resolve(); const turn = (f) => { const p = line.then(f, f); line = p.catch(() => {}); return p; };
const done = (t) => new Promise((ok, no) => { t.oncomplete = () => ok(); t.onabort = t.onerror = () => no(t.error || new Error('abort')); });
async function write(recs) {
  if (!dek) throw new Error('locked');
  try {
    const rows = await Promise.all(recs.map(async r => ({ id: r.id, d: await seal(dek, te.encode(JSON.stringify(r)), r.id) }))), t = (await open()).transaction('recs', 'readwrite'), w = done(t), s = t.objectStore('recs'); rows.forEach(r => s.put(r)); await w;
  } catch (e) { throw Object.assign(new Error('save'), { cause: e }); }
}
/** Brings an open record up to date in place, so a screen that holds one of its lists or learners keeps working on the real one. */
const obj = (v) => v !== null && typeof v === 'object';
function into(a, b, used) {
  if (!obj(a) || !obj(b) || arr(a) !== arr(b) || a === b || used.has(a)) return b; // one list used in two places is split
  used.add(a); if (!arr(b)) return refill(a, b, used);
  const byId = new Map(a.filter(x => obj(x) && x.id).map(x => [x.id, x])), next = b.map((v, i) => (obj(v) && !arr(v) ? (v.id && byId.has(v.id) ? into(byId.get(v.id), v, used) : v) : into(a[i], v, used)));
  a.length = 0; for (const v of next) a.push(v); return a;
}
const refill = (o, r, used = new Set()) => { if (o === r) return o; for (const k of Object.keys(o)) if (!(k in r)) delete o[k]; for (const k of Object.keys(r)) o[k] = into(o[k], r[k], used); return o; };
/** Saves. A screen may hold a record that has changed since (another device synced): only what the screen itself changed is applied. */
export const put = (...recs) => {
  const at = recs.map(r => { r.id ||= newId(); return [JSON.stringify(r), START.get(r)]; }); // as it is at this moment: more taps may follow while this is being written
  return turn(async () => {
    const now = Date.now(), out = at.map(([j, s0], i) => change(JSON.parse(j), s0 ? JSON.parse(s0) : null, saved(recs[i].id), now));
    try { await write(out); } catch (e) { recs.forEach(r => { const o = saved(r.id); if (o && !o.del) { refill(r, o); keep(r); } else { mem.delete(r.id); if (o) keep(o); } }); version++; throw e; }
    recs.forEach((r, i) => { const same = JSON.stringify(r) === at[i][0], j = JSON.stringify(out[i]); refill(r, same ? out[i] : change(r, JSON.parse(at[i][0]), out[i], now)); mem.set(r.id, r); shadow.set(r.id, j); START.set(r, j); });
    version++; tell(); return recs[0];
  });
};
export const del = (...ids) => turn(async () => {
  const now = Date.now(), out = ids.map(id => { const o = saved(id); return { id, t: o?.t, del: 1, u: Math.max(now, (o?.u || 0) + 1) }; }); await write(out); out.forEach(keep); version++;
  try { const t = (await open()).transaction('pics', 'readwrite'), w = done(t); ids.forEach(id => t.objectStore('pics').delete(id)); await w; } catch { /* a leftover picture is harmless */ } tell();
});
const joined = new Set(); export const onJoin = (f) => joined.add(f);
/* The records are already saved when these run, so a screen that fails to redraw does not fail the save. */
/** Joins records from another device or a backup. Returns how many changed here. */
export const merge = (recs) => turn(async () => {
  const out = new Map(); for (const r of recs) { if (!valid(r)) continue; const m = out.get(r.id) || saved(r.id), j = m ? join(m, r) : r; if (valid(j) && (!m || JSON.stringify(j) !== JSON.stringify(m))) out.set(r.id, j); }
  const n = [...out.values()]; if (n.length) { await write(n); n.forEach(r => keep(JSON.parse(JSON.stringify(r)))); version++; tell(); joined.forEach(f => { try { f(); } catch (e) { console.error(e); } }); } return n.length;
});
/** Records in a backup that were deleted here after the backup was made. */
export const deletedSince = (recs) => recs.filter(r => valid(r) && !r.del && mem.get(r.id)?.del);
export const revive = (recs) => put(...recs.map(({ u, c, fu, ...r }) => r));

/** Move this database to another data key (used when a device joins an account that already has a backup). The key in use changes only after everything is safely written. */
export const rekey = (newRaw, rec, password) => turn(async () => {
  if (!dek) throw new Error('locked');
  const k = await aes(newRaw), recs = [...shadow.values()].map(x => JSON.parse(x)), all = await req((await tx('pics')).getAll()), pr = [];
  for (const p of all) { try { pr.push({ id: p.id, d: await seal(k, await unseal(dek, p.d, 'pic' + p.id), 'pic' + p.id) }); } catch { /* an unreadable picture stays as it is */ } }
  const pw = await lockKey(newRaw, password), rows = await Promise.all(recs.map(async r => ({ id: r.id, d: await seal(k, te.encode(JSON.stringify(r)), r.id) }))), next = { ...meta, pw, rec };
  const t = (await open()).transaction(['meta', 'recs', 'pics'], 'readwrite'), w = done(t); t.objectStore('meta').put(next, 'm'); rows.forEach(r => t.objectStore('recs').put(r)); pr.forEach(r => t.objectStore('pics').put(r));
  try { await w; } catch (e) { throw Object.assign(new Error('save'), { cause: e }); } meta = next; await adopt(newRaw.slice());
});
/** Opens a locked device with the account's data key, keeping everything on it. Throws 'other-key' when the device holds someone else's records. */
export async function unlockRaw(rawKey0, password, rec) {
  const k = await aes(rawKey0), one = await req((await tx('recs')).openCursor()); if (one) { try { await unseal(k, one.value.d, one.value.id); } catch { throw new Error('other-key'); } }
  const next = { ...meta, pw: await lockKey(rawKey0, password), rec: rec || meta.rec, fail: 0, until: 0 }; meta = next; await saveMeta(); await adopt(rawKey0.slice()); await load();
}

/* Only one window may hold the records at a time. Opening a second one takes over and closes the first. */
let letGo = null;
export async function claim(onLost) {
  if (!navigator.locks) return; letGo?.(); await new Promise((ok) => { navigator.locks.request('tsekmate-vault', { steal: true }, () => new Promise((free) => { letGo = free; ok(); })).catch(() => { letGo = null; line.finally(() => onLost()); ok(); }); });
}
export const settle = () => line;

/* ---------- sheet pictures ---------- */
export async function putPic(id, bytes) { if (!dek) return; const d = await seal(dek, bytes, 'pic' + id); await req((await tx('pics', 'readwrite')).put({ id, d })); }
export async function getPic(id) { const r = await req((await tx('pics')).get(id)); return r ? unseal(dek, r.d, 'pic' + id) : null; }
export async function picStats() { let n = 0, b = 0; const s = await tx('pics'); await new Promise((ok) => { const c = s.openCursor(); c.onsuccess = () => { const k = c.result; if (!k) return ok(); n++; b += k.value.d.length; k.continue(); }; c.onerror = ok; }); return { n, b }; }
export async function clearPics() { await req((await tx('pics', 'readwrite')).clear()); }

/* ---------- backup and sync payloads ---------- */
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
async function pack(obj) { const b = te.encode(JSON.stringify(obj)); if (!globalThis.CompressionStream) return join1(0, b); return join1(1, await pipe(b, new CompressionStream('gzip'))); }
const join1 = (f, b) => { const o = new Uint8Array(b.length + 1); o[0] = f; o.set(b, 1); return o; };
async function unpack(b) { const d = b.subarray(1); if (b[0] && !globalThis.DecompressionStream) throw new Error('old-browser'); return JSON.parse(td.decode(b[0] ? await pipe(d, new DecompressionStream('gzip')) : d)); }
export async function sealAll(key = dek) { return seal(key, await pack({ recs: raw().filter(r => r.t !== 'draft') }), 'vault'); }
export async function openAll(box, key = dek) { return (await unpack(await unseal(key, box, 'vault'))).recs; }
export async function exportFile() { return te.encode(JSON.stringify({ app: 'TsekMate', v: 1, made: new Date().toISOString(), pw: meta.pw, rec: meta.rec, data: b64(await sealAll()) })); }
export async function importFile(text, secret) {
  let f; try { f = JSON.parse(text); } catch { throw new Error('file'); }
  if (f.app !== 'TsekMate' || !f.data) throw new Error('file');
  let k; try { k = await openKey(f.pw, secret); } catch { try { k = await openKey(f.rec, cleanCode(secret)); } catch { throw new Error('wrong'); } }
  const recs = await openAll(unb64(f.data), await aes(k)); return { n: await merge(recs), gone: deletedSince(recs) };
}
export { cleanCode };
