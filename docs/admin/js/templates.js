/* Official answer sheet templates. An administrator designs the sheet only: no exam title, answer key or scanning here. */
import { h, icon, btn, link, field, input, select, toast, confirmBox, fromSvg, plural, when } from '../../app/js/ui/dom.js';
import { designer } from '../../app/js/ui/design.js';
import { busy, says } from '../../app/js/ui/words.js';
import { PRESETS, TYPES, blankSpec } from '../../app/js/core/presets.js';
import { buildLayout, itemCount, PAPERS } from '../../app/js/core/layout.js';
import { sheetSvg } from '../../app/js/core/draw.js';
import * as A from './api.js';
import { S } from './api.js';
import { head, oops, render } from './main.js';

const full = (spec) => ({ ...blankSpec(), ...spec, title: 'Title of the test', school: spec.showSchool ? 'Name of school' : '', logo: false, sub: 'Subject, Grade, Term', classNames: [] });
const small = (spec) => { const p = h('div.paper'); try { const L = buildLayout(full(spec)); if (L.ok) p.append(fromSvg(sheetSvg(L, { code: 0 }))); } catch { /* shown empty */ } return p; };
const save = (t, o = {}) => A.act('tplSave', { id: t.id, name: t.name, note: t.note, type: t.type, active: t.active, spec: t.spec, ...o });

export function templatesPage(_, go) {
  const row = (t) => h('li', { class: t.active ? '' : 'off' }, small(t.spec), h('div', h('b', t.name), h('small', [plural(itemCount(t.spec), 'item'), PAPERS[t.spec.paper]?.name, t.type].filter(Boolean).join(', ')), t.note && h('small', h('br'), t.note), h('div', h('span.tag', { class: t.active ? 'good' : '' }, t.active ? 'Shown to teachers' : 'Hidden')),
    h('div.row', link('Edit', 'template-' + t.id, { kind: 'quiet' }), btn(t.active ? 'Hide' : 'Show', async () => { try { await save(t, { active: !t.active }); render(); } catch (e) { oops(e); } }, { kind: 'quiet' }), btn('Remove', async () => { if (!(await confirmBox('Remove this template?', `“${t.name}” will no longer be offered to teachers. Tests they already made with it keep working.`, 'Remove template'))) return; try { await A.act('tplDrop', { id: t.id }); toast('Template removed'); render(); } catch (e) { oops(e); } }, { kind: 'quiet' })), h('small', `${t.by}, ${when(t.when)}`)));
  return h('div', head('Official templates', 'Teachers see these first when they make a test. They add their own title and answer key.', link('New template', 'template-new', { ic: 'plus', kind: 'main' })),
    S.templates.length ? h('ul.tpls', S.templates.slice().sort((a, b) => b.active - a.active || a.name.localeCompare(b.name)).map(row)) : h('div.empty', h('h2', 'No official templates yet'), h('p', 'Publish one when every school should use the same sheet, such as a division-wide term examination.'), link('New template', 'template-new', { ic: 'plus' })));
}

export function templateEditor(id, go) {
  const old = S.templates.find(x => x.id === id); if (id !== 'new' && !old) return h('div.empty', h('h1', 'This template is no longer here'), link('Templates', 'templates'));
  const t = old ? structuredClone(old) : { name: '', note: '', type: 'Term Examination', active: true, spec: { ...blankSpec(), ...structuredClone(PRESETS.find(p => p.id === 'te710').spec) } }; let saved = false;
  t.spec = { ...blankSpec(), ...t.spec }; const D = designer(t, { sheet: () => full(t.spec), school: 'Each teacher’s own school' });
  const name = field('Template name', input({ value: t.name, maxlength: 60, placeholder: 'e.g. Division Term Exam, Grades 7 to 10', oninput: (e) => { t.name = e.target.value; name.error(''); } })), note = field('Short note', input({ value: t.note, maxlength: 80, placeholder: 'Shown under the name. Optional.', oninput: (e) => { t.note = e.target.value; } })), kind = field('Type of test', select(TYPES, t.type, (v) => { t.type = v; }));
  D.draw(); D.paint(); const first = JSON.stringify([t.name, t.note, t.type, t.spec]);
  const page = h('div.design', h('header.bar', h('div', h('a.back', { href: '#templates' }, icon('arrow-left'), 'Templates'), h('h1', old ? 'Edit template' : 'New official template'))),
    h('div.cols', h('form', { onsubmit: (e) => { e.preventDefault(); if (!t.name.trim()) return name.error('Type a name for the template.'); if (!D.paint()) return D.msg.scrollIntoView({ block: 'center' }); busy(e.submitter, async () => { try { await save(t); saved = true; toast(old ? 'Template saved' : 'Template published', { kind: 'good' }); go('templates'); } catch (x) { name.error(says(x)); } }); } },
      name, h('div.row', kind, note), !old && field('Start from', select([['', 'Choose a ready-made design'], ...PRESETS.map(p => [p.id, `${p.name} (${p.note})`])], '', (v) => { const p = PRESETS.find(x => x.id === v); if (p) { D.use({ ...blankSpec(), ...structuredClone(p.spec) }); t.type = p.type; kind.input.value = p.type; } })), h('div.sec', h('h2', 'Items and layout'), D.opts),
      h('div.row.end', h('button.btn.main', { type: 'submit' }, old ? 'Save template' : 'Publish to teachers'))), h('aside', D.prev, D.msg)));
  page.unsaved = () => !saved && JSON.stringify([t.name, t.note, t.type, t.spec]) !== first; return page;
}
