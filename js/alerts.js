// What alerts say. Works out what happened between two looks at a match, and words it. Says the same as the Android app.
import { minute } from './ui.js';
import { minuteOf, GOALS, best } from './model.js';

const num = s => s.score || 0, by = (m, id) => (m.home.team.id === id ? m.home : m.away), of = (m, k) => m.events.filter(e => e.kind === k), name = e => e.full || e.who;
export const names = m => `${m.home.team.short} - ${m.away.team.short}`;
/** The side whose score just changed has its number in brackets. */
export const score = (m, hot) => { const n = s => (s === hot ? `[${num(s)}]` : num(s)); return `${m.home.team.short} ${n(m.home)} - ${n(m.away)} ${m.away.team.short}`; };
const at = (s, m) => minute(s || (/\d/.test(m.label) ? m.label : '')), put = (...l) => l.map(x => x.trim()).filter(Boolean).join('\n');

export const dropped = (o, m) => !!o && m.scored && (num(m.home) < num(o.home) || num(m.away) < num(o.away));
/** Did video review take a goal away in the last few minutes? */
export function video(d) { const now = Math.max(...d.lines.map(l => minuteOf(l.minute) ?? -1)); return d.lines.some(l => /^(GOAL OVERTURNED BY VAR|VAR Decision: No Goal)/.test(l.text) && now - (minuteOf(l.minute) ?? -99) <= 12); }

/** Each alert is [kind, headline, lines under it, team whose badge goes beside it]. `stars` are the players someone follows. */
export function changes(o, m, { stars = [], review = false, hide = false } = {}) {
  const out = []; if (!o) return out;
  if (o.phase === 'before' && m.phase === 'live') out.push(['kickoff', 'Match started', names(m)]);
  if (m.scored && !hide) {
    for (const k of ['home', 'away']) if (num(m[k]) > num(o[k])) {
      // The score can arrive before the scorer does. Then it is the team that is named, never the previous scorer.
      const s = m[k], g = m.events.filter(e => e.teamId === s.team.id && GOALS.includes(e.kind) && !e.shootout), e = g.length >= num(s) && g.at(-1), t = at('', m);
      out.push(['goals', `${s.team.short} scores!`, put(e && name(e) ? `${at(e.minute, m)} ${name(e)}${e.kind === 'pen' ? ' (Penalty)' : e.kind === 'own' ? ' (Own goal)' : ''}${e.kind !== 'own' && stars.includes(e.whoId) ? ' ⭐' : ''}` : t && `${t} ${s.team.short}`, score(m, s)), s.team]);
    }
    for (const k of ['home', 'away']) if (num(m[k]) < num(o[k])) out.push(['goals', review ? 'Score correction - VAR' : 'Score correction', score(m, m[k]), m[k].team]);
    const reds = of(m, 'red').slice(of(o, 'red').length), sent = reds.map(e => e.who), fresh = of(m, 'yellow').slice(of(o, 'yellow').length).filter(e => !sent.includes(e.who));
    for (const e of reds) { const t = by(m, e.teamId).team; out.push(['cards', `Red card - ${t.short}`, put(`${at(e.minute, m)} ${name(e)}`, score(m)), t]); }
    for (const s of [m.home, m.away]) { const g = fresh.filter(e => e.teamId === s.team.id); if (g.length) out.push(['yellow', `Yellow card - ${s.team.short}`, put(...g.map(e => `${at(e.minute, m)} ${name(e)}`), score(m)), s.team]); }
    if (o.label !== 'Penalties' && m.phase === 'live' && m.label === 'Penalties') out.push(['final', 'Penalty shoot-out', score(m)]);
    if (o.label !== 'Half time' && m.label === 'Half time') out.push(['final', 'Half time', score(m)]);
    if (o.phase !== 'done' && m.phase === 'done') out.push(['final', m.label === 'Full time' ? m.label : `Full time - ${m.label === 'Penalties' ? 'after penalties' : 'after extra time'}`, score(m) + (m.home.pens != null ? ` (${m.home.pens} - ${m.away.pens} on penalties)` : '')]);
  }
  if (o.phase !== 'off' && m.phase === 'off') out.push(['final', m.label, names(m)]); return out;
}

// Penalties given and missed are only in the full match feed, never in the list of scores.
const words = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').split(/[^a-z]+/).filter(w => w.length > 3);
/** The commentary spells clubs its own way ("Inter Milan"), so the side is found by the words they share. */
const sideNamed = (m, n) => { const fit = s => words(n).filter(w => words(`${s.team.name} ${s.team.short}`).some(x => x.startsWith(w))).length, h = fit(m.home), a = fit(m.away); return h === a ? null : h > a ? m.home : m.away; };
export function penalties(o, d, hide = false) {
  const m = d.match, now = { given: d.lines.filter(l => l.text.startsWith('Penalty conceded by')).sort((a, b) => a.seq - b.seq), missed: d.events.filter(e => e.kind === 'miss' && !e.shootout), no: d.lines.filter(l => l.text.includes('Decision: No Penalty')).sort((a, b) => a.seq - b.seq) }, out = [];
  const counts = { given: now.given.length, missed: now.missed.length, no: now.no.length }; if (!o || hide) return { counts, out };
  const l = now.given.at(-1), taken = Math.max(-1, ...d.lines.filter(x => x.type.startsWith('penalty')).map(x => x.seq));
  // One that has already been taken needs no warning: the goal or the miss says it.
  if (counts.given > o.given && l.seq > taken) { const x = l.text.slice(20).split(')')[0], cut = x.lastIndexOf('('), s = sideNamed(m, x.slice(cut + 1)), t = s && (s === m.home ? m.away : m.home).team; out.push(['pens', t ? `Penalty - ${t.short}` : 'Penalty', put(`${at(l.minute, m)} Foul by ${x.slice(0, cut).trim()}`, score(m)), t]); }
  for (const e of now.missed.slice(o.missed)) { const t = by(m, e.teamId).team; out.push(['pens', `${e.text.startsWith('Penalty saved') ? 'Saved' : 'Missed'} penalty - ${t.short}`, put(`${at(e.minute, m)} ${name(e)}`, score(m)), t]); }
  if (counts.no > o.no) { const x = now.no.at(-1), n = x.text.split('No Penalty ')[1]?.replace(/\.$/, '') || '', t = sideNamed(m, n)?.team; out.push(['pens', 'No penalty - VAR', put(`${at(x.minute, m)} ${t?.short || n}`, score(m)), t]); }
  return { counts, out };
}

/** "Match starts in 15 minutes", for a match in its last quarter of an hour. */
export function reminder(m, now = Date.now()) { const left = Math.ceil((m.date - now) / 60e3); return m.phase === 'before' && m.timeKnown && left >= 3 && left <= 16 ? ['soon', `Match starts in ${Math.min(15, left)} minutes`, names(m)] : null; }
/** Both teams have named their eleven. */
export const lineups = d => (d.match.phase === 'before' && d.lineups.filter(l => l.players.filter(p => p.starter).length === 11).length === 2 ? ['lineups', 'Lineups confirmed!', names(d.match)] : null);

/** What one followed player has done in a match, and what of it is new. `told` says which kinds the match's own alerts already cover. */
export function player(old, d, id, told = () => false, hide = false) {
  const m = d.match, l = d.lineups.find(x => x.players.some(p => p.id === id)); if (!l) return { keys: old, out: [] };
  const p = l.players.find(x => x.id === id), all = [p.starter ? ['start', 'In the starting lineup', true, true] : ['bench', 'Is a substitute', true, true]], add = (k, x, w, say = true) => all.push([k, `${at(x, m)} ${w}`.trim(), say]);
  if (p.subOn != null) add('on', p.subOn, 'Substituted on'); if (p.subOff != null) add('off', p.subOff, 'Substituted off');
  const ev = m.events.filter(e => !e.shootout), some = (k, f, w) => ev.filter(f).forEach((e, i) => add(k + i, e.minute, w(e), !told(e.kind)));
  some('goal', e => e.whoId === id && GOALS.includes(e.kind), e => ({ pen: 'Scored a penalty', own: 'Own goal' })[e.kind] || 'Scored');
  ev.filter(e => e.kind === 'goal' && e.other && e.other === p.name).forEach((e, i) => add('assist' + i, e.minute, 'Assist'));
  for (const [k, w] of [['miss', 'Missed a penalty'], ['yellow', 'Yellow card'], ['red', 'Red card']]) some(k, e => e.whoId === id && e.kind === k, () => w);
  if (m.phase === 'done' && p.rating != null) all.push(['rating', best(d)?.player.id === id ? `🔥 Player of the match (${p.rating.toFixed(1)})` : `Player rating (${p.rating.toFixed(1)})`, true]);
  const young = m.phase === 'before' || (m.phase === 'live' && (minuteOf(m.clock) ?? 99) <= 5), team = by(m, l.teamId).team;
  const out = all.filter(([k, , say, early]) => say && (early ? young && !old?.includes(k) : !hide && old && !old.includes(k))).map(([, t]) => ['players', p.name, `${t}\n${m.phase === 'before' || hide ? names(m) : score(m)}`, team]);
  // A goal taken away is forgotten, so the next one still counts as new.
  return { keys: [...new Set([...(old || []).filter(k => !/^(goal|assist)/.test(k)), ...all.map(a => a[0])])], out };
}
