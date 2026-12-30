import test from 'node:test'; import assert from 'node:assert/strict';
import { score, weekday, addDays, BADGES } from '../public/score.js';
const me = { id: 'a', joined: '2027-01-01' }; let k = 0;
const d = (day, type = 'beer') => ({ id: k++, member: 'a', kind: 'drink', type, day, at: k }), r = (day, km) => ({ id: k++, member: 'a', kind: 'run', metres: km * 1000, day, at: k });
const won = s => s.badges.filter(b => b.won).map(b => b.id);
test('weekdays', () => { assert.equal(weekday('2027-01-01'), 4); assert.equal(weekday('2026-12-28'), 0) });
test('a kilometre per drink', () => { const s = score(me, [d('2027-01-02'), d('2027-01-02', 'wine'), r('2027-01-03', 5)], '2027-01-10'); assert.equal(s.balance, 3000); assert.equal(s.drinks, 2); assert.equal(s.types.wine, 1); assert.equal(s.week[5], 2) });
test('projection: 73 days in, year end is five times the balance', () => { const s = score(me, [r('2027-02-01', 68), ...Array(61).fill(0).map(() => d('2027-02-01'))], '2027-03-14'); assert.equal(s.days, 73); assert.equal(Math.round(s.projected), 35000); assert.equal(s.needWeek > 0, true) });
test('no projection in the first week or warm-up', () => { assert.equal(score(me, [], '2027-01-06').projected, null); assert.equal(score({ id: 'a', joined: '2026-12-28' }, [], '2026-12-31').projected, null) });
test('warm-up entries never count in 2027', () => { const e = [{ ...d('2026-12-29') }]; assert.equal(score(me, e, '2026-12-30').drinks, 1); assert.equal(score(me, e, '2027-01-01').drinks, 0) });
test('square streak gives you until the end of the next day', () => {
  assert.equal(score(me, [d('2027-01-05'), r('2027-01-06', 1)], '2027-01-10').square.now, 10);
  assert.equal(score(me, [d('2027-01-10')], '2027-01-10').square.now, 9, 'today is pending, not broken');
  assert.equal(score(me, [d('2027-01-09')], '2027-01-10').square.now, 8, 'yesterday can still be put right');
  assert.equal(score(me, [d('2027-01-08')], '2027-01-10').square.now, 0, 'two days ago is too late') });
test('dry streak', () => { const s = score(me, [d('2027-01-03')], '2027-01-12'); assert.deepEqual(s.dry, { now: 8, best: 8 }); assert.equal(s.dryDays, 10); assert.equal(score(me, [d('2027-01-12')], '2027-01-12').dry.now, 0) });
test('running weeks survive the current week', () => { const s = score(me, [r('2027-01-02', 1), r('2027-01-05', 1), r('2027-01-12', 1)], '2027-01-18'); assert.deepEqual(s.weeks, { now: 3, best: 3 }); assert.equal(score(me, [r('2027-01-02', 1)], '2027-01-18').weeks.now, 0) });
test('badges', () => { assert.deepEqual(won(score(me, [], '2027-01-01')), []); const w = won(score(me, [...Array(10).fill(0).map(() => d('2027-01-01')), r('2027-01-04', 10)], '2027-01-05')); assert.deepEqual(w.filter(i => !/^bar/.test(i)), ['first', 'one5', 'one10', 'back10', 'owe5', 'amtab']); assert.equal(new Set(BADGES.map(b => b.id)).size, BADGES.length) });
test('dry weekend waits for Sunday to finish', () => { assert.ok(!won(score(me, [], '2027-01-03')).includes('dryw')); assert.ok(won(score(me, [], '2027-01-04')).includes('dryw')) });
test('after the year ends', () => { const s = score(me, [r('2027-05-01', 3), d('2027-12-31')], '2028-01-05'); assert.equal(s.days, 365); assert.equal(s.projected, 2000); assert.ok(won(s).includes('done')) });
test('joining late, and back-filling', () => { const m = { id: 'a', joined: '2027-03-01' }; assert.equal(score(m, [], '2027-03-10').days, 10); assert.equal(score(m, [r('2027-02-20', 1)], '2027-03-10').days, 19) });
test('morning-after badges need the run, not just the night', () => {
  const night = (day, n) => Array(n).fill(0).map(() => d(day)), ids = (e, t) => won(score(me, e, t));
  const none = ids(night('2027-01-09', 8), '2027-01-20'); assert.ok(!none.some(i => /^am|crawl|long|jelly/.test(i)));
  const sat = ids([...night('2027-01-09', 5), r('2027-01-10', 5)], '2027-01-20'); for (const i of ['am1', 'amsun', 'am5', 'amall', 'amtab']) assert.ok(sat.includes(i), i); assert.ok(!sat.includes('am10'));
  assert.ok(!ids([...night('2027-01-09', 3), r('2027-01-11', 5)], '2027-01-20').includes('am1'), 'two days later is too late');
  assert.ok(!ids([...night('2027-01-09', 6), r('2027-01-18', 9)], '2027-01-20').includes('amtab'), 'over a week later');
  const wk = ids([4, 5, 6, 7].map(x => r('2027-01-0' + x, 7.5)), '2027-01-20'); assert.ok(wk.includes('crawl') && wk.includes('jelly') && !wk.includes('long15')) });
test('bar badges', () => {
  assert.deepEqual(won(score(me, [d('2027-01-04')], '2027-01-04')), ['dryw', 'bar1'], 'just the one waits for the day to finish');
  assert.deepEqual(won(score(me, [d('2027-01-04')], '2027-01-05')).filter(i => /^bar/.test(i)), ['bar1', 'barone']);
  const all = won(score(me, [...['beer', 'wine', 'spirit', 'fizz', 'cocktail', 'cider', 'daft'].map(t => d('2027-01-08', t)), r('2027-01-08', 5)], '2027-01-09')); for (const i of ['barall', 'barfizz', 'barfri', 'barwon']) assert.ok(all.includes(i), i); assert.ok(!all.includes('barone')) });
test('booby prizes', () => {
  const four = Array(4).fill(0).map(() => d('2027-01-05')); assert.ok(!won(score(me, four, '2027-01-07')).some(i => /^owe|nojog/.test(i)), 'the week is not over yet');
  const s = won(score(me, [...four, d('2027-01-06')], '2027-01-11')); assert.ok(s.includes('owe5') && s.includes('nojog') && !s.includes('owe15'));
  assert.ok(!won(score(me, [d('2027-01-05'), r('2027-01-06', 1)], '2027-01-11')).includes('nojog')) });
test('nonsense drinks', () => { const s = score(me, [{ ...d('2027-01-05', 'daft'), note: 'Heisse Oma' }, d('2027-01-05', 'daft')], '2027-01-05'); assert.equal(s.balance, -2000); assert.deepEqual(s.nonsense, { 'Heisse Oma': 1, 'Something daft': 1 }); assert.ok(won(s).includes('baroma') && won(s).includes('bardaft')) });
test('activities', async () => {
  const { ACTIVITIES, earns } = await import('../public/score.js'), a = (day, activity, amount) => ({ id: k++, member: 'a', kind: 'run', activity, amount, metres: earns(ACTIVITIES.find(x => x.id === activity), amount), day, at: k });
  const s = score(me, [a('2027-01-05', 'walk', 6), a('2027-01-06', 'swim', 1000), a('2027-01-06', 'cycle', 15), a('2027-01-07', 'football', 90), r('2027-01-08', 5)], '2027-01-09');
  assert.equal(s.metres, 2000 + 2500 + 3000 + 4000 + 5000); assert.equal(s.kinds, 5); for (const i of ['walk1', 'swim1', 'bike1', 'foot1', 'kinds3', 'kinds4', 'one5']) assert.ok(won(s).includes(i), i); assert.ok(!won(s).includes('half'));
  assert.ok(!won(score(me, [a('2027-01-05', 'football', 300)], '2027-01-06')).includes('half'), 'a half marathon has to be run');
  const w = won(score(me, [d('2027-01-05'), d('2027-01-05'), d('2027-01-05'), a('2027-01-06', 'walk', 1), a('2027-01-06', 'swim', 100)], '2027-01-07')); assert.ok(w.includes('shame') && w.includes('fish') && !w.includes('extra')); assert.equal(BADGES.length, 55) });
test('sports are measured against football', async () => {
  const { SPORTS, ACTIVITIES, earns } = await import('../public/score.js'), by = id => SPORTS.find(x => x.id === id), a = (day, id, amount) => ({ id: k++, member: 'a', kind: 'run', activity: id, amount, metres: earns(by(id), amount), day, at: k });
  assert.equal(earns(by('football'), 90), 4000); assert.equal(earns(by('tennis'), 60), 2500); assert.equal(earns(by('squash'), 60), 3000); assert.equal(new Set(ACTIVITIES.map(x => x.id)).size, ACTIVITIES.length);
  for (const x of SPORTS) assert.ok(x.quick.every(q => q >= x.min && q <= x.max) && x.rate > 0, x.id);
  const w = won(score(me, [d('2027-01-05'), d('2027-01-05'), d('2027-01-05'), a('2027-01-06', 'tennis', 60), a('2027-01-06', 'squash', 30), a('2027-01-07', 'badminton', 60)], '2027-01-08')); for (const i of ['tennis1', 'rackets3', 'extra', 'kinds3']) assert.ok(w.includes(i), i); assert.ok(!w.includes('foot1') && !w.includes('sports5')) });
test('the honesty box is worth what they say', async () => { const { ACTIVITIES, earns } = await import('../public/score.js'), o = ACTIVITIES.find(x => x.id === 'other'); const s = score(me, [d('2027-01-05'), { id: 'z', member: 'a', kind: 'run', activity: 'other', amount: 1.5, metres: earns(o, 1.5), note: 'Shopping', day: '2027-01-05', at: 1 }], '2027-01-05'); assert.equal(s.balance, 500); assert.ok(won(s).includes('fiddle')) });
