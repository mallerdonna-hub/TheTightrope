// The API. Screens are static files in public/. The member always comes from the session cookie, never from the request.
const TYPES = ['beer', 'wine', 'spirit', 'fizz', 'cocktail', 'cider'];
const FIRST = '2026-12-01', LAST = '2027-12-31', LOCK_MS = 15 * 60e3, MAX_FAILS = 5, MAX_MEMBERS = 30;
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const rand = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async s => hex(await crypto.subtle.digest('SHA-256', enc.encode(s)));
class Bad extends Error { constructor(msg, status = 400) { super(msg); this.status = status } }

async function pinHash(pin, salt) {
  const k = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: 10000 }, k, 256));
}
const same = (a, b) => { let d = a.length ^ b.length; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0 };
const cleanName = v => { const s = String(v ?? '').replace(/[\p{C}]/gu, '').replace(/\s+/g, ' ').trim(); if (!s || s.length > 20) throw new Bad('Enter a name of up to 20 characters.'); return s };
const cleanPin = v => { if (!/^\d{4}$/.test(v ?? '')) throw new Bad('Your PIN needs to be 4 digits.'); return v };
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
  const name = cleanName(b.name), pin = cleanPin(b.pin), id = rand(8), salt = rand(16);
  const r = await env.DB.prepare('INSERT INTO members (id,name,salt,pin,organiser,joined,created) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM members) < ? ON CONFLICT DO NOTHING')
    .bind(id, name, salt, await pinHash(pin, salt), organiser ? 1 : 0, utcDay(), Date.now(), MAX_MEMBERS).run();
  if (!r.meta.changes) throw new Bad('Somebody is already using that name. If it\'s you, choose "I\'ve joined before".', 409);
  return id;
}
async function checkCode(env, code) {
  const c = await setting(env, 'code');
  if (!c || !same(String(code ?? ''), c)) throw new Bad('That invite link isn\'t valid. Ask your family for a new one.', 403);
}
async function removeMember(env, id) {
  const D = env.DB;
  await D.batch([
    D.prepare('DELETE FROM entries WHERE member=?').bind(id), D.prepare('DELETE FROM sessions WHERE member=?').bind(id), D.prepare('DELETE FROM members WHERE id=?').bind(id),
    D.prepare('UPDATE members SET organiser=1 WHERE id=(SELECT id FROM members ORDER BY created LIMIT 1) AND NOT EXISTS (SELECT 1 FROM members WHERE organiser=1)'),
    D.prepare('DELETE FROM settings WHERE NOT EXISTS (SELECT 1 FROM members)')
  ]);
}

const open = {
  async start(b, env) {
    cleanName(b.name); cleanPin(b.pin);
    const r = await env.DB.prepare("INSERT INTO settings (key,value) VALUES ('code',?) ON CONFLICT DO NOTHING").bind(rand(10)).run();
    if (!r.meta.changes) throw new Bad('This app already has its family. Ask for the invite link.', 409);
    return signedIn(env, await addMember(env, b, true));
  },
  async join(b, env) { await checkCode(env, b.code); return signedIn(env, await addMember(env, b, false)) },
  async signin(b, env) {
    await checkCode(env, b.code);
    const name = cleanName(b.name), pin = cleanPin(b.pin), now = Date.now();
    const m = await env.DB.prepare('SELECT * FROM members WHERE name=?').bind(name).first();
    if (!m) throw new Bad('Nobody has joined with that name.', 404);
    if (m.locked > now) throw new Bad('Too many wrong PINs. Try again in 15 minutes.', 429);
    // Count the attempt before checking it, so several at once can't slip past the limit.
    const n = await env.DB.prepare('UPDATE members SET fails=fails+1, locked=CASE WHEN fails+1>=? THEN ? ELSE 0 END WHERE id=? AND locked<=? RETURNING fails').bind(MAX_FAILS, now + LOCK_MS, m.id, now).first('fails');
    if (n == null) throw new Bad('Too many wrong PINs. Try again in 15 minutes.', 429);
    if (!same(await pinHash(pin, m.salt), m.pin)) {
      if (n >= MAX_FAILS) await env.DB.prepare('UPDATE members SET fails=0 WHERE id=?').bind(m.id).run();
      throw new Bad('That PIN isn\'t right.', 403);
    }
    await env.DB.prepare('UPDATE members SET fails=0, locked=0 WHERE id=?').bind(m.id).run();
    return signedIn(env, m.id);
  }
};
const own = {
  async add(b, env, me) {
    const { id, kind, type, day } = b, metres = Math.round(Number(b.metres));
    if (!/^[0-9a-f-]{36}$/.test(id ?? '')) throw new Bad('Bad entry.');
    if (!isDay(day) || day < FIRST || day > LAST || day > utcDay(1)) throw new Bad('That day can\'t be logged.');
    if (kind === 'drink' ? !TYPES.includes(type) : kind !== 'run' || !(metres >= 100 && metres <= 250000)) throw new Bad('Runs can be from 0.1 to 250 km.');
    const r = await env.DB.prepare('INSERT INTO entries (id,member,kind,type,metres,day,at) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM entries WHERE member=? AND day=?) < 60 ON CONFLICT DO NOTHING')
      .bind(id, me.id, kind, kind === 'drink' ? type : null, kind === 'run' ? metres : null, day, Date.now(), me.id, day).run();
    if (!r.meta.changes && !await env.DB.prepare('SELECT 1 FROM entries WHERE id=? AND member=?').bind(id, me.id).first()) throw new Bad('That day is full.');
    return json({ ok: true });
  },
  async del(b, env, me) { await env.DB.prepare('DELETE FROM entries WHERE id=? AND member=?').bind(String(b.id), me.id).run(); return json({ ok: true }) },
  async signout(b, env, me) { await env.DB.prepare('DELETE FROM sessions WHERE token=?').bind(me.token).run(); return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) }) },
  async leave(b, env, me) { await removeMember(env, me.id); return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) }) },
  async remove(b, env, me) { if (!me.organiser) throw new Bad('Only the organiser can do that.', 403); if (b.member === me.id) throw new Bad('Use "Delete my account" for yourself.'); await removeMember(env, String(b.member)); return json({ ok: true }) },
  async pin(b, env, me) { // your own, or anyone's if you're the organiser
    const id = b.member ? String(b.member) : me.id; if (id !== me.id && !me.organiser) throw new Bad('Only the organiser can do that.', 403);
    const salt = rand(16);
    await env.DB.prepare('UPDATE members SET salt=?, pin=?, fails=0, locked=0 WHERE id=?').bind(salt, await pinHash(cleanPin(b.pin), salt), id).run();
    await env.DB.prepare('DELETE FROM sessions WHERE member=? AND token<>?').bind(id, me.token).run();
    return json({ ok: true });
  }
};

export default {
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
        const [m, e] = await env.DB.batch([env.DB.prepare('SELECT id,name,organiser,joined FROM members ORDER BY created'), env.DB.prepare('SELECT id,member,kind,type,metres,day,at FROM entries ORDER BY day,at')]);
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
