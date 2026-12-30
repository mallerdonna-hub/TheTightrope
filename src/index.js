// The API. Screens are static files in public/. The member always comes from the session cookie, never from the request.
import { cleanSub, keys, send } from './push.js';
import { ACTIVITIES, earns } from '../public/score.js';
import { weekly } from './weekly.js';
const TYPES = ['beer', 'wine', 'spirit', 'fizz', 'cocktail', 'cider', 'daft'];
const FIRST = '2026-12-01', LAST = '2027-12-31', MAX_MEMBERS = 30;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const rand = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
class Bad extends Error { constructor(msg, status = 400) { super(msg); this.status = status } }

const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0 };
const cleanName = v => { const s = String(v ?? '').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim(); if (!s || s.length > 20) throw new Bad('Enter a name of up to 20 characters.'); return s };
const isDay = d => /^\d{4}-\d\d-\d\d$/.test(d ?? '') && !isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const utcDay = (plus = 0) => new Date(Date.now() + plus * 864e5).toISOString().slice(0, 10);

const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...headers } });
const cookie = (token, age) => `s=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${age}`;
const setting = (env, key) => env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(key).first('value');

async function who(req, env) {
  const t = (req.headers.get('cookie') || '').match(/(?:^|;\s*)s=([0-9a-f]{64})/)?.[1];
  if (!t) return null;
  const token = await sha(t);
  const m = await env.DB.prepare('SELECT m.id, m.name, m.organiser FROM sessions s JOIN members m ON m.id=s.member WHERE s.token=?').bind(token).first();
  return m && { ...m, token };
}
async function signedIn(env, member) {
  const t = rand(32);
  await env.DB.prepare('INSERT INTO sessions (token, member, created) VALUES (?,?,?)').bind(await sha(t), member, Date.now()).run();
  return json({ ok: true }, 200, { 'set-cookie': cookie(t, 34560000) });
}
async function addMember(env, b, organiser) {
  const name = cleanName(b.name), id = rand(8);
  const r = await env.DB.prepare('INSERT INTO members (id,name,organiser,joined,created) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM members) < ? ON CONFLICT DO NOTHING')
    .bind(id, name, organiser ? 1 : 0, utcDay(), Date.now(), MAX_MEMBERS).run();
  if (!r.meta.changes) throw new Bad('Somebody is already using that name. If it\'s you, choose "I\'ve joined before".', 409);
  return id;
}
async function checkCode(env, code) {
  const c = await setting(env, 'code');
  if (!c || !same(String(code ?? ''), c)) throw new Bad('That invite link isn\'t valid. Ask your friends for a new one.', 403);
}
async function removeMember(env, id) {
  const D = env.DB;
  await D.batch([
    D.prepare('DELETE FROM entries WHERE member=?').bind(id), D.prepare('DELETE FROM sessions WHERE member=?').bind(id), D.prepare('DELETE FROM push_subs WHERE member=?').bind(id), D.prepare('DELETE FROM members WHERE id=?').bind(id),
    D.prepare('UPDATE members SET organiser=1 WHERE id=(SELECT id FROM members ORDER BY created LIMIT 1) AND NOT EXISTS (SELECT 1 FROM members WHERE organiser=1)'),
    D.prepare('DELETE FROM settings WHERE NOT EXISTS (SELECT 1 FROM members)')
  ]);
}

const open = {
  async start(b, env) {
    cleanName(b.name);
    const r = await env.DB.prepare("INSERT INTO settings (key,value) VALUES ('code',?) ON CONFLICT DO NOTHING").bind(rand(10)).run();
    if (!r.meta.changes) throw new Bad('This app already has its group. Ask for the invite link.', 409);
    return signedIn(env, await addMember(env, b, true));
  },
  async join(b, env) { await checkCode(env, b.code); return signedIn(env, await addMember(env, b, false)) },
  // No PINs: anyone with the invite link can carry on as anyone in the group.
  async names(b, env) { await checkCode(env, b.code); return json({ members: (await env.DB.prepare('SELECT id, name FROM members ORDER BY created').all()).results }) },
  async signin(b, env) {
    await checkCode(env, b.code);
    if (!await env.DB.prepare('SELECT 1 FROM members WHERE id=?').bind(String(b.member)).first()) throw new Bad('That person has been removed.', 404);
    return signedIn(env, String(b.member));
  }
};
const own = {
  async add(b, env, me) {
    const { id, kind, type, day } = b, words = n => String(b.note ?? '').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, n) || null, note = kind === 'drink' && type === 'daft' ? words(24) : kind === 'run' && b.activity === 'other' ? words(60) : null;
    // Old copies of the app send plain kilometres run. Either way the server works out what it earned.
    const act = kind === 'run' ? ACTIVITIES.find(a => a.id === (b.activity ?? 'run')) : null, amount = act && Number(b.activity ? b.amount : b.metres / 1000);
    if (!/^[0-9a-f-]{36}$/.test(id ?? '')) throw new Bad('Bad entry.');
    if (!isDay(day) || day < FIRST || day > LAST || day > utcDay(1)) throw new Bad('That day can\'t be logged.');
    if (kind === 'drink' ? !TYPES.includes(type) : !act || !(amount >= act.min && amount <= act.max)) throw new Bad(act ? `That needs to be from ${act.min} to ${act.max.toLocaleString('en-GB')} ${act.unit}.` : 'Bad entry.');
    if (act?.id === 'other' && !note) throw new Bad('Say what it was.');
    const metres = act && earns(act, amount);
    const r = await env.DB.prepare('INSERT INTO entries (id,member,kind,type,metres,day,at,note,activity,amount) SELECT ?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM entries WHERE member=? AND day=?) < 60 ON CONFLICT DO NOTHING')
      .bind(id, me.id, kind, kind === 'drink' ? type : null, metres, day, Date.now(), note, act?.id ?? null, amount, me.id, day).run();
    if (!r.meta.changes && !await env.DB.prepare('SELECT 1 FROM entries WHERE id=? AND member=?').bind(id, me.id).first()) throw new Bad('That day is full.');
    return json({ ok: true });
  },
  async del(b, env, me) { await env.DB.prepare('DELETE FROM entries WHERE id=? AND member=?').bind(String(b.id), me.id).run(); return json({ ok: true }) },
  async pushkey(b, env) { return json({ key: (await keys(env)).pub }) },
  async pushon(b, env, me) {
    let s; try { s = cleanSub(b.sub) } catch (e) { throw new Bad(e.message) }
    await env.DB.prepare('INSERT INTO push_subs (endpoint,member,p256dh,auth,created) VALUES (?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET member=excluded.member, p256dh=excluded.p256dh, auth=excluded.auth').bind(s.endpoint, me.id, s.p256dh, s.auth, Date.now()).run();
    await env.DB.prepare('DELETE FROM push_subs WHERE member=? AND endpoint NOT IN (SELECT endpoint FROM push_subs WHERE member=? ORDER BY created DESC LIMIT 5)').bind(me.id, me.id).run();
    return json({ ok: await send(env, s, { title: 'You\'re on the list', body: 'Your round-up lands on Sundays at half past six.', tag: 'weekly' }) });
  },
  async pushoff(b, env, me) { await env.DB.prepare('DELETE FROM push_subs WHERE endpoint=? AND member=?').bind(String(b.endpoint), me.id).run(); return json({ ok: true }) },
  async signout(b, env, me) { await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(me.token).run(); return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) }) },
  async leave(b, env, me) { await removeMember(env, me.id); return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) }) },
  async remove(b, env, me) { if (!me.organiser) throw new Bad('Only the organiser can do that.', 403); if (b.member === me.id) throw new Bad('Use "Delete my account" for yourself.'); await removeMember(env, String(b.member)); return json({ ok: true }) }
};

export default {
  async scheduled(event, env) { await weekly(env, event.scheduledTime) },
  async fetch(req, env) {
    const url = new URL(req.url), path = url.pathname;
    try {
      if (path === '/.well-known/assetlinks.json') { // proves to Android that the Play app and this site belong together
        if (!env.ANDROID_PACKAGE || !env.ANDROID_SHA256) return new Response('Not set up', { status: 404 });
        return json([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: env.ANDROID_PACKAGE, sha256_cert_fingerprints: env.ANDROID_SHA256.split(',').map(s => s.trim()) } }]);
      }
      if (!path.startsWith('/api/')) return env.ASSETS.fetch(req);
      const me = await who(req, env), what = path.slice(5);
      if (req.method === 'GET' && what === 'state') {
        const code = await setting(env, 'code');
        if (!me) return json({ me: null, started: !!code });
        const [m, e] = await env.DB.batch([env.DB.prepare('SELECT id,name,organiser,joined FROM members ORDER BY created'), env.DB.prepare('SELECT id,member,kind,type,metres,day,at,note,activity,amount FROM entries ORDER BY day,at')]);
        return json({ me: me.id, organiser: !!me.organiser, code, members: m.results, entries: e.results });
      }
      if (req.method !== 'POST') throw new Bad('Not found', 404);
      if (req.headers.get('origin') !== url.origin || !(req.headers.get('content-type') || '').startsWith('application/json')) throw new Bad('Not allowed', 403);
      const text = await req.text(); if (text.length > 2000) throw new Bad('Too big', 413);
      let b; try { b = JSON.parse(text) } catch { throw new Bad('Bad request') }
      if (!b || typeof b !== 'object') throw new Bad('Bad request');
      if (Object.hasOwn(open, what)) return await open[what](b, env);
      if (!Object.hasOwn(own, what)) throw new Bad('Not found', 404);
      if (!me) throw new Bad('Please sign in again.', 401);
      return await own[what](b, env, me);
    } catch (e) {
      if (e instanceof Bad) return json({ error: e.message }, e.status);
      console.error(e); return json({ error: 'Something went wrong. Try again.' }, 500);
    }
  }
};
