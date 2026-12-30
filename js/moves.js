// Transfers, read from Wikipedia's lists (CC BY-SA). Volunteers write them, so every field may be missing.
import { bare, Feed, iso } from './feed.js';

const name = (adj, end) => `List of ${adj} football transfers ${end}`;
/** The leagues with a list worth reading. The first five are fetched together. */
export const markets = [
  ['eng.1', 'Premier League', 'English'], ['esp.1', 'LaLiga', 'Spanish'], ['ita.1', 'Serie A', 'Italian'], ['ger.1', 'Bundesliga', 'German'], ['fra.1', 'Ligue 1', 'French'],
  ['usa.1', 'MLS', ''], ['ned.1', 'Eredivisie', 'Dutch'], ['tur.1', 'Süper Lig', 'Turkish'], ['mex.1', 'Liga MX', 'Mexican'], ['bel.1', 'Belgium', 'Belgian'], ['sco.1', 'Scotland', 'Scottish'],
  ['sui.1', 'Switzerland', 'Swiss'], ['aut.1', 'Austria', 'Austrian'], ['gre.1', 'Greece', 'Greek'], ['den.1', 'Denmark', 'Danish'], ['swe.1', 'Sweden', 'Swedish'], ['nor.1', 'Norway', 'Norwegian'],
].map(([slug, label, adj]) => ({ slug, label, adj }));
export const topFive = markets.slice(0, 5).map(m => m.slug);

/** The two windows of the season being played, newest last. */
export function titles(adj, now = new Date()) {
  const y = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1;
  if (!adj) return [y, y + 1].map(x => `List of Major League Soccer transfers ${x}`);
  return [name(adj, `summer ${y}`), name(adj, `winter ${y}–${String(y + 1).slice(2)}`)];
}

const parts = ['player', 'flag', 'pos', 'from', 'to', 'fee', 'value', 'kind', 'date', 'url', 'until', 'said'];
export const pack = l => l.map(m => parts.map(k => m[k]));
/** A copy of the lists that comes with the site, for when Wikipedia can't answer. */
const saved = async slugs => { const all = await Promise.all(slugs.map(async s => { const r = await fetch(`data/${s}.json`); if (!r.ok) throw new Error('no copy'); return r.json(); })); return { at: all.map(x => x.at).sort()[0], lists: all.flatMap(x => x.lists.map(l => l.map(m => Object.fromEntries(parts.map((k, i) => [k, m[i]]))))) }; };

let quiet = 0;
export async function pages(names) {
  // Wikipedia says how long to wait when it's busy. Until then, don't ask again.
  if (Date.now() < quiet) throw new Error('waiting');
  let r; const rest = s => { quiet = Date.now() + 1000 * Math.min(600, Math.max(60, s || 0)); };
  // A refusal can arrive as a failed request, because the browser hides the reason.
  try { r = await fetch('https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', format: 'json', formatversion: '2', origin: '*', maxage: '10800', smaxage: '10800', titles: names.join('|') })); } catch (e) { if (navigator.onLine) rest(); throw e; }
  if (!r.ok) { rest(parseInt(r.headers.get('retry-after'))); throw new Error('Wikipedia answered ' + r.status); }
  const q = (await r.json()).query || {}, from = Object.fromEntries((q.redirects || []).map(x => [x.to, x.from]));
  return (q.pages || []).map(p => ({ title: from[p.title] || p.title, text: p.revisions?.[0]?.slots?.main?.content || '' })).filter(p => p.text);
}

// ---- reading the wiki text
const months = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
export function when(s) {
  s = String(s || ''); let m = s.match(/(\d{4})-(\d{1,2})-(\d{1,2})/), y, mo, d;
  if (m) [, y, mo, d] = m.map(Number);
  else if ((m = s.match(/(\d{1,2})\s+([A-Za-z]{3})[a-z]*\.?\s+(\d{4})/))) { d = +m[1]; mo = months.indexOf(m[2].toLowerCase()) + 1; y = +m[3]; }
  else if ((m = s.match(/([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})/))) { mo = months.indexOf(m[1].toLowerCase()) + 1; d = +m[2]; y = +m[3]; }
  return y > 2000 && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
}
const named = { usa: 'USA', 'united states': 'USA', canada: 'CAN', mexico: 'MEX', argentina: 'ARG', brazil: 'BRA', england: 'ENG', scotland: 'SCO', wales: 'WAL', germany: 'GER', france: 'FRA', spain: 'ESP', italy: 'ITA', portugal: 'POR', netherlands: 'NED', belgium: 'BEL', colombia: 'COL', uruguay: 'URU', japan: 'JPN', denmark: 'DEN', sweden: 'SWE', norway: 'NOR', ghana: 'GHA', nigeria: 'NGA', turkey: 'TUR', switzerland: 'SUI', austria: 'AUT', poland: 'POL', croatia: 'CRO', chile: 'CHI', paraguay: 'PAR', peru: 'PER', ecuador: 'ECU', venezuela: 'VEN', jamaica: 'JAM', 'costa rica': 'CRC', honduras: 'HON', australia: 'AUS' };
const flagOf = s => { const t = s.trim(); return /^[A-Z]{3}$/.test(t) ? t : named[t.toLowerCase()] || ''; };
const entity = s => s.replace(/&nbsp;|&#160;/g, ' ').replace(/&ndash;/g, '–').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"');

/** Turns links and templates into plain words. Flags become ‹f:ENG› and sources ‹r:3›, for the readers below. */
function plain(text, refs) {
  const byName = {}, source = b => ({ url: (b.match(/\burl\s*=\s*(https?:\/\/[^\s|}\]]+)/i) || b.match(/\[(https?:\/\/[^\s\]]+)/) || [])[1] || '', date: when((b.match(/[|\s]date\s*=\s*([^|}]+)/i) || [])[1]) });
  let t = text.replace(/<!--[\s\S]*?-->/g, '');
  const label = a => (a.match(/name\s*=\s*"([^"]*)"/i) || a.match(/name\s*=\s*([^\s/>]+)/i) || [])[1];
  t.replace(/<ref([^>/]*)>([\s\S]*?)<\/ref>/gi, (_, a, b) => { const n = label(a); if (n) byName[n] = source(b); return ''; });
  t = t.replace(/<ref([^>]*?)\/>/gi, (_, a) => { const s = byName[label(a)]; return s ? `‹r:${refs.push(s) - 1}›` : ''; })
    .replace(/<ref[^>]*>([\s\S]*?)<\/ref>/gi, (_, b) => `‹r:${refs.push(source(b)) - 1}›`).replace(/<br\s*\/?>/gi, ' ').replace(/<\/?[a-z][^>]*>/gi, '');
  t = t.replace(/\[\[(?:[^\]|]*\|)?([^\]|]*)\]\]/g, (m, a) => (m.includes('|') ? a : a.replace(/\s*\([^)]*\)$/, '')));
  for (let i = 0, was; i < 6 && was !== t; i++) {
    was = t;
    t = t.replace(/\{\{((?:[^{}]|\{(?!\{)|\}(?!\}))*)\}\}/g, (m, body) => {
      const a = body.split('|').map(x => x.trim()), k = a[0].toLowerCase(), pos = a.slice(1).filter(x => !/^[a-z]+\s*=/i.test(x));
      if (/^fs player$|^fs2? ?player/.test(k)) { const o = {}; for (const x of a.slice(1)) { const n = x.indexOf('='); if (n > 0) o[x.slice(0, n).trim().toLowerCase()] = x.slice(n + 1).trim(); } return `\n‹p›${[flagOf(o.nat || ''), o.pos || '', o.name || '', o.other || ''].join('¦')}`; }
      if (/^fs2? ?(start|end)|^fs ?(start|end)/.test(k)) return /start/.test(k) ? '\n‹s›\n' : '\n';
      if (/^(flagicon|flagg|fbaicon|flag icon|flagdeco|fbicon|flag|#invoke:flagg)/.test(k)) { const f = [...pos].reverse().map(flagOf).find(Boolean); return f ? `‹f:${f}›` : ''; }
      if (k === 'sortname') return `${pos[0] || ''} ${pos[1] || ''}`; if (k === 'sort') return pos[1] || pos[0] || '';
      if (k === 'dts') return pos.length >= 3 ? `${pos[0]}-${pos[1].length > 2 ? months.indexOf(pos[1].slice(0, 3).toLowerCase()) + 1 : pos[1]}-${pos[2]}` : pos[0] || '';
      if (/^(nowrap|small|nobr|abbr|ill|interlanguage link|lang)$/.test(k)) return (k === 'lang' ? pos[1] : pos[0]) || ''; if (k === 'nbsp') return ' ';
      return '';
    });
  }
  return entity(t).replace(/'{2,}/g, '');
}
const tidy = s => s.replace(/‹[^›]*›/g, '').replace(/\[\d+\]/g, '').replace(/\s+/g, ' ').replace(/^[\s,;–-]+|[\s,;]+$/g, '').trim();
const flagIn = s => (s.match(/‹f:([A-Z]{3})›/) || [])[1] || '', sourceIn = (s, refs) => [...s.matchAll(/‹r:(\d+)›/g)].map(m => refs[+m[1]]).filter(Boolean);
const nobody = /^(free agent|unattached|free|released|retired|retirement|without club|unknown|tba|tbd|–|-|)$/i;

/** What a deal cost, as written, with a rough value in euros that is only used to put deals in order. */
export function money(s) {
  const t = tidy(s || ''), m = t.match(/([£€$])\s?(\d+(?:[.,]\d+)*)\s*(m|k|bn|million|thousand)?/i);
  if (!m) return { text: /undisclosed/i.test(t) ? 'Undisclosed' : /^free|free transfer|end of contract|out of contract/i.test(t) ? 'Free' : /loan/i.test(t) ? 'Loan' : t.length && t.length < 26 ? t : '', value: 0 };
  const unit = (m[3] || '').toLowerCase()[0], n = unit ? parseFloat(m[2].replace(',', '.')) : parseFloat(m[2].replace(/[.,](?=\d{3})/g, '')), v = n * (unit === 'm' ? 1e6 : unit === 'k' || unit === 't' ? 1e3 : unit === 'b' ? 1e9 : 1);
  const round = x => String(Math.round(x * 10) / 10), text = m[1] + (v >= 1e6 ? round(v / 1e6) + 'm' : v >= 1e3 ? Math.round(v / 1e3) + 'k' : v);
  return Number.isFinite(v) && v >= 1e3 && v < 4e8 ? { text, value: v * { '£': 1.15, '€': 1, $: 0.88 }[m[1]] } : { text: '', value: 0 };
}

const club = s => { const t = tidy(s); return /^retire/i.test(t) ? 'Retired' : nobody.test(t) ? 'Free agent' : t; };
function fromTable(block, refs, loans) {
  const rows = block.split(/\n\|-[^\n]*/), out = []; let cols = null, carry = [];
  for (const raw of rows) {
    const cells = []; for (const line of ('\n' + raw).split(/\n(?=[|!])/)) { const c = line.trim(); if (!/^[|!]/.test(c) || /^\|[}+]/.test(c)) continue; for (const x of c.slice(1).split(c[0] === '!' ? /!!|\|\|/ : /\|\|/)) { const a = x.match(/^((?:\s*[a-z-]+\s*=\s*(?:"[^"]*"|[^\s|"]+))+)\s*\|([\s\S]*)$/i); cells.push({ head: c[0] === '!', span: +((a?.[1].match(/rowspan\s*=\s*"?(\d+)/i) || [])[1] || 1), text: (a ? a[2] : x).trim() }); } }
    if (!cells.length) continue;
    if (cells[0].head && cells.some(c => /moving to/i.test(c.text))) { cols = cells.map(c => tidy(c.text).toLowerCase()); carry = []; continue; }
    if (!cols) continue;
    const row = []; let i = 0; for (let n = 0; n < cols.length; n++) { if (carry[n]?.left > 0) { carry[n].left--; row.push(carry[n].text); } else { const c = cells[i++]; if (c?.span > 1) carry[n] = { left: c.span - 1, text: c.text }; row.push(c?.text || ''); } }
    const at = re => row[cols.findIndex(c => re.test(c))] || '', who = at(/^(name|player)/), player = tidy(who), src = sourceIn(row.join(''), refs), fee = money(at(/fee|mode|type/)), f = at(/from/), t = at(/moving to/), loan = loans || /loan/i.test(at(/fee|mode|type/));
    if (!player) continue;
    out.push({ player, flag: flagIn(who), pos: '', from: club(f), to: club(t), fee: loan && fee.text === 'Undisclosed' ? 'Loan' : fee.text || (loan ? 'Loan' : ''), value: fee.value, kind: /end of loan|loan return/i.test(row.join(' ')) ? 'back' : club(t) === 'Retired' ? 'over' : loan ? 'loan' : fee.text === 'Free' ? 'free' : 'buy', date: when(at(/^(start )?date/)) || src.find(s => s.date)?.date || '', url: src.find(s => s.url)?.url || '', until: when(at(/end date/)), said: src.find(s => s.date)?.date || '' });
  }
  return out;
}
function fromLists(text, refs) {
  const out = []; let club = '', block = 0;
  for (const line of text.split('\n')) {
    const hd = line.match(/^(={2,5})\s*(.*?)\s*\1/); if (hd) { club = tidy(hd[2]); block = 0; continue; }
    if (line.startsWith('‹s›')) { block++; continue; }
    if (!line.startsWith('‹p›') || !club) continue;
    const [flag, pos, who, ...more] = line.slice(3).split('¦'), rest = more.join('¦'), player = tidy(who), say = tidy(rest.split('‹r:')[0]), src = sourceIn(line, refs), first = say.split(/,\s*(?=previously|on loan|return|end)/i)[0];
    if (!player) continue;
    const m = first.match(/\b(from|to)\s+(.+)$/i), into = m ? m[1].toLowerCase() === 'from' : block % 2 === 1, other = m ? tidy(m[2]) : '', back = /loan return|return(ed)? from loan|end of loan/i.test(first), loan = !back && /\bloan\b/i.test(first), free = !m && /free agent|released|unattached|contract/i.test(first), over = /retire/i.test(first), fee = money(say.match(/[£€$]\s?\d[^,)]*/)?.[0] || '');
    if (!m && !free && !over) continue;
    const far = nobody.test(other) ? (over ? 'Retired' : 'Free agent') : other;
    out.push({ player, flag, pos, from: into ? far : club, to: into ? club : far, fee: fee.value ? fee.text : loan ? 'Loan' : free ? 'Free' : '', value: fee.value, kind: back ? 'back' : over ? 'over' : loan ? 'loan' : free || (into && far === 'Free agent') ? 'free' : 'buy', date: src.find(s => s.date)?.date || '', url: src.find(s => s.url)?.url || '', until: '', said: src.find(s => s.date)?.date || '' });
  }
  return out;
}
export function read(text) {
  const refs = [], t = plain(text, refs), out = fromLists(t, refs);
  for (const part of t.split(/\n(?===[^=])/)) { const loans = /^==\s*loans?\b/i.test(part); for (const b of part.split(/\n?\{\|/).slice(1)) out.push(...fromTable(b.split(/\n\|\}/)[0], refs, loans)); }
  return out;
}

// ---- clubs, matched to the score feed so they get a crest and a page
const drop = new Set(['fc', 'cf', 'afc', 'sc', 'ac', 'as', 'ss', 'ssc', 'us', 'ud', 'cd', 'rcd', 'rc', 'ca', 'sd', 'sv', 'vfl', 'vfb', 'tsg', 'fk', 'sk', 'if', 'bk', 'jk', 'kv', 'krc', 'ogc', 'osc', 'fsv', 'club', 'calcio', 'de', 'the', 'and', '1']);
const words = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ø/g, 'o').replace(/ı/g, 'i').replace(/&/g, ' ').replace(/\b([a-z])\.(?=[a-z]\.|\s|$)/g, '$1').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(w => w && !/^\d+$/.test(w) && !drop.has(w));
const also = { 'athletic bilbao': 'athletic', koln: 'cologne', hamburger: 'hamburg', 'red bull salzburg': 'rb salzburg', inter: 'internazionale', 'inter milan': 'internazionale', lyon: 'olympique lyonnais', psv: 'psv eindhoven', wolves: 'wolverhampton wanderers', 'sporting cp': 'sporting', deportivo: 'deportivo la coruna', 'deportivo a coruna': 'deportivo la coruna' };
export function finder(teams) {
  const exact = new Map(), all = teams.map(t => { const w = [words(t.name), words(t.short)]; for (const x of w) if (x.length && !exact.has(x.join(' '))) exact.set(x.join(' '), t); return [t, w[0]]; }), memo = new Map();
  return s => {
    if (memo.has(s)) return memo.get(s);
    const w = words(s), k = w.join(' '); let hit = exact.get(k) || exact.get(also[k]) || null;
    if (!hit && w.length && !/\b(b|ii|u\d\d|futuro|next gen|castilla|women|jong)\b/i.test(s)) { const near = all.filter(([, x]) => w.every(y => x.includes(y))); if (near.length === 1) hit = near[0][0]; }
    memo.set(s, hit); return hit;
  };
}
/** The same deal is often in the lists of both countries. Keeps one, with the most complete details. */
export function merge(moves) {
  const seen = new Map(), out = [];
  for (const m of moves) {
    const k = bare(m.player), same = (seen.get(k) || []).find(x => (x.kind === m.kind || (x.kind !== 'back' && m.kind !== 'back' && (x.kind === 'loan') === (m.kind === 'loan'))) && (m.toId ? x.toId === m.toId : !x.toId && words(x.to)[0] === words(m.to)[0]) && (!x.date || !m.date || Math.abs(new Date(x.date) - new Date(m.date)) < 60 * 864e5));
    if (!same) { const c = { ...m }; out.push(c); seen.set(k, [...(seen.get(k) || []), c]); continue; }
    for (const f of ['flag', 'pos', 'date', 'url', 'until']) same[f] ||= m[f];
    if (!same.value && (m.value || !same.fee || (same.fee === 'Undisclosed' && m.fee === 'Free'))) { same.fee = m.fee || same.fee; same.value = m.value; if (m.kind === 'free' && same.kind === 'buy') same.kind = 'free'; }
    if (!same.fromId && m.fromId) { same.from = m.from; same.fromId = m.fromId; }
  }
  return out;
}

// ---- the market: lists and clubs together
/** Some lists are last year's copied under a new name. If the sources are mostly older than the window, the list is no use. */
export const stale = (l, early) => { const d = l.filter(m => m.said); return d.length > 9 && d.filter(m => m.said < early).length / d.length > 0.3; };
const HOUR = 3600e3, held = new Map(), keep = (k, fn) => { const c = held.get(k); if (c && Date.now() - c.at < HOUR) return c.p; const p = fn(); held.set(k, { at: Date.now(), p }); p.catch(() => held.delete(k)); return p; };
const others = ['eng.2', 'eng.3', 'eng.4', 'por.1', 'ksa.1', 'bra.1', 'arg.1', 'esp.2', 'ita.2', 'ger.2', 'fra.2'];
/** Every club in the bigger leagues, each with the league it plays in. */
const clubs = () => keep('clubs', async () => {
  const all = (await Promise.all([...markets.map(m => m.slug), ...others].map(s => Feed.table(s).then(g => g.flatMap(x => x.rows).map(r => ({ ...r.team, home: s }))).catch(() => [])))).flat();
  const teams = all.filter((t, i) => all.findIndex(x => x.id === t.id) === i); return { teams, find: finder(teams), byId: new Map(teams.map(t => [t.id, t])) };
});
/** Deals from the lists of these leagues, newest first. */
export const market = slugs => keep(slugs.join(), async () => {
  const names = markets.filter(m => slugs.includes(m.slug)).flatMap(m => titles(m.adj)), [got, c] = await Promise.all([pages(names).then(t => ({ at: '', lists: t.map(x => read(x.text)) })).catch(e => saved(slugs).catch(() => { throw e; })), clubs()]), y = new Date().getFullYear() - (new Date().getMonth() >= 5 ? 0 : 1), early = `${y - 1}-11-01`, late = iso(new Date(Date.now() + 60 * 864e5));
  const moves = merge(got.lists.filter(l => !stale(l, early)).flat().map(m => { const a = c.find(m.from), b = c.find(m.to); return { ...m, date: m.date >= early && m.date <= late ? m.date : '', fromId: a?.id || '', toId: b?.id || '' }; }));
  moves.forEach((m, i) => { m.id = `${slugs[0]}-${i}`; m.a = c.byId.get(m.fromId); m.b = c.byId.get(m.toId); });
  moves.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); moves.copied = got.at; if (got.at) setTimeout(() => held.delete(slugs.join()), 10 * 60e3); return moves;
});
/** A top-five league shares one download with the other four. */
export const marketOf = slug => market(!slug || topFive.includes(slug) ? topFive : [slug]);
export const homeOf = async id => (await clubs()).byId.get(id)?.home || '';
export const deals = l => l.filter(m => m.kind !== 'back' && m.kind !== 'over');
export const inLeague = (l, slug) => l.filter(m => m.a?.home === slug || m.b?.home === slug);
/** Deals of these teams only. */
export async function dealsOf(ids) {
  const homes = [...new Set((await Promise.all(ids.map(homeOf))).filter(x => markets.some(m => m.slug === x)))], sets = [...new Set(homes.map(x => (topFive.includes(x) ? '' : x)))];
  const got = await Promise.all((sets.length ? sets : ['']).map(marketOf)), out = got.flat().filter(m => ids.includes(m.fromId) || ids.includes(m.toId)); out.copied = got.find(x => x.copied)?.copied; return out;
}

// ---- what's new for the teams you follow
const about = /\btransfers?\b|\bsign(s|ed|ings?)?\b|\bloan(s|ed)?\b|\bbid\b|\bswap\b|\bjoin(s|ed|ing)?\b|\brelease clause\b/i, other = /\bnew (\S+ ){0,3}(contract|deal)\b|contract (extension|through|until)|another sign|\bsigns? (that|of)\b|naming rights|title bid|bid to (win|avoid|stay|beat|reach)/i;
const settled = /\b(signs|signed|completes?|completed|seals?|sealed|unveils?)\b|\bjoin(s|ed)\b.*\b(from|on loan|transfer|deal)\b/i, unsure = /\?|\bto (sign|join|leave|move)\b|\b(could|should|would|may|might|must|set|wants?|eye|eyes|eyeing|rumou?rs?|near|close|agree|talks|hints?|demands?|sources|bid|tried|linked|budget|needs|window)\b/i;
/** Is this headline about a player moving club, and does it read like a done deal? */
export const isMove = t => about.test(t) && !other.test(t);
export const isDone = t => isMove(t) && settled.test(t) && !unsure.test(t);
/** Transfer stories about a team. One that names half the league isn't about anyone in particular. */
export const teamTalk = (stories, id) => stories.filter(s => isMove(s.title) && s.teams.includes(id) && s.teams.length < 6);

const DAY = 864e5, key = (m, id) => `${bare(m.player)}|${m.toId === id ? 'in' : 'out'}`;
/** Compares the latest stories and deals with what was seen before. The first look at a team only takes notes, so nothing old is announced.
    `stories` or `list` is null when it couldn't be fetched. Returns [kind, title, text] for each alert. */
export function whatsNew(rec, team, stories, list, now = Date.now()) {
  const r = { news: rec?.news || null, deals: rec?.deals || null, told: rec?.told || [] }, out = [];
  if (stories) {
    if (r.news) for (const s of teamTalk(stories, team.id)) if (!r.news.includes(s.id) && now - s.at < 3 * DAY) { const done = isDone(s.title); out.push([done ? 'moves' : 'rumours', `${team.short} transfer ${done ? 'news' : 'talk'}`, s.title]); if (done) r.told = [...r.told, bare(s.title)].slice(-30); }
    r.news = [...new Set([...stories.map(s => s.id), ...(r.news || [])])].slice(0, 150);
  }
  if (list) {
    const ours = deals(list).filter(m => (m.fromId === team.id) !== (m.toId === team.id));
    if (r.deals) {
      const fresh = ours.filter(m => !r.deals.includes(key(m, team.id)) && m.date && now - new Date(m.date) < 21 * DAY && !r.told.some(t => t.includes(bare(m.player.split(' ').pop()))));
      if (fresh.length > 3) out.push(['moves', `${fresh.length} new deals at ${team.short}`, fresh.map(m => m.player).join(', ')]);
      else for (const m of fresh) out.push(['moves', m.toId === team.id ? `${m.kind === 'loan' ? 'Loan signing' : 'New signing'} for ${team.short}` : `${m.player} leaves ${team.short}${m.kind === 'loan' ? ' on loan' : ''}`, `${m.player}, ${m.a?.short || m.from} to ${m.b?.short || m.to}${m.value ? `, ${m.fee}` : ''}`]);
    }
    r.deals = [...new Set([...(r.deals || []), ...ours.map(m => key(m, team.id))])];
  }
  return { rec: r, out };
}
