/* Ready-made designs and the word lists used on both the teacher app and the admin console. */
export const TYPES = ['Quiz', 'Summative Test 1', 'Summative Test 2', 'Term Examination', 'Diagnostic', 'Other'];
export const GRADES = ['Kindergarten', ...Array.from({ length: 12 }, (_, i) => 'Grade ' + (i + 1)), 'ALS'];
export const TERMS = ['Term 1', 'Term 2', 'Term 3'];
const mc = (count, labels = 'ABCD', title = '') => ({ type: 'choice', title, count, labels, points: 1 });
/** Item counts of DepEd Order 015, s. 2026: TE 40/50/60, each ST at most half of the TE. */
export const PRESETS = [
  { id: 'q10', name: 'Quick quiz', note: '10 items, four per page', type: 'Quiz', spec: { paper: 'a4', per: 4, sections: [mc(10)] } },
  { id: 'q20', name: 'Long quiz', note: '20 items, four per page', type: 'Quiz', spec: { paper: 'a4', per: 4, sections: [mc(20)] } },
  { id: 'st46', name: 'ST, Grades 4 to 6', note: '20 items, two per page', type: 'Summative Test 1', spec: { paper: 'a4', per: 2, sections: [mc(20)] } },
  { id: 'st710', name: 'ST, Grades 7 to 10', note: '25 items, two per page', type: 'Summative Test 1', spec: { paper: 'a4', per: 2, sections: [mc(25)] } },
  { id: 'stsh', name: 'ST, Senior High', note: '30 items, two per page', type: 'Summative Test 1', spec: { paper: 'a4', per: 2, sections: [mc(30)] } },
  { id: 'te46', name: 'Term Exam, Grades 4 to 6', note: '40 items', type: 'Term Examination', spec: { paper: 'a4', per: 1, sections: [mc(40)] } },
  { id: 'te710', name: 'Term Exam, Grades 7 to 10', note: '50 items', type: 'Term Examination', spec: { paper: 'a4', per: 1, sections: [mc(50)] } },
  { id: 'tesh', name: 'Term Exam, Senior High', note: '60 items', type: 'Term Examination', spec: { paper: 'a4', per: 1, sections: [mc(60)] } },
  { id: 'ks1', name: 'Grades 1 to 3', note: '15 items, large circles', type: 'Quiz', spec: { paper: 'a4', per: 1, big: true, lang: 'fil', sections: [mc(15, 'ABC')] } },
  { id: 'round', name: 'Round sheet', note: '50 items in a circle, A to E', type: 'Term Examination', spec: { paper: 'a4', per: 1, shape: 'wheel', sections: [mc(50, 'ABCDE')] } },
  { id: 'mix', name: 'Mixed test', note: 'Multiple choice, true or false, essay', type: 'Quiz', spec: { paper: 'a4', per: 1, sections: [mc(20, 'ABCD', 'I. Multiple choice'), mc(10, 'TF', 'II. True or false'), { type: 'points', title: 'III. Essay (teacher)', count: 2, labels: '012345', points: 1 }] } },
];
export const blankSpec = () => ({ paper: 'a4', per: 1, sets: 1, big: false, lang: 'both', classCol: false, showSchool: true, shape: 'list', places: [], sections: [mc(20)] });
