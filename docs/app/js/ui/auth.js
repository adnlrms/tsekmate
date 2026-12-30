/* First run, unlock, recovery and division sign-in. */
import { h, mount, icon, btn, field, input, pwField, toast, dialog, saveFile, pickFile } from './dom.js';
import * as V from '../core/vault.js';
import * as C from '../core/cloud.js';
import { CONFIG } from '../../config.js';
import { buildLayout } from '../core/layout.js';
import { sheetSvg } from '../core/draw.js';
import { fromSvg } from './dom.js';
import { strong, says, busy } from './words.js';

export { strong, says, busy };
function art() {
  const L = buildLayout({ paper: 'a4', per: 2, sets: 1, lang: 'en', title: 'Summative Test 1', sub: 'Science 8', sections: [{ type: 'choice', title: '', count: 25, labels: 'ABCD', points: 1 }] }), k = '1248214812482148124821481'.split('').map(Number);
  return h('div.art', { 'aria-hidden': 'true' }, h('div.artsheet', fromSvg(sheetSvg(L, { code: 414213, person: { name: 'Santos, Maria', section: 'Rizal', no: 27, cls: 1 }, key: k }))));
}
/** The division's notice: the last one received, or the one the server gives a new device. */
function notice() {
  const known = C.site().notice ?? CONFIG.notice, p = h('p.note', { hidden: !known }, known); if (known && C.linked()) return p;
  if (CONFIG.server && navigator.onLine) C.ping(CONFIG.server).then(r => { const n = r.site?.notice; if (n) { p.textContent = n; p.hidden = false; } }).catch(() => {}); return p;
}
const frame = (...kids) => h('div.gate', art(), h('main.gatebox', h('div.brand', h('img', { src: 'icons/icon.svg', alt: '', width: 44, height: 44 }), h('b', 'TsekMate')), notice(), kids, h('p.credit', CONFIG.credit)));
export async function showCode(code) { await dialog('Your recovery code', h('div', h('p', 'If you forget your password, this code is the only way back to your classes and scores. Nobody else, not even the division office, can recover them.'), h('p.code', code), h('div.row', btn('Copy', () => navigator.clipboard?.writeText(code).then(() => toast('Copied'), () => toast('Copy it by hand, please.')), { ic: 'copy' }), btn('Save as a file', () => saveFile('TsekMate recovery code.txt', 'text/plain', new TextEncoder().encode(`TsekMate recovery code\r\n\r\n${code}\r\n\r\nKeep this where only you can find it. It opens your classes and scores.`)), { ic: 'download' }))), [['I have saved it', true, 'main']]); }

export function gate(state, enter) {
  const root = h('div'); const put = (...k) => mount(root, frame(...k));
  if (!V.secure()) { put(h('h1', 'Open TsekMate from its https address'), h('p', 'This page cannot protect learner records here. Use the web address your division gave you, or the installed app.')); return root; }
  const own = () => {
    const n = field('Your name', input({ autocomplete: 'name', maxlength: 60 })), p = pwField('Password for this device', { autocomplete: 'new-password' }, 'At least 10 characters. It locks your learners’ records.'), q = pwField('Password again', { autocomplete: 'new-password' });
    put(h('h1', 'Set up this device'), h('form', { onsubmit: (e) => { e.preventDefault(); n.error(''); p.error(''); q.error(''); if (!n.input.value.trim()) return n.error('Type your name.'); const s = strong(p.input.value); if (s) return p.error(s); if (p.input.value !== q.input.value) return q.error('The two passwords are not the same.'); busy(e.submitter, async () => { const c = await V.create({ password: p.input.value, name: n.input.value.trim() }); await showCode(c); enter(); }); } }, n, p, q, h('button.btn.main.full', { type: 'submit' }, 'Start using TsekMate')), h('div.alt', btn('Sign in with a division account', cloud, { ic: 'cloud', kind: 'quiet' }), btn('Restore a backup', restore, { ic: 'history', kind: 'quiet' })));
  };
  const cloud = () => signInForm(put, enter, own);
  const restore = async () => { const [f] = await pickFile('.tsekmate,application/json'); if (!f) return; const text = await f.text(), p = pwField('Password or recovery code of the backup', {}), n = pwField('New password for this device', { autocomplete: 'new-password' }); put(h('h1', 'Restore a backup'), h('form', { onsubmit: (e) => { e.preventDefault(); p.error(''); n.error(''); const s = strong(n.input.value); if (s) return n.error(s); busy(e.submitter, async () => { let code; try { code = await V.create({ password: n.input.value, name: '' }); await V.claim(() => {}); await V.importFile(text, p.input.value); } catch (x) { await V.wipe(); return p.error(says(x)); } const st = V.get('settings'); if (st?.teacher) await V.patchMeta({ name: st.teacher }); await showCode(code); enter(); }); } }, p, n, h('button.btn.main.full', { type: 'submit' }, 'Restore')), h('div.alt', btn('Back', own, { kind: 'quiet' }))); };
  const unlock = () => {
    const p = pwField('Password', {}), acc = V.info()?.cloud;
    put(h('h1', 'Hello, ' + (V.info()?.name || 'Teacher')), h('form', { onsubmit: (e) => { e.preventDefault(); p.error(''); const pw = p.input.value; busy(e.submitter, async () => { try { await V.unlock(pw); } catch (x) { return p.error(says(x)); } enter(pw); }); } }, acc && h('input', { type: 'text', autocomplete: 'username', value: acc.user, readonly: true, hidden: true }), p, h('button.btn.main.full', { type: 'submit' }, icon('lock', 18), 'Unlock')), h('div.alt', btn('I forgot my password', forgot, { kind: 'quiet' }))); setTimeout(() => p.input.focus(), 50);
  };
  const forgot = () => { const c = field('Recovery code', input({ class: 'codein', spellcheck: 'false', autocapitalize: 'characters', placeholder: 'XXXX-XXXX-XXXX-XXXX-XXXX-XXXX' })), p = pwField('New password', { autocomplete: 'new-password' }); put(h('h1', 'Open with your recovery code'), V.info()?.cloud && h('p.note', 'If your administrator reset your password, use the button below instead.', btn('Sign in again', () => signInForm(put, enter, unlock), { ic: 'cloud' })), h('form', { onsubmit: (e) => { e.preventDefault(); c.error(''); p.error(''); const s = strong(p.input.value); if (s) return p.error(s); busy(e.submitter, async () => { try { await V.unlockRecovery(c.input.value, p.input.value); } catch (x) { return c.error(x.message === 'wrong' ? 'That code does not open this device.' : says(x)); } toast('Password changed for this device', { kind: 'good' }); enter(); }); } }, c, p, h('button.btn.main.full', { type: 'submit' }, 'Open')), h('div.alt', btn('Back', unlock, { kind: 'quiet' }), btn('Erase this device and start over', async () => { if (await dialog('Erase everything on this device?', h('p', 'All classes, tests and scores stored here will be gone. Only do this if you have a backup or a division account.'), [['Cancel', null], ['Erase this device', true, 'danger']])) { await V.wipe(); location.reload(); } }, { kind: 'quiet' }))); };
  state === 'new' ? (CONFIG.server ? cloud() : own()) : unlock(); return root;
}

/** Division sign-in, used on first run and from Settings. */
export function signInForm(put, done, back) {
  const srv = field('Server address', input({ type: 'url', value: C.serverUrl() || '', placeholder: 'https://script.google.com/macros/s/.../exec' })), u = field('Username', input({ autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false' })), p = pwField('Password', {}), r = field('Recovery code', input({ class: 'codein' }), 'Shown to you when you first signed in.'); r.hidden = true; let t = null;
  put(h('h1', 'Sign in'), h('p', 'Use the account your division administrator gave you. Your work is locked before it leaves this device. From now on this password also opens TsekMate on this device.'), h('form', { onsubmit: (e) => { e.preventDefault(); [srv, u, p, r].forEach(x => x.error('')); busy(e.submitter, async () => {
    try { if (!t) t = await C.login((CONFIG.server || srv.input.value).trim(), u.input.value, p.input.value); let code; try { code = await C.attach(t, { recovery: r.input.value }); } catch (x) {
        if (x.message !== 'other-key') throw x;
        if (!(await dialog('This device holds other records', h('p', 'The records on this device cannot be opened with this account. To sign in here they must be erased, together with any scans that were never synced or backed up.'), [['Cancel', null], ['Erase and sign in', true, 'danger']]))) return; await V.wipe(); code = await C.attach(t, { recovery: r.input.value });
      } if (code) await showCode(code); if (t.r.me.mustChange) await mustChange(p.input.value); done(); }
    catch (x) { if (x.message.startsWith('recovery')) { r.hidden = false; return r.error(says(x)); } t = null; (x.message === 'server' && !CONFIG.server ? srv : p).error(says(x)); } }); } }, !CONFIG.server && srv, u, p, r, h('button.btn.main.full', { type: 'submit' }, 'Sign in')), h('div.alt', back && btn(CONFIG.server ? 'Use without an account' : 'Back', back, { kind: 'quiet' })));
}
export async function mustChange(old) { const p = pwField('New password', { autocomplete: 'new-password' }, 'Your administrator knows the current one, so choose your own.'), q = pwField('New password again', { autocomplete: 'new-password' }); for (;;) { const ok = await dialog('Choose your own password', h('div', p, q), [['Change password', async () => { p.error(''); q.error(''); const s = strong(p.input.value); if (s) { p.error(s); return false; } if (p.input.value !== q.input.value) { q.error('The two passwords are not the same.'); return false; } try { await C.changePassword(old, p.input.value); } catch (x) { p.error(says(x)); return false; } toast('Password changed', { kind: 'good' }); return true; }, 'main']]); if (ok) return; } }
