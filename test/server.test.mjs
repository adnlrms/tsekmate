import test from 'node:test'; import assert from 'node:assert/strict'; import { makeServer } from './gas-mock.mjs';
const A = 'a'.repeat(64), B = 'b'.repeat(64), C = 'c'.repeat(64), D = 'd'.repeat(64);
const S = makeServer(), p = S.post; let adm, t, id;
test('first administrator needs the setup code, once', () => {
  assert.equal(p({ action: 'bootstrap', code: 'NOPE', user: 'boss', name: 'Boss', auth: A }).error, 'code');
  assert.ok(p({ action: 'bootstrap', code: S.setupCode, user: 'boss', name: 'Boss', auth: A }).ok);
  assert.equal(p({ action: 'bootstrap', code: S.setupCode, user: 'evil', name: 'Evil', auth: A }).error, 'code');
  adm = p({ action: 'login', user: 'Boss', auth: A }).token; assert.ok(adm);
});
test('admin creates a teacher who must change the password first', () => {
  assert.ok(p({ action: 'admin.create', token: adm, user: 'ana', name: '=IMPORTXML("x")', school: 'Sample ES', auth: B }).ok);
  assert.equal(p({ action: 'admin.create', token: adm, user: 'ANA', name: 'x', auth: B }).error, 'taken');
  const l = p({ action: 'login', user: 'ana', auth: B }); t = l.token; assert.equal(l.me.mustChange, true); assert.equal(l.wrapped, null);
  assert.equal(p({ action: 'submit', token: t, summary: {} }).error, 'change');
  assert.equal(p({ action: 'password', token: t, auth: C, next: D, wrapped: 'x' }).error, 'login');
  assert.ok(p({ action: 'password', token: t, auth: B, next: C, wrapped: 'w' }).ok);
  assert.equal(p({ action: 'login', user: 'ana', auth: B }).error, 'login');
});
test('teachers cannot use administrator actions, strangers cannot use anything', () => {
  for (const a of ['admin.users', 'admin.results', 'admin.create', 'admin.reset', 'admin.log']) { assert.equal(p({ action: a, token: t }).error, 'denied'); assert.equal(p({ action: a }).error, 'session'); assert.equal(p({ action: a, token: 'z'.repeat(72) }).error, 'session'); }
  for (const a of ['constructor', '__proto__', 'toString', '']) assert.equal(p({ action: a, token: t }).ok, false);
  assert.equal(p('not json').error, 'server');
});
test('sync keeps revisions and refuses to overwrite newer work', () => {
  assert.equal(p({ action: 'pull', token: t, rev: 0 }).data, null);
  assert.equal(p({ action: 'push', token: t, base: 0, data: 'QUJD' }).rev, 1);
  assert.equal(p({ action: 'push', token: t, base: 0, data: 'WFla' }).error, 'conflict');
  assert.equal(p({ action: 'pull', token: t, rev: 0 }).data, 'QUJD'); assert.equal(p({ action: 'pull', token: t, rev: 1 }).data, null);
  assert.equal(p({ action: 'push', token: t, base: 1, data: '<script>' }).error, 'data');
  assert.equal(p({ action: 'push', token: t, base: 1, data: 'WFla' }).rev, 2); assert.ok(Object.values(S.files).some(f => f.t === 'QUJD'), 'daily copy kept');
});
test('results: validated, replaced on resubmission, visible to the administrator only', () => {
  const s = { id: 't1', title: '=1+1', subject: 'Math', grade: '7', term: '1', type: 'ST1', section: 'Rizal', takers: 40, items: 25, max: 25, mean: 18, mps: 72, bands: [1, 2, 3, 4, 5], rates: [.5, .7] };
  assert.equal(p({ action: 'submit', token: t, summary: { ...s, mps: 400 } }).error, 'data');
  assert.equal(p({ action: 'submit', token: t, summary: s }).replaced, false); assert.equal(p({ action: 'submit', token: t, summary: { ...s, mps: 80 } }).replaced, true);
  const r = p({ action: 'admin.results', token: adm }).results; assert.equal(r.length, 1); assert.equal(r[0].mps, 80); assert.equal(r[0].school, 'Sample ES'); assert.ok(!('uid' in r[0]));
});
test('five wrong passwords lock the account for a while; the reply never says whether the user exists', () => {
  assert.ok(p({ action: 'login', user: 'ana', auth: C }).ok);
  for (let i = 0; i < 5; i++) { assert.equal(p({ action: 'login', user: 'ana', auth: D }).error, 'login'); assert.equal(p({ action: 'login', user: 'ghost', auth: D }).error, 'login'); }
  assert.equal(p({ action: 'login', user: 'ana', auth: C }).error, 'wait'); assert.equal(p({ action: 'login', user: 'ghost', auth: C }).error, 'wait');
});
test('reset and deactivation end every open session', () => {
  id = p({ action: 'admin.users', token: adm }).users.find(u => u.user === 'ana').id; assert.ok(!JSON.stringify(p({ action: 'admin.users', token: adm })).includes('hash'));
  assert.ok(p({ action: 'admin.reset', token: adm, id, auth: D }).ok); assert.equal(p({ action: 'pull', token: t }).error, 'session');
  const n = p({ action: 'login', user: 'ana', auth: D }); assert.ok(n.ok && n.me.mustChange && n.wrapped === 'w');
  assert.ok(p({ action: 'admin.active', token: adm, id, active: false }).ok); assert.equal(p({ action: 'pull', token: n.token }).error, 'session'); assert.equal(p({ action: 'login', user: 'ana', auth: D }).error, 'login');
});

test('stress finding: a stranger cannot lock out a device that was used before', () => {
  const S2 = makeServer(), q = S2.post; q({ action: 'bootstrap', code: S2.setupCode, user: 'boss', name: 'Boss', auth: A }); const d = q({ action: 'login', user: 'boss', auth: A }).device; assert.ok(d);
  for (let i = 0; i < 8; i++) q({ action: 'login', user: 'boss', auth: B }); assert.equal(q({ action: 'login', user: 'boss', auth: A }).error, 'wait'); assert.ok(q({ action: 'login', user: 'boss', auth: A, device: d }).ok);
  for (let i = 0; i < 5; i++) assert.equal(q({ action: 'login', user: 'boss', auth: B, device: d }).error, 'login'); assert.equal(q({ action: 'login', user: 'boss', auth: A, device: d }).error, 'wait');
});
test('stress finding: long section names stay separate; password guesses inside a session are limited', () => {
  const S3 = makeServer(), q = S3.post; q({ action: 'bootstrap', code: S3.setupCode, user: 'boss', name: 'Boss', auth: A }); const boss = q({ action: 'login', user: 'boss', auth: A }).token; q({ action: 'admin.create', token: boss, user: 'eva', name: 'Eva', school: 'X', auth: B }); let k = q({ action: 'login', user: 'eva', auth: B }).token; q({ action: 'password', token: k, auth: B, next: A, wrapped: 'w' }); const s = { title: 'x', takers: 1, items: 1, max: 1, mean: 1, mps: 50 }, long = 'abcdefghijkl-Special Program in Science and Technology ';
  q({ action: 'submit', token: k, summary: { ...s, id: long + '1' } }); assert.equal(q({ action: 'submit', token: k, summary: { ...s, id: long + '2' } }).replaced, false); assert.equal(q({ action: 'admin.results', token: boss }).results.length, 2);
  for (let i = 0; i < 5; i++) assert.equal(q({ action: 'password', token: k, auth: B, next: C, wrapped: 'x' }).error, 'login'); assert.equal(q({ action: 'password', token: k, auth: A, next: C, wrapped: 'x' }).error, 'wait');
});

/* ---- admin console ---- */
const N = makeServer(), a = (action, d = {}) => N.post({ action, token: boss2, ...d }); let boss2, tea;
test('administrator accounts hold no classes, tests or scores', () => {
  N.post({ action: 'bootstrap', code: N.setupCode, user: 'boss', name: 'Boss', auth: A }); boss2 = N.post({ action: 'login', user: 'boss', auth: A }).token;
  for (const x of ['key', 'push', 'submit']) assert.equal(a(x, { base: 0, data: 'QUJD', summary: {}, wrapped: 'x' }).error, 'role');
});
test('schools: added once, renamed everywhere, not removed while in use', () => {
  let r = a('admin.schoolAdd', { rows: [{ name: 'Alpha ES', code: '131001', district: 'North' }, { name: 'alpha es' }, { name: '' }, { name: '=Beta NHS' }] }); assert.equal(r.added, 2); assert.equal(a('admin.schoolAdd', { rows: [{ name: 'ALPHA ES' }] }).added, 0); assert.equal(r.schools[1].name, '=Beta NHS');
  a('admin.create', { user: 'ana', name: 'Ana', school: 'Alpha ES', auth: B }); const [x, y] = r.schools; assert.equal(a('admin.schoolDrop', { id: x.id }).error, 'inuse'); assert.equal(a('admin.schoolEdit', { id: x.id, name: 'Beta NHS' }).ok, true);
  assert.equal(a('admin.load').users.find(u => u.user === 'ana').school, 'Beta NHS'); assert.equal(a('admin.schoolEdit', { id: y.id, name: 'beta nhs' }).error, 'schooltaken'); assert.ok(a('admin.schoolDrop', { id: y.id }).ok);
  a('admin.create', { user: 'lito', name: 'Lito', school: 'Betta NHS', auth: B }); assert.equal(a('admin.schoolJoin', { from: 'Beta NHS', id: x.id }).error, 'data'); assert.ok(a('admin.schoolJoin', { from: 'Betta NHS', id: x.id }).ok); assert.equal(a('admin.load').users.find(u => u.user === 'lito').school, 'Beta NHS');
});
test('many accounts: each row answers for itself, sending the same batch twice is safe', () => {
  const rows = [{ user: 'new.one', name: 'New One', school: 'Beta NHS', auth: C }, { user: 'ana', name: 'Other Ana', auth: C }, { user: 'x', name: 'Short', auth: C }, { user: 'new.two', name: ' ', auth: C }, { user: 'new.one', name: 'Again', auth: D }];
  assert.deepEqual(a('admin.many', { rows }).out.map(o => o.error), ['', 'taken', 'username', 'name', 'taken']); const n = a('admin.load').users.length; assert.deepEqual(a('admin.many', { rows: rows.slice(0, 1) }).out.map(o => o.error), ['']); assert.equal(a('admin.load').users.length, n);
  assert.equal(a('admin.many', { rows: Array(51).fill(rows[0]) }).error, 'data'); assert.ok(N.post({ action: 'login', user: 'new.one', auth: C }).me.mustChange); assert.ok(a('admin.load').users.every(u => u.role === 'teacher' || u.user === 'boss'));
});
test('a temporary password stops working after the set number of days', () => {
  const sh = N.sheets.Users.d, at = sh[0].indexOf('tempUntil'), row = sh.find(r => r[1] === 'new.one'); assert.ok(+row[at] > Date.now() + 13 * 864e5); row[at] = String(Date.now() - 1000);
  assert.equal(N.post({ action: 'login', user: 'new.one', auth: C }).error, 'expired'); assert.equal(N.post({ action: 'login', user: 'new.one', auth: D }).error, 'login'); const id = a('admin.load').users.find(u => u.user === 'new.one').id;
  assert.ok(a('admin.settings', { settings: { division: 'SDO', notice: 'Hi\nthere', contact: '', submit: 'open', tempDays: 0, idle: 15 } }).ok); a('admin.reset', { id, auth: D }); assert.equal(row[at], ''); assert.ok(N.post({ action: 'login', user: 'new.one', auth: D }).ok);
});
test('templates: rebuilt from known fields, sent to teachers only while shown', () => {
  const spec = { paper: 'a4', per: 1, sets: 1, lang: 'both', shape: 'list', places: [], evil: '<img>', sections: [{ type: 'choice', title: 'I.', count: 50, labels: 'ABCD', points: 1, x: 1 }] }, bad = (o) => a('admin.tplSave', { name: 'x', spec: { ...spec, ...o } }).error;
  for (const o of [{ paper: 'a0' }, { per: 3 }, { sets: 9 }, { sections: [] }, { sections: [{ ...spec.sections[0], count: 5000 }] }, { sections: [{ ...spec.sections[0], labels: '<b>' }] }, { shape: 'x' }, { shape: 'free', places: [[1, 'a', 0]] }]) assert.equal(bad(o), 'data', JSON.stringify(o)); assert.equal(a('admin.tplSave', { name: ' ', spec }).error, 'name');
  const r = a('admin.tplSave', { name: 'Division Term Exam', type: 'Term Examination', spec }); assert.ok(r.ok); assert.ok(!JSON.stringify(r).includes('evil'));
  tea = N.post({ action: 'login', user: 'ana', auth: B }).token; const s = N.post({ action: 'site', token: tea }); assert.equal(s.site.division, 'SDO'); assert.equal(s.site.notice, 'Hi there'); assert.equal(s.site.templates[0].name, 'Division Term Exam'); assert.ok(!('site' in N.post({ action: 'site', token: tea, stamp: s.stamp })));
  const t = r.templates[0]; a('admin.tplSave', { ...t, active: false }); assert.equal(N.post({ action: 'site', token: tea, stamp: s.stamp }).site.templates.length, 0); assert.ok(a('admin.tplDrop', { id: t.id }).ok); assert.equal(a('admin.load').templates.length, 0);
});
test('submissions can be closed; a wrong result can be removed', () => {
  N.post({ action: 'password', token: tea, auth: B, next: C, wrapped: 'w' }); const s = { id: 't1', title: 'T', takers: 4, items: 5, max: 5, mean: 3, mps: 60 }, set = (submit) => a('admin.settings', { settings: { submit, tempDays: 14, idle: 15 } }); set('closed'); assert.equal(N.post({ action: 'submit', token: tea, summary: s }).error, 'notnow'); set('open'); assert.ok(N.post({ action: 'submit', token: tea, summary: s }).ok);
  const r = a('admin.load').results; assert.equal(r.length, 1); assert.ok(!('itemRates' in r[0])); assert.ok(a('admin.drop', { id: r[0].id }).ok); assert.equal(a('admin.drop', { id: r[0].id }).error, 'missing'); assert.equal(a('admin.settings', { settings: { submit: 'maybe', tempDays: 14, idle: 15 } }).error, 'data');
});
test('server copies: the 12 newest stay, teachers’ files are never touched', () => {
  N.post({ action: 'push', token: tea, base: 0, data: 'QUJD' }); for (let i = 0; i < 15; i++) { assert.ok(a('admin.backup').ok); const k = Object.keys(N.files).pop(); if (N.files[k]) N.files[k].name += ' ' + String(i).padStart(2, '0'); } const n = Object.values(N.files).map(f => f.name).filter(x => x.startsWith('TsekMate Server copy')); assert.ok(n.length <= 13 && n.some(x => x.endsWith('14'))); assert.ok(Object.values(N.files).some(f => f.t === 'QUJD'));
});
test('teachers and administrators with a temporary password cannot use the console', () => {
  for (const x of ['load', 'many', 'edit', 'drop', 'schoolAdd', 'schoolEdit', 'schoolDrop', 'schoolJoin', 'tplSave', 'tplDrop', 'settings', 'backup', 'users', 'create', 'reset', 'active', 'results', 'log']) assert.equal(N.post({ action: 'admin.' + x, token: tea }).error, 'denied', x);
  a('admin.create', { user: 'boss3', name: 'Second', role: 'admin', auth: D }); const t3 = N.post({ action: 'login', user: 'boss3', auth: D }).token; assert.equal(N.post({ action: 'admin.load', token: t3 }).error, 'change'); assert.ok(N.post({ action: 'password', token: t3, auth: D, next: C }).ok); assert.ok(N.post({ action: 'admin.load', token: t3 }).ok);
});
test('upgrading: setup() adds the new tabs and columns and keeps every account', () => {
  const O = makeServer(); O.post({ action: 'bootstrap', code: O.setupCode, user: 'boss', name: 'Boss', auth: A }); delete O.sheets.Schools; delete O.sheets.Templates; O.sheets.Users.d.forEach(r => { r.length = 17; }); const t = O.post({ action: 'login', user: 'boss', auth: A }).token;
  assert.equal(O.post({ action: 'admin.load', token: t }).error, 'upgrade'); assert.ok(O.post({ action: 'site', token: t }).ok); O.setup(); const l = O.post({ action: 'admin.load', token: t }); assert.equal(l.users.length, 1); assert.ok(O.sheets.Users.d[0].includes('tempUntil'));
});
