// Small shared pieces: safe HTML, icons, colours, dates, saved settings.
import { CDN, iso, shift, today, dayOf } from './feed.js';

// ---- html: everything put into a template is escaped unless it came from a template itself
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const put = v => (v == null || v === false || v === true ? '' : Array.isArray(v) ? v.map(put).join('') : v instanceof Raw ? v.s : esc(v));
export const h = (s, ...v) => new Raw(s.reduce((o, x, i) => o + put(v[i - 1]) + x));
export const safe = u => (/^https:\/\//i.test(u || '') ? u : '');

// ---- icons, drawn for Stoppage
const P = {
  House: 'M4 11.5L12 4.5l8 7 M6 10v9.5h4.5v-5.5h3v5.5H18V10', Pulse: 'M12 10.5a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0 -3 M8.3 8.3a5.2 5.2 0 0 0 0 7.4 M15.7 8.3a5.2 5.2 0 0 1 0 7.4 M5.5 5.5a9.2 9.2 0 0 0 0 13 M18.5 5.5a9.2 9.2 0 0 1 0 13', News: 'M4 5h12.5v14H6a2 2 0 0 1 -2 -2z M16.5 9H20v8a2 2 0 0 1 -2 2h-1.5 M7 8.5h6.5 M7 12h6.5 M7 15.5h4',
  Star: 'M12 3.8l2.5 5.2 5.7 .8 -4.1 4 1 5.7 -5.1 -2.7 -5.1 2.7 1 -5.7 -4.1 -4 5.7 -.8z', Shield: 'M12 3.5l7 2.5v5.5c0 4.5 -3 7.5 -7 9c-4 -1.5 -7 -4.5 -7 -9V6z', Search: 'M10.8 4.3a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0 -13 M15.6 15.6l4.4 4.4', Calendar: 'M4 6h16v14H4z M4 10h16 M8 3.5v4 M16 3.5v4',
  Back: 'M14.5 5l-7 7 7 7', Forward: 'M9.5 5l7 7 -7 7', Down: 'M6 9.5l6 6 6 -6', Up: 'M6 14.5l6 -6 6 6', Share: 'M12 15V4 M8 7.5L12 3.7l4 3.8 M6 11v8.5h12V11', Bell: 'M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15z M10 20.5h4', Close: 'M6 6l12 12 M18 6L6 18', Plus: 'M12 5v14 M5 12h14',
  Gear: 'M4 7h9 M17.5 7H20 M15.2 4.8a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0 -4.4 M4 17h2.5 M11 17h9 M8.8 14.8a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0 -4.4', Swap: 'M7 20V6 M3.5 9.5L7 6l3.5 3.5 M17 4v14 M13.5 14.5L17 18l3.5 -3.5', Shirt: 'M8.5 4L3.5 7l1.8 4 2.2 -.8V20h9v-9.8l2.2 .8 1.8 -4 -5 -3c-.6 1.5 -1.8 2.3 -3.5 2.3S9.1 5.5 8.5 4z',
  Voice: 'M5 9.5v5h3l4.5 4V5.5L8 9.5z M15.5 9.5a3.5 3.5 0 0 1 0 5 M17.8 7a7 7 0 0 1 0 10', Tv: 'M3.5 6h17v11h-17z M8.5 20.5h7', Bin: 'M5 7h14 M9.5 7V4.5h5V7 M7 7l.8 13h8.4L17 7',
};
export const icon = (n, s = 22, color = '', full = false, cls = '') => h`<svg class="i ${full ? 'f' : ''} ${cls}" width="${s}" height="${s}" viewBox="0 0 24 24" aria-hidden="true" style="${color ? 'color:' + color : ''}"><path d="${P[n]}"/></svg>`;
export const round = (n, label, act, { full = false, color = '' } = {}) => h`<button class="round" data-act="${act}" aria-label="${label}" title="${label}"><span>${icon(n, 20, color, full)}</span></button>`;
export const pill = (text, act, { on = false, ic = '', full = false } = {}) => h`<button class="pill ${on ? 'on' : ''} ${full ? 'full' : ''}" data-act="${act}">${ic && icon(ic, 17)}${text}</button>`;
export const star = (on, name, act) => round('Star', `${on ? 'Stop following' : 'Follow'} ${name}`, act, { full: on, color: on ? 'var(--yellow)' : '' });
export const tabs = (names, at, act, key = act) => h`<div class="tabs ${names.length <= 3 && names.every(n => n.length < 13) ? 'even' : ''}" role="tablist" data-keep="${key}">${names.map((n, i) => h`<button role="tab" aria-selected="${String(n === at || i === at)}" data-act="${act}" data-v="${typeof at === 'number' ? i : n}">${n}</button>`)}</div>`;
export const empty = (t, s, action) => h`<div class="empty"><h2 class="head">${t}</h2><p>${s}</p>${action}</div>`;
export const spin = h`<div class="spin" role="img" aria-label="Loading"></div>`;
export const heading = (t, more) => h`<h2 class="heading"><span>${t}</span>${more}</h2>`;
export const top = (title, end) => h`<header class="top">${round('Back', 'Back', 'back')}<h1 class="head g1 cut" style="padding:0 6px">${title}</h1>${end}</header>`;

// ---- crests: the version made for dark backgrounds, then the ordinary one, then a spare, then a plain shield
const bad = new Set();
const thumb = (u, px) => (u.startsWith('https://a.espncdn.com/') && !u.includes('/combiner') ? `https://a.espncdn.com/combiner/i?img=${u.slice(22)}&w=${px}&h=${px}` : u);
export function crest(url, s, spare = '', cls = '') {
  const t = [...(!url || url.includes('default') ? [] : url.includes('/500/') ? [url.replace('/500/', '/500-dark/'), url] : [url]), spare].filter(u => safe(u)).map(u => thumb(u, s > 60 ? 220 : 144)).filter(u => !bad.has(u));
  if (!t.length) return icon('Shield', s, 'var(--faint)', false, cls);
  const white = /league.*\/500(-dark)?\/(22|2410)\.png/.test(t[0]); return h`<img class="crest ${white ? 'white' : ''} ${cls}" src="${t[0]}" data-next="${t.slice(1).join(' ')}" data-s="${s}" width="${s}" height="${s}" alt="" loading="lazy" decoding="async">`;
}
document.addEventListener('error', e => {
  const i = e.target; if (!i.classList?.contains('crest')) { if (i.closest?.('.face')) { if (navigator.onLine) { bad.add(i.src); dispatchEvent(new Event('noface')); } else i.remove(); return; } if (i.tagName === 'IMG') i.remove(); return; }
  if (navigator.onLine) bad.add(i.src); const n = (i.dataset.next || '').split(' ').filter(Boolean); i.classList.remove('white');
  if (n.length) { i.dataset.next = n.slice(1).join(' '); i.src = n[0]; } else i.outerHTML = icon('Shield', i.dataset.s, 'var(--faint)');
}, true);

// ---- team colours, chosen so white type stays readable and the two sides never look alike
const rgb = x => [1, 3, 5].map(i => parseInt(x.slice(i, i + 2), 16) / 255), hx = c => '#' + c.map(v => Math.round(Math.min(1, Math.max(0, v)) * 255).toString(16).padStart(2, '0')).join('');
const lum = c => { const [r, g, b] = c.map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }, mix = (c, to, k) => c.map(v => v + (to - v) * k), gap = (a, b) => { const x = rgb(a), y = rgb(b); return x.reduce((t, v, i) => t + (v - y[i]) ** 2, 0); };
export const Kit = {
  deep(x) { let c = rgb(x), i = 0; while (lum(c) > 0.13 && i++ < 24) c = mix(c, 0, 0.08); return hx(c); },
  bright(x) { const o = rgb(x), m = Math.max(...o); let c = m < 0.05 || lum(o) >= 0.24 ? o : o.map(v => v / m), i = 0; while (lum(c) < 0.24 && i++ < 24) c = mix(c, 1, 0.09); return hx(c); },
  dark: x => lum(rgb(x)) > 0.45,
  base(t) { const a = t?.color, b = t?.alt; if (!a) return b || '#4f6b8a'; const l = lum(rgb(a)), k = b ? lum(rgb(b)) : 1; return (l > 0.85 || l < 0.004) && b && k >= 0.004 && k <= 0.85 ? b : a; },
  pair(H, A) { const x = this.base(H), ok = y => y && gap(this.deep(x), this.deep(y)) > 0.05 && gap(this.bright(x), this.bright(y)) > 0.05; return [x, [this.base(A), A.alt, A.color, '#4f6b8a'].find(ok) || '#b98a2e']; },
};
const shirt = (n, color, s) => { const ink = Kit.dark(color) ? '#10151c' : '#fff'; return h`<span class="jersey" style="width:${s}px;height:${s}px;color:${ink}"><svg viewBox="0 0 100 100" aria-hidden="true"><path d="M33 6C40 17 60 17 67 6L97 22L87 46L77 41V95H23V41L13 46L3 22Z" fill="${color}" stroke="${ink}" stroke-opacity=".35" stroke-width="${100 / s}"/><path d="M23 41L27 24M77 41L73 24" stroke="${ink}" stroke-opacity=".3" stroke-width="${100 / s}"/></svg><b style="font-size:${s * 0.42}px">${n}</b></span>`; };
// ---- player photos: free ones from Wikimedia Commons, cut to the face, or the score feed's own
let faces = {}, credits = null;
export const loadFaces = async () => { const r = await fetch('data/faces.json'); if (r.ok) faces = await r.json(); };
export const loadCredits = async () => (credits ||= await fetch('data/credits.json').then(r => (r.ok ? r.json() : {})));
const widths = [120, 250, 330, 500, 960], wiki = (f, w) => { const [a, b, name] = [f[0], f.slice(0, 2), encodeURIComponent(f.slice(3))]; return `https://thumb.wikimedia.org/wikipedia/commons/thumb/${a}/${b}/${name}/${w}px-${name}`; };
/** A round photo, or nothing when there isn't one. */
export function face(id, color, s) {
  const f = Object.hasOwn(faces, id) && faces[id]; if (!f) return '';
  const px = s * Math.min(3, devicePixelRatio || 1), box = h`width:${s}px;height:${s}px;background:${color}`;
  if (f === 1) { const u = `https://a.espncdn.com/combiner/i?img=/i/headshots/soccer/players/full/${id}.png&w=${px > 160 ? 400 : 200}&h=${px > 160 ? 290 : 145}`; return bad.has(u) ? '' : h`<span class="face" style="${box}"><img src="${u}" alt="" decoding="async" style="height:100%;left:50%;transform:translateX(-50%)"></span>`; }
  // x, y and size of the face as thousandths of the photo's width, then the widest copy there is.
  const [file, x, y, z, most] = f, w = widths.find(v => v >= (px * 1000) / z && v <= most) || most, u = wiki(file, w); if (bad.has(u)) return '';
  return h`<span class="face" style="${box}"><img src="${u}" alt="" decoding="async" referrerpolicy="no-referrer" style="width:${100000 / z}%;left:${(-100 * x) / z}%;top:${(-100 * y) / z}%"></span>`;
}
/** The player's photo, or a shirt in club colours with the squad number. */
export const jersey = (n, color, s, id) => (id && face(id, color, s)) || shirt(n, color, s);
export const credit = id => { const f = Object.hasOwn(faces, id) && faces[id]; if (!f || f === 1) return ''; const c = credits?.[id]; return h`<p class="tiny c" style="padding:12px 26px 24px">Photo: <a class="livec" href="https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f[0].slice(3))}" target="_blank" rel="noopener noreferrer">${c?.[0] || 'Wikimedia Commons'}</a>${c?.[1] && `, ${c[1]}`}, cropped</p>`; };
export const rate = r => h`<span class="rate" style="background:${r >= 9 ? '#2c7be5' : r >= 7 ? '#1f8a4c' : r >= 6 ? '#b06a00' : '#c43c42'}">${r.toFixed(1)}</span>`;
export const dots = f => h`<span class="dots" role="img" aria-label="Form ${[...f].map(c => ({ W: 'won', L: 'lost', D: 'drew' }[c])).join(', ')}">${[...f].map(c => h`<i style="background:var(--${{ W: 'win', L: 'loss', D: 'draw' }[c]})">${c}</i>`)}</span>`;
const ball = (c, miss) => { const p = [0, 1, 2, 3, 4].map(i => { const a = ((-90 + i * 72) * Math.PI) / 180; return [Math.cos(a), Math.sin(a)]; }); return h`<circle cx="50" cy="50" r="46" fill="${c}"/><path d="M${p.map(([x, y]) => `${50 + 17 * x} ${50 + 17 * y}`).join('L')}Z" fill="#000c00"/><path d="${p.map(([x, y]) => `M${50 + 17 * x} ${50 + 17 * y}L${50 + 44 * x} ${50 + 44 * y}`).join('')}" stroke="#000c00" stroke-width="7"/>${miss && h`<path d="M10 90L90 10" stroke="#ff4d57" stroke-width="12"/>`}`; };
export const mark = (k, s = 17) => { const n = { goal: 'Goal', pen: 'Goal', own: 'Own goal', miss: 'Missed penalty', yellow: 'Yellow card', red: 'Red card', sub: 'Substitution', var: 'Video review' }[k]; if (!n) return ''; return h`<svg width="${s}" height="${s}" viewBox="0 0 100 100" role="img" aria-label="${n}" style="display:block;flex:none" fill="none">${k === 'yellow' || k === 'red' ? h`<rect x="22" y="8" width="56" height="84" rx="10" fill="var(--${k})"/>` : k === 'sub' ? h`<g stroke-width="12" stroke-linecap="round"><path d="M27 88V12M7 34L27 12L47 34" stroke="var(--live)"/><path d="M73 12V88M53 66L73 88L93 66" stroke="var(--red)"/></g>` : k === 'var' ? h`<rect x="8" y="22" width="84" height="56" rx="10" stroke="var(--soft)" stroke-width="10"/>` : ball(k === 'own' ? '#ff4d57' : k === 'miss' ? '#8ca38f' : '#fff', k === 'miss')}</svg>`; };

// ---- words and dates
const lang = navigator.language || 'en';
export const clock = d => d.toLocaleTimeString(lang, { hour: 'numeric', minute: '2-digit' });
const local = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const dayName = s => { const t = today(); return s === t ? 'Today' : s === shift(t, -1) ? 'Yesterday' : s === shift(t, 1) ? 'Tomorrow' : local(s).toLocaleDateString(lang, s.slice(0, 4) === t.slice(0, 4) ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short', year: 'numeric' }); };
export const monthName = ym => local(ym + '-01').toLocaleDateString(lang, { month: 'long', year: 'numeric' });
export const shortDay = d => d.toLocaleDateString(lang, { day: 'numeric', month: 'short' });
export const ago = d => { if (!d) return ''; const m = Math.floor((Date.now() - d) / 60e3); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.floor(m / 60)} h ago` : m < 10080 ? `${Math.floor(m / 1440)} d ago` : dayName(dayOf(d)); };
export const until = d => { const m = Math.floor((d - Date.now()) / 60e3); return m < 1 ? 'now' : m < 60 ? `in ${m} min` : m < 2880 ? `in ${Math.floor(m / 60)} h ${m % 60} min` : `in ${Math.floor(m / 1440)} days`; };
export const minute = s => { const t = s.replace("'+", '+'); return t.includes('+') && !t.endsWith("'") ? t + "'" : t; };
export const last = n => n.split(' ').pop();

// ---- saved on this device only
const starting = ['eng.1', 'esp.1', 'uefa.champions', 'usa.1', 'mex.1', 'eng.fa', 'eng.league_cup', 'esp.copa_del_rey', 'uefa.europa', 'uefa.europa.conf', 'concacaf.leagues.cup', 'ita.1', 'ger.1', 'fra.1', 'fifa.world'];
const base = { teams: [], leagues: starting, players: [], pinned: [], closed: [], muted: [], elevens: [], seen: {}, welcomed: false, hide: false, odds: true, way: 0, alerts: ['kickoff', 'goals', 'cards', 'final'], notify: false };
export const S = (() => { try { return { ...structuredClone(base), ...JSON.parse(localStorage.getItem('stoppage') || '{}') }; } catch { return structuredClone(base); } })();
export const save = () => { try { localStorage.setItem('stoppage', JSON.stringify(S)); } catch { /* private window: settings last until it closes */ } };
export const flip = (key, v, id = x => x) => { const i = S[key].findIndex(x => id(x) === id(v)); if (i >= 0) S[key].splice(i, 1); else S[key].push(v); save(); };
export const follows = id => S.teams.some(t => t.id === id);
export const mine = m => follows(m.home.team.id) || follows(m.away.team.id);

// ---- competitions and countries
export const Comps = { byId: {}, bySlug: {}, all: [], set(l) { this.all = l; this.byId = Object.fromEntries(l.map(x => [x.id, x])); this.bySlug = Object.fromEntries(l.map(x => [x.slug, x])); } };
Comps.set([['700', 'eng.1', 'Premier League', 23], ['740', 'esp.1', 'LaLiga', 15], ['775', 'uefa.champions', 'Champions League', 2], ['770', 'usa.1', 'MLS', 19], ['760', 'mex.1', 'Liga MX', 22], ['3918', 'eng.fa', 'FA Cup', 40], ['3920', 'eng.league_cup', 'Carabao Cup', 41], ['3951', 'esp.copa_del_rey', 'Copa del Rey', 80], ['776', 'uefa.europa', 'Europa League', 2310], ['20296', 'uefa.europa.conf', 'Conference League', 2467], ['19425', 'concacaf.leagues.cup', 'Leagues Cup', 2410], ['730', 'ita.1', 'Serie A', 12], ['720', 'ger.1', 'Bundesliga', 10], ['710', 'fra.1', 'Ligue 1', 9], ['606', 'fifa.world', 'FIFA World Cup', 4]].map(([id, slug, name, n]) => ({ id, slug, name, logo: `${CDN}/leaguelogos/soccer/500/${n}.png` })));
const lands = { eng: 'England', esp: 'Spain', ita: 'Italy', ger: 'Germany', fra: 'France', ned: 'Netherlands', por: 'Portugal', sco: 'Scotland', bel: 'Belgium', tur: 'Turkey', arg: 'Argentina', aus: 'Australia', aut: 'Austria', bol: 'Bolivia', bra: 'Brazil', can: 'Canada', chi: 'Chile', chn: 'China', col: 'Colombia', crc: 'Costa Rica', den: 'Denmark', ecu: 'Ecuador', gre: 'Greece', gua: 'Guatemala', hon: 'Honduras', ind: 'India', jpn: 'Japan', ksa: 'Saudi Arabia', mex: 'Mexico', nor: 'Norway', par: 'Paraguay', per: 'Peru', rsa: 'South Africa', rus: 'Russia', slv: 'El Salvador', swe: 'Sweden', uru: 'Uruguay', usa: 'United States', ven: 'Venezuela' };
const firsts = ['fifa', 'uefa', ...Object.keys(lands).slice(0, 10)], code = s => (s || '').split('.')[0];
export const land = s => lands[code(s)] || '', flag = s => (lands[code(s)] ? `${CDN}/teamlogos/countries/500/${code(s)}.png` : '');
export const landOrder = s => { const i = firsts.indexOf(code(s)); return i >= 0 ? '0' + String(i).padStart(2, '0') : '1' + (lands[code(s)] || 'zz' + code(s)); };

// ---- rows
export const go = (kind, ...id) => '#/' + [kind, ...id].map(encodeURIComponent).join('/');
const agg = m => (m.home.pens != null ? `${m.home.pens}-${m.away.pens} on penalties` : m.home.aggregate != null && m.leg.startsWith('2') ? `Agg ${m.home.aggregate}-${m.away.aggregate}` : '');
export { agg };
const spoken = m => { const a = m.home.team.name, b = m.away.team.name; return m.scored && !S.hide ? `${a} ${m.home.score || 0}, ${b} ${m.away.score || 0}, ${m.label}` : m.phase === 'off' ? `${a} against ${b}, ${m.label}` : `${a} against ${b}, ${dayName(dayOf(m.date))} ${clock(m.date)}`; };
const badge = (t, l) => { const f = follows(t.id); return h`<span class="badge ${l ? 'l' : 'rr'}">${f && h`<span class="glow" style="--g:${Kit.bright(Kit.base(S.teams.find(x => x.id === t.id)))}"></span>`}${crest(t.logo, 36)}<span class="tiny cut" style="display:block">${t.short}</span>${f && icon('Star', 11, '', true, 'star')}</span>`; };
/** One match: a crest at each edge, tall scores inside them, the story of the match in the middle. */
export function bigRow(m, { day = false, league = false, around = '' } = {}) {
  const hide = S.hide && m.scored, dig = s => h`<span class="digits">${m.scored ? h`<b class="score">${hide ? '–' : s.score || 0}</b>` : s.record.length > 2 && s.record.length < 9 && h`<span class="tiny">${s.record}</span>`}</span>`;
  const over = day ? dayName(dayOf(m.date)) : league ? Comps.byId[m.leagueId]?.name || m.league : '', ev = [...m.events].reverse().find(e => e.kind !== 'yellow');
  const sub = hide ? '' : agg(m) || (m.phase === 'live' ? (ev ? `${ev.kind === 'red' ? 'Red card, ' : ''}${last(ev.who)} ${minute(ev.minute)}` : '') : m.phase === 'before' ? m.tv[0] || m.stage : m.stage);
  return h`<a class="tap big r" href="${go('match', m.id)}" data-around="${around}" aria-label="${spoken(m)}">${badge(m.home.team, true)}${dig(m.home)}<span class="g1 c">${over && h`<span class="tiny cut" style="display:block;margin-bottom:4px">${over}</span>`}<span class="strong cut" style="display:block">${m.phase === 'before' ? (m.timeKnown ? clock(m.date) : 'Time TBC') : m.label}</span>${sub && h`<span class="tiny cut" style="display:block;margin-top:4px">${sub}</span>`}</span>${dig(m.away)}${badge(m.away.team)}</a>`;
}
/** One match on one line: when, home, score, away. */
export function scoreLine(m, around) {
  const hide = S.hide && m.scored, x = m.home.score || 0, y = m.away.score || 0, p = m.home.pens || 0, q = m.away.pens || 0, done = m.phase === 'done' && !hide, sh = m.phase === 'before' || m.phase === 'off' ? '' : m.label === 'Full time' ? 'FT' : m.label === 'Half time' ? 'HT' : m.phase === 'done' ? (m.home.pens != null ? 'Pens' : 'AET') : m.label;
  const club = (s, home, out) => { const reds = hide ? [] : Array(Math.min(3, m.events.filter(e => e.kind === 'red' && e.teamId === s.team.id).length)).fill(h`<u></u>`), n = h`<span class="cut2">${s.team.short}</span>`, c = crest(s.team.logo, 22); return h`<span class="club ${home ? 'h' : ''} ${done && out ? 'out' : ''}">${home ? [reds, n, c] : [c, n, reds]}</span>`; };
  return h`<a class="tap line" href="${go('match', m.id)}" data-around="${around}" aria-label="${spoken(m)}"><span class="in"><span class="t tiny">${sh && (m.phase === 'live' ? h`<span class="chip">${sh}</span>` : h`<span class="softc">${sh}</span>`)}</span>${club(m.home, true, x < y || (x === y && p < q))}<span class="m">${m.scored ? h`<b class="num ${m.phase === 'live' ? 'livec' : ''}">${hide ? '–  –' : `${x} - ${y}`}</b>` : m.phase === 'off' ? h`<span class="tiny">${m.label}</span>` : h`<span class="strong" style="font-size:13px">${m.timeKnown ? clock(m.date) : 'TBC'}</span>`}</span>${club(m.away, false, y < x || (x === y && q < p))}<span style="width:14px"></span></span>${!hide && m.phase !== 'before' && agg(m) && h`<span class="tiny c" style="display:block;padding:3px 14px 0 46px">${agg(m)}</span>`}</a>`;
}
export const story = (s, lead) => h`<a class="r story tap ${lead && s.image ? 'lead' : ''}" href="${safe(s.url)}" target="_blank" rel="noopener">${lead && s.image && h`<img src="${safe(s.image)}" alt="" loading="lazy">`}<span class="g1"><h3 class="strong cut3">${s.title}</h3>${lead && s.blurb && s.blurb !== s.title && h`<p class="softc cut3" style="margin-top:4px">${s.blurb}</p>`}<span class="tiny" style="display:block;margin-top:4px">ESPN, ${ago(s.at)}</span></span>${!lead && s.image && h`<img src="${safe(s.image)}" alt="" loading="lazy">`}</a>`;
export const storyList = l => (l.length ? h`<div class="panel">${l.map((s, i) => story(s, i === 0))}</div>` : empty('No stories right now', 'Check back a little later.'));
export const bars = (parts, height) => h`<div class="two" style="${height ? 'height:' + height : ''}">${parts.map(([v, c]) => h`<i style="flex:${Math.max(0.02, v)};background:${c}"></i>`)}</div>`;
export const statLine = (s, hc, ac) => { const t = s.h + s.a, p = t <= 0 ? 0.5 : Math.min(0.98, Math.max(0.02, s.h / t)); return h`<div class="stat"><div class="row"><b class="num">${s.ht}</b><span class="small g1 c">${s.label}</span><b class="num" style="text-align:right">${s.at}</b></div>${bars([[p, t <= 0 ? 'var(--line)' : Kit.bright(hc)], [1 - p, t <= 0 ? 'var(--line)' : Kit.bright(ac)]])}</div>`; };
