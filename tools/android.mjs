/* Prepares one of the two Android apps: node tools/android.mjs teacher | admin
   Writes www/ (the app's files), assets/ (its icons) and capacitor.config.json (its name and identity). */
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'; import { dirname, join, normalize, relative } from 'node:path';
const APPS = {
  teacher: { appId: 'ph.gov.deped.adn.lrms.tsekmate', appName: 'TsekMate', color: '#F4F5F7' },
  admin: { appId: 'ph.gov.deped.adn.lrms.tsekmate.admin', appName: 'TsekMate Admin', color: '#1E2228' }, // a different appId is what lets both be installed
}, which = process.argv[2], app = APPS[which]; if (!app) { console.error('Say which app: teacher or admin'); process.exit(1); }
for (const d of ['www', 'assets']) rmSync(d, { recursive: true, force: true }); const read = (f) => readFileSync(f, 'utf8'), put = (f, t) => { mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, t); };
if (which === 'teacher') { cpSync('docs/app', 'www', { recursive: true }); }
else {
  cpSync('docs/admin', 'www', { recursive: true }); put('www/index.html', read('docs/admin/index.html').replaceAll('../app/', 'app/')); // the shared parts go inside, in app/
  const seen = new Set(), walk = (f) => { f = normalize(f); if (seen.has(f)) return; seen.add(f); for (const m of read(f).matchAll(/from '(\.[^']+)'/g)) walk(join(dirname(f), m[1])); }; walk('docs/admin/js/main.js');
  for (const f of [...seen].filter(f => f.startsWith('docs/app/'))) put(join('www/app', relative('docs/app', f)), read(f)); // only what the console uses: no scanner, no learner database
  for (const f of ['css/app.css', 'fonts/archivo.woff2']) cpSync('docs/app/' + f, 'www/app/' + f);
  for (const f of ['main.js', 'api.js', 'people.js', 'pages.js', 'templates.js', 'lists.js']) put('www/js/' + f, read('docs/admin/js/' + f).replaceAll('../../app/', '../app/'));
}
for (const f of ['sw.js', 'manifest.webmanifest']) rmSync('www/' + f, { force: true }); // not used inside an Android app
const cfg = which === 'teacher' ? 'www/config.js' : 'www/app/config.js', [owner, repo] = (process.env.GITHUB_REPOSITORY || '').split('/');
if (owner) put(cfg, read(cfg).replace(/address: ''/, `address: 'https://${owner.toLowerCase()}.github.io/${repo}/'`));
cpSync('tools/icons/' + which, 'assets', { recursive: true });
put('capacitor.config.json', JSON.stringify({ appId: app.appId, appName: app.appName, webDir: 'www', android: { backgroundColor: app.color } }, null, 2) + '\n'); console.log(`${app.appName} is ready in www/`);
