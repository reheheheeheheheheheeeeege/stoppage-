import { Feed, clear as clearFeed, today, shift, iso, dayOf, sideOf, otherOf, bare } from './feed.js';
import { eleven } from './model.js';
import { h, S, save, flip, follows, mine, Comps, Kit, crest, icon, round, pill, star, tabs, empty, heading, top, jersey, rate, dots, bigRow, storyList, statLine, dayName, monthName, shortDay, go } from './ui.js';
import { redraw, show, lists, openSheet, closeSheet, nav, know, known, toast, tryOut } from './app.js';
import { whyRating, sheetHead } from './match.js';
import { shareEleven } from './share.js';
import { clubDeals, dealActs, hasMarket } from './market.js';

const wrap = (body, color) => h`<div class="bg" style="${color ? '--top:' + color : ''}"></div><div class="scroll"><div class="page">${body}</div></div>`;
const plain = body => h`<div class="bg" style="--top:#063a08"></div><div class="scroll"><div class="page">${body}</div></div>`;
const seg = (names, at, act) => h`<div style="padding:4px 8px">${tabs(names, at, act)}</div>`;
const set = k => (v, p) => { p.s[k] = isNaN(v) ? v : +v; };
const field = (n, v, hint) => h`<div class="field">${icon('Search', 19, 'var(--soft)')}<input data-in="${n}" value="${v || ''}" placeholder="${hint}" aria-label="${hint}" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">${v && round('Close', 'Clear', 'clear:' + n)}</div>`;
const around = (k, ms) => (lists.set(k, ms.map(m => m.id)), k);

// ---- tables
export const tableActs = { mode: (v, p) => { p.s.mode = +v; } };
export function tableBlock(p, groups, slug, marked = []) {
  const mode = p.s.mode || 0, form = mode === 2 && slug ? p.load('form' + slug, () => Feed.form(slug)).data : null, sg = v => (v > 0 ? '+' : '') + v, heads = [['PL', 'GD', 'PTS'], ['PL', 'W', 'D', 'L', '+/-', 'GD', 'PTS'], ['Last five', 'PTS']][mode], zones = groups.flatMap(g => g.rows).filter((r, i, a) => r.zone && r.zoneColor && a.findIndex(x => x.zone === r.zone) === i);
  return h`${seg(['Short', 'Full', 'Form'], mode, 'mode')}${groups.map(g => h`${groups.length > 1 && heading(g.name)}<div class="panel" style="padding-bottom:12px"><table class="tb"><thead><tr><th></th><th>Team</th>${heads.map(x => h`<th>${x}</th>`)}</tr></thead><tbody>${g.rows.map((r, i) => h`<tr data-act="open:${r.team.id}" class="${marked.includes(r.team.id) ? 'me' : ''}"><td title="${r.zone}">${r.zoneColor && h`<i style="background:${r.zoneColor}"></i>`}${r.rank || i + 1}</td><td><a class="row" style="gap:9px" href="${go('team', r.team.id)}">${crest(r.team.logo, 22)}<span class="strong cut">${mode === 1 ? r.team.abbr : r.team.short}</span></a></td>${(mode === 0 ? [r.played, sg(r.diff)] : mode === 1 ? [r.played, r.won, r.drawn, r.lost, r.scored != null ? `${r.scored}-${r.conceded}` : '–', sg(r.diff)] : [dots(form?.[r.team.id] || '')]).map(x => h`<td>${x}</td>`)}<td class="p">${r.points}</td></tr>`)}</tbody></table></div><div style="height:8px"></div>`)}<div style="padding-top:4px">${zones.map(z => h`<div class="zone small"><i style="background:${z.zoneColor}"></i>${z.zone}</div>`)}</div>`;
}
tableActs.open = v => nav(go('team', v));

// ---- a competition
export const comp = {
  start(p) { p.s = { tab: 'Table', ym: today().slice(0, 7), which: 0 }; }, title: p => Comps.bySlug[p.args[0]]?.name,
  view(p) {
    const [slug] = p.args, s = p.s, lg = Comps.bySlug[slug], br = p.load('b', () => Feed.bracket(slug).catch(() => [])), names = ['Table', 'Matches', 'Top scorers', ...(br.data?.length ? ['Knockout'] : []), 'Best eleven', 'News'];
    const body = {
      Table: () => show(p.load('t', () => Feed.table(slug), () => 120e3), g => (g.length ? tableBlock(p, g, slug) : empty('No table here', "This competition is played as a knockout, or its table isn't out yet."))),
      Matches: () => { const l = p.load('m' + s.ym, () => Feed.month(slug, s.ym), ms => (ms.some(m => m.phase === 'live') ? 40e3 : 0)); return h`<div class="row" style="padding:0 8px">${round('Back', 'Earlier month', 'month:-1')}<h2 class="head g1 c">${monthName(s.ym)}</h2>${round('Forward', 'Later month', 'month:1')}</div>${show(l, ms => { if (!ms.length) return empty('No matches this month', 'Try the month before or after.'); const by = {}; for (const m of ms) (by[dayOf(m.date)] ||= []).push(m); return Object.entries(by).map(([d, g]) => h`<div data-day="${d}">${heading(dayName(d))}<div class="panel">${g.map(m => bigRow(m, { around: around(slug + d, g) }))}</div></div>`); })}`; },
      'Top scorers': () => show(p.load('s', () => Feed.leaders(slug)), c => { if (!c.length) return empty('No scorers yet', "They'll be listed after the first goals."); const n = Math.min(s.which, c.length - 1); return h`${c.length > 1 && seg(c.map(x => x.name), n, 'which')}<div class="panel">${c[n].rows.map((x, i) => h`<a class="tap r li" href="${go('player', x.id, slug)}"><span class="small" style="width:18px">${i + 1}</span><span class="slot" style="width:${i ? 38 : 54}px">${crest(x.team.logo, i ? 28 : 38)}</span><span class="g1"><span class="${i ? 'strong' : 'head'} cut" style="display:block">${x.name}</span><span class="small cut" style="display:block">${x.team.name}, ${x.played} matches</span></span><b class="${i ? 'title' : 'score'}">${x.value}</b></a>`)}</div>`; }),
      Knockout: () => h`<div class="ko">${br.data.map(([n, ties]) => h`<div><h2 class="head" style="padding:0 8px 8px">${n}</h2>${ties.map((t, i) => h`<a class="tie" href="${go('match', t.games[t.games.length - 1].id)}" data-around="${around(slug + n + i, t.games)}">${t.rows.map(r => h`<div class="row" style="${r.out && 'color:var(--faint)'}">${crest(r.team.logo, 22)}<span class="strong cut g1">${r.team.short}</span>${r.pens != null && h`<span class="small">(${r.pens})</span>`}${t.any && h`<b class="num">${S.hide ? '–' : r.goals}</b>`}</div>`)}<span class="tiny">${t.games.length > 1 && t.any ? 'over two legs' : dayName(dayOf(t.games[t.games.length - 1].date))}</span></a>`)}</div>`)}</div>`,
      'Best eleven': () => show(p.load('e', () => Feed.round(slug)), r => { const x = (p.picks = eleven(r.ds)); if (x.length < 11) return empty('No best eleven yet', 'It appears once a round of matches with full lineups has been played.'); const a = shortDay(r.from), b = shortDay(r.to); return h`<p class="small" style="padding:8px 20px">Best rated from ${a === b ? a : `${a} to ${b}`}. Tap a player to see why. Ratings are this site's own estimate.</p><div class="panel" style="padding:16px 0">${[[8, 11], [5, 8], [1, 5], [0, 1]].map(([i, j]) => h`<div class="row" style="justify-content:space-evenly;padding:8px 0">${x.slice(i, j).map(y => h`<button class="mk" data-act="why:${y.player.id}"><span class="j">${jersey(y.player.number, Kit.base(y.team), 52)}${rate(y.player.rating)}<span class="g">${crest(y.team.logo, 19)}</span></span><span class="nm cut" style="display:block">${y.player.name.split(' ').pop()}</span></button>`)}</div>`)}</div>`; }),
      News: () => show(p.load('n', () => Feed.news(slug)), storyList),
    };
    return wrap(h`${top('', star(S.leagues.includes(slug), lg?.name || 'this competition', 'league:' + slug))}<div class="clubhead">${crest(lg?.logo, 44)}<h1 class="word cut2">${lg?.name || slug}</h1></div>${tabs(names, s.tab, 'tab')}<div style="height:6px"></div>${body[s.tab]()}`);
  },
  // Opens the month at today's matches, not at the first of the month.
  after(p) { if (p.s.tab !== 'Matches' || p.s.jumped === p.s.ym) return; const d = [...p.el.querySelectorAll('[data-day]')]; if (!d.length) return; p.s.jumped = p.s.ym; const x = p.s.ym === today().slice(0, 7) && d.find(e => e.dataset.day >= today()); if (x && x !== d[0]) x.scrollIntoView({ block: 'start' }); },
  act: { ...tableActs, tab: set('tab'), which: set('which'), month(v, p) { const [y, m] = p.s.ym.split('-'); p.s.ym = iso(new Date(+y, m - 1 + +v, 1)).slice(0, 7); },
    why(v, p) { openSheet(p, () => { const x = p.picks.find(y => y.player.id === v); return x ? h`<div class="in">${sheetHead(x.player, x.team.name, Kit.base(x.team))}${whyRating(x.player)}<a class="pill on full" href="${go('player', v, p.args[0])}">Open ${x.player.name}'s page</a></div>` : ''; }); } },
};

// ---- a club
export const club = {
  start(p) { p.s = { tab: 'Overview', past: 0 }; }, title: p => p.t?.name,
  view(p) {
    const [id] = p.args, s = p.s, l = p.load('c', () => Feed.team(id), t => ([...t.fixtures, ...t.results].some(m => m.phase === 'live') ? 30e3 : 600e3)), t = (p.t = l.data?.team); if (!t) return wrap(h`${top('')}${show(l, () => '')}`); know(t);
    const x = l.data, body = {
      Overview: () => { const all = [...x.fixtures, ...x.results], live = all.find(m => m.phase === 'live'), next = live || x.fixtures.find(m => m.phase === 'before'), done = x.results.filter(m => m.phase === 'done'), g = m => [sideOf(m, id).score || 0, otherOf(m, id).score || 0], sc = done.map(g);
        return [next && h`${heading(live ? 'Playing now' : 'Next match')}<div class="panel">${bigRow(next, { day: !live })}<p class="small c" style="padding:0 16px 14px">${[next.league, next.venue].filter(Boolean).join(', ')}</p></div>`,
          done.length > 0 && h`${heading('Last five')}<div class="panel"><div class="cols" style="justify-content:space-evenly">${done.slice(0, 5).reverse().map(m => { const [f, a] = g(m); return h`<a href="${go('match', m.id)}" style="padding:6px"><b class="num res" style="display:inline-block;background:var(--${S.hide ? 'draw' : f > a ? 'win' : f < a ? 'loss' : 'draw'})">${S.hide ? '– –' : `${m.home.score || 0} - ${m.away.score || 0}`}</b><span style="display:block;width:28px;margin:8px auto 0">${crest(otherOf(m, id).team.logo, 28)}</span></a>`; })}</div></div>
          ${heading(`Last ${done.length} matches`)}<div class="panel"><div class="cols">${[[sc.filter(([f, a]) => f > a).length, 'won'], [sc.reduce((n, y) => n + y[0], 0), 'scored'], [sc.reduce((n, y) => n + y[1], 0), 'conceded'], [sc.filter(y => !y[1]).length, 'clean sheets']].map(([v, k]) => h`<div><div class="title">${v}</div><div class="small">${k}</div></div>`)}</div></div>`, !next && !done.length && empty('Nothing here yet', "The feed doesn't list matches for this team.")]; },
      Matches: () => { const ms = s.past ? x.results : x.fixtures.filter(m => m.phase !== 'done'), k = around(id + s.past, ms); return h`${seg(['Coming up', 'Results'], s.past, 'past')}${ms.length ? ms.map(m => h`<div class="panel" style="margin-bottom:8px"><p class="tiny c" style="padding-top:10px">${m.league}</p>${bigRow(m, { day: true, around: k })}</div>`) : empty('Nothing here', s.past ? 'No results yet.' : 'No upcoming matches are scheduled yet.')}`; },
      Table: () => show(p.load('t', () => (x.slug ? Feed.table(x.slug) : Promise.resolve([]))), g => (g.length ? tableBlock(p, (y => (y.length ? y : g))(g.filter(y => y.rows.some(r => r.team.id === id))), x.slug, [id]) : empty('No table here', "This team's competition doesn't have one."))),
      Squad: () => show(p.load('s', () => Feed.squad(x.slug, id)), q => (q.length ? [['G', 'Goalkeepers'], ['D', 'Defenders'], ['M', 'Midfielders'], ['F', 'Forwards']].map(([pos, n]) => { const g = q.filter(y => y.pos === pos); return g.length > 0 && h`${heading(n)}<div class="panel">${g.map(y => h`<a class="tap r li" href="${go('player', y.id, x.slug || 'all')}">${jersey(y.number, Kit.base(t), 38)}<span class="g1"><span class="strong cut" style="display:block">${y.name}</span><span class="small">${[y.country, y.age && `age ${y.age}`].filter(Boolean).join(', ')}</span></span>${[[y.stats.appearances || 0, 'played'], pos === 'G' ? [y.stats.saves || 0, 'saves'] : [y.stats.totalGoals || 0, 'goals']].map(([v, k]) => h`<span class="c" style="width:44px"><b class="num" style="display:block">${v}</b><span class="tiny">${k}</span></span>`)}</a>`)}</div>`; }) : empty('No squad list', "The feed doesn't have this team's players."))),
      Transfers: () => clubDeals(p, id, x.slug), News: () => show(p.load('n', () => Feed.news(x.slug || 'all', id)), storyList),
    };
    return wrap(h`${top('', star(follows(id), t.name, 'team:' + id))}<div class="clubhead">${crest(t.logo, 66)}<div><h1 class="word cut2">${t.name}</h1>${x.standing && h`<div class="small" style="color:rgba(255,255,255,.84)">${x.standing}</div>`}</div></div>${tabs(['Overview', 'Matches', 'Table', 'Squad', ...(hasMarket(x.slug) ? ['Transfers'] : []), 'News'], s.tab, 'tab')}<div style="height:6px"></div>${body[s.tab]()}`, Kit.deep(Kit.base(t)));
  },
  act: { ...tableActs, ...dealActs(p => p.deals?.data), tab: set('tab'), past: set('past') },
};

// ---- a player
const logNames = [['totalGoals', 'goals'], ['goalAssists', 'assists'], ['totalShots', 'shots'], ['shotsOnTarget', 'on target'], ['saves', 'saves'], ['yellowCards', 'yellow'], ['redCards', 'red']];
export const person = {
  start(p) { p.s = { tab: 'Season' }; }, title: p => p.x?.name,
  view(p) {
    const [id, slug] = p.args, l = p.load('p', () => Feed.player(id, slug === 'all' ? '' : slug)), x = (p.x = l.data); if (!x) return wrap(h`${top('')}${show(l, () => '')}`); known.set('p' + id, { id, name: x.name, team: x.team?.name || '', slug: x.slug });
    const kit = x.team ? Kit.base(x.team) : '#006a00', body = {
      Season: () => [h`<div class="panel" style="margin-bottom:10px"><div class="cols">${x.age && h`<div><div class="title">${x.age}</div><div class="small">age</div></div>`}${x.height && h`<div><div class="title">${x.height}</div><div class="small">height</div></div>`}${x.country && h`<div><span style="display:block;width:30px;margin:0 auto 2px">${crest(x.flag, 30)}</span><div class="small">${x.country}</div></div>`}</div></div>`, x.seasons.length ? x.seasons.map(s => h`<div class="panel" style="margin-bottom:10px">${heading(s.name)}<div class="grid4">${Object.entries(s.stats).map(([k, v]) => h`<div><div class="title">${v}</div><div class="tiny">${k.replace('Total ', '').toLowerCase()}</div></div>`)}</div></div>`) : empty('No stats yet', 'Nothing has been recorded for this player this season.')],
      Matches: () => (x.log.length ? h`<div class="panel">${x.log.map(g => h`<a class="tap r li" href="${go('match', g.id)}">${crest(g.logo, 28)}<span class="g1"><span class="strong cut" style="display:block">${!g.home && 'at '}${g.opponent}</span><span class="small" style="${(g.stats.totalGoals || 0) + (g.stats.goalAssists || 0) > 0 && 'color:var(--live)'}">${logNames.filter(([k]) => g.stats[k] > 0).map(([k, n]) => `${g.stats[k]} ${g.stats[k] === 1 ? n.replace(/s$/, '') : n}`).join(', ') || 'Played'}</span><span class="tiny" style="display:block">${g.date && dayName(dayOf(g.date))}</span></span><b class="num res" style="width:58px;background:var(--${S.hide ? 'draw' : { W: 'win', L: 'loss' }[g.result] || 'draw'})">${S.hide ? '– –' : g.score.replace('-', ' - ')}</b></a>`)}</div>` : empty('No match log', "The feed doesn't have match by match stats for this player.")),
      Career: () => h`<div class="panel">${x.career.map(c => h`<div class="r row li">${crest(c.logo, 34)}<div><div class="strong">${c.name}</div><div class="small">${c.years}</div></div></div>`)}</div>`, News: () => storyList(x.news),
    };
    return wrap(h`${top('', [round('Swap', 'Compare with another player', 'compare'), star(S.players.some(y => y.id === id), x.name, 'person:' + id)])}<div class="clubhead">${jersey(x.number, kit, 82)}<div><h1 class="word cut2">${x.name}</h1><a class="small" style="color:#fff;display:inline-block;padding:3px 0" ${x.team && h`href="${go('team', x.team.id)}"`}>${[x.pos, x.team?.name].filter(Boolean).join(', ')}</a></div></div>${tabs(['Season', 'Matches', ...(x.career.length ? ['Career'] : []), 'News'], p.s.tab, 'tab')}<div style="height:6px"></div>${body[p.s.tab]()}`, x.team && Kit.deep(kit));
  },
  act: { tab: set('tab'), compare: (v, p) => nav(go('compare', p.args[0], p.x.slug)) },
};

/** Search results for what's typed, a moment after typing stops. */
const waits = new WeakMap();
const hits = (p, q) => p.load('q' + q, async () => { waits.set(p, q); await new Promise(r => setTimeout(r, 350)); return waits.get(p) === q ? Feed.search(q) : new Promise(() => {}); });
const typed = (p, q, f) => { q = (q || '').trim(); if (q.length < 2) return null; const l = p.loads.get('q' + q); if (l && l.data === undefined && !l.error && waits.get(p) !== q) p.loads.delete('q' + q); return show(hits(p, q), f); };
const personRow = (x, act) => h`<button class="tap li" data-act="${act}"><span class="slot" style="width:38px">${x.flag && crest(x.flag, 26)}</span><span class="g1"><span class="strong" style="display:block">${x.name}</span><span class="small cut" style="display:block">${x.team}</span></span></button>`;

export const versus = {
  title: () => 'Compare players',
  view(p) {
    const s = p.s, [id, slug] = p.args, a = p.load('a', () => Feed.player(id, slug));
    return plain(h`${top('Compare players')}${show(a, x => { if (!s.other) return h`<h2 class="head" style="padding:8px 20px">Compare ${x.name} with</h2>${field('q', s.q, "A player's name")}${typed(p, s.q, r => { const l = r.filter(y => y.is === 'P' && y.id !== id); return l.length ? l.map(y => personRow(y, `other:${y.id}|${y.slug}`)) : empty('No player found', 'Check the spelling, or try just the surname.'); })}`;
      return show(p.load('b' + s.other, () => Feed.player(s.other, s.slug)), y => { const [hc, ac] = Kit.pair(x.team || { color: '#2c7be5' }, y.team || { color: '#b98a2e' }), both = x.seasons.filter(z => y.seasons.some(w => w.name === z.name)), starts = z => (parseInt(z.stats.Starts) || 0) + (parseInt(y.seasons.find(w => w.name === z.name)?.stats.Starts) || 0), A = [...both].sort((u, v) => starts(v) - starts(u))[0] || x.seasons[0], B = y.seasons.find(w => w.name === A?.name) || y.seasons[0];
        return h`<div class="cols">${[[x, hc, A], [y, ac, B]].map(([z, c, q]) => h`<div><span style="display:grid;place-items:center;margin-bottom:8px">${jersey(z.number, c, 78)}</span><div class="title">${z.name}</div><div class="small">${z.team?.name}</div><div class="tiny">${q?.name}</div></div>`)}</div><div class="panel" style="padding:10px 0 12px">${A && B ? Object.keys(A.stats).filter(k => k in B.stats).map(k => { const n = k.replace('Total ', '').toLowerCase(); return statLine({ label: n[0].toUpperCase() + n.slice(1), h: parseFloat(A.stats[k]) || 0, a: parseFloat(B.stats[k]) || 0, ht: A.stats[k], at: B.stats[k] }, hc, ac); }) : empty('Not enough stats', 'One of these players has nothing recorded this season.')}</div><div class="c" style="padding:20px">${pill('Pick someone else', 'again')}</div>`; }); })}`);
  },
  act: { other(v, p) { [p.s.other, p.s.slug] = v.split('|'); }, again(v, p) { p.s.other = null; } },
};

// ---- lists
export const news = {
  start(p) { p.s.at = 0; }, title: () => 'News',
  view(p) {
    const at = p.s.at, ids = S.teams.map(t => t.id), uniq = l => l.flat().filter((x, i, a) => a.findIndex(y => y.id === x.id) === i).sort((a, b) => b.at - a.at);
    const l = p.load(`n${at}${at === 1 ? ids : ''}`, () => (at === 1 ? Promise.all(ids.slice(0, 8).map(t => Feed.news('all', t).then(x => x.slice(0, 12)).catch(() => []))).then(uniq) : at === 2 ? Promise.all(['all', 'eng.1', 'esp.1', 'ita.1', 'ger.1', 'usa.1'].map(s => Feed.news(s).catch(() => []))).then(x => uniq(x).filter(y => /transfer|signs? |signing|loan|bid |fee|target|swap/i.test(y.title))) : Feed.news()), () => 600e3);
    return plain(h`${top('News')}${tabs(['Latest', 'My teams', 'Transfers'], at, 'at')}<div style="height:6px"></div>${at === 1 && !ids.length ? empty('Follow a team first', 'Stories about your teams will show up here.') : show(l, storyList)}`);
  }, act: { at: set('at') },
};
export const tv = {
  title: () => 'On TV',
  view(p) {
    const l = p.load('tv', async () => (await Promise.all([0, 1, 2, 3, 4, 5, 6].map(n => shift(today(), n)).map(async d => [d, (await Feed.day(d).catch(() => [])).filter(m => m.phase === 'before' && m.tv.length && (mine(m) || S.leagues.includes(Comps.byId[m.leagueId]?.slug)))]))).filter(x => x[1].length));
    return plain(h`${top('On TV this week')}${show(l, days => (days.length ? h`<p class="small" style="padding:4px 20px">US channels. The feed doesn't list other countries.</p>${days.map(([d, ms]) => h`${heading(dayName(d))}<div class="panel">${ms.map(m => h`<div class="r">${bigRow(m, { league: true, around: around('tv' + d, ms) })}${m.tv.length > 1 && h`<p class="small c" style="padding:0 12px 10px">Also on ${m.tv.slice(1).join(', ')}</p>`}</div>`)}</div>`)}` : empty('No TV listings yet', "Channels show here once they're announced for the teams and competitions you follow.")))}`);
  },
};
const compRow = (x, move) => h`<div class="r li2"><a class="tap li" href="${go('comp', x.slug)}">${crest(x.logo, 30)}<span class="strong cut2">${x.name}</span></a>${move && round('Up', `Move ${x.name} up`, 'up:' + x.slug)}${star(S.leagues.includes(x.slug), x.name, 'league:' + x.slug)}</div>`;
export const competitions = {
  title: () => 'Competitions',
  view(p) { const q = bare(p.s.q), f = l => l.filter(x => bare(x.name).includes(q)), my = f(S.leagues.map(s => Comps.bySlug[s]).filter(Boolean)), rest = f(Comps.all.filter(x => !S.leagues.includes(x.slug)).sort((a, b) => a.name.localeCompare(b.name)));
    return plain(h`${top('Competitions')}${field('q', p.s.q, 'Find a league or cup')}${my.length > 0 && h`${heading('Following')}<div class="panel">${my.map((x, i) => compRow(x, i > 0 && !q))}</div>`}${rest.length > 0 && h`${heading('All competitions')}<div class="panel">${rest.map(x => compRow(x))}</div>`}${!my.length && !rest.length && empty(`No match for “${p.s.q}”`, 'Try a shorter name or the country.')}`); },
  act: { up(v) { const i = S.leagues.indexOf(v); if (i > 0) { S.leagues.splice(i, 1); S.leagues.splice(i - 1, 0, v); save(); } } },
};
export const following = {
  title: () => 'My Teams',
  view(p) {
    const add = round('Plus', 'Add teams and players', 'find');
    return plain(h`${top('My Teams', add)}${!S.teams.length && !S.players.length && h`<div class="panel">${empty("You're not following anyone yet", 'Follow teams and players to see their matches first and get goal alerts.', pill('Find teams and players', 'find'))}</div>`}${S.teams.map(t => { const l = p.load('f' + t.id, () => Feed.team(t.id), x => ([...x.fixtures, ...x.results].some(m => m.phase === 'live') ? 30e3 : 600e3)), x = l.data, live = x && [...x.fixtures, ...x.results].find(m => m.phase === 'live'), m = live || x?.fixtures.find(y => y.phase === 'before'), c = Kit.deep(Kit.base(t));
      return h`<section class="follow" style="background:linear-gradient(90deg,${c},color-mix(in srgb,${c} 38%,#000))"><div class="li2" style="padding-top:4px"><a class="tap li" href="${go('team', t.id)}">${crest(t.logo, 40)}<span class="g1"><span class="title cut" style="display:block">${t.name}</span>${x?.standing && h`<span class="small" style="color:rgba(255,255,255,.84)">${x.standing}</span>`}</span></a>${star(true, t.name, 'team:' + t.id)}</div>${m ? bigRow(m, { day: !live }) : h`<p class="small" style="padding:6px 16px 16px">${x || l.error ? 'No upcoming match listed' : 'Loading the next match'}</p>`}</section>`; })}
    ${S.players.length > 0 && h`${heading('Players')}<div class="panel">${S.players.map(x => h`<div class="r li2"><a class="tap li" href="${go('player', x.id, x.slug || 'all')}">${jersey('', '#1d5a26', 38)}<span><span class="strong" style="display:block">${x.name}</span><span class="small">${x.team}</span></span></a>${star(true, x.name, 'person:' + x.id)}</div>`)}</div>`}`);
  }, act: { find: () => nav(go('search')) },
};
export const find = {
  title: () => 'Search',
  view(p) {
    const row = (logo, a, b, on, act, to) => h`<div class="r li2"><a class="tap li" href="${to}"><span class="slot" style="width:40px">${logo ? crest(logo, 32) : icon('Shirt', 28, 'var(--faint)')}</span><span class="g1"><span class="strong cut" style="display:block">${a}</span><span class="small cut" style="display:block">${b}</span></span></a>${star(on, a, act)}</div>`;
    return plain(h`${top('Search')}${field('q', p.s.q, 'Teams, players, competitions')}<div style="height:8px"></div>${typed(p, p.s.q, r => (r.length ? h`<div class="panel">${r.map(x => { if (x.is === 'T') { know(x.team); return row(x.team.logo, x.team.name, Comps.bySlug[x.slug]?.name || 'Team', follows(x.team.id), 'team:' + x.team.id, go('team', x.team.id)); } if (x.is === 'L') return row(x.league.logo, x.league.name, 'Competition', S.leagues.includes(x.league.slug), 'league:' + x.league.slug, go('comp', x.league.slug)); known.set('p' + x.id, { id: x.id, name: x.name, team: x.team, slug: x.slug }); return row(x.flag, x.name, [x.pos, x.team].filter(Boolean).join(', '), S.players.some(y => y.id === x.id), 'person:' + x.id, go('player', x.id, x.slug || 'all')); })}</div>` : empty(`Nothing found for “${p.s.q.trim()}”`, 'Check the spelling, or try just the surname.'))) ?? h`<p class="small" style="padding:8px 24px">Type at least two letters.</p>`}`);
  }, after(p) { if (!p.s.focused) { p.s.focused = true; p.el.querySelector('input')?.focus(); } },
};

// ---- settings
const sw = (t, sub, on, act) => h`<button class="sw" role="switch" aria-checked="${String(on)}" data-act="${act}"><span class="g1"><span class="strong" style="display:block">${t}</span>${sub && h`<span class="small">${sub}</span>`}</span><i></i></button>`;
const link = (t, sub, act) => h`<button class="tap li" style="padding:9px 18px" data-act="${act}"><span class="g1"><span class="strong" style="display:block">${t}</span>${sub && h`<span class="small">${sub}</span>`}</span>${icon('Forward', 17, 'var(--faint)')}</button>`;
export const settings = {
  title: () => 'Settings',
  view(p) {
    const can = 'Notification' in window && 'serviceWorker' in navigator, no = can && Notification.permission === 'denied';
    return plain(h`${top('Settings')}${heading('Matches')}<div class="panel" style="padding:6px 0">${sw('Hide scores', "For when you're watching later. Tap a match to reveal it.", S.hide, 'flag:hide')}${sw('Show betting odds', 'In a match, under Chances', S.odds, 'flag:odds')}</div>
      ${heading('Alerts for your teams')}<div class="panel" style="padding:6px 0">${[['lineups', 'Lineups'], ['soon', 'Match reminder'], ['kickoff', 'Match started'], ['goals', 'Goals'], ['pens', 'Penalties'], ['yellow', 'Yellow cards'], ['cards', 'Red cards'], ['final', 'Half time and full time'], ['players', 'Players you follow'], ['moves', 'Transfers'], ['rumours', 'Transfer rumours']].map(([k, t]) => sw(t, { lineups: 'When both teams are named, about an hour before', soon: '15 minutes before kick-off', players: 'Starting or a substitute, goals, assists, cards and rating', pens: 'Given, missed or saved', moves: 'Players joining or leaving', rumours: 'Who might come or go, most days' }[k] || '', S.alerts.includes(k), 'alert:' + k))}${can && sw('Notify me in other tabs', no ? "Notifications are blocked for this site. You can allow them in your browser's site settings." : 'Works while Stoppage is still open somewhere in your browser', S.notify && Notification.permission === 'granted', 'notify')}${link('Send a test notification', p.s.test || 'Shows a made-up goal on this device', 'test')}</div><p class="tiny softc" style="padding:8px 22px 0">A website can only send alerts while it's open. For alerts with everything closed, use the Android app.</p>
      ${heading('Follow')}<div class="panel" style="padding:6px 0">${link('Teams and players', '', 'find')}${(S.muted.length > 0 || p.s.back) && link('Bring back hidden people', p.s.back ? 'Done' : 'Shows fan posts from everyone you hid', 'unmute')}${link('Clear saved scores', p.s.cleared ? 'Cleared' : 'Frees space and reloads everything', 'wipe')}</div>
      ${heading('About')}<div class="panel"><p class="softc" style="padding:18px;white-space:pre-line">Stoppage is a personal project. Scores, lineups, tables and news come from ESPN's public web feed, which isn't an official service and can change or stop. Player ratings, momentum, win chances and expected goals are this site's own estimates. Fan posts come from Bluesky's public search, which gets the two team names when you open Fans. Club names and crests belong to their clubs.

It has no account, ads or tracking of its own. What you follow is saved in this browser only, so your phone and computer each keep their own list.</p></div>`);
  },
  act: { flag(v) { S[v] = !S[v]; save(); }, alert: v => flip('alerts', v), find: () => nav(go('search')), unmute(v, p) { S.muted = []; save(); p.s.back = true; }, wipe(v, p) { clearFeed(); p.s.cleared = true; },
    async test(v, p) { p.s.test = 'Sending'; p.draw(); p.s.test = await tryOut(); p.draw(); },
    async notify(v, p) { if (S.notify && Notification.permission === 'granted') S.notify = false; else S.notify = (await Notification.requestPermission()) === 'granted'; save(); p.draw(); } },
};

// ---- first visit
export const welcome = {
  title: () => 'Welcome',
  view(p) {
    const s = p.s, q = (s.q || '').trim(), l = p.load('w', async () => { const r = await Promise.all(['eng.1', 'esp.1', 'usa.1', 'mex.1', 'ita.1', 'ger.1'].map(x => Feed.table(x).then(g => g.flatMap(y => y.rows).sort((a, b) => a.rank - b.rank).slice(0, x === 'eng.1' ? 20 : 10).map(y => y.team)).catch(() => []))); const t = r.flat(); if (!t.length) throw new Error('empty'); return t.filter((x, i) => t.findIndex(y => y.id === x.id) === i); }), n = S.teams.length;
    const grid = ts => h`<div class="pick">${ts.map(t => { know(t); const on = follows(t.id); return h`<button aria-pressed="${String(on)}" data-act="team:${t.id}" style="${on && 'background:' + Kit.deep(Kit.base(t))}">${crest(t.logo, 44)}<span class="small cut" style="color:#fff;display:block">${t.short}</span></button>`; })}</div>`;
    return wrap(h`<div style="padding:calc(18px + env(safe-area-inset-top)) 22px 14px"><div class="word">Stoppage</div><h1 class="title" style="margin-top:14px">Who do you support?</h1><p style="color:rgba(255,255,255,.87);margin-top:3px">Your teams go to the top of the page. Pick as many as you like.</p></div>${field('q', s.q, 'Search any team')}${typed(p, q, r => { const t = r.filter(x => x.is === 'T').map(x => x.team); return t.length ? grid(t) : empty('No team found', 'Check the spelling, or try a shorter name.'); }) ?? show(l, grid)}<div class="foot">${pill(n ? `Continue with ${n} ${n === 1 ? 'team' : 'teams'}` : 'Skip for now', 'done', { on: n > 0, full: true })}</div>`);
  }, act: { done() { S.welcomed = true; save(); nav('#/', true); } },
};

// ---- lineup builder
const shapes = ['4-3-3', '4-2-3-1', '4-4-2', '3-5-2', '3-4-3', '5-3-2', '4-1-4-1', '4-3-1-2'], colours = ['#c8102e', '#1d4ed8', '#f4f4f4', '#111418', '#f4c93c', '#0f8a4b', '#7b1fa2', '#6cabdd', '#e8590c', '#6d1a36'];
const now = s => ({ name: (s.name || '').trim() || 'My eleven', form: s.form, col: s.col, names: [...s.names] });
export const builder = {
  start(p) { p.s = { name: 'My eleven', form: '4-3-3', col: colours[0], names: Array(11).fill(''), held: -1 }; }, title: () => 'Lineup builder',
  view(p) {
    const s = p.s, saved = S.elevens.some(e => JSON.stringify(e) === JSON.stringify(now(s))); let i = 1; const rows = [[0], ...s.form.split('-').map(n => Array.from({ length: +n }, () => i++))];
    return plain(h`${top('Lineup builder', round('Share', 'Share lineup', 'share'))}<div class="chips">${shapes.map(x => pill(x, 'form:' + x, { on: x === s.form }))}</div><div class="panel" style="padding:14px 0">${rows.reverse().map(r => h`<div class="row" style="justify-content:space-evenly;padding:7px 0">${r.map(k => h`<button class="mk" data-act="slot:${k}" aria-label="Position ${k + 1}, ${s.names[k] || 'empty'}" style="${s.held === k && 'background:rgba(255,255,255,.2)'}"><span class="j">${jersey(k + 1, s.col, 54)}</span><span class="nm cut" style="display:block;font-size:13px">${s.names[k] ? s.names[k].split(' ').pop() : 'Add'}</span></button>`)}</div>`)}</div>
      ${s.held >= 0 && h`<p class="strong livec" style="padding:10px 22px">Tap the player to swap with.</p>`}${heading('Shirt colour')}<div class="swatches">${colours.map((c, n) => h`<button data-act="col:${c}" aria-pressed="${String(c === s.col)}" aria-label="Shirt colour ${n + 1}"><i style="background:${c}"></i></button>`)}</div>
      ${heading('Name')}<div class="row" style="gap:8px;padding:0 12px"><div class="field g1" style="margin:0"><input data-in="name" value="${s.name}" maxlength="30" aria-label="Lineup name" autocomplete="off"></div>${pill(saved ? 'Saved' : 'Save', 'keep', { on: !saved })}</div>
      ${S.elevens.length > 0 && h`${heading('Saved lineups')}<div class="panel">${S.elevens.map((e, n) => h`<div class="r li2"><button class="tap li" data-act="use:${n}">${jersey('', e.col, 30)}<span><span class="strong" style="display:block">${e.name}</span><span class="small">${e.form}</span></span></button>${round('Bin', `Delete ${e.name}`, 'bin:' + n)}</div>`)}</div>`}`);
  },
  act: {
    form: (v, p) => { p.s.form = v; }, col: set('col'), share: (v, p) => shareEleven(now(p.s)), keep(v, p) { const e = now(p.s); S.elevens = [e, ...S.elevens.filter(x => x.name !== e.name)]; save(); }, use(v, p) { const e = S.elevens[v]; Object.assign(p.s, structuredClone(e), { held: -1 }); }, bin(v) { S.elevens.splice(+v, 1); save(); },
    slot(v, p) { const s = p.s, k = +v; if (s.held >= 0) { [s.names[k], s.names[s.held]] = [s.names[s.held], s.names[k]]; s.held = -1; return; } s.slot = k; s.q = ''; openSheet(p, () => h`<div style="min-height:440px;padding-bottom:24px">${field('q', s.q, "Player's name")}<div style="height:8px"></div>${s.q.trim() ? h`<button class="tap li strong livec" data-act="put:${s.q.trim()}">Use “${s.q.trim()}”</button>` : s.names[k] && [link('Swap with another position', '', 'hold'), link(`Remove ${s.names[k]}`, '', 'put:')]}${typed(p, s.q, r => r.filter(x => x.is === 'P').slice(0, 6).map(x => personRow(x, 'put:' + x.name)))}</div>`); },
    put(v, p) { p.s.names[p.s.slot] = v; closeSheet(); }, hold(v, p) { p.s.held = p.s.slot; closeSheet(); },
  },
};
