// Loads and reads the public score feed. Everything is optional: the feed leaves things out often.
import { why, rating, xg, minutes } from './model.js';

const HOST = 'https://site.web.api.espn.com/', SPARE = 'https://site.api.espn.com/', WEB = HOST + 'apis', SITE = WEB + '/site/v2/sports/soccer';
export const CDN = 'https://a.espncdn.com/i';
const HOUR = 3600e3;

// ---- network
const memory = new Map(), going = new Map();
export const net = { offline: false };
export class Refused extends Error {}
const shelf = () => (self.caches ? caches.open('stoppage-feed').catch(() => null) : Promise.resolve(null));

export async function json(url, age = 20e3, { side = false, old = true } = {}) {
  const m = memory.get(url);
  if (m && Date.now() - m.at < age) return m.j;
  if (going.has(url)) return going.get(url);
  const p = (async () => {
    let r;
    try {
      const get = async u => {
        const stop = new AbortController(), t = setTimeout(() => stop.abort(), 20e3);
        try { const a = await fetch(u, { signal: stop.signal, cache: age === 0 ? 'no-cache' : 'default' }); return a.ok ? { ok: true, text: await a.text() } : a; } finally { clearTimeout(t); }
      };
      // Both addresses carry the same feed, so the second stands in when the first has a problem.
      const spare = url.startsWith(HOST) && (() => get(url.replace(HOST, SPARE)));
      try { r = await get(url); } catch (e) { if (!spare) throw e; r = await spare(); }
      if (!r.ok && spare && (r.status === 403 || r.status === 429 || r.status >= 500)) r = await spare().catch(() => r);
    } catch (e) {
      if (!side) net.offline = true;
      const c = old && await shelf(), hit = c && await c.match(url).catch(() => null);
      if (hit) return hit.json();
      throw e;
    }
    if (!r.ok) throw new Refused('The score feed answered ' + r.status);
    if (!side) net.offline = false;
    const j = JSON.parse(r.text);
    if (memory.size > 80) memory.clear();
    memory.set(url, { at: Date.now(), j });
    shelf().then(async c => { if (!c) return; await c.put(url, new Response(r.text)); const k = await c.keys(); if (k.length > 60) for (const x of k.slice(0, k.length - 60)) c.delete(x); }).catch(() => {});
    return j;
  })();
  going.set(url, p);
  try { return await p; } finally { going.delete(url); }
}
export async function clear() { memory.clear(); if (self.caches) await caches.delete('stoppage-feed').catch(() => {}); }

// ---- small readers
const list = x => (Array.isArray(x) ? x.filter(v => v && typeof v === 'object') : []);
const str = x => (x == null ? '' : typeof x === 'object' ? '' : String(x));
/** For matching typed names: "la liga" finds "LaLiga". */
export const bare = x => str(x).normalize('NFD').replace(/[\u0300-\u036f\s.-]/g, '').toLowerCase();
const int = x => { const n = parseFloat(x); return Number.isFinite(n) ? Math.trunc(n) : null; };
const time = s => { const d = s ? new Date(s) : null; return d && !isNaN(d) ? d : null; };
const hex = s => (/^[0-9a-f]{6}$/i.test(s || '') ? '#' + s : null);
const uniq = (a, f) => { const s = new Set(); return a.filter(x => !s.has(f(x)) && s.add(f(x))); };
const byDate = (a, b) => a.date - b.date;

export function team(t = {}) {
  const id = str(t.id), name = str(t.displayName) || str(t.name);
  return { id, name, short: str(t.shortDisplayName) || name, abbr: str(t.abbreviation) || name.slice(0, 3).toUpperCase(),
    logo: str(t.logo) || str(list(t.logos)[0]?.href) || `${CDN}/teamlogos/soccer/500/${id}.png`, color: hex(t.color), alt: hex(t.alternateColor) };
}
const score = c => int(c.score?.displayValue ?? c.score);
const side = c => { const r = [...list(c.records), ...list(c.record)][0]; return { team: team(c.team), score: score(c), pens: c.shootoutScore != null ? int(c.shootoutScore) : null, winner: !!c.winner, record: str(r?.summary) || str(r?.displayValue), aggregate: int(c.aggregateScore) }; };
const stages = { final: 'Final', semifinals: 'Semi-finals', quarterfinals: 'Quarter-finals', 'round-of-16': 'Round of 16', 'round-of-32': 'Round of 32', 'round-of-64': 'Round of 64', 'knockout-round-playoffs': 'Knockout play-offs', '3rd-place-match': 'Third place' };

/** phase: before, live, done or off. */
export function match(e) {
  const c = list(e.competitions)[0]; if (!c) return null;
  const s = list(c.competitors), h = s.find(x => x.homeAway === 'home'), a = s.find(x => x.homeAway === 'away'); if (!h || !a) return null;
  const st = c.status || e.status || {}, type = st.type || {}, name = str(type.name), date = time(e.date || c.date); if (!date) return null;
  const has = (...w) => w.some(x => name.includes(x)), clock = str(st.displayClock);
  const phase = has('POSTPONED', 'CANCEL', 'ABANDON', 'SUSPEND') ? 'off' : type.state === 'in' ? 'live' : type.state === 'post' ? 'done' : 'before';
  const label = phase === 'off' ? (has('POSTPONED') ? 'Postponed' : has('CANCEL') ? 'Cancelled' : has('ABANDON') ? 'Abandoned' : 'Suspended')
    : phase === 'live' ? (has('HALFTIME', 'HALF_TIME') ? 'Half time' : has('SHOOTOUT', 'PENALT') ? 'Penalties' : has('END_OF_REGULATION') ? '90 min' : clock || str(type.shortDetail))
    : phase === 'done' ? (has('PEN') ? 'Penalties' : has('AET') ? 'Extra time' : 'Full time') : '';
  const events = list(c.details).map(d => {
    const w = list(d.athletesInvolved).length ? list(d.athletesInvolved) : list(d.participants).map(x => x.athlete).filter(Boolean), p = w[0] || {};
    const kind = d.ownGoal ? 'own' : d.scoringPlay && d.penaltyKick ? 'pen' : d.scoringPlay ? 'goal' : d.redCard ? 'red' : d.yellowCard ? 'yellow' : d.penaltyKick ? 'miss' : null;
    return kind && { kind, minute: str(d.clock?.displayValue), teamId: str(d.team?.id), who: str(p.shortName) || str(p.displayName), other: '', whoId: str(p.id), text: '', shootout: !!d.shootout, full: str(p.displayName) };
  }).filter(Boolean);
  const tv = [...new Set(list(c.broadcasts).flatMap(b => (Array.isArray(b.names) && b.names.length ? b.names : [b.media?.shortName])).filter(Boolean).map(String))];
  const lg = e.league;
  return { id: str(e.id) || str(c.id), leagueId: lg ? str(lg.id) : (str(e.uid).match(/l:(\d+)/) || [])[1] || '', league: str(lg?.name) || str(c.altGameNote), stage: stages[e.season?.slug] || '',
    date, phase, status: name, clock, label, home: side(h), away: side(a), events, tv, venue: str(c.venue?.fullName), leg: str(c.leg?.displayValue), timeKnown: c.timeValid !== false, scored: phase === 'live' || phase === 'done' };
}
export const matches = j => list(j.events).map(match).filter(Boolean);
export const sideOf = (m, id) => (m.home.team.id === id ? m.home : m.away);
export const otherOf = (m, id) => (m.home.team.id === id ? m.away : m.home);

const row = e => {
  const s = Object.fromEntries(list(e.stats).map(x => [x.name, str(x.displayValue).replace('+', '')])), n = k => int(s[k]);
  const t = e.team && typeof e.team === 'object' ? team(e.team) : { ...team({ id: e.id, displayName: str(e.team) }), logo: str(list(e.logo)[0]?.href) };
  return { team: t, rank: n('rank') || 0, played: n('gamesPlayed') || 0, won: n('wins') || 0, drawn: n('ties') || 0, lost: n('losses') || 0, scored: n('pointsFor'), conceded: n('pointsAgainst'), diff: n('pointDifferential') || 0, points: n('points') || 0, zone: str(e.note?.description), zoneColor: hex(str(e.note?.color).replace('#', '')) };
};
const table = j => (list(j.children).length ? list(j.children) : [j]).map(g => ({ name: str(g.name), rows: list(g.standings?.entries).map(row).sort((a, b) => (a.rank || 999) - (b.rank || 999)) })).filter(g => g.rows.length);

const stories = items => uniq(list(items).filter(a => !a.premium && a.type !== 'Media' && a.headline).map(a => {
  const im = list(a.images); return { id: str(a.id), title: str(a.headline), blurb: str(a.description), image: str((im.find(i => i.type === 'header') || im[0])?.url), url: str(a.links?.web?.href) || str(a.links?.web?.href?.href) || `https://www.espn.com/soccer/story/_/id/${str(a.id)}`, at: time(a.published), teams: list(a.categories).filter(c => c.type === 'team').map(c => str(c.teamId)) };
}), s => s.id);

const past = e => {
  const s = list(e.competitors); if (s.length !== 2) return null;
  const h = s.find(x => x.homeAway !== 'away'), a = s.find(x => x !== h); if (!h?.team || !a?.team) return null;
  const p = { id: str(e.id), date: time(e.date), home: team(h.team), away: team(a.team), hs: score(h), as: score(a), league: str(e.competitionName) };
  return p.hs == null || p.as == null ? null : p;
};
const lastFive = b => { const me = team(b.team); return list(b.events).filter(e => e.opponent).map(e => { const o = team(e.opponent), home = str(e.homeTeamId) === me.id; return { id: str(e.id), date: time(e.gameDate), home: home ? me : o, away: home ? o : me, hs: int(e.homeTeamScore), as: int(e.awayTeamScore), league: str(e.leagueAbbreviation) }; }).filter(p => p.hs != null && p.as != null).sort((x, y) => y.date - x.date); };

const wanted = [['totalShots', 'Shots'], ['shotsOnTarget', 'Shots on target'], ['blockedShots', 'Blocked shots'], ['wonCorners', 'Corners'], ['totalPasses', 'Passes'], ['accuratePasses', 'Accurate passes'], ['accurateLongBalls', 'Accurate long balls'], ['totalCrosses', 'Crosses'], ['accurateCrosses', 'Accurate crosses'], ['effectiveTackles', 'Tackles won'], ['interceptions', 'Interceptions'], ['effectiveClearance', 'Clearances'], ['saves', 'Saves'], ['foulsCommitted', 'Fouls'], ['offsides', 'Offsides'], ['yellowCards', 'Yellow cards'], ['redCards', 'Red cards']];
const price = s => (/^even$/i.test(str(s)) ? 100 : int(str(s).replace('+', '')) || null);
const american = v => (v > 0 ? 100 / (v + 100) : -v / (-v + 100));

function oddsOf(p) {
  const one = (g, s) => { const o = p[g]?.[s], a = o?.close || o?.open; return { now: price(a?.odds), open: o?.open && o?.close && str(o.open.line) !== str(o.close.line) ? null : price(o?.open?.odds), line: str(a?.line) }; };
  const main = (s, box) => { const x = one('moneyline', s); return { ...x, now: x.now ?? price(p[box]?.moneyLine) }; };
  const home = main('home', 'homeTeamOdds'), away = main('away', 'awayTeamOdds'), draw = main('draw', 'drawOdds'); if (home.now == null || away.now == null) return null;
  const over = one('total', 'over'), under = one('total', 'under');
  return { book: str(p.provider?.name), home, draw, away, goals: over.line.slice(1), over, under, homeSpread: one('pointSpread', 'home'), awaySpread: one('pointSpread', 'away') };
}
function report(a) {
  if (a.premium) return null;
  const doc = new DOMParser().parseFromString(str(a.story).replace(/<br\s*\/?>/gi, '</p><p>'), 'text/html');
  doc.querySelectorAll('script,style,figure,aside').forEach(x => x.remove());
  const ps = [...doc.querySelectorAll('p,h2,h3')].map(p => p.textContent.trim()).filter(t => t.length > 1), text = ps.length ? ps : doc.body.textContent.split(/\n\s*\n/).map(t => t.trim()).filter(t => t.length > 1);
  return text.length ? { title: str(a.headline), text, by: str(a.byline), url: str(a.links?.web?.href).replace('http://', 'https://'), preview: /^preview$/i.test(str(a.type)) } : null;
}

export function detail(j) {
  const header = j.header; if (!header) return null;
  const m0 = match({ ...header, date: list(header.competitions)[0]?.date }); if (!m0) return null;
  const box = list(j.boxscore?.teams), col = Object.fromEntries(box.filter(b => b.team).map(b => [str(b.team.id), team(b.team)]));
  const fill = s => { const c = col[s.team.id]; return c ? { ...s, team: { ...s.team, color: s.team.color || c.color, alt: s.team.alt || c.alt, logo: c.logo || s.team.logo, short: c.short || s.team.short } } : s; };
  const events = list(j.keyEvents).map(k => {
    const t = str(k.type?.type), who = list(k.participants).map(x => x.athlete).filter(Boolean);
    const kind = t.startsWith('own-goal') ? 'own' : k.scoringPlay && t.startsWith('penalty') ? 'pen' : k.scoringPlay || t.startsWith('goal') ? 'goal' : t.startsWith('penalty') ? 'miss' : t === 'red-card' ? 'red' : t === 'yellow-card' ? 'yellow' : t === 'substitution' ? 'sub' : t.startsWith('var') ? 'var' : t === 'halftime' || t === 'end-regular-time' || (t.startsWith('end') && t.includes('extra-time')) ? 'period' : null;
    return kind && { kind, minute: str(k.clock?.displayValue), teamId: str(k.team?.id), who: str(who[0]?.displayName), other: str(who[1]?.displayName), whoId: str(who[0]?.id), text: str(k.text), shootout: !!k.shootout };
  }).filter(Boolean);
  const m = { ...m0, home: fill(m0.home), away: fill(m0.away), events: events.some(e => ['goal', 'pen', 'own'].includes(e.kind)) ? events.filter(e => !['sub', 'period', 'var'].includes(e.kind)) : m0.events };
  const lines = list(j.commentary).map(c => ({ seq: int(c.sequence) || 0, minute: str(c.time?.displayValue), type: str(c.play?.type?.type), team: str(c.play?.team?.displayName), text: str(c.text) || str(c.play?.text) }));
  const shots = list(j.commentary).map(c => c.play).filter(Boolean).map(p => {
    const t = str(p.type?.type), per = int(p.period?.number) || 1; if (p.fieldPositionX == null || p.shootout || per > 4) return null;
    const r = t.startsWith('goal') || (t.startsWith('penalty') && (p.scoringPlay ?? t.includes('scored'))) ? 'goal' : t.includes('on-target') || t.includes('saved') ? 'saved' : t.includes('blocked') ? 'blocked' : t.includes('woodwork') ? 'post' : t.includes('off-target') || t.includes('missed') ? 'off' : null; if (!r) return null;
    const x = +p.fieldPositionX, y = +p.fieldPositionY, text = str(p.text);
    return { home: str(p.team?.displayName) === m.home.team.name, x, y, minute: str(p.clock?.displayValue), period: per, player: str(list(p.participants)[0]?.athlete?.displayName), result: r, xg: xg(x, y, /header/i.test(text), t.startsWith('penalty')) };
  }).filter(Boolean);
  const nums = id => Object.fromEntries(list(box.find(b => str(b.team?.id) === id)?.statistics).map(s => [s.name, str(s.displayValue)]));
  const hs = nums(m.home.team.id), as = nums(m.away.team.id), stats = [], add = (label, h, a, ht, at) => stats.push({ label, h, a, ht, at });
  const hp = parseFloat(hs.possessionPct), ap = parseFloat(as.possessionPct); if (hp + ap > 0) add('Possession', hp, ap, Math.round(hp) + '%', 100 - Math.round(hp) + '%');
  if (shots.length) { const g = w => shots.filter(s => s.home === w).reduce((t, s) => t + s.xg, 0), h = g(true), a = g(false); add('Expected goals (est.)', h, a, h.toFixed(2), a.toFixed(2)); }
  for (const [k, l] of wanted) { const h = parseFloat(hs[k]), a = parseFloat(as[k]); if (Number.isFinite(h) && Number.isFinite(a)) add(l, h, a, hs[k], as[k]); }
  const creators = {}; for (const l of lines) if (l.type.startsWith('shot') || l.type.startsWith('goal')) { const n = l.text.match(/Assisted by ([^.]+?)(?: with| following|\.|$)/)?.[1]?.trim(); if (n) creators[n] = (creators[n] || 0) + 1; }
  const lineups = list(j.rosters).filter(r => r.team && list(r.roster).length).map(r => {
    const id = str(r.team.id), s = sideOf(m, id), mine = s.score || 0, against = otherOf(m, id).score || 0;
    return { teamId: id, formation: str(r.formation), players: list(r.roster).map(p => {
      const at = p.athlete || {}, name = str(at.displayName), st = Object.fromEntries(list(p.stats).map(x => [x.name, int(x.value) || 0])); if (creators[name]) st.chancesCreated = creators[name];
      const subs = list(p.plays).filter(x => x.substitution).map(x => str(x.clock?.displayValue)), on = !!p.subbedIn, off = !!p.subbedOut, starter = !!p.starter, pos = str(p.position?.abbreviation), offMin = off ? subs[subs.length - 1] || '' : null;
      const sent = events.find(e => e.kind === 'red' && e.whoId === str(at.id))?.minute, mins = minutes(starter ? null : subs[0], off ? offMin : sent, m);
      const w = m.scored && (starter || on) && Object.keys(st).length ? why(pos, st, mins, against, mine - against, starter) : [];
      return { id: str(at.id), name, number: str(p.jersey), pos, place: int(p.formationPlace) || 0, starter, subOff: offMin, subOn: on ? subs[0] || '' : null, swapped: str((p.subbedOutFor || p.subbedInFor)?.athlete?.displayName), stats: st, why: w, rating: w.length ? rating(w) : null };
    }) };
  }).sort((a, b) => (b.teamId === m.home.team.id) - (a.teamId === m.home.team.id));
  const pick = list(j.pickcenter)[0], odds = pick ? oddsOf(pick) : null, chances = odds && odds.draw.now != null ? (() => { const h = american(odds.home.now), d = american(odds.draw.now), a = american(odds.away.now), t = h + d + a; return { home: h / t, draw: d / t, away: a / t }; })() : null;
  const series = list(j.seasonseries).find(s => s.type === 'head-to-head'), last = id => { const b = list(j.lastFiveGames).find(x => str(x.team?.id) === id); return b ? lastFive(b) : []; };
  const tv = [...new Set(list(j.broadcasts).map(b => str(b.media?.name) || str(b.media?.shortName)).filter(Boolean))], info = j.gameInfo || {};
  return { match: { ...m, tv: tv.length ? tv : m.tv }, slug: str(header.league?.slug), venue: str(info.venue?.fullName), city: str(info.venue?.address?.city), attendance: int(info.attendance) || 0, events, lines, shots, stats, lineups,
    h2h: list(series?.events).map(past).filter(p => p && p.id !== m.id).sort((a, b) => b.date - a.date), lastHome: last(m.home.team.id), lastAway: last(m.away.team.id),
    table: list(j.standings?.groups).map(g => { const t = table(g)[0]; return t && { ...t, name: str(g.header).replace(/ Standings$/, '') }; }).filter(Boolean), chances, news: stories(j.news?.articles), report: j.article ? report(j.article) : null, odds };
}

// ---- days
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const dayOf = d => iso(d);
export const shift = (day, n) => { const [y, m, d] = day.split('-').map(Number); return iso(new Date(y, m - 1, d + n)); };
export const today = () => iso(new Date());
const ny = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
/** The feed files matches by New York date, so a local day can straddle two of its days. */
export function feedDays(day) { const [y, m, d] = day.split('-').map(Number), f = t => ny.format(t).replace(/\D/g, ''); return [...new Set([f(new Date(y, m - 1, d)), f(new Date(new Date(y, m - 1, d + 1) - 1000))])]; }

export const Feed = {
  async day(day, fresh) { const r = await Promise.all(feedDays(day).map(d => json(`${SITE}/all/scoreboard?dates=${d}&limit=1000`, fresh ? 0 : 25e3))); return uniq(r.flatMap(matches), m => m.id).filter(m => dayOf(m.date) === day).sort(byDate); },
  async detail(id, fresh) { const d = detail(await json(`${SITE}/all/summary?event=${encodeURIComponent(id)}`, fresh ? 0 : 20e3)); if (!d) throw new Refused('No details'); return d; },
  async leagues() { return list((await json(WEB + '/site/v2/leagues/dropdown?sport=soccer&limit=500', 24 * HOUR)).leagues).map(l => ({ id: str(l.id), slug: str(l.slug), name: nice[l.slug] || str(l.shortName) || str(l.name), logo: l.alternateId ? `${CDN}/leaguelogos/soccer/500/${l.alternateId}.png` : '' })); },
  async table(slug) { return table(await json(`${WEB}/v2/sports/soccer/${slug}/standings`, 60e3)); },
  async month(slug, ym) { return matches(await json(`${SITE}/${slug}/scoreboard?dates=${ym.replace('-', '')}&limit=400`, 60e3)).sort(byDate); },
  async bracket(slug) {
    const y = new Date().getFullYear(), get = n => json(`${SITE}/${slug}/scoreboard?dates=${n}&limit=900`, HOUR).then(matches).catch(() => []);
    const all = uniq((await Promise.all([get(y), get(y + 1)])).flat().filter(m => m.stage), m => m.id).sort((a, b) => b.date - a.date); if (!all.length) return [];
    // A gap of more than 120 days separates one season's knockouts from the next.
    const season = [all[0]]; for (const m of all.slice(1)) { if (season[season.length - 1].date - m.date < 120 * 86400e3) season.push(m); else break; }
    return ['Knockout play-offs', 'Round of 64', 'Round of 32', 'Round of 16', 'Quarter-finals', 'Semi-finals', 'Third place', 'Final'].map(st => {
      const ties = {}; for (const m of season.filter(x => x.stage === st).sort(byDate)) (ties[[m.home.team.id, m.away.team.id].sort().join()] ||= []).push(m);
      return [st, Object.values(ties).map(tie)];
    }).filter(([, t]) => t.length);
  },
  async leaders(slug) { return list((await json(`${SITE}/${slug}/statistics`, HOUR)).stats).map(c => ({ name: str(c.displayName), rows: list(c.leaders).filter(l => l.athlete).map(l => ({ id: str(l.athlete.id), name: str(l.athlete.displayName), team: team(l.athlete.team || {}), value: int(l.value) || 0, played: int((str(l.displayValue).match(/Matches: (\d+)/) || [])[1]) || 0 })) })).filter(c => c.rows.length); },
  async news(slug = 'all', id) { return stories((await json(`${SITE}/${slug}/news?limit=40${id ? '&team=' + id : ''}`, 5 * 60e3)).articles); },
  async team(id) {
    // The feed's own team address can't be read from a website, so the club's details come from its fixture list.
    const u = `${SITE}/all/teams/${id}/schedule`, got = await Promise.allSettled([json(u, 60e3), json(u + '?fixture=true', 60e3)]), [past, next] = got.map(r => r.value || {});
    if (got.every(r => r.status === 'rejected')) throw got[0].reason;
    const events = [...list(next.events), ...list(past.events)], mine = past.team || next.team;
    if (!mine) throw new Refused('Team not found');
    const seen = events.flatMap(e => list(e.competitions).flatMap(c => list(c.competitors))).find(c => str(c.team?.id) === id)?.team || {};
    // Home league: the national division a club plays most in, or the usual competition of a national side.
    const often = {}; for (const e of events) { const k = str(e.league?.slug); if (k && k !== 'club.friendly' && k !== 'fifa.friendly') often[k] = (often[k] || 0) + 1; }
    const order = Object.keys(often).sort((x, y) => often[y] - often[x]), slug = (!mine.isNational && order.find(k => /^[a-z]+\.\d$/.test(k))) || order[0] || '';
    const t = team({ ...seen, ...mine });
    // Clubs in black or white need their second colour, which only the league's matches carry.
    if (/^#(0{6}|f{6})$/i.test(t.color || '') && !t.alt && slug) t.alt = (await json(`${SITE}/${slug}/scoreboard`, HOUR).then(matches).catch(() => [])).flatMap(m => [m.home.team, m.away.team]).find(x => x.id === id)?.alt || t.alt;
    return { team: t, slug, league: str(events.find(e => e.league?.slug === slug)?.league?.name), standing: str(mine.standingSummary), results: matches(past).sort((x, y) => y.date - x.date), fixtures: matches(next).sort(byDate) };
  },
  async squad(slug, id) { return list((await json(`${SITE}/${slug || 'all'}/teams/${id}/roster`, HOUR)).athletes).map(a => ({ id: str(a.id), name: str(a.displayName), number: str(a.jersey), pos: str(a.position?.abbreviation), age: int(a.age), country: str(a.citizenship), stats: Object.fromEntries(list(a.statistics?.splits?.categories).flatMap(c => list(c.stats)).map(s => [s.name, int(s.value) || 0])) })); },
  async player(id, hint) {
    const base = `${WEB}/common/v3/sports/soccer`, bio = await json(`${base}/all/athletes/${id}`, HOUR), a = bio.athlete || {}, cc = str(a.team?.slug).split('.')[0], slug = hint || (cc ? cc + '.1' : 'all');
    const soft = (u, t) => json(u, t).catch(() => null), [over, log, hist] = await Promise.all([soft(`${base}/${slug}/athletes/${id}/overview`, 5 * 60e3), soft(`${base}/${slug}/athletes/${id}/gamelog`, 5 * 60e3), soft(`${base}/${slug}/athletes/${id}/bio`, HOUR)]);
    const st = over?.statistics, names = st?.displayNames || [], ln = log?.names || [], zip = (k, v) => Object.fromEntries(k.map((n, i) => [n, str((v || [])[i])]).filter(x => x[1] !== ''));
    return { id, slug, name: str(a.displayName), number: str(a.jersey), pos: str(a.position?.displayName), age: str(a.age), height: str(a.displayHeight), country: str(a.citizenship), flag: str(a.flag?.href), team: a.team?.id ? team(a.team) : null,
      seasons: list(st?.splits).map(s => ({ name: str(s.displayName), stats: zip(names, s.stats) })),
      log: uniq(list(log?.seasonTypes).flatMap(s => list(s.categories)).flatMap(c => list(c.events)).map(x => { const e = log.events?.[x.eventId]; return e && { id: str(e.id), date: time(e.gameDate), opponent: str(e.opponent?.displayName), logo: str(e.opponent?.logo), home: e.atVs !== '@', score: `${str(e.homeTeamScore)}-${str(e.awayTeamScore)}`, result: str(e.gameResult), stats: Object.fromEntries(ln.map((k, i) => [k, int((x.stats || [])[i]) || 0])) }; }).filter(Boolean), g => g.id).sort((x, y) => y.date - x.date),
      career: list(hist?.teamHistory).map(t => ({ name: str(t.displayName), logo: str(t.logo), years: str(t.seasons).replace('CURRENT', 'now').replace('-', ' – ') })), news: stories(over?.news) };
  },
  async search(q) {
    const e = encodeURIComponent(q.trim()), g = t => json(`${WEB}/common/v3/search?query=${e}&limit=20&type=${t}`, 60e3).then(j => list(j.items).filter(i => i.sport === 'soccer'));
    const [l, t, p] = await Promise.all([Feed.leagues().catch(() => []), g('team'), g('player')]);
    return [...l.filter(x => bare(x.name).includes(bare(q))).slice(0, 6).map(league => ({ is: 'L', league })), ...t.map(i => ({ is: 'T', team: team(i), slug: str(i.defaultLeagueSlug).toLowerCase() })),
      ...p.map(i => ({ is: 'P', id: str(i.id), name: str(i.displayName), team: str(list(i.teamRelationships)[0]?.displayName), slug: str(i.defaultLeagueSlug).toLowerCase(), flag: str(i.flag?.href), pos: str(i.position?.displayName) }))];
  },
  async form(slug) { const now = new Date(), ym = n => iso(new Date(now.getFullYear(), now.getMonth() + n, 1)).slice(0, 7), out = {}; const all = (await Promise.all([ym(-1), ym(0)].map(m => Feed.month(slug, m).catch(() => [])))).flat().filter(m => m.phase === 'done').sort(byDate);
    for (const m of all) for (const [s, o] of [[m.home, m.away], [m.away, m.home]]) if (s.score != null && o.score != null) out[s.team.id] = ((out[s.team.id] || '') + (s.score > o.score ? 'W' : s.score < o.score ? 'L' : 'D')).slice(-5); return out; },
  async round(slug) {
    const now = new Date(), ym = n => iso(new Date(now.getFullYear(), now.getMonth() + n, 1)).slice(0, 7), done = (await Promise.all([ym(0), ym(-1)].map(m => Feed.month(slug, m).catch(() => [])))).flat().filter(m => m.phase === 'done').sort((a, b) => b.date - a.date);
    if (!done.length) return { from: null, to: null, ds: [] }; const r = done.filter(m => done[0].date - m.date < 4 * 86400e3).slice(0, 16);
    return { from: r[r.length - 1].date, to: r[0].date, ds: (await Promise.all(r.map(m => Feed.detail(m.id).catch(() => null)))).filter(Boolean) };
  },
};
const nice = { 'esp.1': 'LaLiga', 'uefa.champions': 'Champions League', 'uefa.europa': 'Europa League', 'uefa.europa.conf': 'Conference League', 'eng.fa': 'FA Cup' };
function tie(games) {
  const A = games[0].home.team, B = games[0].away.team, sum = t => games.filter(m => m.scored).reduce((n, m) => n + (sideOf(m, t.id).score || 0), 0), g = games[games.length - 1], a = sum(A), b = sum(B), pa = sideOf(g, A.id).pens, pb = sideOf(g, B.id).pens;
  const over = g.phase === 'done' && (games.length === 2 || !g.leg || g.leg.startsWith('2'));
  const out = !over ? null : pa != null ? (pa > pb ? B : A) : a > b ? B : b > a ? A : g.home.winner ? g.away.team : g.away.winner ? g.home.team : null;
  return { games, any: games.some(m => m.scored), rows: [{ team: A, goals: a, pens: pa, out: out?.id === A.id }, { team: B, goals: b, pens: pb, out: out?.id === B.id }] };
}

// ---- fan posts: real posts from Bluesky's open search. Nothing here is written or summed up by the site.
const known = { 'Manchester City': 'Man City', 'Manchester United': 'Man United', 'Tottenham Hotspur': 'Tottenham', 'Wolverhampton Wanderers': 'Wolves', 'Brighton & Hove Albion': 'Brighton', 'Paris Saint-Germain': 'PSG', 'Nottingham Forest': 'Forest', 'Atlético Madrid': 'Atletico Madrid', 'Bayern Munich': 'Bayern', 'Borussia Dortmund': 'Dortmund', 'Crystal Palace': 'Palace', Internazionale: 'Inter', 'AC Milan': 'Milan' };
export function called(t) { if (known[t.name]) return known[t.name]; const n = t.name.replace(/^AFC /, ''), i = n.lastIndexOf(' '); return i >= 4 && /^(United|City|Town|Rovers|Wanderers|Albion|County|Athletic|FC|CF)$/.test(n.slice(i + 1)) ? n.slice(0, i) : n; }
/** Leaves out score bots, bare results and walls of hashtags: they aren't anyone's opinion. */
export function opinion(raw) {
  const t = raw.normalize('NFKC'), n = t.replace(/[#@]\S+/g, ' ').split(/\s+/).filter(w => /\p{L}/u.test(w)).length;
  if (n < 6 || (t.match(/#/g) || []).length > 4) return false;
  const bot = /^\W*(goal\b|full.?time|half.?time|kick.?off|ft\b|ht\b|line.?ups?|team news|starting xi|live\b|watch\b|preview|report|result|substitution|yellow card|red card|\d+')/i.test(t);
  return !(bot && n < 40) && !(/\d+\W{1,5}\d+/.test(t) && n < 9) && !/(betting tips?|free bets?|bet365|odds:|live ?stream|promo code)/i.test(t);
}
export const clean = t => t.replace(/fuck|shit|cunt|wank/gi, w => w[0] + '***').replace(/\n{3,}/g, '\n\n');
export function posts(j) {
  return list(j.posts).map(p => {
    const r = p.record || {}, w = p.author || {}, text = str(r.text).trim(), langs = Array.isArray(r.langs) ? r.langs : [];
    // Anything carrying a moderation label is left out, and so is anyone who asked not to be shown outside Bluesky.
    if (list(p.labels).length || list(w.labels).length || str(p.embed?.$type).includes('external') || text.includes('http') || (langs.length && !langs.some(l => str(l).startsWith('en'))) || !opinion(text)) return null;
    return { id: str(p.uri), name: str(w.displayName) || str(w.handle).split('.')[0], handle: str(w.handle), text: clean(text), at: time(r.createdAt), likes: int(p.likeCount) || 0, replies: int(p.replyCount) || 0, url: `https://bsky.app/profile/${str(w.did)}/post/${str(p.uri).split('/').pop()}` };
  }).filter(Boolean);
}
export async function fans(m, top, fresh) {
  const since = new Date(m.date - (m.phase === 'before' ? 96 : 4) * HOUR), until = new Date(+m.date + 72 * HOUR), q = `${called(m.home.team)} ${called(m.away.team)}`, per = {};
  const u = `https://api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(q)}&sort=${top ? 'top' : 'latest'}&limit=100&since=${since.toISOString()}&until=${until.toISOString()}`;
  return uniq(posts(await json(u, fresh ? 5e3 : 60e3, { side: true })), p => p.text).filter(p => (per[p.handle] = (per[p.handle] || 0) + 1) <= 2).slice(0, 40);
}
