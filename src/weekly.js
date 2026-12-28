// The Sunday round-up: one notification a week, at half past six in the evening UK time, to phones that asked for it.
import { score, addDays } from '../public/score.js';
import { send } from './push.js';
const km = m => `${(Math.round(m / 100) / 10).toLocaleString('en-GB')} km`;
export function london(ms) { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23', weekday: 'short' }).formatToParts(ms).map(x => [x.type, x.value])); return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour, weekday: p.weekday } }
export function roundup(id, members, entries, today) {
  const P = members.map(m => score(m, entries, today)), me = P.find(p => p.member.id === id), b = Math.round(me.balance / 100) * 100;
  const week = entries.filter(e => e.member === id && e.day > addDays(today, -7) && e.day <= today && e.day >= me.begin), d = week.filter(e => e.kind === 'drink').length, m = week.reduce((a, e) => a + (e.metres || 0), 0);
  const quip = !d && !m ? 'Nothing logged this week. Saintly, or forgetful?' : `This week: ${d} drink${d === 1 ? '' : 's'}, ${km(m)} earned. ${!d ? 'Halo polished.' : !m ? 'All grog, no jog.' : m >= d * 1000 ? 'Smugness earned.' : 'That\'ll take some working off.'}`;
  const top = [...P].sort((a, c) => c.balance - a.balance), gap = P.length > 1 ? top[0].balance - top[1].balance : 0;
  const table = P.length < 2 ? '' : gap < 50 ? ' It\'s level at the top of the table.' : top[0] === me ? ` You lead the table by ${km(gap)}.` : ` ${top[0].member.name} leads the table, ${km(top[0].balance - me.balance)} ahead of you.`;
  return { title: b > 0 ? `${km(b)} in the bank` : b < 0 ? `${km(-b)} to go` : 'All square', body: quip + table };
}
export async function weekly(env, ms, call) {
  const t = london(ms); if (t.weekday !== 'Sun' || t.hour !== 18 || t.day > '2028-01-02') return 0; // the clock runs in UTC, so it's set for both summer and winter time
  const [S, M, E] = (await env.DB.batch([env.DB.prepare('SELECT * FROM push_subs WHERE last<>?').bind(t.day), env.DB.prepare('SELECT id,name,joined FROM members'), env.DB.prepare('SELECT id,member,kind,type,metres,day,at FROM entries ORDER BY day,at')])).map(r => r.results);
  let sent = 0;
  for (const s of S) try { // marked first, so nobody can get it twice
    if (!(await env.DB.prepare('UPDATE push_subs SET last=? WHERE endpoint=? AND last<>?').bind(t.day, s.endpoint, t.day).run()).meta.changes) continue;
    if (await send(env, s, { ...roundup(s.member, M, E, t.day), tag: 'weekly' }, call)) sent++;
  } catch (e) { console.error(e) }
  return sent;
}
