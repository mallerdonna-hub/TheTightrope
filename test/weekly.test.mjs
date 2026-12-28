import test from 'node:test'; import assert from 'node:assert/strict'; import { DatabaseSync } from 'node:sqlite'; import fs from 'node:fs';
import { cleanSub, seal } from '../src/push.js'; import { weekly, roundup, london } from '../src/weekly.js';
const K = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, u8 = s => new Uint8Array(Buffer.from(s, 'base64url'));
test('encryption matches the worked example in RFC 8291', async () => {
  const raw = u8('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8'), jwk = { kty: 'EC', crv: 'P-256', x: Buffer.from(raw.slice(1, 33)).toString('base64url'), y: Buffer.from(raw.slice(33)).toString('base64url') }, EC = { name: 'ECDH', namedCurve: 'P-256' };
  const own = { publicKey: await crypto.subtle.importKey('raw', raw, EC, true, []), privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, EC, false, ['deriveBits']) };
  assert.equal(Buffer.from(await seal('When I grow up, I want to be a watermelon', K.p256dh, K.auth, own, u8('DGv6ra1nlYgDCS1FRnbzlw'))).toString('base64url'), 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN') });
test('only real push services are called', () => { for (const endpoint of ['http://fcm.googleapis.com/x', 'https://evil.com/x', 'https://fcm.googleapis.com.evil.com/x', 'https://a@fcm.googleapis.com/x', null]) assert.throws(() => cleanSub({ endpoint, keys: K })); cleanSub({ endpoint: 'https://fcm.googleapis.com/fcm/send/a', keys: K }) });
function db() { const d = new DatabaseSync(':memory:'); for (const f of fs.readdirSync('migrations').sort()) d.exec(fs.readFileSync('migrations/' + f, 'utf8'));
  const prep = (sql, a = []) => ({ bind: (...x) => prep(sql, x), async all() { return { results: d.prepare(sql).all(...a) } }, async first(c) { const r = d.prepare(sql).get(...a); return r ? (c ? r[c] : r) : null }, async run() { return { meta: { changes: Number(d.prepare(sql).run(...a).changes) } } } });
  return { d, DB: { prepare: s => prep(s), batch: l => Promise.all(l.map(p => p.all())) } } }
test('sent once, on Sunday at half past six, summer and winter', async () => {
  const env = db(); env.d.exec(`INSERT INTO members VALUES ('a','Rob',1,'2027-01-01',1),('b','Dad',0,'2027-01-01',2); INSERT INTO push_subs VALUES ('https://fcm.googleapis.com/fcm/send/1','a','${K.p256dh}','${K.auth}','',1),('https://fcm.googleapis.com/fcm/send/2','b','${K.p256dh}','${K.auth}','',1)`);
  const hits = [], call = async u => { hits.push(u); return { status: u.endsWith('2') ? 410 : 201 } }, at = s => weekly(env, Date.parse(s), call);
  assert.equal(await at('2027-01-10T17:30:00Z'), 0); assert.equal(await at('2027-01-09T18:30:00Z'), 0); assert.equal(hits.length, 0);
  assert.equal(await at('2027-01-10T18:30:00Z'), 1); assert.equal(hits.length, 2); assert.equal(env.d.prepare('SELECT COUNT(*) n FROM push_subs').get().n, 1, 'a phone that has gone is forgotten');
  assert.equal(await at('2027-01-10T18:30:00Z'), 0, 'never twice'); assert.equal(await at('2027-07-04T18:30:00Z'), 0); assert.equal(await at('2027-07-04T17:30:00Z'), 1); assert.equal(london(Date.parse('2027-07-04T17:30:00Z')).hour, 18) });
test('what it says', () => {
  const M = [{ id: 'a', name: 'Rob', joined: '2027-01-01' }, { id: 'b', name: 'Dad', joined: '2027-01-01' }], e = (member, day, x) => ({ member, day, at: 1, ...x }), dr = { kind: 'drink', type: 'beer' }, E = [e('a', '2027-01-08', dr), e('a', '2027-01-08', dr), e('b', '2027-01-05', { kind: 'run', metres: 5000 })];
  assert.deepEqual(roundup('a', M, E, '2027-01-10'), { title: '2 km to go', body: 'This week: 2 drinks, 0 km earned. All grog, no jog. Dad leads the table, 7 km ahead of you.' });
  assert.deepEqual(roundup('b', M, E, '2027-01-10'), { title: '5 km in the bank', body: 'This week: 0 drinks, 5 km earned. Halo polished. You lead the table by 7 km.' });
  assert.equal(roundup('a', [M[0]], [], '2027-01-10').body, 'Nothing logged this week. Saintly, or forgetful?') });
