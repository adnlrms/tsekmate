import { h, icon } from './dom.js';
import { privacyContact } from '../core/cloud.js';
import { CONFIG } from '../../config.js';
const qa = (q, ...a) => h('details.qa', h('summary', q), a.map(x => typeof x === 'string' ? h('p', x) : x));
export const helpScreen = () => h('div.prose', h('header.bar', h('h1', 'Help')),
  h('ol.steps', [['Make the test', 'Tests, New test. Pick a template, type the title, choose the sections.'], ['Set the answer key', 'Tap the circles, paste letters from Excel, or shade one sheet and scan it.'], ['Print the sheets', 'Download the PDF and print at 100%. Sheets with names need no shading of class numbers.'], ['Scan', 'Hold the phone flat above each sheet. It scores by itself and waits for the next one.'], ['Check and report', 'Answer the few questions TsekMate asks, then open Analysis for MPS and least-learned items.']].map(([a, b]) => h('li', h('b', a), h('span', b)))),
  h('h2', 'Getting accurate scans'), h('ul', ['Put the sheet on a flat, plain surface. A dark desk is ideal.', 'All four black corner squares must be in view.', 'Use even light. Turn on the Light button in a dark room, or turn it off if you see glare.', 'Tap the picture to focus on phones that allow it. Press Lens if the wrong camera opens.', 'Dark pencil works best. Remind learners to fill the circle and erase cleanly.'].map(x => h('li', x))),
  h('h2', 'Questions'),
  qa('The camera does not open', 'Allow the camera for this site: tap the icon beside the web address, then Permissions, Camera, Allow. Close other apps that use the camera.'),
  qa('How do I install it?', h('ul', h('li', h('b', 'Android: '), 'open the address in Chrome, then menu, Install app.'), h('li', h('b', 'iPhone and iPad: '), 'open it in Safari, tap Share, then Add to Home Screen.'), h('li', h('b', 'Windows, Mac, Linux: '), 'open it in Chrome or Edge, then the install icon at the right of the address bar.')), h('p', 'TsekMate Admin, for the division office, is a separate app with its own address.')),
  qa('Does it need the internet?', 'Only for the first visit, for syncing and for submitting results. Making tests, scanning and reports all work offline.'),
  qa('Can I use the school scanner?', 'Yes. Scan the stack to one PDF or to pictures at 150 dpi or higher, then use Upload on the Scan page.'),
  qa('Why does it ask me to check an item?', 'The mark was faint, looked erased, or two circles were shaded. TsekMate shows you the picture instead of guessing.'),
  qa('Two learners shaded the same number', 'Both sheets are kept. The second is marked “to check” and is not counted until you choose the learner. The handwritten names are shown side by side.'),
  qa('Why does it show me blank items?', 'Some learners circle or tick the letter instead of shading it, and that can read as blank. One tap confirms them. You can turn this off in Settings.'),
  qa('Why can I not change the design?', 'Sheets were already scanned with it, and a change would mix up the scores. Edit design makes a copy you can change.'),
  qa('TsekMate closed in my other window', 'It works in one window at a time, so two windows never overwrite each other’s scores.'),
  qa('I forgot my password', 'Use the recovery code you saved on the first day. Without the password or the code, the records cannot be opened by anyone.'),
  h('p.credit', CONFIG.credit));
export const privacyScreen = () => h('div.prose', h('header.bar', h('h1', 'Privacy notice')), h('p.note', 'Template for review by your Data Protection Officer before official use.'),
  h('h2', 'What is kept'), h('p', 'Learner names, sex if you enter it, class numbers, answers, scores and pictures of answer sheets. TsekMate does not ask for the LRN, birthday, address or contact details.'),
  h('h2', 'Why'), h('p', 'To score classroom assessments and to analyze results for instruction, as part of the school’s mandate under the Data Privacy Act of 2012 (RA 10173).'),
  h('h2', 'Where'), h('p', 'On the teacher’s own device, encrypted. If the teacher signs in to a division account, an encrypted copy without pictures is kept in the division’s Google Drive. The division cannot open it. Submitted results contain class totals only.'),
  h('h2', 'How long'), h('p', 'At least one school year for assessment records, following DepEd Order 015, s. 2026, then deleted by the teacher. Deleting a test or class removes it from all synced devices.'),
  h('h2', 'Rights of learners and parents'), h('p', `They may ask to see, correct or delete their records through the teacher or ${privacyContact()}.`));
