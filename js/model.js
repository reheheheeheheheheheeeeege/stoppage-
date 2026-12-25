// The site's own estimates, worked out from public match facts. Labelled as estimates wherever they show.
export const minuteOf = s => { const m = /\d+/.exec(s || ''); return m ? +m[0] : null; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const GOALS = ['goal', 'pen', 'own'];

/** Chance that a shot from this spot goes in. x runs 0..100 towards the goal, y 0..100 across. */
export function xg(x, y, header, penalty) {
  if (penalty) return 0.76;
  const dx = (100 - x) * 1.05, dy = (y - 50) * 0.68; let a = Math.atan2(7.32 * dx, dx * dx + dy * dy - 3.66 * 3.66); if (a < 0) a += Math.PI;
  return clamp(1 / (1 + Math.exp(-(-1.04 + 1.5 * a - 0.11 * Math.hypot(dx, dy) - (header ? 0.9 : 0)))), 0.01, 0.9);
}
export const isExtra = m => /AET|PEN/.test(m.status);
export function minutes(on, off, m) { const end = m.phase === 'live' ? minuteOf(m.clock) ?? 45 : isExtra(m) ? 120 : 90; return clamp((minuteOf(off) ?? end) - (minuteOf(on) ?? 0), 1, 120); }
const isDef = p => p.startsWith('CD') || ['LB', 'RB', 'D', 'SW', 'LWB', 'RWB'].includes(p);
const sum = w => w.reduce((t, r) => t + r.by, 0);

/** Everything that moves a player's rating, one line each. The rating is these added together, so the explanation can never disagree with the number. */
export function why(pos, s, mins, conceded, margin, starter) {
  const n = k => Math.max(0, s[k] || 0), back = isDef(pos), keeper = pos === 'G', out = [{ text: 'Everyone starts here', by: 6.3 }];
  const add = (c, each, one, many) => { if (c > 0) out.push({ text: c === 1 ? one : `${c} ${many}`, by: c * each }); }, goals = n('totalGoals'), assists = n('goalAssists');
  add(goals, back ? 1.2 : 1, '1 goal', 'goals'); add(assists, 0.7, '1 assist', 'assists');
  add(n('chancesCreated') - assists, 0.15, assists ? '1 other chance created' : '1 chance created', assists ? 'other chances created' : 'chances created');
  add(n('shotsOnTarget') - goals, 0.15, '1 shot on target, not scored', 'shots on target, not scored'); add(n('totalShots') - n('shotsOnTarget'), -0.04, '1 shot off target or blocked', 'shots off target or blocked');
  if (keeper) add(n('saves'), 0.25, '1 save', 'saves');
  if ((keeper || back) && conceded === 0 && mins >= 60) out.push({ text: 'Clean sheet', by: 0.7 });
  if (keeper) add(conceded, -0.3, '1 goal let in', 'goals let in'); else if (back) add(conceded, -0.15, '1 goal let in by the team, as a defender', 'goals let in by the team, as a defender');
  add(n('foulsSuffered'), 0.06, '1 foul won', 'fouls won'); add(n('foulsCommitted'), -0.08, '1 foul given away', 'fouls given away'); add(n('offsides'), -0.05, 'Offside once', 'times offside');
  add(n('yellowCards'), -0.25, 'Yellow card', 'yellow cards'); add(n('redCards'), -1.5, 'Red card', 'red cards'); add(n('ownGoals'), -1, 'Own goal', 'own goals');
  if (margin) out.push({ text: `Team ${margin > 0 ? 'ahead' : 'behind'} by ${Math.abs(margin)}${Math.abs(margin) > 3 ? ' (counts as 3)' : ''}`, by: clamp(margin, -3, 3) * 0.12 });
  if (!starter && mins < 20) out.push({ text: `Only ${mins} min played, so less swing`, by: (sum(out) - 6) * -0.2 });
  const r = sum(out); if (r > 10) out.push({ text: '10 is the highest rating', by: 10 - r }); else if (r < 3) out.push({ text: '3 is the lowest rating', by: 3 - r });
  return out;
}
export const total = sum;
export const rating = w => clamp(Math.round(sum(w) * 10 + 1e-9) / 10, 3, 10);
export function inShort(w) {
  const low = t => (/^\p{L}/u.test(t) ? t[0].toLowerCase() + t.slice(1) : t), mv = w.slice(1), up = mv.filter(r => r.by >= 0.1).sort((a, b) => b.by - a.by).slice(0, 2), down = mv.filter(r => r.by <= -0.1).sort((a, b) => a.by - b.by)[0];
  return [up.length && `Helped most by: ${up.map(r => low(r.text)).join(' and ')}.`, down && `Hurt most by: ${low(down.text)}.`].filter(Boolean).join(' ') || 'A quiet match: nothing moved the rating much.';
}

/** Pressure minute by minute: above zero the home side is on top, below zero the away side. */
export function momentum(d) {
  const end = clamp(Math.max(1, ...d.lines.map(l => minuteOf(l.minute) || 0)), 1, 120), raw = Array(end + 1).fill(0); let any = false;
  for (const l of d.lines) {
    const t = l.type, w = t.startsWith('goal') || t.startsWith('penalty') ? 4 : /on-target|woodwork/.test(t) ? 3 : t.includes('off-target') ? 2 : t.includes('shot-blocked') ? 1.6 : t === 'corner-awarded' ? 1.2 : 0, m = minuteOf(l.minute);
    if (!w || m == null) continue; any = true; raw[Math.min(m, end)] += l.team === d.match.home.team.name ? w : -w;
  }
  if (!any) return [];
  const sm = raw.map((_, i) => { let v = 0; for (let k = -5; k <= 5; k++) if (raw[i + k] !== undefined) v += raw[i + k] * Math.exp((-k * k) / 8); return v; }), top = Math.max(0.01, ...sm.map(Math.abs)); return sm.map(v => v / top);
}

const goalsOf = (p, id) => (p.home.id === id ? [p.hs, p.as] : [p.as, p.hs]);
export const outcome = (p, id) => { const [f, a] = goalsOf(p, id); return f > a ? 'W' : f < a ? 'L' : 'D'; };
/** Short facts, each one counted from the results shown on the page. */
export function insights(d) {
  const out = [], h = d.match.home.team, a = d.match.away.team;
  for (const [t, last] of [[h, d.lastHome], [a, d.lastAway]]) {
    if (last.length < 3) continue; const r = last.map(p => outcome(p, t.id)), run = f => { const i = r.findIndex(x => !f(x)); return i < 0 ? r.length : i; }, say = s => out.push([t, `${t.name} ${s}`]);
    const w = run(x => x === 'W'), u = run(x => x !== 'L'), nw = run(x => x !== 'W'), l = run(x => x === 'L');
    if (w >= 3) say(`have won their last ${w} matches.`); else if (l >= 3) say(`have lost their last ${l} matches.`); else if (u >= 4) say(`are unbeaten in ${u}.`); else if (nw >= 4) say(`are without a win in ${nw}.`);
    const g = last.map(p => goalsOf(p, t.id)), f = g.reduce((n, x) => n + x[0], 0), c = g.reduce((n, x) => n + x[1], 0), dry = g.findIndex(x => x[0] > 0);
    if (f >= last.length * 2) say(`have scored ${f} goals in their last ${last.length}.`); if (c <= 2) say(`have let in only ${c} in their last ${last.length}.`); else if (c >= last.length * 2) say(`have conceded ${c} in their last ${last.length}.`);
    const dr = dry < 0 ? last.length : dry; if (dr >= 2) say(`haven't scored in ${dr} matches.`);
  }
  const n = d.h2h.length; if (n >= 3) {
    if (!d.h2h.some(p => outcome(p, h.id) === 'W')) out.push([a, `${h.name} haven't beaten ${a.name} in their last ${n} meetings.`]); if (!d.h2h.some(p => outcome(p, a.id) === 'W')) out.push([h, `${a.name} haven't beaten ${h.name} in their last ${n} meetings.`]);
    const g = d.h2h.reduce((t, p) => t + p.hs + p.as, 0) / n; if (g >= 3) out.push([h, `Their last ${n} meetings averaged ${g.toFixed(1)} goals.`]);
  }
  return out;
}
export function best(d) { let b = null, v = 0; for (const l of d.lineups) for (const p of l.players) if (p.rating != null) { const s = l.teamId === d.match.home.team.id ? d.match.home : d.match.away, x = p.rating + (s.winner ? 0.05 : 0); if (x > v) { v = x; b = { player: p, side: s }; } } return b; }
/** Best eleven of a round in a 4-3-3, from the site's own ratings. */
export function eleven(ds) {
  const all = ds.flatMap(d => d.lineups.flatMap(l => l.players.filter(p => p.starter && p.rating != null).map(player => ({ player, team: (l.teamId === d.match.home.team.id ? d.match.home : d.match.away).team })))).sort((a, b) => b.player.rating - a.player.rating);
  const line = p => (p.pos === 'G' ? 0 : isDef(p.pos) ? 1 : p.pos.startsWith('F') || ['LF', 'RF', 'CF', 'S', 'AM-L', 'AM-R', 'LW', 'RW'].includes(p.pos) ? 3 : 2); return [[0, 1], [1, 4], [2, 3], [3, 3]].flatMap(([l, n]) => all.filter(x => line(x.player) === l).slice(0, n));
}
/** Splits the ten outfield players into the formation's lines, left to right as the team sees it. */
export function rows(l) {
  const st = l.players.filter(p => p.starter).sort((a, b) => a.place - b.place); if (st.length < 11) { const o = []; for (let i = 0; i < st.length; i += 4) o.push(st.slice(i, i + 4)); return o; }
  const depth = p => (p.pos === 'G' ? 0 : p.pos.startsWith('CD') || ['LB', 'RB', 'D', 'SW'].includes(p.pos) ? 1 : ['LWB', 'RWB'].includes(p.pos) ? 1.4 : p.pos.startsWith('DM') ? 2 : p.pos.startsWith('AM') ? 4 : p.pos.startsWith('F') || p.pos.startsWith('CF') || ['LF', 'RF', 'S', 'LW', 'RW'].includes(p.pos) ? 5 : 3), across = p => (p.pos.endsWith('-L') ? -1 : p.pos.endsWith('-R') ? 1 : p.pos.startsWith('L') ? -2 : p.pos.startsWith('R') ? 2 : 0);
  const k = st.find(p => p.pos === 'G') || st[0], rest = st.filter(p => p !== k).sort((a, b) => depth(a) - depth(b)); let f = l.formation.split('-').map(Number); if (f.reduce((a, b) => a + b, 0) !== 10) f = [4, 3, 3]; let i = 0; return [[k], ...f.map(n => rest.slice(i, (i += n)).sort((a, b) => across(a) - across(b)))];
}

// ---- win chance, minute by minute: starts from the prices at kick-off, then follows the score, red cards and the time left
const poisson = r => { const p = [Math.exp(-r)]; for (let i = 1; i <= 10; i++) p.push((p[i - 1] * r) / i); return p; };
export function from(home, away, h, a) { const x = poisson(h), y = poisson(a); let w = 0, d = 0, l = 0; x.forEach((p, i) => y.forEach((q, j) => { const g = home + i - away - j; if (g > 0) w += p * q; else if (g === 0) d += p * q; else l += p * q; })); const t = w + d + l; return { home: w / t, draw: d / t, away: l / t }; }
export function rates(c) { if (!c) return [1.5, 1.2]; let b, miss = 9; for (let i = 4; i <= 80; i++) for (let k = 4; k <= 80; k++) { const f = from(0, 0, i * 0.05, k * 0.05), e = (f.home - c.home) ** 2 + (f.draw - c.draw) ** 2 + (f.away - c.away) ** 2; if (e < miss) { miss = e; b = [i * 0.05, k * 0.05]; } } return b; }
const kept = new WeakMap();
export function winStory(d) { if (!kept.has(d)) kept.set(d, story(d)); return kept.get(d); }
function story(d) {
  const m = d.match; if (!m.scored) return null; const H = m.home.team.id, A = m.away.team.id;
  const ev = d.events.filter(e => !e.shootout && (GOALS.includes(e.kind) || e.kind === 'red') && minuteOf(e.minute) != null), cnt = (l, id) => l.filter(e => GOALS.includes(e.kind) && e.teamId === id).length;
  // The graph is only honest if the goals the feed lists add up to the score.
  if (cnt(ev, H) !== (m.home.score || 0) || cnt(ev, A) !== (m.away.score || 0)) return null;
  const extra = isExtra(m) || minuteOf(m.clock) > 90, end = m.phase === 'done' ? (extra ? 120 : 90) : clamp(minuteOf(m.clock) ?? 45, 0, 120), [rh, ra] = rates(d.chances);
  const at = (t, seen) => { const red = id => Math.min(3, seen.filter(e => e.kind === 'red' && e.teamId === id).length), hr = red(H), ar = red(A), left = Math.max(0.02, ((t > 90 ? 120 : 90) - t) / 90); return from(cnt(seen, H), cnt(seen, A), rh * left * 0.65 ** hr * 1.35 ** ar, ra * left * 0.65 ** ar * 1.35 ** hr); };
  const points = Array.from({ length: end + 1 }, (_, t) => ({ t, c: at(t, ev.filter(e => minuteOf(e.minute) <= t)) }));
  if (m.phase === 'done') { const h = m.home.pens ?? m.home.score ?? 0, a = m.away.pens ?? m.away.score ?? 0; points[end] = { t: end, c: { home: +(h > a), draw: +(h === a), away: +(h < a) } }; }
  const turns = ev.map((e, i) => { const t = minuteOf(e.minute), b = at(t, ev.slice(0, i)), a = at(t, ev.slice(0, i + 1)), home = a.home - b.home > a.away - b.away; return { e, team: home ? m.home.team : m.away.team, before: home ? b.home : b.away, after: home ? a.home : a.away, by: home ? a.home - b.home : a.away - b.away }; });
  return { points, turns, now: points[end].c };
}
export const percent = v => (v >= 0.995 ? 'over 99%' : v < 0.005 ? 'under 1%' : Math.round(v * 100) + '%');
const lastName = n => n.split(' ').pop();
export function told(d, s) {
  const m = d.match, f = s.points[0].c, h = m.home.team.short, a = m.away.team.short, t = s.turns.length ? s.turns.reduce((x, y) => (y.by > x.by ? y : x)) : null, w = { red: 'red card', own: 'own goal', pen: 'penalty', goal: 'goal' };
  const turn = t && t.by >= 0.05 ? ` The biggest turn was ${lastName(t.e.who)}'s ${w[t.e.kind]} (${t.e.minute}). It took ${t.team.short} from ${percent(t.before)} to ${percent(t.after)}.` : '';
  if (m.phase === 'done') { const x = m.home.pens ?? m.home.score ?? 0, y = m.away.pens ?? m.away.score ?? 0; if (x === y) return `It ended level. The chance of a draw at kick-off was ${percent(f.draw)}.` + turn; const c = x > y ? f.home : f.away; return `${x > y ? h : a} had a ${percent(c)} chance at kick-off and won${c < 0.3 ? ', against the odds' : ''}.` + turn; }
  const n = s.now, top = Math.max(n.home, n.draw, n.away); return (top === n.draw ? `A draw is the most likely result from here, at ${percent(n.draw)}.` : `${top === n.home ? h : a} are the most likely winners from here, at ${percent(top)}. At kick-off it was ${percent(top === n.home ? f.home : f.away)}.`) + turn;
}
export function standing(m) {
  const h = m.home.score || 0, a = m.away.score || 0, hi = Math.max(h, a), lo = Math.min(h, a), top = (h > a ? m.home : m.away).team.short, p = m.home.pens, q = m.away.pens || 0, pens = p != null ? `, and ${(p > q ? m.home : m.away).team.short} won ${Math.max(p, q)}-${Math.min(p, q)} on penalties` : '';
  const mn = minuteOf(m.clock), t = m.label === 'Half time' ? ' at half time' : mn != null ? ` after ${mn} minutes` : ''; return m.phase === 'done' ? (h === a ? `It finished ${h}-${a}${pens}.` : `${top} won ${hi}-${lo}.`) : h === a ? `It's ${h}-${a}${t}.` : `${top} lead ${hi}-${lo}${t}.`;
}
export function lately(d) { const now = minuteOf(d.match.clock); if (now == null) return ''; const s = d.shots.filter(x => minuteOf(x.minute) > now - 15); if (s.length < 2) return ''; const h = s.filter(x => x.home).length, a = s.length - h; return h === a ? `Both sides have had ${h} shots in the last 15 minutes.` : `${(h > a ? d.match.home : d.match.away).team.short} have had ${Math.max(h, a)} of the last ${s.length} shots.`; }
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export function priced(p, way) { if (p == null) return '–'; const x = p > 0 ? p / 100 : 100 / -p; if (way === 0) return p > 0 ? '+' + p : '' + p; if (way === 1) return (x + 1).toFixed(2); const n = p > 0 ? p : 100, m = p > 0 ? 100 : -p, k = gcd(n, m); return `${n / k}/${m / k}`; }
