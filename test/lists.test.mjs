/* Lists pasted from Excel in the admin console. */
import test from 'node:test'; import assert from 'node:assert/strict'; import { readPeople, readSchools, userFor, yearOf, tempPass, stateOf, badUser } from '../docs/admin/js/lists.js';
const SC = [{ name: 'Sample National High School' }, { name: 'Mabini ES' }];
test('names and schools without headings', () => {
  assert.deepEqual(readPeople('Dela Cruz, Juan P.\tsample national  high school\nPeñaflor, Ma. Niña\tMabini ES', SC), [{ name: 'Dela Cruz, Juan P.', user: 'juan.delacruz', school: 'Sample National High School' }, { name: 'Peñaflor, Ma. Niña', user: 'ma.penaflor', school: 'Mabini ES' }]);
  assert.deepEqual(readPeople('1\tReyes\tAna\tMabini ES\tana.reyes@deped.gov.ph\n2\tSantos\tLito\tMabini ES\tLito.Santos@deped.gov.ph', SC).map(p => [p.name, p.user]), [['Reyes, Ana', 'ana.reyes@deped.gov.ph'], ['Santos, Lito', 'lito.santos@deped.gov.ph']]);
});
test('headings may be in any order', () => {
  const p = readPeople('SDO Agusan\nSchool\tFirst Name\tM.I.\tLast Name\tPosition\nMabini ES\tAna\tR.\tDe Leon\tT-III\n\nMabini ES\tAna\tS.\tDe Leon\tMT-I', SC); assert.deepEqual(p.map(x => [x.name, x.user, x.school]), [['De Leon, Ana R.', 'ana.deleon', 'Mabini ES'], ['De Leon, Ana S.', 'ana.deleon2', 'Mabini ES']]);
});
test('one column of names, and names already used', () => {
  assert.deepEqual(readPeople('Juan P. Dela Cruz\nAna Reyes', SC, ['ana.reyes']).map(x => x.user), ['juan.delacruz', 'ana.reyes2']); assert.deepEqual(readPeople(' \n\n', SC), []); for (const n of ['O', 'Li, Bo', 'Ñ, Ñ', '李, 小龙', 'Cruz Jr., Jose']) assert.ok(!badUser(userFor(n, new Set())), n);
});
test('schools in any column order, repeated names dropped', () => {
  assert.deepEqual(readSchools('131234\tNorth District\tMabini Elementary School\n131235\tNorth District\tRizal NHS\n131235\tNorth District\tRIZAL NHS'), [{ name: 'Mabini Elementary School', code: '131234', district: 'North District' }, { name: 'Rizal NHS', code: '131235', district: 'North District' }]);
  assert.deepEqual(readSchools('School ID\tSchool Name\tDistrict\n1\tA\tB'), [{ name: 'A', code: '1', district: 'B' }]); assert.equal(readSchools('Mabini ES\nRizal NHS').length, 2);
});
test('school years start in June; temporary passwords differ', () => {
  assert.equal(yearOf({ testDate: '2027-05-31', when: '' }), '2026-2027'); assert.equal(yearOf({ testDate: '2027-06-01' }), '2027-2028'); assert.equal(yearOf({ testDate: '', when: '2027-05-31T17:00:00Z' }), '2027-2028'); assert.equal(new Set(Array.from({ length: 2000 }, tempPass)).size, 2000);
  assert.equal(stateOf({ active: true, mustChange: true, tempUntil: 5 }, 6), 'expired'); assert.equal(stateOf({ active: true, mustChange: true, tempUntil: 0 }, 6), 'waiting');
});
