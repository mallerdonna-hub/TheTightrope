// All the sums: balances, streaks, badges, projections. No screen code, so test/score.test.mjs can check it.
export const YEAR_START = '2027-01-01', YEAR_END = '2027-12-31', WARM_START = '2026-12-01';
export const TYPES = [ // units are typical UK measures; see the note on the Stats screen
  { id: 'beer', name: 'Beer', units: 2.3 }, { id: 'wine', name: 'Wine', units: 2.3 }, { id: 'spirit', name: 'Spirit', units: 1 },
  { id: 'fizz', name: 'Fizz', units: 1.5 }, { id: 'cocktail', name: 'Cocktail', units: 2 }, { id: 'cider', name: 'Cider', units: 2.6 }];
const num = d => Math.round(Date.parse(d) / 864e5);
export const dayOf = n => new Date(n * 864e5).toISOString().slice(0, 10);
export const addDays = (d, n) => dayOf(num(d) + n);
export const weekday = d => (num(d) + 3) % 7; // 0 = Monday
const weekOf = d => Math.floor((num(d) + 3) / 7);
export const isWarm = today => today < YEAR_START;

export function score(member, entries, realToday) {
  const over = realToday > YEAR_END, today = over ? YEAR_END : realToday, warm = isWarm(today), from = warm ? WARM_START : YEAR_START;
  const mine = entries.filter(e => e.member === member.id && e.day >= from && e.day <= today).sort((a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.at - b.at);
  let begin = member.joined < from ? from : member.joined > today ? today : member.joined;
  if (mine.length && mine[0].day < begin) begin = mine[0].day;
  const n = num(today) - num(begin) + 1, drinks = Array(n).fill(0), metres = Array(n).fill(0), runs = [], types = {}, week = Array(7).fill(0), months = Array(12).fill(0);
  let units = 0;
  for (const e of mine) {
    const i = num(e.day) - num(begin);
    if (e.kind === 'drink') { drinks[i]++; types[e.type] = (types[e.type] || 0) + 1; week[weekday(e.day)]++; months[+e.day.slice(5, 7) - 1]++; units += TYPES.find(t => t.id === e.type)?.units || 0 }
    else { metres[i] += e.metres; runs.push(e.metres) }
  }
  const bal = []; let run = 0; for (let i = 0; i < n; i++) bal.push(run += metres[i] - drinks[i] * 1000);
  const totalDrinks = drinks.reduce((a, b) => a + b, 0), totalM = metres.reduce((a, b) => a + b, 0), balance = run;

  // Square days: level or better by the end of the NEXT day, so nobody has to run the night they've been drinking.
  const square = { now: 0, best: 0 };
  for (let i = 0; i < n; i++) {
    if (bal[i] >= 0 || bal[i + 1] >= 0) square.best = Math.max(square.best, ++square.now);
    else if (over || i < n - 2) square.now = 0; // the last two days can still be put right
  }
  const dry = { now: 0, best: 0 }; let dryDays = 0; // finished days only, though a drink today ends the streak
  for (let i = 0; i < n; i++) { if (drinks[i]) dry.now = 0; else if (i < n - 1 || over) { dry.best = Math.max(dry.best, ++dry.now); dryDays++ } }
  const ran = new Set(), weeks = { now: 0, best: 0 }; metres.forEach((m, i) => m && ran.add(weekOf(addDays(begin, i))));
  for (let w = weekOf(begin), end = weekOf(today); w <= end; w++) { if (ran.has(w)) weeks.best = Math.max(weeks.best, ++weeks.now); else if (w < end || over) weeks.now = 0 }

  let low = 0, comeback = 0, bestBank = 0, dryWeekend = false;
  bal.forEach((b, i) => { low = Math.min(low, b); if (b >= 0) { comeback = Math.max(comeback, -low); low = 0 } bestBank = Math.max(bestBank, b);
    if (i >= 2 && weekday(addDays(begin, i)) === 6 && (i < n - 1 || over) && !drinks[i] && !drinks[i - 1] && !drinks[i - 2]) dryWeekend = true });

  const left = Math.max(0, num(YEAR_END) - num(today)), ready = !warm && !over && n >= 7;
  const s = { member, begin, days: n, bal, drinksByDay: drinks, drinks: totalDrinks, metres: totalM, balance, types, week, months, units, unitsWeek: units / n * 7, square, dry, dryDays, weeks,
    runs: runs.length, longest: Math.max(0, ...runs), comeback, bestBank, dryWeekend, over, warm, left,
    projected: over ? balance : ready ? balance + balance / n * left : null,
    needWeek: ready && left ? Math.max(0, (totalDrinks + totalDrinks / n * left) * 1000 - totalM) / left * 7 : null };
  s.badges = BADGES.map(b => { const have = b.have(s); return { ...b, have, won: have >= b.need } });
  return s;
}

const km = v => `${+(v / 1000).toFixed(1)} km`, days = v => `${v} days`, wks = v => `${v} weeks`;
const B = (id, face, name, what, need, have, show, tint) => ({ id, face, name, what, need, have, show, tint });
export const BADGES = [
  B('first', '1', 'Off the mark', 'Log your first run', 1, s => s.runs, null, 'red'),
  B('one5', '5K', 'Five in one', '5 km in one run', 5000, s => s.longest, km, 'red'),
  B('one10', '10K', 'Ten in one', '10 km in one run', 10000, s => s.longest, km, 'red'),
  B('half', '21K', 'Half marathon', '21.1 km in one run', 21100, s => s.longest, km, 'red'),
  B('t50', '50', 'Fifty up', '50 km in total', 5e4, s => s.metres, km, 'red'),
  B('t100', '100', 'Hundred up', '100 km in total', 1e5, s => s.metres, km, 'red'),
  B('t250', '250', 'Quarter way', '250 km in total', 25e4, s => s.metres, km, 'red'),
  B('t500', '500', 'Five hundred', '500 km in total', 5e5, s => s.metres, km, 'red'),
  B('t1000', '1K', 'Thousand', '1,000 km in total', 1e6, s => s.metres, km, 'red'),
  B('sq7', '7', 'Square week', '7 days square in a row', 7, s => s.square.best, days, 'blue'),
  B('sq30', '30', 'Square month', '30 days square in a row', 30, s => s.square.best, days, 'blue'),
  B('sq100', '100', 'Square hundred', '100 days square in a row', 100, s => s.square.best, days, 'blue'),
  B('bank25', '+25', 'Money in the bank', '25 km ahead', 25e3, s => s.bestBank, km, 'blue'),
  B('back10', '10', 'Comeback', 'Get square from 10 km behind', 1e4, s => s.comeback, km, 'blue'),
  B('dryw', '3', 'Dry weekend', 'No drinks Friday to Sunday', 1, s => +s.dryWeekend, null, 'navy'),
  B('dry7', '7', 'Dry week', '7 dry days in a row', 7, s => s.dry.best, days, 'navy'),
  B('dry14', '14', 'Dry fortnight', '14 dry days in a row', 14, s => s.dry.best, days, 'navy'),
  B('dry31', '31', 'Dry month', '31 dry days in a row', 31, s => s.dry.best, days, 'navy'),
  B('wk4', '4', 'Regular', 'A run every week for 4 weeks', 4, s => s.weeks.best, wks, 'teal'),
  B('wk12', '12', 'Fixture', 'A run every week for 12 weeks', 12, s => s.weeks.best, wks, 'teal'),
  B('wk26', '26', 'Half the year', 'A run every week for 26 weeks', 26, s => s.weeks.best, wks, 'teal'),
  B('done', '27', 'All square 2027', 'Finish the year level or better', 1, s => +(s.over && s.balance >= 0 && s.runs > 0), null, 'teal')
];
