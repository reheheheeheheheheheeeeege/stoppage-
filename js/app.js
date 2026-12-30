// Pages, moving between them, keeping scores fresh, alerts while open.
import { Feed, net, today, iso } from './feed.js';
import { h, S, save, flip, follows, empty, spin, pill, Comps, go, Kit, last, minute, icon } from './ui.js';
import { minuteOf, GOALS } from './model.js';
import { home } from './home.js';
import { game } from './match.js';
import * as P from './pages.js';
import { trade } from './market.js';
import { dealsOf, whatsNew } from './moves.js';

const defs = { '': home, match: game, comp: P.comp, team: P.club, player: P.person, compare: P.versus, news: P.news, transfers: trade, tv: P.tv, competitions: P.competitions, following: P.following, search: P.find, lineup: P.builder, settings: P.settings, welcome: P.welcome };
const $ = s => document.querySelector(s), side = $('#side'), main = $('#main'), dialog = $('#sheet');

// ---- drawing: changes only what differs, so pictures don't flash and what you're typing stays put
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return a.replaceWith(b);
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  if (a.nodeName === 'INPUT') { const v = b.getAttribute('value') || ''; if (a.value !== v) a.value = v; }
  children(a, b);
}
function children(a, b) { const x = [...a.childNodes], y = [...b.childNodes]; y.forEach((n, i) => (x[i] ? morph(x[i], n) : a.append(n))); x.slice(y.length).forEach(n => n.remove()); }
function paint(el, html) { const t = document.createElement('template'); t.innerHTML = String(html); children(el, t.content); }

export class Page {
  constructor(kind, args) { Object.assign(this, { kind, args, def: defs[kind], s: {}, loads: new Map(), el: document.createElement('div'), top: 0, sheet: null }); this.el.className = 'shell'; this.def.start?.(this); }
  /** Loads something once, keeps it fresh, and redraws when it arrives. */
  load(key, fn, every) {
    let l = this.loads.get(key); if (!l) { this.loads.set(key, (l = { at: 0 })); l.fn = fn; this.run(l); } l.fn = fn; l.every = every; l.turn = this.turn; return l;
  }
  async run(l, fresh = false) {
    if (l.busy) return; l.busy = true; l.at = Date.now();
    try { l.data = await l.fn(fresh); l.error = null; } catch (e) { l.error = e; } l.busy = false; this.def.arrived?.(this, l); this.draw();
  }
  draw() {
    if (!this.el.isConnected) return; this.turn = (this.turn || 0) + 1;
    paint(this.el, this.def.view(this)); this.def.after?.(this); if (sheetOf === this) drawSheet();
    if (this === shown.main || !shown.main) document.title = [this.def.title?.(this), 'Stoppage'].filter(Boolean).join(' · ');
  }
  fresh() { return Promise.all([...this.loads.values()].filter(l => l.turn === this.turn).map(l => this.run(l, true))); }
  tick(now) { for (const l of this.loads.values()) { if (l.turn !== this.turn || l.busy) continue; const e = l.error && !l.data ? 15e3 : l.data && l.every?.(l.data); if (e && now - l.at >= e) this.run(l, true); } }
}
export const show = (l, f) => (l.data !== undefined ? f(l.data) : l.error ? empty(navigator.onLine ? "This didn't load" : "You're offline", navigator.onLine ? 'The score feed may be busy. It tries again by itself.' : 'It loads as soon as you have a connection.', pill('Try again', 'retry')) : spin);

// ---- moving around
const shown = { side: null, main: null }, kept = new Map(); let near = []; export const lists = new Map();
const wide = matchMedia('(min-width: 1000px)');
const page = url => { let p = kept.get(url); if (!p) { const [k, ...a] = url.split('/').map(decodeURIComponent); p = defs[k] ? new Page(k, a) : new Page('', []); } kept.delete(url); kept.set(url, p); for (const k of kept.keys()) { if (kept.size <= 14) break; if (k) kept.delete(k); } return p; };
const scroller = p => p.el.querySelector('.scroll');
function put(where, p) {
  const old = shown[where]; if (old === p) return p?.draw(); if (old) { old.top = scroller(old)?.scrollTop || 0; old.def.leave?.(old); old.el.remove(); } shown[where] = p; if (!p) return;
  (where === 'side' ? side : main).append(p.el); p.draw(); const s = scroller(p); if (s) s.scrollTop = p.top; p.def.after?.(p);
}
const url = () => { try { return location.hash.replace(/^#\/?/, '').split('/').map(x => encodeURIComponent(decodeURIComponent(x))).join('/'); } catch { return ''; } };
export function route() {
  closeSheet(); let u = url(); if (!S.welcomed && !u) u = 'welcome'; const w = wide.matches && u !== 'welcome', front = page('');
  document.body.classList.toggle('wide', w); side.classList.toggle('off', !!u); main.classList.toggle('off', !u);
  if (w) { put('side', front); put('main', u ? page(u) : feature()); } else if (u) { put('side', null); put('main', page(u)); } else { put('main', null); put('side', front); }
}
/** On a big screen the space beside the list shows the first match of the day until you choose one. */
let first = ''; const feature = () => (first ? page('match/' + first) : page('news'));
export function featured(id) { if (first || !id) return; first = id; if (wide.matches && S.welcomed && !url()) queueMicrotask(() => put('main', feature())); }
export function nav(to, swap = false) { const n = history.state?.n || 0; history[swap ? 'replaceState' : 'pushState']({ n: swap ? n : n + 1 }, '', to); route(); }
const back = () => (history.state?.n > 0 ? history.back() : nav('#/', true));
addEventListener('popstate', route); wide.addEventListener('change', route);

// ---- sheets
let sheetOf = null;
export function openSheet(p, draw, cls = '') { p.sheet = draw; sheetOf = p; dialog.className = cls; drawSheet(); if (!dialog.open) dialog.showModal(); dialog.scrollTop = 0; dialog.querySelector('input')?.focus(); }
const drawSheet = () => sheetOf?.sheet && paint(dialog, h`<div class="grab"></div>${sheetOf.sheet()}`);
export function closeSheet() { if (dialog.open) dialog.close(); }
dialog.addEventListener('close', () => { const p = sheetOf; sheetOf = null; if (p) { p.sheet = null; p.draw(); } });
dialog.addEventListener('click', e => { if (e.target === dialog) { const r = dialog.getBoundingClientRect(); if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right || e.offsetY < 40) closeSheet(); } });

// ---- taps and typing
export const known = new Map(); export const know = t => (known.set(t.id, t), t.id);
const all = () => { shown.side?.draw(); shown.main?.draw(); };
const shared = {
  back: () => back(), retry: (v, p) => p.fresh(), 'close-sheet': () => closeSheet(),
  team: v => { const t = known.get(v) || S.teams.find(x => x.id === v); if (t) flip('teams', { id: t.id, name: t.name, short: t.short, abbr: t.abbr, logo: t.logo, color: t.color, alt: t.alt }, x => x.id); },
  league: v => flip('leagues', v), person: v => { const x = known.get('p' + v) || S.players.find(y => y.id === v); if (x) flip('players', x, y => y.id); }, clear: (v, p) => { p.s[v] = ''; (dialog.open ? dialog : p.el).querySelector(`[data-in="${v}"]`)?.focus(); },
};
document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="#/"]'); let b = e.target.closest?.('[data-act]'); if (a && b !== a && b?.contains(a)) b = null;
  if (b) { const p = b.closest('dialog') ? sheetOf : b.closest('#side') ? shown.side : shown.main; if (!p) return; const [n, ...r] = b.dataset.act.split(':'), v = b.dataset.v ?? r.join(':'); e.preventDefault(); (p.def.act?.[n] || shared[n])?.(v, p, e, b); all(); return; }
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey && e.button === 0) { e.preventDefault(); const list = lists.get(a.dataset.around), id = a.hash.split('/')[2]; near = list?.includes(id) ? list : [id]; nav(a.hash); }
});
document.addEventListener('input', e => { const n = e.target.dataset?.in; if (!n) return; const p = e.target.closest('dialog') ? sheetOf : e.target.closest('#side') ? shown.side : shown.main; if (!p) return; p.s[n] = e.target.value; p.def.typed?.(n, p); p.draw(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dialog.open && shown.main && url()) back(); });

// ---- swipe between matches, pull down to refresh
let t0 = null;
document.addEventListener('touchstart', e => { const t = e.touches[0], p = e.target.closest('#side') ? shown.side : shown.main; t0 = dialog.open || e.touches.length > 1 || !p ? null : { x: t.clientX, y: t.clientY, p, at: scroller(p)?.scrollTop || 0, sideways: !!e.target.closest('.tabs,.chips,.ko,input,.swatches') }; }, { passive: true });
document.addEventListener('touchend', e => {
  if (!t0) return; const t = e.changedTouches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y, { p, at, sideways } = t0; t0 = null;
  if (p.kind === 'match' && !sideways && Math.abs(dx) > 70 && Math.abs(dx) > 2.2 * Math.abs(dy)) { const n = near[near.indexOf(p.args[0]) + (dx < 0 ? 1 : -1)]; if (n) nav(go('match', n), true); }
  else if (at <= 0 && dy > 110 && dy > 2 * Math.abs(dx)) { if (p.kind === 'match' && t.clientY - dy < 70) back(); else { toast('Refreshing', 900); p.fresh(); } }
}, { passive: true });

// ---- notices and alerts while the site is open
export function toast(text, ms = 6000, to) { const d = document.createElement(to ? 'a' : 'div'); d.className = 'toast'; d.textContent = text; if (to) d.href = to; $('#toasts').append(d); setTimeout(() => d.remove(), ms); }
const before = new Map();
const line = m => `${m.home.team.short} ${m.home.score || 0}-${m.away.score || 0} ${m.away.team.short}`, reds = m => m.events.filter(e => e.kind === 'red'), yellows = m => m.events.filter(e => e.kind === 'yellow');
export function changes(o, m) {
  const out = [], names = `${m.home.team.short} against ${m.away.team.short}`; if (!o) return out;
  if (o.phase === 'before' && m.phase === 'live') out.push(['kickoff', 'Kick-off', names]);
  if (m.scored && !S.hide) {
    const who = s => { const e = [...m.events].reverse().find(x => x.teamId === s.team.id && GOALS.includes(x.kind) && !x.shootout); return e ? `\n${e.who} ${minute(e.minute)}${e.kind === 'pen' ? ', penalty' : e.kind === 'own' ? ', own goal' : ''}` : ''; };
    for (const k of ['home', 'away']) if ((m[k].score || 0) > (o[k].score || 0)) out.push(['goals', `Goal for ${m[k].team.short}`, line(m) + who(m[k])]);
    if ((m.home.score || 0) < (o.home.score || 0) || (m.away.score || 0) < (o.away.score || 0)) out.push(['goals', 'Goal ruled out', line(m)]);
    if (reds(m).length > reds(o).length) { const r = reds(m).pop(); out.push(['cards', `Red card for ${(r.teamId === m.home.team.id ? m.home : m.away).team.short}`, `${r.who} ${minute(r.minute)}\n${line(m)}`]); }
    const sent = reds(m).slice(reds(o).length).map(e => e.who), fresh = yellows(m).slice(yellows(o).length).filter(e => !sent.includes(e.who));
    for (const s of [m.home, m.away]) { const g = fresh.filter(e => e.teamId === s.team.id); if (g.length) out.push(['yellow', `Yellow card for ${s.team.short}`, `${g.map(e => `${e.who} ${minute(e.minute)}`.trim()).join(', ')}\n${line(m)}`]); }
    if (o.label !== 'Penalties' && m.phase === 'live' && m.label === 'Penalties') out.push(['final', 'Penalty shoot-out', line(m)]);
    if (o.label !== 'Half time' && m.label === 'Half time') out.push(['final', 'Half time', line(m)]);
    if (o.phase !== 'done' && m.phase === 'done') out.push(['final', m.label === 'Full time' ? m.label : `Full time after ${m.label.toLowerCase()}`, line(m) + (m.home.pens != null ? ` (${m.home.pens}-${m.away.pens} on penalties)` : '')]);
  }
  if (o.phase !== 'off' && m.phase === 'off') out.push(['final', m.label, names]); return out;
}
// Penalties given and missed are only in the full match feed, never in the list of scores.
const words = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^a-z]+/).filter(w => w.length > 3);
export function penalties(o, d) {
  const m = d.match, now = { given: d.lines.filter(l => l.text.startsWith('Penalty conceded by')).sort((a, b) => a.seq - b.seq), missed: d.events.filter(e => e.kind === 'miss' && !e.shootout), no: d.lines.filter(l => l.text.includes('Decision: No Penalty')).sort((a, b) => a.seq - b.seq) }, out = [];
  const counts = { given: now.given.length, missed: now.missed.length, no: now.no.length }; if (!o || S.hide) return { counts, out };
  const at = x => (x ? minute(x) : m.label), l = now.given.at(-1), taken = Math.max(-1, ...d.lines.filter(x => x.type.startsWith('penalty')).map(x => x.seq));
  // One that has already been taken needs no warning: the goal or the miss says it.
  if (counts.given > o.given && l.seq > taken) {
    const by = l.text.slice(20).split(')')[0], cut = by.lastIndexOf('('), fit = s => words(by.slice(cut + 1)).filter(w => words(`${s.team.name} ${s.team.short}`).some(x => x.startsWith(w))).length, h = fit(m.home), a = fit(m.away);
    out.push(['pens', h === a ? 'Penalty given' : `Penalty for ${(h > a ? m.away : m.home).team.short}`, `Given away by ${by.slice(0, cut).trim()} ${at(l.minute)}\n${line(m)}`]);
  }
  for (const e of now.missed.slice(o.missed)) out.push(['pens', `Penalty ${e.text.startsWith('Penalty saved') ? 'saved' : 'missed'}, ${(e.teamId === m.home.team.id ? m.home : m.away).team.short}`, `${e.who} ${at(e.minute)}\n${line(m)}`]);
  if (counts.no > o.no) { const x = now.no.at(-1); out.push(['pens', 'No penalty after video review', `${x.text.split('No Penalty ')[1]?.replace(/\.$/, '') || ''} ${at(x.minute)}\n${line(m)}`]); }
  return { counts, out };
}
const spots = new Map();
const soon = m => m.phase === 'live' || (m.phase === 'before' && m.date - Date.now() < 5 * 60e3 && Date.now() - m.date < 4 * 3600e3);
async function watch() {
  if (!S.alerts.length || !(S.teams.length || S.pinned.length)) return; let ms; try { const t = today(), late = new Date().getHours() < 4 ? iso(new Date(Date.now() - 864e5)) : null; ms = (await Promise.all([t, late].filter(Boolean).map(d => Feed.day(d)))).flat(); } catch { return; }
  for (const m of ms) if (follows(m.home.team.id) || follows(m.away.team.id) || S.pinned.includes(m.id)) { for (const [k, t, b] of changes(before.get(m.id), m)) if (S.alerts.includes(k)) tell(t, b, m.id); before.set(m.id, m); }
  if (S.alerts.includes('pens')) await Promise.all(ms.filter(m => before.has(m.id) && m.phase === 'live').slice(0, 6).map(async m => { try { const { counts, out } = penalties(spots.get(m.id), await Feed.detail(m.id, true)); spots.set(m.id, counts); for (const [, t, b] of out) tell(t, b, m.id); } catch { /* next look */ } }));
  busy = ms.some(m => before.has(m.id) && soon(m));
}
// Transfers: headlines about your teams every quarter of an hour, the deals themselves every three hours.
let trading = false;
export async function trades(force) {
  const ids = S.teams.map(t => t.id), n = Date.now(); if (trading || !ids.length || !(S.alerts.includes('moves') || S.alerts.includes('rumours')) || (!force && n - S.tradesAt < 15 * 60e3)) return;
  trading = true; S.tradesAt = n; save();
  try {
    let all = null; if (S.alerts.includes('moves') && (force || n - S.dealsAt > 3 * 3600e3)) { all = await dealsOf(ids).catch(() => null); if (all?.copied) all = null; if (all) S.dealsAt = n; }
    const said = new Set();
    for (const t of S.teams.slice(0, 12)) {
      const { rec, out } = whatsNew(S.trades[t.id], t, await Feed.news('all', t.id).catch(() => null), all); S.trades[t.id] = rec;
      for (const [k, title, body] of out) if (S.alerts.includes(k) && !said.has(body)) { said.add(body); if (said.size < 5) tell(title, body, 'trade' + body, go('transfers', 'mine')); }
    }
    for (const id of Object.keys(S.trades)) if (!follows(id)) delete S.trades[id];
    save();
  } finally { trading = false; }
}
let busy = true, lastWatch = 0; const sw = navigator.serviceWorker?.register('sw.js').then(() => navigator.serviceWorker.ready).catch(() => null);
async function tell(title, body, id, to = go('match', id)) { if (document.visibilityState === 'visible') return toast(`${title}\n${body}`, 9000, to); if (S.notify && self.Notification?.permission === 'granted') { const r = await sw; r?.showNotification(title, { body, tag: id + title, icon: 'icon-192.png', data: to }); } }
/** A made-up goal, so you can see an alert without waiting for a match. Says how it went. */
export async function tryOut() {
  const t = S.teams[0], name = t?.short || 'Arsenal', title = `${name} scores!`, body = `12' Test goal\n${name} [1] - 0 Test team`;
  const here = why => { toast(`${title}\n${body}`, 9000); return why; };
  if (!self.Notification || !navigator.serviceWorker) return here("Shown on this page. This browser doesn't do notifications");
  if (Notification.permission === 'default') await Notification.requestPermission();
  if (Notification.permission !== 'granted') return here("Shown on this page. Notifications are blocked in your browser's settings for this site");
  const r = await sw; if (!r) return here('Shown on this page only'); const logo = t?.logo || 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png';
  try { await r.showNotification(title, { body, tag: 'test', renotify: true, icon: /^https:/.test(logo) ? logo : 'icon-192.png', data: '#/settings' }); } catch { return here('Shown on this page only'); }
  return 'Sent. Look at your notifications';
}
navigator.serviceWorker?.addEventListener('message', e => { if (typeof e.data?.go === 'string' && /^#\/(match|transfers)\//.test(e.data.go)) nav(e.data.go); });

setInterval(() => { const n = Date.now(); if (n - lastWatch > (busy ? 30e3 : 300e3)) { lastWatch = n; watch(); trades(); } if (document.visibilityState !== 'visible') return; shown.side?.tick(n); shown.main?.tick(n); }, 4000);
let day = today(); const wake = () => { if (document.visibilityState !== 'visible') return; if (day !== today()) { day = today(); first = ''; } all(); const n = Date.now(); shown.side?.tick(n); shown.main?.tick(n); };
document.addEventListener('visibilitychange', wake); addEventListener('online', () => { net.offline = false; shown.side?.fresh(); shown.main?.fresh(); }); addEventListener('offline', () => { net.offline = true; all(); });
export const redraw = all;
Feed.leagues().then(l => { if (l.length) { Comps.set(l); all(); } }).catch(() => {});
route();
