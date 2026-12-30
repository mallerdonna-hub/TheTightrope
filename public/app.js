import { score, ACTIVITIES, SPORTS, activityOf, earns, TYPES, BADGES, addDays, isWarm, YEAR_START, YEAR_END, WARM_START } from './score.js';
import { runner, mascot, scene, logo, confetti } from './brand.js';
const $ = s => document.querySelector(s), view = $('#view'), nav = $('#nav'), dlg = $('#dlg'), toastEl = $('#toast');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch { return d } }, set(k, v) { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch {} } };
const p2 = n => String(n).padStart(2, '0'), today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` };
const logDay = () => { const t = today(); return day || (t > YEAR_END ? YEAR_END : t) };
const say = (d, o) => new Date(d + 'T12:00').toLocaleDateString('en-GB', o);
const n1 = m => (Math.round(m / 100) / 10).toLocaleString('en-GB'), signed = m => { const v = Math.round(m / 100) / 10; return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toLocaleString('en-GB') };
const pl = (n, w) => `${n.toLocaleString('en-GB')} ${w}${n === 1 ? '' : 's'}`;

let server = store.get('state', null), queue = store.get('queue', []), S = null, tab = 'today', mode = 'balance', who = null, day = null, lastToday = today(), busy = null, authed = !!server?.me;
const invite = location.hash.match(/^#join=([0-9a-f]{20})$/)?.[1]; if (invite) { store.set('invite', invite); history.replaceState(null, '', '/') }

/* ---------- drawings ---------- */
const GLASS = {
  beer: ['#F2A71B', 'M13 18h18v22H13z', 'M12 8h20v33H12zM32 16h6v16h-6'], wine: ['#A3264B', 'M14 16h20c0 9-4 13-10 13s-10-4-10-13z', 'M14 6h20c2 14-2 23-10 23S12 20 14 6zM24 29v13M16 42h16'],
  spirit: ['#D9772B', 'M12 27h24l-1 13H13z', 'M10 12h28l-3 29H13z'], fizz: ['#F6D66B', 'M19 16h10l-1 11c-1 4-7 4-8 0z', 'M18 5h12l-2 22c-1 5-7 5-8 0zM24 31v11M17 42h14'],
  cocktail: ['#E4577A', 'M14 14h20L24 25z', 'M8 8h32L24 26zM24 26v16M16 42h16'], cider: ['#B8740F', 'M14 20h20l-1 20H15z', 'M12 7h24l-3 34H15z'],
  daft: ['#C2408F', 'M12 24h22v17H12z', 'M12 19h22v23H12zM34 23h6v12h-6M13 19c-1-6 5-9 10-5 5-4 11-1 10 5M23 13c0-4 3-7 7-8']
};
const glass = (t, s = 46) => `<svg aria-hidden="true" viewBox="0 0 48 48" width="${s}" height="${s}"><path d="${GLASS[t][1]}" fill="${GLASS[t][0]}"/><path d="${GLASS[t][2]}" fill="none" stroke="#161D3F" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
const icon = (d, s = 24) => `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const CROWN = '<svg class="crown" role="img" aria-label="Leader" viewBox="0 0 28 22" width="28" height="22"><path d="M3 19L1 5l7 5 6-9 6 9 7-5-2 14z" fill="#C4402C" stroke="#161D3F" stroke-width="2" stroke-linejoin="round"/></svg>', ACT_ICON = {
  run: '<circle cx="15.500" cy="3.800" r="2"/><path d="M13.500 8.500l-3 5.500 4 2.500-1.500 5.500M10.500 14l-2 4H4M13.500 8.500L9 7.500 6 10.500M13.500 8.500l2.500 3.500h4"/>', walk: '<circle cx="13" cy="4" r="2"/><path d="M12 9l-2 6 4 2 1 5M10 15l-3 7M12 9l3 3 3 1M12 9l-4 2-1 4"/>',
  cycle: '<circle cx="5.500" cy="16.500" r="4"/><circle cx="18.500" cy="16.500" r="4"/><path d="M5.500 16.500L9 8.500h7l2.500 8M9 8.500l3.500 8 3.500-8M5.500 16.500h7M15.500 5h2M7.500 6.500h3"/>',
  swim: '<circle cx="18" cy="8" r="2"/><path d="M3 15l6-7 6 6M2 20c2-2 4-2 6.500 0s4.500 2 7 0 4.500-2 6.500 0"/>', football: '<circle cx="12" cy="12" r="9.500"/><path d="M12 8l4 3-1.500 4.500h-5L8 11zM12 8V2.500M16 11l5-1.500M14.500 15.500l3 4.500M9.500 15.500l-3 4.500M8 11L3 9.500"/>',
  tennis: '<ellipse cx="9.500" cy="8.500" rx="5.500" ry="6.500" transform="rotate(-35 9.500 8.500)"/><path d="M13.500 13.500L20 21M6 5l8 7M5.500 10.500l6.500-7"/><circle cx="19.500" cy="6.500" r="2"/>',
  squash: '<ellipse cx="9" cy="8" rx="5" ry="6" transform="rotate(-35 9 8)"/><path d="M12.500 12.500L20 21M5.500 10l7-5"/><circle cx="19" cy="11" r="1" fill="currentColor"/><path d="M22 3v18"/>',
  badminton: '<path d="M8 15L3.500 4.500M9.500 14l1-11.500M11 15l7.500-9M3.500 4.500c2-2 5-2.500 7-2 3 0 6 1.500 8 3.500"/><circle cx="9.500" cy="18" r="3.500"/>',
  climbing: '<path d="M2 21L10 5l5 8 2.500-3L22 21zM7.500 10l2.500 2 2.500-2.500"/>',
  gym: '<path d="M7 12h10M7 6.500v11M17 6.500v11M3.500 9v6M20.500 9v6"/>',
  yoga: '<circle cx="12" cy="4.500" r="2"/><path d="M12 9v6M12 10L5 15M12 10l7 5M4 20c5 0 8-1 8-5 0 4 3 5 8 5"/>',
  dance: '<path d="M9 18V5l11-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="17.500" cy="15" r="2.500"/>',
  golf: '<path d="M9 20V3l9 4-9 4M4 20.500h12"/><circle cx="19" cy="19" r="1.500"/>',
  other: '<circle cx="12" cy="13.500" r="8"/><path d="M12 9v4.500l3 2M9.500 2.500h5M12 2.500v3"/>' },
  CROSS = icon('<path d="M6 6l12 12M18 6L6 18"/>', 20);
const LANES = '<svg aria-hidden="true" viewBox="0 0 390 318" preserveAspectRatio="xMaxYMid slice"><path d="M130 330C130 190 220 120 400 120V330Z" fill="#AE3422"/><g fill="none" stroke="#fff" stroke-opacity=".28" stroke-width="3"><path d="M130 330C130 190 220 120 400 120M182 330C182 222 255 168 400 168M234 330C234 254 290 216 400 216M286 330C286 286 325 264 400 264"/></g></svg>';
const TINT = { red: '#C4402C', blue: '#2747C7', navy: '#161D3F', teal: '#16806F', party: '#7A2E8E' };
const medal = b => { const c = b.won ? TINT[b.tint] : '#ECEFF8', t = b.won ? '#fff' : '#5A6288', r = b.won ? ['#FFCB3D', '#E5AE1B'] : ['#DDE2F1', '#D0D6EA'];
  return `<svg aria-hidden="true" viewBox="0 0 88 104" width="88" height="104"><path d="M26 60L16 100 32 92 42 102 46 66Z" fill="${r[0]}"/><path d="M62 60L72 100 56 92 46 102 42 66Z" fill="${r[1]}"/><circle cx="44" cy="42" r="40" fill="${c}"/><circle cx="44" cy="42" r="32" fill="none" stroke="${t}" stroke-width="2.5"/>${ACT_ICON[b.face] ? `<g transform="translate(21 19) scale(1.92)" fill="none" stroke="${t}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ACT_ICON[b.face]}</g>` : b.tint === 'party' ? `<circle cx="44" cy="42" r="31" fill="#fff"/>${GLASS[b.face] ? `<g transform="translate(18 16) scale(1.08)"${b.won ? '' : ' opacity=".4"'}><path d="${GLASS[b.face][1]}" fill="${GLASS[b.face][0]}"/><path d="${GLASS[b.face][2]}" fill="none" stroke="#161D3F" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/></g>` : `<svg x="13" y="10" width="62" height="64" viewBox="-10 14 240 246"${b.won ? '' : ' opacity=".4"'}>${runner(b.face)}</svg>`}` : `<text x="44" y="53" text-anchor="middle" fill="${t}" font-family="Bib,sans-serif" font-weight="800" font-size="${b.face.length > 2 ? 28 : 34}">${b.face}</text>`}</svg>` };

/* ---------- data: taps are saved on the phone first, then sent, so a pub with no signal is fine ---------- */
async function api(path, body) {
  const r = await fetch('/api/' + path, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { cache: 'no-store' });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j) { const e = new Error(j?.error || 'Something went wrong. Try again.'); e.status = r.status; throw e }
  return j;
}
function merge() {
  if (!server?.me) { S = null; return }
  const list = new Map(server.entries.map(e => [e.id, e]));
  for (const q of queue) q.op === 'add' ? list.set(q.entry.id, q.entry) : list.delete(q.id);
  const all = [...list.values()], t = today();
  S = { all, people: server.members.map(m => score(m, all, t)) }; S.me = S.people.find(p => p.member.id === server.me); if (!S.me) S = null;
}
function put(op) { queue.push(op); store.set('queue', queue); merge(); draw(); sync() }
async function sync() {
  if (busy) { busy.again = true; return }
  const job = busy = {};
  try {
    while (queue.length && server?.me) {
      const q = queue[0];
      try { await api(q.op === 'add' ? 'add' : 'del', q.op === 'add' ? q.entry : { id: q.id }) }
      catch (e) { if (!e.status || e.status >= 500 || e.status === 401) throw e; toast(e.message) }
      if (queue[0] === q) { // keep the change on screen until the next refresh brings it back
        queue.shift(); store.set('queue', queue);
        if (server?.entries) { server.entries = server.entries.filter(x => x.id !== (q.entry?.id ?? q.id)); if (q.op === 'add') server.entries.push(q.entry) }
      }
    }
    const fresh = await api('state');
    if (fresh.me && !queue.length) { server = fresh; store.set('state', fresh); store.set('invite', fresh.code); authed = true }
    else if (!fresh.me) { server = fresh; store.set('state', null); authed = false }
  } catch (e) { if (e.status === 401) { store.set('state', null); server = { me: null, started: true } } else if (!server) server = { me: null, offline: true } }
  busy = null; const typing = view.contains(document.activeElement) && document.activeElement.matches('input'); merge(); if (!typing) draw();
  if (job.again) sync();
}
const num = v => (Math.round(v * 10) / 10).toLocaleString('en-GB');
const amountOf = (a, v) => a.id === 'swim' ? v >= 1000 ? num(v / 1000) + ' km' : num(v) + ' m' : a.unit === 'min' && v >= 120 && v % 60 === 0 ? `${v / 60} hr` : `${num(v)} ${a.unit}`;
const inDrinks = m => { const v = n1(m); return `${v} drink${v === '1' ? '' : 's'}` };
const didWhat = e => { const a = activityOf(e); if (a.id === 'other') return e.note || a.name; return `${amountOf(a, e.amount ?? e.metres / a.rate)} ${a.did}` };
const move = (a, amount) => log('run', { activity: a.id, amount, metres: earns(a, amount) });
function log(kind, x) {
  const before = new Set(S.me.badges.filter(b => b.won).map(b => b.id)), entry = { id: crypto.randomUUID(), kind, type: null, metres: null, day: logDay(), at: Date.now(), ...x };
  put({ op: 'add', entry: { ...entry, member: server.me } }); navigator.vibrate?.(12);
  const b = S.me.balance, stand = b < 0 ? `${n1(-b)} km to go` : b > 0 ? `${n1(b)} km in the bank` : 'All square';
  toast(`${kind === 'drink' ? x.note || TYPES.find(t => t.id === x.type).name : didWhat(x) + (x.activity === 'run' ? '' : `, worth ${inDrinks(x.metres)},`)} added${entry.day === today() ? '' : ' to ' + dayName(entry.day)}. ${stand}`, 'Undo', () => undo(entry.id));
  const won = S.me.badges.filter(b => b.won && !before.has(b.id)); if (won.length) celebrate(won); else if (fromDay) openDay(entry.day, 'Added');
}
function undo(id) { put({ op: 'del', id }); toast('Removed') }
function putBack(e) { const { member, ...x } = e; put({ op: 'add', entry: { ...x, id: crypto.randomUUID(), member: server.me } }) }
function remove(id) { const e = S.all.find(x => x.id === id); if (!e) return; put({ op: 'del', id }); const msg = `${nameOf(e)} removed`; if (sheet === 'day') openDay(e.day, msg, e); else toast(msg, 'Undo', () => { putBack(e); toast('Put back') }) }
let tt; function toast(msg, label, fn) { clearTimeout(tt); toastEl.innerHTML = `<span>${esc(msg)}</span>${label ? `<button>${label}</button>` : ''}`; toastEl.classList.add('on'); const b = toastEl.querySelector('button'); if (b) b.onclick = () => { toastEl.classList.remove('on'); fn() }; tt = setTimeout(() => toastEl.classList.remove('on'), 5000) }

/* ---------- Sunday round-up ---------- */
const canPush = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; let pushed = null;
const subNow = async () => canPush ? (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription() : null;
const checkPush = () => subNow().then(s => { const was = pushed; pushed = !!s && Notification.permission === 'granted'; if (was !== pushed) draw() }).catch(() => {});
async function pushOn() {
  try {
    if (await Notification.requestPermission() !== 'granted') { toast('Chrome is blocking notifications for this site. Open it in Chrome, tap the icon by the address, then Permissions.'); return }
    const reg = await navigator.serviceWorker.ready, { key } = await api('pushkey', {}), raw = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    let sub = await reg.pushManager.getSubscription(); if (sub && String(new Uint8Array(sub.options.applicationServerKey || [])) !== String(raw)) { await sub.unsubscribe(); sub = null }
    sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: raw });
    await api('pushon', { sub: sub.toJSON() }); pushed = true; toast('Sunday round-up is on')
  } catch (e) { toast(e.status ? e.message : 'Couldn\'t turn it on. Check your signal and try again.') }
  if (dlg.open) dlg.close(); draw();
}
async function pushOff(quiet) { try { const s = await subNow(); if (s) { await api('pushoff', { endpoint: s.endpoint }); await s.unsubscribe() } pushed = false; if (!quiet) toast('Sunday round-up is off') } catch (e) { if (!quiet) toast('Couldn\'t turn it off. Check your signal and try again.') } if (!quiet) { if (dlg.open) dlg.close(); draw() } }

/* ---------- screens ---------- */
const TABS = [['today', 'Today', '<path d="M12 5v14M5 12h14"/>'], ['table', 'Table', '<path d="M4 20v-7M12 20V5M20 20V10"/>'], ['stats', 'Stats', '<path d="M3 17l6-6 4 4 8-9"/>'], ['badges', 'Badges', '<circle cx="12" cy="9" r="6"/><path d="M8 14l-2 8 6-3 6 3-2-8"/>']];
let drawn = '';
function draw() {
  if (!server) { view.innerHTML = `<div class="boot">${mascot('happy')}${logo}</div>`; nav.hidden = true; return }
  if (!S) { nav.hidden = true; if (drawn !== 'join') { drawn = 'join'; joinScreen() } return }
  const keep = drawn === tab, y = scrollY, sx = view.querySelector('.scroll')?.scrollLeft, f = keep && view.contains(document.activeElement) ? document.activeElement.dataset.k : null; drawn = tab;
  view.innerHTML = { today: todayScreen, table: tableScreen, stats: statsScreen, badges: badgeScreen }[tab]();
  nav.hidden = false; nav.innerHTML = TABS.map(([id, name, d]) => `<button data-tab="${id}"${id === tab ? ' aria-current="page"' : ''}>${icon(d)}${name}</button>`).join('');
  if (keep) { scrollTo(0, y); const s = view.querySelector('.scroll'); if (s && sx) s.scrollLeft = sx; if (f) view.querySelector(`[data-k="${CSS.escape(f)}"]`)?.focus({ preventScroll: true }) } else scrollTo(0, 0);
}
const lastDay = () => { const t = today(); return t > YEAR_END ? YEAR_END : t }, firstDay = () => isWarm(today()) ? WARM_START : YEAR_START;
const myDay = d => S.all.filter(e => e.member === server.me && e.day === d).sort((a, c) => c.at - a.at);
const nameOf = e => e.kind === 'drink' ? e.note || TYPES.find(x => x.id === e.type)?.name : didWhat(e);
const dayName = (d, long) => d === today() ? 'Today' : d === addDays(today(), -1) ? 'Yesterday' : say(d, long ? { weekday: 'long', day: 'numeric', month: 'long' } : { weekday: 'short', day: 'numeric', month: 'short' });
const PENCIL = icon('<path d="M4 20l1-4L16 5l3 3L8 19z"/>', 18);
const entryList = L => `<ul class="log">${L.map(e => { const name = esc(nameOf(e)); return `<li><button class="ed" data-edit="${e.id}" aria-label="Change ${name}">${e.kind === 'drink' ? glass(e.type, 30) : icon(ACT_ICON[activityOf(e).id], 30)}<span>${name}</span>${e.kind === 'run' && activityOf(e).id !== 'run' ? `<b class="bib plus">= ${inDrinks(e.metres)}</b>` : ''}${PENCIL}</button><button class="x" data-del="${e.id}" aria-label="Remove ${name}">${CROSS}</button></li>` }).join('')}</ul>`;
const picked = () => ACTIVITIES.find(a => a.id === store.get('activity', 'run')) || ACTIVITIES[0]; // each phone remembers its favourite
function todayScreen() {
  const s = S.me, t = today(), b = s.balance, big = n1(Math.abs(b)), mine = myDay(lastDay());
  const pace = s.warm ? `Warm-up. The count starts from zero on ${say(YEAR_START, { weekday: 'long', day: 'numeric', month: 'long' })}.` : s.over ? 'That\'s 2027 done.' : s.projected == null ? 'Your year-end forecast starts after 7 days.' : `On pace to finish ${Math.abs(s.projected) < 500 ? 'all square' : n1(Math.round(Math.abs(s.projected) / 1000) * 1000) + ' km ' + (s.projected > 0 ? 'ahead' : 'behind')}`;
  const need = s.projected < -500 && s.needWeek ? `<p class="soft">Earn about ${n1(s.needWeek)} km a week from here to finish the year square at your current pace of drinks.</p>` : '';
  return `<div class="top red hero">${LANES}<div class="row">${logo}<button class="me" data-act="settings" aria-label="${esc(s.member.name)}, settings and invites">${esc(s.member.name)}</button></div>
${mascot(b < 0 ? 'tired' : 'happy', 'runner')}<p class="date">${say(t, { weekday: 'long', day: 'numeric', month: 'long' })}</p><div class="big"><b class="bib${big.length > 3 ? ' long' : ''}">${big}</b><span class="bib">km</span></div><h1>${b > 0 ? 'in the bank' : b < 0 ? 'to go' : 'All square'}</h1>
<div class="tot"><span>${pl(s.drinks, 'drink')}</span><span>${n1(s.metres)} km earned</span></div><p class="pace">${pace}</p>
<div class="flame"><div class="bib">${s.square.now}</div>${s.square.now === 1 ? 'day' : 'days'} square</div></div>
<div class="sec"><div class="adds"><button data-act="adddrink">${glass('beer', 40)}Add a drink</button><button data-act="addact">${icon(ACT_ICON.run, 40)}Add activity</button></div>${need}</div>
<div class="sec"><div class="row"><h2>Today so far</h2><button class="alt past" data-act="days">${icon('<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>', 20)}Past days</button></div>${mine.length ? entryList(mine) : '<p class="soft">Nothing yet.</p>'}</div>
${canPush && pushed === false && !store.get('nopush', false) && !s.over ? `<div class="sec"><div class="ask"><p><b>Want a Sunday round-up?</b><br>One notification a week: your balance, your damage and who's winning.</p><div class="row"><button class="go" data-act="pushon">Turn it on</button><button class="alt" data-act="nopush">No thanks</button></div></div></div>` : ''}`;
}
// The two pop-up sheets behind the big buttons. Tapping something adds it and closes the sheet.
let sheet = null;
function daySeg() { const t = today(), d = logDay(), y = addDays(t, -1); return `<div class="seg" role="group" aria-label="Which day"><button data-k="d0" data-day="${t}" aria-pressed="${d === t}">Today</button><button data-k="d1" data-day="${y}" aria-pressed="${d === y}">Yesterday</button><label class="${d !== t && d !== y ? 'on' : ''}">${d !== t && d !== y ? say(d, { weekday: 'short', day: 'numeric', month: 'short' }) : 'Other day'}<input id="date" type="date" aria-label="Other day" min="${isWarm(t) ? '2026-12-01' : YEAR_START}" max="${t > YEAR_END ? YEAR_END : t}" value="${d}"></label></div>` }
function openSheet(kind) {
  const act = picked(), d = logDay(), count = {}; S.all.forEach(e => { if (e.member === server.me && e.day === d && e.kind === 'drink') count[e.type] = (count[e.type] || 0) + 1 });
  show(`<div><div class="row"><h2 id="dlgT">${kind === 'drink' ? 'What are you having?' : 'What did you do?'}</h2><button class="x" data-act="close" aria-label="Close">${CROSS}</button></div>${daySeg()}${kind === 'drink' ? `<div class="g3">${TYPES.map(x => x.id === 'daft' ? `<button class="drink wide" data-k="daft" data-act="daft" aria-label="Add a nonsense drink${count.daft ? `, ${count.daft} so far` : ''}">${glass('daft')}<span><b>Nonsense</b>Heisse Oma, cherry liqueur and friends</span>${count.daft ? `<i>${count.daft}</i>` : ''}</button>` : `<button class="drink" data-k="${x.id}" data-drink="${x.id}" aria-label="Add ${x.name.toLowerCase()}${count[x.id] ? `, ${count[x.id]} so far` : ''}">${glass(x.id)}<span>${x.name}</span>${count[x.id] ? `<i>${count[x.id]}</i>` : ''}</button>`).join('')}</div>` : `<div class="acts" role="group" aria-label="Activity">${ACTIVITIES.filter(a => !a.sport).map(a => `<button data-k="a${a.id}" data-pick="${a.id}" aria-pressed="${a === act}">${icon(ACT_ICON[a.id], 30)}${a.name}</button>`).join('')}<button data-k="asport" data-act="sports" aria-pressed="${!!act.sport}">${act.sport ? icon(ACT_ICON[act.id], 30) + act.name : icon('<circle cx="5" cy="12" r="1.500" fill="currentColor"/><circle cx="12" cy="12" r="1.500" fill="currentColor"/><circle cx="19" cy="12" r="1.500" fill="currentColor"/>', 30) + 'Other'}</button></div>
<div class="g4">${act.quick.map((v, i) => `<button class="runb" data-k="r${i}" data-move="${v}">${amountOf(act, v)}${act.id === 'run' ? '' : `<small>${inDrinks(earns(act, v))}</small>`}</button>`).join('')}<button class="runb cus" data-k="rx" data-act="run">Custom</button></div><div class="row"><p class="small soft">${act.rule}</p>${act.sport ? '<button class="alt all" data-act="sports">Change</button>' : ''}</div>`}</div>`); sheet = kind; dlg.classList.add('sheet');
}
function openSports() {
  const last = store.get('sport', null); // their usual one comes first
  show(`<div><div class="row"><h2 id="dlgT">What was it?</h2><button class="x" data-act="backact" aria-label="Back">${CROSS}</button></div><div class="sports">${[...SPORTS].sort((a, b) => (b.id === last) - (a.id === last)).map(a => a.id === 'other' ? `<button class="wide" data-act="other">${icon(ACT_ICON.other, 28)}<span><b>Something else</b>Say what it was and decide what it's worth</span></button>` : `<button data-pick="${a.id}" aria-pressed="${a === picked()}">${icon(ACT_ICON[a.id], 28)}<span><b>${a.name}</b>${a.id === 'football' ? '90 min = 4 drinks' : `1 hour = ${inDrinks(earns(a, 60))}`}</span></button>`).join('')}</div></div>`);
  sheet = 'sports'; dlg.classList.add('sheet'); dlg.scrollTop = 0;
}
// The honesty box
function otherDlg() {
  show(`<form id="of"><h2 id="dlgT">Something else</h2><p class="small soft">This runs on honesty, and everyone can read your excuse in Stats.</p><label class="f">What was it?<input id="ow" maxlength="60" autocomplete="off" placeholder="Carried all the shopping in one go" required></label>
<div class="f"><label for="on">How many drinks is that worth?</label><div class="step"><button type="button" class="alt" data-s="-0.5" aria-label="Half a drink less">−</button><input id="on" inputmode="decimal" autocomplete="off" value="0.5" required><button type="button" class="alt" data-s="0.5" aria-label="Half a drink more">+</button></div></div><p class="err" role="alert"></p><button class="go">Claim it</button><button type="button" class="alt" data-act="close">Cancel</button></form>`);
  const a = SPORTS.find(x => x.id === 'other'), read = () => { const v = $('#on').value.trim().replace(',', '.'); return /^\d*\.?\d+$/.test(v) ? Math.round(+v * 10) / 10 : NaN };
  dlg.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { $('#on').value = Math.min(a.max, Math.max(.5, (read() || 0) + +b.dataset.s)) }); $('#ow').focus();
  $('#of').onsubmit = e => { e.preventDefault(); const note = $('#ow').value.replace(/\s+/g, ' ').trim(), v = read(), err = dlg.querySelector('.err'); if (!note) { err.textContent = 'Say what it was.'; return } if (!(v >= a.min && v <= a.max)) { err.textContent = `Pick a number up to ${a.max}. Nice try.`; return } dlg.close(); log('run', { activity: 'other', amount: v, metres: earns(a, v), note }) };
}
// Past days: a list of days, and a sheet for each one to change, remove or add things.
let fromDay = null, showing = 14;
function openDays() {
  const rows = []; for (let d = addDays(lastDay(), today() > YEAR_END ? 0 : -1); d >= firstDay() && rows.length < showing; d = addDays(d, -1)) rows.push(d);
  const more = rows.length && rows.at(-1) > firstDay();
  show(`<div><div class="row"><h2 id="dlgT">Past days</h2><button class="x" data-act="shut" aria-label="Close">${CROSS}</button></div><p class="small soft">Pick a day to change it or add something you forgot.</p>
<div class="dayl">${rows.map(d => { const L = myDay(d), n = L.filter(e => e.kind === 'drink').length, m = L.reduce((a, e) => a + (e.metres || 0), 0); return `<button data-open="${d}"><b>${dayName(d)}</b><span>${L.length ? [n && pl(n, 'drink'), m && n1(m) + ' km earned'].filter(Boolean).join(', ') : 'Nothing logged'}</span>${icon('<path d="M9 5l7 7-7 7"/>', 18)}</button>` }).join('') || '<p class="soft">No past days yet.</p>'}</div>${more ? '<button class="alt" data-act="moredays">Show earlier days</button>' : ''}</div>`);
  sheet = 'days'; dlg.classList.add('sheet');
}
function openDay(d, msg, gone) {
  day = d === today() ? null : d; fromDay = d; const L = myDay(d), n = L.filter(e => e.kind === 'drink').length, m = L.reduce((a, e) => a + (e.metres || 0), 0), go = (to, label, path) => `<button class="x" ${to >= firstDay() && to <= lastDay() ? `data-open="${to}"` : 'disabled'} aria-label="${label}">${icon(path, 22)}</button>`;
  show(`<div><div class="row">${go(addDays(d, -1), 'Day before', '<path d="M15 5l-7 7 7 7"/>')}<h2 id="dlgT" class="mid">${dayName(d, true)}</h2>${go(addDays(d, 1), 'Day after', '<path d="M9 5l7 7-7 7"/>')}</div>
<p class="mid soft">${L.length ? `${pl(n, 'drink')}, ${n1(m)} km earned` : 'Nothing logged'}</p>${msg ? `<div class="note" role="status"><span>${esc(msg)}</span>${gone ? '<button data-act="putback">Undo</button>' : ''}</div>` : ''}${L.length ? entryList(L) : ''}
<div class="g2"><button class="go" data-act="daydrink">Add a drink</button><button class="go dark" data-act="dayact">Add activity</button></div><div class="g2"><button class="alt" data-act="days">All days</button><button class="alt" data-act="shut">Done</button></div></div>`);
  sheet = 'day'; dlg.classList.add('sheet'); removed = gone || null;
}
let removed = null;
// A change is saved as a new entry replacing the old one, so it works without a signal like everything else.
function swap(old, x) { const { member, ...e } = old; queue.push({ op: 'add', entry: { ...e, ...x, id: crypto.randomUUID(), at: Date.now(), member: server.me } }, { op: 'del', id: old.id }); store.set('queue', queue); merge(); draw(); sync() }
function editDlg(id) {
  const o = S.all.find(e => e.id === id && e.member === server.me); if (!o) return; const back = fromDay, a = o.kind === 'run' ? activityOf(o) : null; let type = o.type;
  show(`<form id="ef"><h2 id="dlgT">Change ${a ? a.sport ? 'this ' + (a.id === 'other' ? 'activity' : a.name.toLowerCase()) : 'this ' + (a.id === 'cycle' ? 'ride' : a.did) : 'this drink'}</h2>${a ? `${a.id === 'other' ? `<label class="f">What was it?<input id="ow" maxlength="60" autocomplete="off" value="${esc(o.note || '')}" required></label>` : ''}<label class="f">${{ km: 'Kilometres', m: 'Metres', min: 'Minutes', drinks: 'Drinks it\'s worth' }[a.unit]}<input id="ea" inputmode="decimal" autocomplete="off" value="${+(o.amount ?? o.metres / a.rate).toFixed(2)}" required></label>` : `<div class="kinds" role="group" aria-label="Kind of drink">${TYPES.map(t => `<button type="button" data-t="${t.id}">${glass(t.id, 30)}${t.name}</button>`).join('')}</div><label class="f" id="en">What was it?<input id="ew" maxlength="24" autocomplete="off" value="${esc(o.note || '')}"></label>`}
<label class="f">Day<input id="ed" type="date" min="${firstDay()}" max="${lastDay()}" value="${o.day}" required></label><p class="err" role="alert"></p><button class="go">Save</button><button type="button" class="alt" data-act="close">Cancel</button></form>`);
  const pick = () => { dlg.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === type)); if (!a) $('#en').hidden = type !== 'daft' }; pick(); dlg.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { type = b.dataset.t; pick() });
  $('#ef').onsubmit = ev => {
    ev.preventDefault(); const err = dlg.querySelector('.err'), to = $('#ed').value; if (!(to >= firstDay() && to <= lastDay())) { err.textContent = `Pick a day from ${say(firstDay(), { day: 'numeric', month: 'long' })} to today.`; return }
    const x = { day: to }; if (a) { const t = $('#ea').value.trim().replace(/,(?=\d{3}\b)/g, '').replace(',', '.'), v = /^\d+(\.\d+)?$/.test(t) ? +t : NaN; if (!(v >= a.min && v <= a.max)) { err.textContent = `Enter a number from ${a.min} to ${a.max.toLocaleString('en-GB')}.`; return } Object.assign(x, { activity: a.id, amount: v, metres: earns(a, v) }); if (a.id === 'other') { x.note = $('#ow').value.replace(/\s+/g, ' ').trim(); if (!x.note) { err.textContent = 'Say what it was.'; return } } }
    else Object.assign(x, { type, note: type === 'daft' ? $('#ew').value.replace(/\s+/g, ' ').trim() || null : null });
    swap(o, x); if (back) openDay(to, to === o.day ? 'Changed' : `Moved to ${dayName(to)}`); else { dlg.close(); toast(to === o.day ? 'Changed' : `Moved to ${dayName(to)}`) }
  };
}
const LINE = ['#C4402C', '#2747C7', '#B87400', '#16806F', '#8A2FA0', '#161D3F', '#D0457A', '#4F577C'];
function tableScreen() {
  const M = { balance: [p => p.balance, p => `${signed(p.balance)}<small> km</small>`], distance: [p => p.metres, p => `${n1(p.metres)}<small> km</small>`], streak: [p => p.square.now, p => `${p.square.now}<small> ${p.square.now === 1 ? 'day' : 'days'}</small>`] }[mode];
  const P = [...S.people].sort((a, b) => M[0](b) - M[0](a) || b.metres - a.metres || (a.member.name < b.member.name ? -1 : 1)), gap = P.length > 1 ? M[0](P[0]) - M[0](P[1]) : 0;
  const title = P.length < 2 ? 'Just you so far' : gap < (mode === 'streak' ? 1 : 50) ? 'Level at the top' : `${esc(P[0].member.name)} leads by ${mode === 'streak' ? pl(gap, 'day') : n1(gap) + ' km'}`;
  let last = null, pos = 0;
  return `<div class="top red"><h1>${title}</h1><div class="seg" role="group" aria-label="Rank by">${['balance', 'distance', 'streak'].map(m => `<button data-k="${m}" data-mode="${m}" aria-pressed="${m === mode}">${m === 'distance' ? 'Earned' : m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div></div>
<ol class="lanes">${P.map((p, i) => { const v = M[0](p); if (v !== last) pos = i + 1; last = v; return `<li><button data-k="p${p.member.id}" data-person="${p.member.id}"><span class="bib pos">${pos}</span><span class="nm"><b>${esc(p.member.name)}${pos === 1 && P.length > 1 && v > 0 ? CROWN : ''}</b><span class="small">${n1(p.metres)} km earned, ${pl(p.drinks, 'drink')}</span></span><span class="bib">${M[1](p)}</span></button></li>` }).join('')}</ol>
${P.length < 2 ? `<div class="sec solo">${mascot('happy')}<p>Send the invite link to your friends and they'll show up here.</p><button class="go" data-act="invite">Invite friends</button></div>` : ''}
<div class="sec">${race()}</div>`;
}
function race() {
  const P = S.people, over = P[0].over;
  if (P[0].warm) return `<h2>The race to 31 December</h2><p>Forecasts begin a week into 2027. Anything logged before ${say(YEAR_START, { day: 'numeric', month: 'long' })} is a warm-up and won't count.</p>`;
  const n0 = Date.parse(YEAR_START) / 864e5, W = 350, H = 240, R = 252, x = d => d / 364 * R, vals = P.flatMap(p => [...p.bal, p.projected ?? 0]), hi = Math.max(5000, ...vals), lo = Math.min(-5000, ...vals), y = v => 12 + (hi - v) / (hi - lo) * (H - 42);
  const ends = P.map((p, i) => ({ p, c: LINE[i % LINE.length], v: p.projected, y: p.projected == null ? 0 : y(p.projected) })).filter(e => e.v != null).sort((a, b) => a.y - b.y);
  ends.forEach((e, i) => { if (i) e.y = Math.max(e.y, ends[i - 1].y + 17) }); const spill = ends.length ? Math.max(0, ends.at(-1).y - (H - 30)) : 0; ends.forEach(e => e.y -= spill); for (let i = ends.length - 2; i >= 0; i--) ends[i].y = Math.min(ends[i].y, ends[i + 1].y - 17);
  const short = s => s.length > 8 ? s.slice(0, 7) + '…' : s, now = x(P[0].begin ? Date.parse(over ? YEAR_END : today()) / 864e5 - n0 : 0);
  return `<h2>${over ? 'How 2027 finished' : 'Where you\'ll be on 31 December'}</h2><svg role="img" aria-label="${ends.length ? 'Balance through the year. ' + ends.map(e => `${esc(e.p.member.name)} ${over ? 'finished' : 'heading for'} ${signed(e.v)} km`).join(', ') : 'Balance so far this year'}" viewBox="0 0 ${W} ${H}" width="100%" font-family="Barlow,sans-serif" font-weight="600" font-size="14">
<path d="M0 ${y(0)}H${R}" stroke="#161D3F" stroke-width="1.5"/>${over ? '' : `<path d="M${now} 8V${H - 26}" stroke="#D5DAEA" stroke-width="2"/>`}
${P.map((p, i) => { const s0 = Date.parse(p.begin) / 864e5 - n0, pts = p.bal.map((b, j) => `${x(s0 + j).toFixed(1)} ${y(b).toFixed(1)}`), c = LINE[i % LINE.length]; return `<path d="M${x(s0)} ${y(0)}L${pts.join('L')}" fill="none" stroke="${c}" stroke-width="3" stroke-linejoin="round"/>${p.projected != null && !over ? `<path d="M${pts.at(-1)}L${R} ${y(p.projected)}" stroke="${c}" stroke-width="3" stroke-linecap="round" stroke-dasharray="1 7"/>` : ''}` }).join('')}
${ends.map(e => `<text x="${R + 7}" y="${e.y + 5}" fill="${e.c}" font-weight="700">${esc(short(e.p.member.name))} ${signed(Math.round(e.v / 1000) * 1000)}</text>`).join('')}<g fill="#161D3F"><text x="0" y="${H - 4}">1 Jan</text>${!over && now > 60 && now < 175 ? `<text x="${now}" y="${H - 4}" text-anchor="middle">Today</text>` : ''}<text x="${R}" y="${H - 4}" text-anchor="end">31 Dec</text></g></svg>
<p class="small soft">${over ? 'Kilometres earned less drinks.' : ends.length ? 'Kilometres earned less drinks. Dotted lines carry on at each person\'s pace so far.' : 'Forecasts start after 7 days.'}</p>`;
}
const DAFT = ['Heisse Oma', 'Cherry liqueur', 'Eggnog', 'Limoncello', 'Irish cream', 'Sloe gin', 'Mulled wine', 'Sambuca'];
const NOUN = { daft: 'nonsense', beer: 'beer', wine: 'wine', spirit: 'spirits', fizz: 'fizz', cocktail: 'cocktail', cider: 'cider' };
function statsScreen() {
  const all = who === 'all', P = all ? S.people : [S.people.find(p => p.member.id === who) || S.me], mine = !all && P[0] === S.me, sum = f => P.reduce((a, p) => a + f(p), 0);
  const types = TYPES.map(t => ({ ...t, n: sum(p => p.types[t.id] || 0) })).sort((a, b) => b.n - a.n), drinks = sum(p => p.drinks), top = types[0], wk = P[0].week.map((_, i) => sum(p => p.week[i])), mo = P[0].months.map((_, i) => sum(p => p.months[i])), hiW = Math.max(...wk), hiM = Math.max(...mo), hiD = wk.indexOf(hiW);
  const shelf = {}; for (const p of P) for (const [k, n] of Object.entries(p.nonsense)) shelf[k] = (shelf[k] || 0) + n; const nons = Object.entries(shelf).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const ids = new Set(P.map(p => p.member.id)), excuses = S.all.filter(x => x.activity === 'other' && ids.has(x.member) && x.day >= (P[0].warm ? WARM_START : YEAR_START)).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at).slice(0, 12);
  const moves = ACTIVITIES.map((a, i) => ({ ...a, c: ['#C4402C', '#16806F', '#B87400', '#2747C7'][i] || '#161D3F', metres: sum(p => p.acts[a.id]?.metres || 0), amount: sum(p => p.acts[a.id]?.amount || 0) })).filter(m => m.metres).sort((a, b) => b.metres - a.metres);
  const runs = sum(p => p.runs), metres = sum(p => p.metres), D = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], full = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], names = 'JFMAMJJASOND', name = esc(P[0].member.name);
  const title = !drinks ? 'No drinks logged yet' : top.n / drinks >= .4 && top.n > types[1].n ? (all ? `A ${NOUN[top.id]} crowd` : `Mostly a ${NOUN[top.id]} drinker`) : 'A bit of everything', tie = wk.filter(v => v === hiW).length > 1;
  const uw = all ? sum(p => p.unitsWeek) / P.length : P[0].days >= 7 ? P[0].unitsWeek : null, bars = (L, V, hi) => `<div class="cols">${V.map((v, i) => `<div class="${v && v === hi ? 'hi' : ''}">${v || ''}<div style="height:${hi ? v / hi * 96 : 0}px"></div>${L[i]}</div>`).join('')}</div>`;
  const btn = (id, label, on) => `<button data-k="w${id}" data-who="${id}" aria-pressed="${on}">${label}</button>`;
  return `<div class="top night"><div class="scroll" role="group" aria-label="Whose stats">${btn(server.me, 'Me', mine)}${S.people.filter(p => p !== S.me).map(p => btn(p.member.id, esc(p.member.name), P[0] === p && !all)).join('')}${S.people.length > 1 ? btn('all', 'Everyone', all) : ''}</div><h1>${title}</h1>
<div class="g3 nums"><div><b class="bib">${drinks.toLocaleString('en-GB')}</b>${drinks === 1 ? 'drink' : 'drinks'}</div><div><b class="bib">${all ? n1(metres) : P[0].dryDays}</b>${all ? 'km earned' : 'dry days so far'}</div><div><b class="bib">${uw == null ? '–' : Math.round(uw)}</b>units a week${all ? ' each' : ''}, about</div></div></div>
${drinks ? `<div class="sec"><h2>What ${mine ? 'you drink' : all ? 'everyone drinks' : name + ' drinks'}</h2>${types.filter(t => t.n).map(t => `<div class="bar">${glass(t.id, 30)}<span>${t.name}</span><span><span style="width:${t.n / top.n * 100}%;background:${GLASS[t.id][0]}"></span></span><span class="bib">${t.n}</span></div>`).join('')}</div>
${nons.length ? `<div class="sec"><h2>The nonsense shelf</h2><ul class="log">${nons.map(([k, n]) => `<li>${glass('daft', 30)}<span>${esc(k)}</span><b class="bib">${n}</b></li>`).join('')}</ul></div>` : ''}
<div class="sec"><h2>${tie ? 'Drinks by day' : `${full[hiD]} is the big day`}</h2>${bars(D, wk, hiW)}</div>${P[0].warm ? '' : `<div class="sec"><h2>Drinks by month</h2>${bars([...names], mo, hiM)}</div>`}` : `<div class="sec"><p>${mine ? 'Tap a glass on the Today screen and your stats build up here.' : 'Stats build up here once drinks are logged.'}</p></div>`}
<div class="sec"><h2>Getting moving</h2><div class="g3 nums"><div><b class="bib">${runs}</b>${runs === 1 ? 'session' : 'sessions'}</div><div><b class="bib">${runs ? n1(metres / runs) : '–'}</b>km earned a time</div><div><b class="bib">${runs ? n1(Math.max(...P.map(p => p.longest))) : '–'}</b>km earned, best</div></div>${moves.map(m => `<div class="bar">${icon(ACT_ICON[m.id], 26)}<span>${m.name}</span><span><span style="width:${m.metres / moves[0].metres * 100}%;background:${m.c}"></span></span><span class="bib">${n1(m.metres)}</span></div>`).join('')}${moves.length ? `<p class="small soft">Kilometres earned. In all: ${moves.map(m => m.id === 'other' ? `${inDrinks(m.metres)}' worth of excuses` : `${amountOf(m, m.amount)} ${m.did}`).join(', ')}.</p>` : ''}</div>${excuses.length ? `<div class="sec"><h2>Creative accounting</h2><ul class="log">${excuses.map(x => `<li>${icon(ACT_ICON.other, 26)}<span>${esc(x.note || 'Something else')}<small>${all ? esc(S.people.find(p => p.member.id === x.member)?.member.name) + ', ' : ''}${dayName(x.day)}</small></span><b class="bib plus">= ${inDrinks(x.metres)}</b></li>`).join('')}</ul></div>` : ''}
<div class="sec"><p class="small soft">Units are an estimate: a pint of 4% beer or 4.5% cider, a 175ml glass of 13% wine, a single 25ml spirit, 125ml of fizz, a two-shot cocktail, or a small measure of nonsense. The NHS advises no more than 14 units a week, spread over several days.</p></div>`;
}
function badgeScreen() {
  const s = S.me, won = s.badges.filter(b => b.won), rest = s.badges.filter(b => !b.won).sort((a, b) => b.have / b.need - a.have / a.need), c = (n, w, best) => `<div><b class="bib">${n}</b>${w}<small>Best ${best}</small></div>`;
  return `<div class="top sun"><h1>${won.length ? pl(won.length, 'badge') + ' won' : 'Badges to win'}</h1>${mascot('happy', 'peek')}<div class="g3 nums">${c(s.square.now, 'days square', s.square.best)}${c(s.weeks.now, 'active weeks', s.weeks.best)}${c(s.dry.now, 'dry days', s.dry.best)}</div></div>
<div class="sec"><p class="small soft">You're square on a day if you're level or better by the end of the next one, so tonight's round can wait until tomorrow.${s.warm ? ' Badges won in the warm-up reset on 1 January.' : ''}</p></div>
${['', 'party'].map(g => `${g ? '<div class="sec party"><h2>Big nights, bad mornings</h2><p class="small">Questionable honours for a drink or two and for working it off. Any pace counts. If you feel properly rough, give it a day.</p></div>' : ''}<div class="badges">${[...won, ...rest].filter(b => (b.tint === 'party') === !!g).map(b => `<div class="badge">${medal(b)}<b>${b.name}</b><span>${b.won || !b.show ? b.what : `${b.show(b.have).replace(/ \D+$/, '')} of ${b.show(b.need)}`}</span>${!b.won && b.show ? `<progress max="${b.need}" value="${b.have}" aria-label="${b.name} progress"></progress>` : ''}</div>`).join('')}</div>`).join('')}`;
}

/* ---------- join ---------- */
function joinScreen(back) {
  const code = store.get('invite', null), fresh = server.started === false, pad = h => `<div class="join">${scene}${h}</div>`;
  if (server.offline) { view.innerHTML = pad('<div class="pad"><h1>${logo}</h1><p>Can\'t reach the internet. Check your signal and try again.</p><button class="go" data-act="retry">Try again</button></div>'); return }
  if (!fresh && !code) { view.innerHTML = pad('<div class="pad"><h1>${logo}</h1><p>Open the invite link your friends sent you, or paste it here.</p><form id="paste"><label class="f">Invite link<input id="link" autocomplete="off" required></label><p class="err" role="alert"></p><button class="go">Carry on</button></form></div>'); $('#paste').style.padding = 0;
    $('#paste').onsubmit = e => { e.preventDefault(); const c = $('#link').value.match(/([0-9a-f]{20})\s*$/)?.[1]; if (!c) { view.querySelector('.err').textContent = 'That doesn\'t look like an invite link.'; return } store.set('invite', c); joinScreen() }; return }
  const enter = async (path, body, b, err) => { b.disabled = true; err.textContent = '';
    try { await api(path, { code, ...body }); queue = []; store.set('queue', null); tab = 'today'; server = await api('state'); store.set('state', server); store.set('invite', server.code); document.activeElement?.blur(); merge(); draw(); if (fresh) inviteDlg() }
    catch (x) { err.textContent = x.status ? x.message : 'Can\'t reach the internet. Try again.'; if (x.status === 403) store.set('invite', null); b.disabled = false } };
  if (back) { view.innerHTML = pad(`<div class="pad"><h1>Which one's you?</h1><p class="err" role="alert"></p>${back.map(m => `<button class="go" data-m="${esc(m.id)}">${esc(m.name)}</button>`).join('')}<button class="alt" id="swap">I'm new here</button></div>`);
    $('#swap').onclick = () => joinScreen(); view.querySelectorAll('[data-m]').forEach(b => b.onclick = () => enter('signin', { member: b.dataset.m }, b, view.querySelector('.err'))); return }
  view.innerHTML = pad(`<form id="join"><h1>${logo}</h1><p>Every drink costs you a kilometre. Finish 2027 all square, or better.</p><label class="f">Your name<input id="name" maxlength="20" autocomplete="nickname" required></label><p class="err" role="alert"></p><button class="go">${fresh ? 'Start the group' : 'Join the group'}</button>${fresh ? '' : '<button type="button" class="alt" id="swap">I\'ve joined before</button>'}</form>`);
  const err = view.querySelector('.err');
  $('#swap')?.addEventListener('click', async () => { try { joinScreen((await api('names', { code })).members) } catch (x) { err.textContent = x.status ? x.message : 'Can\'t reach the internet. Try again.' } });
  $('#join').onsubmit = e => { e.preventDefault(); enter(fresh ? 'start' : 'join', { name: $('#name').value }, view.querySelector('.go'), err) };
}

/* ---------- dialogs ---------- */
function show(html) { sheet = null; dlg.classList.remove('sheet'); dlg.innerHTML = html; if (!dlg.open) dlg.showModal() }
const close = '<button class="alt" data-act="close">Close</button>';
const OOPS = ['owe5', 'owe15', 'nojog'];
function celebrate(won) { const oops = OOPS.includes(won[0].id); show(`<div class="win">${oops ? '' : confetti}${medal(won[0])}<h1 id="dlgT">${won[0].name}</h1><p>${won[0].what}.${won.length > 1 ? ` You also ${oops ? 'get' : 'won'} ${won.slice(1).map(b => b.name).join(' and ')}.` : ''}</p><button class="go" data-act="close">${oops ? 'Fair cop' : 'Nice one'}</button></div>`) }
function runDlg() {
  const a = picked(), units = [{ unit: a.unit, per: 1 }, ...(a.alt ? [a.alt] : [])]; let u = units[store.get('unit-' + a.id, 0)] || units[0];
  show(`<form id="rf"><h2 id="dlgT">${{ run: 'How far did you run?', walk: 'How far did you walk?', cycle: 'How far did you ride?', swim: 'How far did you swim?' }[a.id] || (a.id === 'other' ? 'How long for?' : a.name + ': how long for?')}</h2>${units.length > 1 ? `<div class="seg" role="group" aria-label="Measured in">${units.map((x, i) => `<button type="button" data-u="${i}">${{ km: 'Kilometres', m: 'Metres', steps: 'Steps', lengths: 'Lengths' }[x.unit]}</button>`).join('')}</div>` : ''}<label class="f"><span id="ul"></span><input id="km" inputmode="decimal" autocomplete="off" required></label><p id="worth" class="worth" aria-live="polite"></p><p class="err" role="alert"></p><button class="go">Add it</button><button type="button" class="alt" data-act="close">Cancel</button></form>`);
  const read = () => { const v = $('#km').value.trim().replace(/,(?=\d{3}\b)/g, '').replace(',', '.'); return /^\d+(\.\d+)?$/.test(v) ? Math.round(+v * u.per * 100) / 100 : NaN };
  const tell = () => { const v = read(); $('#worth').textContent = v > 0 ? `Pays off ${inDrinks(earns(a, v))}` : u.note || a.rule };
  const pick = () => { dlg.querySelectorAll('[data-u]').forEach((b, i) => b.setAttribute('aria-pressed', units[i] === u)); $('#ul').textContent = { km: 'Kilometres', m: 'Metres', min: 'Minutes', steps: 'Steps', lengths: 'Lengths' }[u.unit]; $('#km').placeholder = { km: '7.4', m: '800', min: '45', steps: '6,000', lengths: '30' }[u.unit]; tell() };
  dlg.querySelectorAll('[data-u]').forEach((b, i) => b.onclick = () => { u = units[i]; store.set('unit-' + a.id, i); $('#km').value = ''; pick(); $('#km').focus() }); $('#km').oninput = tell; pick(); $('#km').focus();
  $('#rf').onsubmit = e => { e.preventDefault(); const v = read(); if (!(v >= a.min && v <= a.max)) { const f = x => (Math.ceil(x / u.per * 10) / 10).toLocaleString('en-GB'); dlg.querySelector('.err').textContent = `Enter a number from ${f(a.min)} to ${f(a.max)}.`; return } dlg.close(); move(a, v) };
}
function daftDlg() { show(`<form id="df"><h2 id="dlgT">What on earth was it?</h2><div class="daft">${DAFT.map(n => `<button type="button" class="alt" data-daft="${n}">${n}</button>`).join('')}</div><label class="f">Something stranger<input id="odd" maxlength="24" autocomplete="off" placeholder="That blue one"></label><p class="err" role="alert"></p><button class="go">Add it</button><button type="button" class="alt" data-act="close">Cancel</button></form>`);
  const add = note => { dlg.close(); log('drink', { type: 'daft', note }) }; dlg.querySelectorAll('[data-daft]').forEach(b => b.onclick = () => add(b.dataset.daft));
  $('#df').onsubmit = e => { e.preventDefault(); const v = $('#odd').value.replace(/\s+/g, ' ').trim(); if (!v) { dlg.querySelector('.err').textContent = 'Pick one, or give it a name.'; return } add(DAFT.find(n => n.toLowerCase() === v.toLowerCase()) || v) } }
const link = () => `${location.origin}/#join=${server.code}`;
function inviteDlg() { show(`<div><h2 id="dlgT">Invite friends</h2><p>Send this link to everyone who's in. They type their name, and that's it. Only share it with people you trust, as anyone with the link can get in.</p><label class="f">Invite link<input id="inv" readonly value="${esc(link())}"></label><button class="go" data-act="share">${navigator.share ? 'Send link' : 'Copy link'}</button>${close}</div>`) }
function settings() { const o = server.organiser; show(`<div><h2 id="dlgT">${esc(S.me.member.name)}</h2><button class="go" data-act="invite">Invite friends</button>${canPush ? `<button class="alt" data-act="${pushed ? 'pushoff' : 'pushon'}">Turn Sunday round-up ${pushed ? 'off' : 'on'}</button>` : ''}<button class="alt" data-act="signout">Sign out</button></div>
${o && S.people.length > 1 ? `<div><h2>Friends</h2><div>${S.people.filter(p => p !== S.me).map(p => `<div class="person"><span>${esc(p.member.name)}</span><button class="warn" data-act="remove" data-id="${p.member.id}">Remove</button></div>`).join('')}</div></div>` : ''}
<div><button class="warn" data-act="leave">Delete my account</button><a class="small soft" style="text-align:center" href="/privacy.html">Privacy</a>${close}</div>`) }
function ask(title, text, yes, fn) { show(`<div><h2 id="dlgT">${esc(title)}</h2><p>${esc(text)}</p><p class="err" role="alert"></p><button class="go" id="yes">${yes}</button><button class="alt" data-act="close">Cancel</button></div>`); $('#yes').onclick = async () => { $('#yes').disabled = true; try { await fn() } catch (e) { dlg.querySelector('.err').textContent = e.status ? e.message : 'Can\'t reach the internet. Try again.'; $('#yes').disabled = false } } }
function gone() { queue = []; store.set('queue', null); store.set('state', null); server = null; S = null; drawn = ''; dlg.close(); draw(); sync() }
const ACT = {
  close: () => fromDay ? openDay(fromDay) : dlg.close(), shut: () => dlg.close(), sports: openSports, other: otherDlg, backact: () => openSheet('act'), days: () => { if (!dlg.open) showing = 14; day = fromDay = null; openDays() }, moredays: () => { const y = dlg.scrollTop; showing += 28; openDays(); dlg.scrollTop = y },
  daydrink: () => openSheet('drink'), dayact: () => openSheet('act'), putback: () => { const e = removed; if (e) { putBack(e); openDay(e.day, 'Put back') } }, adddrink: () => { day = null; draw(); openSheet('drink') }, addact: () => { day = null; draw(); openSheet('act') }, pushon: () => pushOn(), pushoff: () => pushOff(), nopush: () => { store.set('nopush', true); draw() }, run: runDlg, daft: daftDlg, settings, invite: inviteDlg, retry: () => { server = null; drawn = ''; draw(); sync() },
  async share() { try { if (navigator.share) await navigator.share({ title: 'Jog4Grog', text: 'A kilometre for every drink in 2027. Join in:', url: link() }); else { await navigator.clipboard.writeText(link()); toast('Link copied'); dlg.close() } } catch (e) { if (e.name !== 'AbortError') $('#inv')?.select() } },
  signout: () => ask('Sign out?', queue.length ? 'Some of your taps haven\'t been sent yet and will be lost. Get a signal first if you can.' : 'To get back in, open the invite link and tap your name.', 'Sign out', async () => { await pushOff(true); await api('signout', {}); gone() }),
  leave: () => ask('Delete your account?', 'This removes you and everything you\'ve logged, for good.', 'Delete everything', async () => { await api('leave', {}); store.set('invite', null); gone() }),
  remove: id => { const p = S.people.find(x => x.member.id === id); ask(`Remove ${p.member.name}?`, 'This deletes everything they\'ve logged, for good.', 'Remove', async () => { await api('remove', { member: id }); dlg.close(); sync() }) }
};
addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.tab) { tab = d.tab; if (tab === 'stats') who = null; draw(); sync() } else if (d.drink) { dlg.close(); log('drink', { type: d.drink }) } else if (d.move) { dlg.close(); move(picked(), +d.move) } else if (d.pick) { store.set('activity', d.pick); if (SPORTS.some(a => a.id === d.pick)) store.set('sport', d.pick); draw(); openSheet('act') } else if (d.del) remove(d.del); else if (d.edit) editDlg(d.edit); else if (d.open) openDay(d.open);
  else if (d.day) { day = d.day === today() ? null : d.day; draw(); if (fromDay) fromDay = logDay(); if (sheet) openSheet(sheet) } else if (d.mode) { mode = d.mode; draw() } else if (d.who) { who = d.who; draw() } else if (d.person) { who = d.person; tab = 'stats'; draw() } else if (d.act) ACT[d.act](d.id);
});
addEventListener('change', e => { if (e.target.id !== 'date') return; const i = e.target, v = i.value; i.blur(); if (v && v >= i.min && v <= i.max) day = v === today() ? null : v; draw(); if (fromDay) fromDay = logDay(); if (sheet) openSheet(sheet) });
dlg.addEventListener('close', () => { if (!dlg.open) { sheet = null; fromDay = null; day = null } }); // it may have been reopened already
 dlg.addEventListener('click', e => { if (e.target === dlg && sheet) dlg.close() });
const wake = () => { if (document.hidden) return; if (today() !== lastToday) { lastToday = today(); day = null; merge(); draw() } sync() };
document.addEventListener('visibilitychange', wake); addEventListener('online', wake); setInterval(wake, 60000);
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').then(checkPush, () => {});
merge(); draw(); sync();
