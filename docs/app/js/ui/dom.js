/* Small helpers for building screens without a framework. Text always goes in as text, never as HTML. */
import { ICONS } from './icons.js';
const SVG = 'http://www.w3.org/2000/svg';
export function h(tag, a, ...kids) {
  const [t, ...cls] = tag.split('.'), e = document.createElement(t || 'div'); if (cls.length) e.className = cls.join(' ');
  if (a && (a instanceof Node || typeof a !== 'object' || Array.isArray(a))) { kids.unshift(a); a = null; }
  for (const k in a || {}) {
    const v = a[k]; if (k.startsWith('aria-') && typeof v === 'boolean') { e.setAttribute(k, String(v)); continue; }
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'css') for (const p in v) e.style.setProperty(p, v[p]);
    else if (k === 'class') e.className += ' ' + v; else if (['value', 'checked', 'disabled', 'selected', 'indeterminate', 'open'].includes(k)) e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  add(e, kids); return e;
}
export function add(e, kids) { for (const k of [kids].flat(9)) if (k != null && k !== false && k !== '') e.append(k instanceof Node ? k : String(k)); return e; }
/** Replaces what an element holds. Skips null, false and empty text. */
export const mount = (e, ...kids) => { e.replaceChildren(); return add(e, kids); };
export function icon(name, size = 20, label) { const s = document.createElementNS(SVG, 'svg'); for (const [k, v] of Object.entries({ viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) s.setAttribute(k, v); if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); } else s.setAttribute('aria-hidden', 'true'); const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', ICONS[name]); s.append(p); return s; }
export function svgEl(tag, a = {}, ...kids) { const e = document.createElementNS(SVG, tag); for (const k in a) if (k.startsWith('on')) e.addEventListener(k.slice(2), a[k]); else if (a[k] != null) e.setAttribute(k, a[k]); add(e, kids); return e; }
export const fromSvg = (text) => document.importNode(new DOMParser().parseFromString(text, 'image/svg+xml').documentElement, true);
/** A button ignores further presses until its work is finished, so a double tap cannot do the job twice. */
export const btn = (label, onclick, { ic, kind = '', ...a } = {}) => h('button.btn', { type: 'button', class: kind, onclick: async (e) => { const b = e.currentTarget; if (b.dataset.busy) return; b.dataset.busy = 1; try { await onclick?.(e); } finally { delete b.dataset.busy; } }, ...a }, ic && icon(ic, 18), label);
export const link = (label, to, { ic, kind = '' } = {}) => h('a.btn', { href: '#' + to, class: kind }, ic && icon(ic, 18), label);
let uid = 0;
export function field(label, control, hint) { const id = control.id ||= 'f' + ++uid; const er = h('p.err', { id: id + 'e', hidden: true }); const f = h('div.field', h('label', { for: id }, label), control, hint && h('p.hint', { id: id + 'h' }, hint), er); if (hint) control.setAttribute('aria-describedby', id + 'h'); f.error = (m) => { er.textContent = m || ''; er.hidden = !m; control.setAttribute('aria-invalid', m ? 'true' : 'false'); if (m) { control.setAttribute('aria-describedby', id + 'e'); control.focus(); } }; f.input = control; return f; }
export const input = (a = {}) => h('input', { type: 'text', autocomplete: 'off', ...a });
export const select = (opts, value, onchange, a = {}) => { const s = h('select', { onchange: (e) => onchange?.(e.target.value), ...a }, opts.map(o => { const [v, t] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: String(v) === String(value) }, t); })); return s; };
export function choice(label, opts, value, onpick) { const n = 'r' + ++uid; return h('fieldset.choice', h('legend', label), h('div.opts', opts.map(([v, t]) => h('label', h('input', { type: 'radio', name: n, checked: String(v) === String(value), onchange: () => onpick(v) }), h('span', t))))); }
export function toggle(label, on, onchange, hint) { return h('label.toggle', h('input', { type: 'checkbox', role: 'switch', checked: !!on, onchange: (e) => onchange(e.target.checked) }), h('span.track'), h('span', h('b', label), hint && h('small', hint))); }
export function password(a = {}) { const i = h('input', { type: 'password', autocomplete: 'current-password', ...a }), b = h('button.peek', { type: 'button', 'aria-label': 'Show password', onclick: () => { const s = i.type === 'password'; i.type = s ? 'text' : 'password'; b.setAttribute('aria-pressed', s); } }, icon('eye', 18)); const w = h('div.pw', i, b); Object.defineProperty(w, 'value', { get: () => i.value }); w.id = i.id = 'f' + ++uid; w.removeAttribute('id'); w.inner = i; return w; }
export function pwField(label, a, hint) { const p = password(a), er = h('p.err', { hidden: true, id: p.inner.id + 'e' }), f = h('div.field', h('label', { for: p.inner.id }, label), p, hint && h('p.hint', hint), er); f.input = p.inner; f.error = (m) => { er.textContent = m || ''; er.hidden = !m; p.inner.setAttribute('aria-invalid', !!m); if (m) { p.inner.setAttribute('aria-describedby', er.id); p.inner.focus(); } }; return f; }

let toasts;
export function toast(msg, { kind = '', action, ms = 4500 } = {}) { toasts ||= document.body.appendChild(h('div.toasts', { role: 'status', 'aria-live': 'polite' })); const t = h('div.toast', { class: kind }, h('span', msg), action && h('button', { type: 'button', onclick: () => { t.remove(); action[1](); } }, action[0])); toasts.append(t); while (toasts.children.length > 2) toasts.firstChild.remove(); setTimeout(() => t.remove(), action ? 8000 : ms); }
export function dialog(title, body, actions = [], { wide } = {}) {
  return new Promise((done) => {
    const d = h('dialog', { class: wide ? 'wide' : '', 'aria-labelledby': 'dlgt' + ++uid }), close = (v) => { d.close(); d.remove(); done(v); };
    d.append(h('header', h('h2', { id: 'dlgt' + uid }, title), h('button.icon', { type: 'button', 'aria-label': 'Close', onclick: () => close(null) }, icon('x'))), h('div.body', typeof body === 'function' ? body(close) : body), h('footer', actions.map(([t, v, k]) => btn(t, async (e) => { if (typeof v !== 'function') return close(v); e.target.disabled = true; try { const r = await v(); if (r !== false) close(r ?? true); } finally { e.target.disabled = false; } }, { kind: k || '' }))));
    d.addEventListener('cancel', (e) => { e.preventDefault(); close(null); }); document.body.append(d); d.showModal(); d.querySelector('.body input:not([type=radio]), .body select, .body textarea, footer .main, footer .btn')?.focus();
  });
}
export const confirmBox = (title, text, yes, kind = 'danger') => dialog(title, h('p', text), [['Cancel', null], [yes, true, kind]]);
/** The app's progress bar is a pencil. */
export function pencil(done, of, label) { const p = of ? Math.min(100, Math.round(done / of * 100)) : 0; return h('div.pencil', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': of || 0, 'aria-valuenow': done, 'aria-label': label, css: { '--p': p + '%' } }, h('i')); }
export const when = (t) => { const d = new Date(t), n = new Date(); return d.toDateString() === n.toDateString() ? d.toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: d.getFullYear() === n.getFullYear() ? undefined : 'numeric' }); };
export const day = (s) => s ? new Date(s + 'T00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const num = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('en-PH', { maximumFractionDigits: d });
export const plural = (n, one, many = one + 's') => `${n.toLocaleString('en-PH')} ${n === 1 ? one : many}`;
export const fileName = (s) => s.normalize('NFC').replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || 'TsekMate';

/** Saves a file: a download in browsers, the share sheet inside the Android app. */
export async function saveFile(name, mime, bytes) {
  const cap = window.Capacitor;
  if (cap?.isNativePlatform?.()) {
    let s = ''; const u = new Uint8Array(bytes); for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
    const f = await cap.nativePromise('Filesystem', 'writeFile', { path: name, data: btoa(s), directory: 'CACHE' });
    try { await cap.nativePromise('Share', 'share', { title: name, files: [f.uri] }); } catch { /* closed without sharing */ } return;
  }
  const blob = new Blob([bytes], { type: mime });
if (window.claude?.use) { const d = await window.claude.use('downloads'); if (!d) return toast('This preview cannot save files.', { kind: 'bad' }); try { await d.save({ filename: name, data: blob }); } catch { toast('The file was not saved.', { kind: 'bad' }); } return; }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export const pickFile = (accept, multiple = false) => new Promise((ok) => { const i = h('input', { type: 'file', accept, multiple, hidden: true, onchange: () => { ok([...i.files]); i.remove(); } }); i.addEventListener('cancel', () => { ok([]); i.remove(); }); document.body.append(i); i.click(); });
/** 1, 2, 3, 7 becomes "1–3, 7". */
export const ranges = (a) => { const o = []; for (let i = 0; i < a.length; i++) { let j = i; while (a[j + 1] === a[j] + 1) j++; o.push(j > i ? `${a[i]}–${a[j]}` : a[i]); i = j; } return o.join(', '); };
