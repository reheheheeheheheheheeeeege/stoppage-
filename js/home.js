import { Feed, net, today, shift, iso } from './feed.js';
import { h, S, save, flip, follows, mine, Comps, land, flag, landOrder, crest, icon, round, tabs, empty, spin, heading, pill, bigRow, scoreLine, dayName, go } from './ui.js';
import { show, lists, openSheet, closeSheet, nav, featured } from './app.js';

/** Order of the day: your teams, then the competitions you follow in your order, then the rest by name. */
export function arrange(all, live) {
  const sh = live ? all.filter(m => m.phase === 'live') : all, my = sh.filter(mine), groups = new Map(); for (const m of sh) if (!mine(m)) groups.set(m.leagueId, [...(groups.get(m.leagueId) || []), m]);
  const g = [...groups].map(([id, ms]) => { const l = Comps.byId[id], rank = l ? S.leagues.indexOf(l.slug) : -1, key = rank >= 0 ? id : 'x' + id; return { rank, key, name: l?.name || ms[0].league || 'Other matches', logo: l?.logo || '', slug: l?.slug, ms, open: live || rank >= 0 || !S.closed.includes(key) }; });
  const by = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  return [...(my.length ? [{ rank: 0, key: 'mine', name: 'My Teams', ms: my, open: true }] : []), ...g.filter(x => x.rank >= 0).sort((a, b) => a.rank - b.rank), ...g.filter(x => x.rank < 0).sort((a, b) => by(landOrder(a.slug), landOrder(b.slug)) || by(a.slug || '', b.slug || '') || by(a.name, b.name))];
}
const near = ms => ms.some(m => m.phase === 'live' || (m.phase === 'before' && Math.abs(m.date - Date.now() - 2.5 * 60e3) < 7.5 * 60e3));

function bunches(list, tag) {
  const rest = list.filter(b => b.rank < 0), any = rest.some(b => b.open), around = b => { const k = `${tag}|${b.key}`; lists.set(k, b.ms.map(m => m.id)); return k; };
  return [list.filter(b => b.rank >= 0).map(b => h`<section><a class="tap bhead" href="${b.key === 'mine' ? go('following') : go('comp', b.slug)}">${b.key === 'mine' ? icon('Star', 22, '', true) : crest(b.logo, 24)}<h2 class="strong cut">${b.name}</h2>${icon('Forward', 14, 'var(--faint)')}</a><div style="padding:0 6px">${b.ms.map(m => bigRow(m, { league: b.key === 'mine', around: around(b) }))}</div></section>`),
    rest.length ? h`<div class="more"><h2 class="head g1">More matches</h2><button class="small livec" data-act="folds:${any ? 1 : 0}|${rest.map(b => b.key).join()}">${any ? 'Hide all' : 'Show all'}</button></div>` : '',
    rest.map(b => { const l = land(b.slug), body = h`${crest(b.logo, 24, flag(b.slug))}<h3 class="cut2">${!l || b.name.startsWith(l.slice(0, 4)) ? b.name : `${l}, ${b.name}`}</h3>`; return h`<section class="comp"><header>${b.slug ? h`<a class="tap" href="${go('comp', b.slug)}">${body}</a>` : h`<div class="tap">${body}</div>`}<button class="round" data-act="fold:${b.key}" aria-expanded="${String(b.open)}" aria-label="${b.open ? 'Hide' : 'Show'} ${b.name}">${icon(b.open ? 'Up' : 'Down', 16, 'var(--soft)')}</button></header>${b.open && b.ms.map(m => scoreLine(m, around(b)))}</section>`; })];
}

const words = ['Yesterday', 'Today', 'Upcoming'], home1 = p => Object.assign(p.s, { tab: 1, day: null, live: false });
export const home = {
  start: home1, title: () => '',
  view(p) {
    const s = p.s, t = today(), up = s.tab === 2 && !s.day && !s.live, day = s.live ? t : s.day || (s.tab === 0 ? shift(t, -1) : t);
    const l = up ? null : p.load('d' + day, f => Feed.day(day, f), ms => (near(ms) ? 30e3 : day === t ? 300e3 : 0)), data = l?.data, quiet = !up && data && !s.live && !data.length;
    // Days ahead fill in one after another, so the nearest shows first.
    const ahead = up || quiet ? p.load(`a${day}${up}`, async () => { const out = (p.s.ahead = []); for (let n = 1; n <= (up ? 7 : 10); n++) { const d = shift(day, n), ms = (await Feed.day(d).catch(() => [])).filter(m => !up || mine(m) || S.leagues.includes(Comps.byId[m.leagueId]?.slug)); if (ms.length) { out.push([d, ms]); p.draw(); if (quiet) break; } } return out; }) : null;
    const next = ahead && [(ahead.data || p.s.ahead || []).map(([d, ms]) => h`<h2 class="head" style="font-size:19px;padding:20px 16px 2px">${dayName(d)}</h2>${bunches(arrange(ms), d)}`), !ahead.data && spin];
    const body = up ? [next, ahead.data && !ahead.data.length && empty('Nothing coming up this week', 'Follow more teams or competitions to fill this page.')]
      : !data ? show(l, () => '') : s.live && !data.some(m => m.phase === 'live') ? empty('Nothing is being played right now', 'Matches appear here from the moment they kick off.')
      : quiet ? [h`<p class="strong softc c" style="padding:24px 18px">No matches ${['Today', 'Yesterday', 'Tomorrow'].includes(dayName(day)) ? dayName(day).toLowerCase() : 'on ' + dayName(day)}</p>`, next] : bunches(arrange(data, s.live), day);
    return h`<div class="bg"></div><div class="scroll"><div class="page"><header class="bar"><h1 class="word g1">Stoppage</h1>${pill(s.live ? 'Live' : 'Home', 'menu', { ic: s.live ? 'Pulse' : 'House' })}</header>
      <div class="slab"><div class="days">${s.live || s.day ? [s.live ? h`<span style="width:48px"></span>` : round('Back', 'Day before', 'step:-1'), h`<h2 class="head g1 c">${s.live ? 'Live now' : dayName(s.day)}</h2>`, !s.live && round('Forward', 'Day after', 'step:1'), round('Close', 'Back to today', 'today')] : tabs(words, s.tab, 'tab')}</div>
      ${net.offline && data && h`<p class="small" style="color:var(--yellow);padding:10px 18px">You're offline. These are the last scores saved.</p>`}${body}</div></div></div>`;
  },
  arrived(p, l) { if (Array.isArray(l.data) && l.data[0]?.home) { const a = arrange(l.data).flatMap(b => b.ms); featured((a.find(m => m.phase === 'live') || a[0])?.id); } },
  act: {
    tab(v, p) { p.s.tab = +v; p.el.querySelector('.scroll').scrollTop = 0; }, step(v, p) { p.s.day = shift(p.s.day, +v); }, today: (v, p) => home1(p),
    fold: v => flip('closed', v), folds(v) { const [any, keys] = v.split('|'), k = keys.split(','); S.closed = any === '1' ? [...new Set([...S.closed, ...k])] : S.closed.filter(x => !k.includes(x)); save(); },
    menu: (v, p) => openSheet(p, () => menu(p), 'menu'), live(v, p) { home1(p); p.s.live = true; closeSheet(); nav('#/'); }, home(v, p) { home1(p); closeSheet(); nav('#/'); },
    pick(v, p) { p.s.month = (p.s.day || today()).slice(0, 7); p.sheet = () => calendar(p); }, month(v, p) { const [y, m] = p.s.month.split('-'); p.s.month = iso(new Date(+y, m - 1 + +v, 1)).slice(0, 7); }, date(v, p) { home1(p); p.s.day = v; closeSheet(); nav('#/'); },
  },
};
/** Everything that isn't today's matches lives behind the pill, so the front page stays bare. */
function menu() {
  const row = (ic, t, to) => { const b = h`<span style="width:30px;display:grid;place-items:center">${typeof ic === 'string' ? icon(ic, 22) : ic}</span><span class="strong g1 cut">${t}</span>${icon('Forward', 14, 'var(--faint)')}`; return to[0] === '#' ? h`<a class="tap r li" href="${to}">${b}</a>` : h`<button class="tap r li" data-act="${to}">${b}</button>`; };
  return h`<div class="panel">${row('House', 'Home', 'home')}${row('Pulse', 'Live now', 'live')}${row('Star', 'My Teams', go('following'))}${row('Search', 'Search', go('search'))}</div>
    <div class="panel">${row('News', 'News', go('news'))}${row('Calendar', 'Pick a date', 'pick')}${row('Tv', 'On TV this week', go('tv'))}${row('Shirt', 'Lineup builder', go('lineup'))}${row('Gear', 'Settings and alerts', go('settings'))}</div>
    ${heading('Competitions', h`<a class="small livec" style="padding:10px" href="${go('competitions')}">Edit</a>`)}<div class="panel" style="margin-bottom:30px">${S.leagues.map(s => Comps.bySlug[s]).filter(Boolean).map(x => row(crest(x.logo, 28), x.name, go('comp', x.slug)))}${row('Plus', 'Add competitions', go('competitions'))}</div>`;
}
function calendar(p) {
  const [y, m] = p.s.month.split('-').map(Number), n = new Date(y, m, 0).getDate(), skip = new Date(y, m - 1, 1).getDay(), t = today(), wd = [0, 1, 2, 3, 4, 5, 6].map(i => new Date(2023, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'narrow' }));
  return h`<div class="row" style="padding:0 10px">${round('Back', 'Earlier month', 'month:-1')}<h2 class="head g1 c">${new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2>${round('Forward', 'Later month', 'month:1')}</div>
    <div class="cal">${wd.map(w => h`<span class="tiny">${w}</span>`)}${Array(skip).fill(h`<span></span>`)}${Array.from({ length: n }, (_, i) => { const d = iso(new Date(y, m - 1, i + 1)); return h`<button data-act="date:${d}" aria-label="${dayName(d)}" class="${d === p.s.day || (d === t && !p.s.day) ? 'on' : ''}">${i + 1}</button>`; })}</div>`;
}
