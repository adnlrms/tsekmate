/* Installing on this device. Each app has its own address, name and icon, so both can be installed side by side. */
import { h, btn } from './dom.js';
let ev = null, changed = () => {}; const native = () => !!window.Capacitor?.isNativePlatform?.();
addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ev = e; changed(false); }); addEventListener('appinstalled', () => { ev = null; changed(true); });
export const onInstall = (f) => { changed = f; }; // f(true) after installing, f(false) when the browser is ready to install
export const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone || native();
const iOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export function installButton(name) { if (standalone()) return null; if (ev) return btn('Install ' + name, async () => { const p = ev; ev = null; p.prompt(); await p.userChoice; }, { ic: 'device-mobile' }); if (iOS()) return h('p', 'On iPhone and iPad: open this page in Safari, tap ', h('b', 'Share'), ', then ', h('b', 'Add to Home Screen'), '.'); return null; }
/** Registers the offline copy. Not used inside the Android app, which carries its own files. */
export const worker = () => ('serviceWorker' in navigator && location.protocol.startsWith('http') && !native() ? navigator.serviceWorker.register('sw.js') : Promise.reject(new Error('none')));
