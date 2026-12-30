// node test/make-pdf.mjs outDir : writes sample sheets used by the accuracy test
import { writeFileSync, mkdirSync } from 'node:fs';
import { buildLayout, maxItems } from '../docs/app/js/core/layout.js';
import { sheetsPdf } from '../docs/app/js/core/draw.js';
export const SPECS = {
  te50: { paper: 'a4', per: 1, sets: 1, lang: 'both', classCol: true, classNames: ['Rizal', 'Bonifacio', 'Mabini'], school: 'Sample National High School', title: 'Term Examination in Science 8', sub: 'Grade 8, Term 1', sections: [{ type: 'choice', title: '', count: 50, labels: 'ABCD', points: 1 }] },
  te100: { paper: 'long', per: 1, sets: 4, lang: 'en', classCol: false, school: 'Sample National High School', title: 'Division Achievement Test', sub: 'Grade 10', sections: [{ type: 'choice', title: '', count: 100, labels: 'ABCDE', points: 1 }] },
  mix40: { paper: 'letter', per: 1, sets: 2, lang: 'fil', classCol: false, school: '', title: 'Markahang Pagsusulit sa Filipino 6', sub: 'Baitang 6', sections: [{ type: 'choice', title: 'I. Pagpipilian', count: 25, labels: 'ABCD', points: 1 }, { type: 'choice', title: 'II. Tama o Mali', count: 12, labels: 'TM', points: 1 }, { type: 'points', title: 'III. Sanaysay (guro)', count: 3, labels: '012345', points: 5 }] },
  st25h: { paper: 'a4', per: 2, sets: 1, lang: 'en', classCol: false, school: 'Sample NHS', title: 'Summative Test 1: Math 7', sub: 'Term 1', sections: [{ type: 'choice', title: '', count: 25, labels: 'ABCD', points: 1 }] },
  st50h: { paper: 'long', per: 2, sets: 2, lang: 'en', classCol: true, classNames: ['A', 'B'], school: '', title: 'Quarter Test', sub: '', sections: [{ type: 'choice', title: '', count: 50, labels: 'ABCD', points: 1 }] },
  quiz20q: { paper: 'a4', per: 4, sets: 1, lang: 'en', classCol: false, school: '', title: 'Quick Quiz', sub: '', sections: [{ type: 'choice', title: '', count: 20, labels: 'ABCD', points: 1 }] },
  big20: { paper: 'a4', per: 1, big: true, sets: 1, lang: 'fil', classCol: false, school: 'Sample ES', title: 'Pagsusulit sa Math 2', sub: 'Baitang 2', sections: [{ type: 'choice', title: '', count: 20, labels: 'ABC', points: 1 }] },
};
const mc = (count, labels = 'ABCD') => [{ type: 'choice', title: '', count, labels, points: 1 }], B = { paper: 'a4', per: 1, sets: 1, lang: 'en', school: 'Sample NHS', title: 'Shape test', sub: 'Science 8' };
export const SHAPED = {
  wheel50: { ...B, shape: 'wheel', sections: mc(50, 'ABCDE') }, wheel80: { ...B, shape: 'wheel', paper: 'long', sections: mc(80) }, wheel25h: { ...B, shape: 'wheel', per: 2, sections: mc(25) }, wheel10q: { ...B, shape: "wheel", per: 4, sections: mc(10) },
  fan30: { ...B, shape: 'fan', lang: 'fil', sections: mc(30) }, wave40: { ...B, shape: 'wave', sections: mc(40) }, heart50: { ...B, shape: 'heart', sections: mc(50) },
  free30: { ...B, shape: 'free', sections: mc(30), places: [[45, 135, 0], [100, 130, -30], [160, 160, 25], [50, 190, 45], [110, 190, 90], [165, 225, -60]] },
};
if (process.argv[1].endsWith("make-pdf.mjs") && process.argv[2]) {
  mkdirSync(process.argv[2], { recursive: true }); let code = 1000;
  for (const [k, s] of Object.entries(process.argv[3] ? SHAPED : SPECS)) {
    const L = buildLayout(s); console.log(k, 'fits', L.ok, 'cols', L.columns, 'max', process.argv[3] ? L.max || '' : maxItems(s), L.clash || ''); if (!L.ok) continue;
    writeFileSync(`${process.argv[2]}/${k}.pdf`, sheetsPdf(L, { code: ++code, people: [null, { name: 'Dela Cruz, Juan P. Ñ', section: 'Rizal', cls: 2, no: 17 }] }));
  }
}
