// All the sums: balances, streaks, badges, projections. No screen code, so test/score.test.mjs can check it.
export const YEAR_START = '2027-01-01', YEAR_END = '2027-12-31', WARM_START = '2026-12-01';
export const TYPES = [ // units are typical UK measures; see the note on the Stats screen
  { id: 'beer', name: 'Beer', units: 2.3 }, { id: 'wine', name: 'Wine', units: 2.3 }, { id: 'spirit', name: 'Spirit', units: 1 },
  { id: 'fizz', name: 'Fizz', units: 1.5 }, { id: 'cocktail', name: 'Cocktail', units: 2 }, { id: 'cider', name: 'Cider', units: 2.6 }, { id: 'daft', name: 'Nonsense', units: 1 }];
// What each activity earns, in metres of running per unit. Effort figures (2024 Compendium of Physical Activities) would put 1 km of running at about
// 1.5 km walked, 2.5 km cycled, 250 m swum or 9 minutes of football. The group chose to be stricter than that, football most of all, so running leads.
const MAIN = [
  { id: 'run', name: 'Run', did: 'run', unit: 'km', rate: 1000, min: .1, max: 250, quick: [3, 5, 10], rule: 'Every kilometre run pays off 1 drink.' },
  { id: 'walk', name: 'Walk', did: 'walk', unit: 'km', rate: 1000 / 3, min: .2, max: 100, quick: [3, 6, 9], alt: { unit: 'steps', per: 1 / 1300, note: 'About 1,300 steps to a kilometre.' }, rule: '3 km walked pays off 1 drink.' },
  { id: 'cycle', name: 'Cycle', did: 'ride', unit: 'km', rate: 200, min: .5, max: 400, quick: [10, 20, 40], rule: '5 km cycled pays off 1 drink.' },
  { id: 'swim', name: 'Swim', did: 'swim', unit: 'm', rate: 2.5, min: 25, max: 20000, quick: [400, 800, 1600], alt: { unit: 'lengths', per: 25, note: 'For a 25 m pool.' }, rule: '400 m swum pays off 1 drink.' }];
// Sports are timed, and all measured against football: 90 minutes at 7 METs pays off 4 drinks, so an hour of anything else pays off its METs x 0.38, to the
// nearest half. The MET used is noted beside each. Golf and cricket are set lower by hand, for the standing about; padel is a guess from paddleball.
const perHour = n => `1 hour pays off ${n} drink${n === 1 ? '' : 's'}.`;
const sport = (id, name, hourly, quick = [60, 90, 120], x = {}) => ({ id, name, sport: true, did: 'of ' + name.toLowerCase(), unit: 'min', rate: hourly * 1000 / 60, min: 5, max: 600, quick, rule: perHour(hourly), ...x });
const SHORT = [30, 45, 60], LONG = [60, 120, 240];
export const SPORTS = [
  sport('football', 'Football', 8 / 3, [45, 60, 90], { rule: '90 minutes pays off 4 drinks.' }),
  sport('tennis', 'Tennis', 2.5), // 6.8
  sport('squash', 'Squash', 3, [30, 45, 60]), // 7.3
  sport('badminton', 'Badminton', 2, [45, 60, 90]), // 5.5
  sport('padel', 'Padel', 2.5), // about 6
  sport('tabletennis', 'Table tennis', 1.5, SHORT), // 4.0
  sport('climbing', 'Climbing', 2), // 5.8
  sport('gym', 'Gym', 2, SHORT, { did: 'at the gym' }), // 5.5
  sport('weights', 'Weights', 1.5, SHORT), // 3.5
  sport('class', 'Fitness class', 3, SHORT, { did: 'fitness class' }), // 7.3
  sport('rowing', 'Rowing', 2, SHORT), // 5.0
  sport('yoga', 'Yoga or Pilates', 1, SHORT, { did: 'of yoga or Pilates' }), // 2.3 to 2.8
  sport('martial', 'Martial arts', 3), // 5.3 to 10.3
  sport('dance', 'Dancing', 2), // 5.0
  sport('basketball', 'Basketball', 3, SHORT), // 7.5
  sport('netball', 'Netball', 2.5, SHORT), // 7.0
  sport('rugby', 'Rugby', 3, [40, 60, 80]), // 6.3 to 8.3
  sport('hockey', 'Hockey', 3, [35, 60, 70]), // 7.8
  sport('cricket', 'Cricket', 1, LONG), // 4.8
  sport('golf', 'Golf', 1, LONG), // 4.3
  sport('riding', 'Horse riding', 2, SHORT), // 5.5
  sport('other', 'Something else', 1.5, SHORT, { did: 'of something else' })];
export const ACTIVITIES = [...MAIN, ...SPORTS];
export const activityOf = e => ACTIVITIES.find(a => a.id === (e.activity || 'run')) || ACTIVITIES[0];
export const earns = (a, amount) => Math.round(amount * a.rate);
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
  const n = num(today) - num(begin) + 1, drinks = Array(n).fill(0), metres = Array(n).fill(0), runs = [], nonsense = {}, top = Array(n).fill(0), acts = {}, byDay = Array.from({ length: n }, () => new Set()), types = {}, week = Array(7).fill(0), months = Array(12).fill(0);
  let units = 0;
  for (const e of mine) {
    const i = num(e.day) - num(begin);
    if (e.kind === 'drink') { drinks[i]++; types[e.type] = (types[e.type] || 0) + 1; if (e.type === 'daft') { const k = e.note || 'Something daft'; nonsense[k] = (nonsense[k] || 0) + 1 } week[weekday(e.day)]++; months[+e.day.slice(5, 7) - 1]++; units += TYPES.find(t => t.id === e.type)?.units || 0 }
    else { metres[i] += e.metres; const a = activityOf(e), t = acts[a.id] ??= { n: 0, amount: 0, metres: 0, best: 0 }; t.n++; t.amount += e.amount ?? e.metres / a.rate; t.metres += e.metres; t.best = Math.max(t.best, e.metres); byDay[i].add(a.id); runs.push(e.metres); top[i] = Math.max(top[i], e.metres) }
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

  // The morning after: always for getting moving, never for the drinks alone.
  const after = { walk: 0, swim: 0, sport: 0, n: 0, best: 0, covered: 0, sunday: 0, tab: 0 }, byWeek = {}; let bigWeek = 0, weekRuns = 0;
  metres.forEach((m, i) => { if (!m) return; const d = addDays(begin, i), w = byWeek[weekOf(d)] ??= { m: 0, n: 0 }; bigWeek = Math.max(bigWeek, w.m += m); weekRuns = Math.max(weekRuns, ++w.n);
    const night = i ? drinks[i - 1] : 0; if (night && weekday(d) === 6) after.sunday++; if (night && byDay[i].has('swim')) after.swim++; if (night >= 3) { if (byDay[i].has('walk')) after.walk++; if (SPORTS.some(a => byDay[i].has(a.id))) after.sport++ } if (night < 3) return; after.n++; after.best = Math.max(after.best, top[i]); if (top[i] >= night * 1000) after.covered++ });
  drinks.forEach((d, i) => { if (d >= 5 && metres.slice(i + 1, i + 8).reduce((a, b) => a + b, 0) >= d * 1000) after.tab++ });

  // Bar badges reward having one and trying different things, never how many.
  const bar = { one: drinks.filter((d, i) => d === 1 && (i < n - 1 || over)).length, earned: drinks.filter((d, i) => d && top[i] >= 5000).length, friday: drinks.filter((d, i) => d && weekday(addDays(begin, i)) === 4).length };

  // Booby prizes: a ribbing for falling behind. No progress is shown, so there's nothing to chase.
  const behind = Math.max(0, ...bal.map(b => -b)), wet = {}; drinks.forEach((c, i) => { if (c) wet[weekOf(addDays(begin, i))] = 1 });
  const noJog = Object.keys(wet).filter(w => !ran.has(+w) && (+w > weekOf(begin) || !weekday(begin)) && (+w < weekOf(today) || over)).length;

  const left = Math.max(0, num(YEAR_END) - num(today)), ready = !warm && !over && n >= 7;
  const s = { member, begin, days: n, bal, drinksByDay: drinks, drinks: totalDrinks, metres: totalM, balance, types, nonsense, week, months, units, unitsWeek: units / n * 7, square, dry, dryDays, weeks,
    acts, kinds: Object.keys(acts).length, sports: SPORTS.filter(a => acts[a.id]).length, rackets: ['tennis', 'squash', 'badminton', 'padel', 'tabletennis'].filter(k => acts[k]).length, runs: runs.length, longest: Math.max(0, ...runs), after, bar, behind, noJog, bigWeek, weekRuns, comeback, bestBank, dryWeekend, over, warm, left,
    projected: over ? balance : ready ? balance + balance / n * left : null,
    needWeek: ready && left ? Math.max(0, (totalDrinks + totalDrinks / n * left) * 1000 - totalM) / left * 7 : null };
  s.badges = BADGES.map(b => { const have = b.have(s); return { ...b, have, won: have >= b.need } });
  return s;
}

const km = v => `${+(v / 1000).toFixed(1)} km`, days = v => `${v} days`, wks = v => `${v} weeks`;
const B = (id, face, name, what, need, have, show, tint) => ({ id, face, name, what, need, have, show, tint });
export const BADGES = [
  B('first', '1', 'Off the mark', 'Get moving for the first time', 1, s => s.runs, null, 'red'),
  B('one5', '5K', 'Five in one', 'Earn 5 km in one go', 5000, s => s.longest, km, 'red'),
  B('one10', '10K', 'Ten in one', 'Earn 10 km in one go', 10000, s => s.longest, km, 'red'),
  B('half', '21K', 'Half marathon', 'Run 21.1 km in one go', 21100, s => s.acts.run?.best || 0, km, 'red'),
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
  B('wk4', '4', 'Regular', 'Active every week for 4 weeks', 4, s => s.weeks.best, wks, 'teal'),
  B('wk12', '12', 'Fixture', 'Active every week for 12 weeks', 12, s => s.weeks.best, wks, 'teal'),
  B('wk26', '26', 'Half the year', 'Active every week for 26 weeks', 26, s => s.weeks.best, wks, 'teal'),
  B('done', '27', 'All square 2027', 'Finish the year level or better', 1, s => +(s.over && s.balance >= 0 && s.runs > 0), null, 'teal'),
  B('walk1', 'walk', 'Walkies', 'Log your first walk', 1, s => s.acts.walk?.n || 0, null, 'teal'),
  B('bike1', 'cycle', 'On Your Bike', 'Log your first ride', 1, s => s.acts.cycle?.n || 0, null, 'teal'),
  B('swim1', 'swim', 'Making a Splash', 'Log your first swim', 1, s => s.acts.swim?.n || 0, null, 'teal'),
  B('foot1', 'football', 'Sunday League', 'Log your first game of football', 1, s => s.acts.football?.n || 0, null, 'teal'),
  B('tennis1', 'tennis', 'New Balls, Please', 'Log your first tennis', 1, s => s.acts.tennis?.n || 0, null, 'teal'),
  B('rackets3', 'badminton', 'What a Racket', 'Try three racket sports', 3, s => s.rackets, v => `${v} sports`, 'teal'),
  B('sports5', 'climbing', 'Sports Day', 'Try five different sports', 5, s => s.sports, v => `${v} sports`, 'teal'),
  B('kinds3', 'x3', 'Triple Threat', 'Do three different activities', 3, s => s.kinds, v => `${v} kinds`, 'teal'),
  B('kinds4', 'x5', 'All-Rounder', 'Do five different activities', 5, s => s.kinds, v => `${v} kinds`, 'teal'),
  B('bar1', 'beer', 'First Round', 'Log your first drink', 1, s => s.drinks, null, 'party'),
  B('barone', 'wine', 'Just the One', 'Stop at one drink. A rare feat', 1, s => s.bar.one, null, 'party'),
  B('barfri', 'cider', 'Friday Feeling', 'A drink on a Friday', 1, s => s.bar.friday, null, 'party'),
  B('barfizz', 'fizz', 'Bit Posh', 'A glass of fizz', 1, s => s.types.fizz || 0, null, 'party'),
  B('barwon', 'cocktail', 'Earned It', 'A drink on a day you earned 5 km in one go', 1, s => s.bar.earned, null, 'party'),
  B('barall', 'spirit', 'The Full Menu', 'Try all seven kinds by 31 December', 7, s => Object.keys(s.types).length, v => `${v} kinds`, 'party'),
  B('bardaft', 'daft', 'Utter Nonsense', 'A drink nobody else would order', 1, s => s.types.daft || 0, null, 'party'),
  B('baroma', 'daft', 'Hot Granny', 'A Heisse Oma. Danke, Oma', 1, s => s.nonsense['Heisse Oma'] || 0, null, 'party'),
  B('owe5', 'tired', "That'll Take Some Running Off", '5 km behind. Oh dear', 5000, s => s.behind, null, 'party'),
  B('owe15', 'tired', 'Cancel the Lie-In', '15 km behind. Shoes are by the door', 15000, s => s.behind, null, 'party'),
  B('nojog', 'beer', 'All Grog, No Jog', 'A week with drinks and no exercise', 1, s => s.noJog, null, 'party'),
  B('am1', 'tired', 'Hair of the Jog', 'Get moving the day after 3 or more drinks', 1, s => s.after.n, null, 'party'),
  B('amsun', 'tired', 'Sunday Service', 'Active on Sunday after a Saturday night drink', 1, s => s.after.sunday, null, 'party'),
  B('am5', 'tired', 'Sweating Pure Lager', 'Earn 5 km the day after 3 or more', 5000, s => s.after.best, km, 'party'),
  B('amall', 'tired', 'Penance Paid', 'Cover a 3+ drink night in one go the next day', 1, s => s.after.covered, null, 'party'),
  B('amtab', 'tired', 'Settled the Tab', 'Work off a 5+ drink night within a week', 1, s => s.after.tab, null, 'party'),
  B('am10', 'tired', 'Never Drinking Again', 'Earn 10 km the day after 3 or more', 10000, s => s.after.best, km, 'party'),
  B('shame', 'tired', 'Walk of Shame', 'A walk the day after 3 or more', 1, s => s.after.walk, null, 'party'),
  B('fish', 'happy', 'Drinks Like a Fish', 'A swim the day after a drink', 1, s => s.after.swim, null, 'party'),
  B('extra', 'tired', 'Extra Time', 'Any sport the day after 3 or more', 1, s => s.after.sport, null, 'party'),
  B('crawl', 'happy', 'Pub Crawl, But Faster', 'Active on 4 days in one week', 4, s => s.weekRuns, days, 'party'),
  B('long15', 'happy', 'The Long Way to the Bar', 'Earn 15 km in one go', 15000, s => s.longest, km, 'party'),
  B('jelly', 'happy', 'Jelly Legs, No Shots', 'Earn 30 km in one week', 30000, s => s.bigWeek, km, 'party')
];
