// Reminders: sends notifications to phones that asked for them (Web Push, RFC 8030, 8188, 8291 and 8292).
const enc = new TextEncoder(), P256 = { name: 'ECDH', namedCurve: 'P-256' };
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const hkdf = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));

// Only the phone can read it. `own` and `salt` are fixed only in tests.
export async function seal(text, p256dh, auth, own, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const pair = own || await crypto.subtle.generateKey(P256, true, ['deriveBits']), them = un64(p256dh), us = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', them, P256, false, []) }, pair.privateKey, 256));
  const ikm = await hkdf(un64(auth), shared, cat(enc.encode('WebPush: info\0'), them, us), 32), key = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16), iv = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt']), cat(enc.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, us.length]), us, body);
}

// The address comes from the browser, so only the real push services are ever called.
const HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
export function cleanSub(x) {
  const bad = () => { throw Object.assign(new Error('This phone could not be set up for notifications.'), { status: 400 }); }; let u; try { u = new URL(x.endpoint); } catch { bad(); }
  if (u.protocol !== 'https:' || u.port || u.username || !HOSTS.test(u.hostname) || u.href.length > 1000) bad();
  const k = x.keys || {}; if (!/^[\w-]{87}$/.test(k.p256dh || '') || !/^[\w-]{22}$/.test(k.auth || '')) bad();
  return { endpoint: u.href, p256dh: k.p256dh, auth: k.auth };
}

// The app's own signing key: made once, the first time it's needed, and kept in the database.
export async function keys(env) {
  const get = () => env.DB.prepare("SELECT value FROM settings WHERE key='vapid'").first('value'); let r = await get();
  if (!r) { const p = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']); await env.DB.prepare("INSERT INTO settings (key, value) VALUES ('vapid', ?) ON CONFLICT DO NOTHING").bind(JSON.stringify({ pub: b64(await crypto.subtle.exportKey('raw', p.publicKey)), jwk: await crypto.subtle.exportKey('jwk', p.privateKey) })).run(); r = await get(); }
  return JSON.parse(r);
}
export async function send(env, sub, msg, call = (u, o) => fetch(u, o)) {
  const K = await keys(env), key = await crypto.subtle.importKey('jwk', K.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const part = o => b64(enc.encode(JSON.stringify(o))), claim = part({ typ: 'JWT', alg: 'ES256' }) + '.' + part({ aud: new URL(sub.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: 'https://thetightrope.mallerdonna.workers.dev' });
  const jwt = claim + '.' + b64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(claim)));
  const r = await call(sub.endpoint, { method: 'POST', redirect: 'manual', headers: { authorization: `vapid t=${jwt}, k=${K.pub}`, 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '43200', urgency: 'normal' }, body: await seal(JSON.stringify(msg), sub.p256dh, sub.auth) });
  if (r.status === 404 || r.status === 410) await env.DB.prepare('DELETE FROM push_subs WHERE endpoint=?').bind(sub.endpoint).run(); // that phone has gone for good
  else if (r.status >= 300) console.log('Push refused', new URL(sub.endpoint).hostname, r.status);
  return r.status < 300;
}
