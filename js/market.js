// The transfer market: who moved where, for how much.
import { Feed, bare } from './feed.js';
import { h, S, crest, icon, round, pill, tabs, empty, heading, top, dayName, safe, storyList, go } from './ui.js';
import { show, openSheet, closeSheet, nav, toast } from './app.js';
import { markets, topFive, marketOf, homeOf, deals, inLeague, dealsOf, teamTalk } from './moves.js';

const words = { buy: 'Transfer', free: 'Free transfer', loan: 'Loan', back: 'Back from loan', over: 'Retired' }, places = { GK: 'Goalkeeper', DF: 'Defender', MF: 'Midfielder', FW: 'Forward' };
const face = f => (f ? `https://a.espncdn.com/i/teamlogos/countries/500/${f.toLowerCase()}.png` : '');
const price = m => (m.value ? m.fee : m.kind === 'loan' ? 'Loan' : m.kind === 'free' ? 'Free' : m.kind === 'back' ? 'Loan over' : m.kind === 'over' ? 'Retired' : m.fee || 'Not listed');
const side = (t, s) => crest(t?.logo || '', s);
/** One deal: both crests, the player, the two clubs and the price. */
export const moveRow = m => h`<button class="tap r li deal" data-act="deal:${m.id}"><span class="swap">${side(m.a, 26)}${icon('Forward', 13, 'var(--faint)')}${side(m.b, 26)}</span><span class="g1"><span class="strong cut" style="display:block">${m.player}</span><span class="small cut" style="display:block">${m.a?.short || m.from} to ${m.b?.short || m.to}</span></span><span class="${m.value ? 'fee num' : 'small'}">${price(m)}</span></button>`;
const source = at => h`${at && h`<p class="small c" style="padding:14px 26px 0">Saved copy from ${dayName(at)}. Newer deals appear when the live list answers.</p>`}<p class="tiny c" style="padding:14px 26px 26px">From <a class="livec" href="https://en.wikipedia.org/wiki/Category:Football_transfers" target="_blank" rel="noopener">Wikipedia's transfer lists</a>, written by volunteers and shared under CC BY-SA. Deals can be missing or late, and clubs often keep the fee private.</p>`;
const busy = h`${empty('Transfers are taking a break', 'The list is busy right now. Try again in a minute.', pill('Try again', 'retry'))}`;
const shown = (l, f) => (l.error && l.data === undefined && navigator.onLine ? busy : show(l, f));

function details(m) {
  const line = (k, v) => v && h`<div class="r row li"><span class="small g1">${k}</span><span class="strong" style="text-align:right">${v}</span></div>`, club = (t, n) => (t ? h`<a href="${go('team', t.id)}" class="tap dealer">${crest(t.logo, 56)}<span class="strong cut2">${t.short}</span></a>` : h`<div class="dealer">${crest('', 56)}<span class="strong cut2">${n}</span></div>`);
  return h`<h2 class="title c" style="padding:4px 20px">${m.player}</h2><p class="small c">${[places[m.pos], words[m.kind]].filter(Boolean).join(', ')}</p>
    <div class="row" style="padding:18px 14px;justify-content:center;gap:8px">${club(m.a, m.from)}${icon('Forward', 24, 'var(--soft)')}${club(m.b, m.to)}</div>
    <div class="panel">${line('Fee', price(m))}${line('Date', m.date && dayName(m.date))}${line('Loan until', m.kind === 'loan' && m.until && dayName(m.until))}</div>
    <div class="row" style="gap:10px;justify-content:center;flex-wrap:wrap;padding:18px 14px 30px">${pill('Player page', 'who:' + m.player)}${safe(m.url) && h`<a class="pill" href="${m.url}" target="_blank" rel="noopener noreferrer">Read the announcement</a>`}</div>`;
}
export const dealActs = pick => ({
  deal(v, p) { const m = (pick(p) || []).find(x => x.id === v); if (m) openSheet(p, () => details(m)); },
  async who(v) { const r = await Feed.search(v).catch(() => []), x = r.find(y => y.is === 'P' && bare(y.name) === bare(v)) || r.find(y => y.is === 'P' && bare(v).endsWith(bare(y.name.split(' ').pop()))); if (!x) return toast(`No player page found for ${v}`); closeSheet(); nav(go('player', x.id, x.slug || 'all')); },
  more(v, p) { p.s.many = (p.s.many || 40) + 60; },
});

const gossip = () => Promise.all(['all', ...topFive, 'usa.1'].map(s => Feed.news(s).catch(() => []))).then(x => x.flat().filter((y, i, a) => a.findIndex(z => z.id === y.id) === i && /transfer|signs? |signing|loan|bid |fee|target|swap/i.test(y.title)).sort((a, b) => b.at - a.at));
/** Transfer stories about these teams from the last two weeks, newest first. */
const teamNews = ids => Promise.all(ids.slice(0, 12).map(id => Feed.news('all', id).then(l => teamTalk(l, id)).catch(() => []))).then(x => x.flat().filter((y, i, a) => a.findIndex(z => z.id === y.id) === i && Date.now() - y.at < 14 * 864e5).sort((a, b) => b.at - a.at));
const names = ['Latest', 'Biggest', 'My teams', 'Rumours'];
export const trade = {
  start(p) { p.s = { tab: p.args[0] === 'mine' ? 2 : 0, slug: '', kind: 0, q: '', many: 40 }; }, title: () => 'Transfers',
  view(p) {
    const s = p.s, ids = S.teams.map(t => t.id), head = h`${top('Transfers')}${tabs(names, s.tab, 'tab')}`, page = b => h`<div class="bg" style="--top:#063a08"></div><div class="scroll"><div class="page">${head}${b}</div></div>`;
    if (s.tab === 3) return page(h`<div style="height:6px"></div>${show(p.load('news', gossip, () => 600e3), storyList)}`);
    if (s.tab === 2 && !ids.length) return page(empty('Follow a team first', "Your teams' deals will show up here.", pill('Find teams', 'find')));
    const talk = s.tab === 2 && p.load('talk' + ids, () => teamNews(ids), () => 600e3).data, head2 = talk && talk.length > 0 && h`${heading('Latest talk')}${storyList(talk.slice(0, 4))}<div style="height:8px"></div>`;
    const l = (p.l = s.tab === 2 ? p.load('mine' + ids, () => dealsOf(ids), () => 600e3) : p.load('m' + (topFive.includes(s.slug) ? '' : s.slug), () => marketOf(s.slug)));
    const chips = s.tab !== 2 && h`<div class="chips" data-keep="lg">${[{ slug: '', label: 'Top five' }, ...markets].map(m => pill(m.label, 'league:' + m.slug, { on: s.slug === m.slug }))}</div>`;
    return page(h`${head2}${chips}${field(s.q)}<div style="padding:4px 8px">${tabs(['All', 'Bought', 'Free', 'Loans'], s.kind, 'kind')}</div>${shown(l, all => {
      if (!all.length && s.tab !== 2) return empty('No list yet', "There's no up-to-date list of this league's transfers. Try another league.");
      const q = bare(s.q), kind = [null, 'buy', 'free', 'loan'][s.kind]; let r = deals(all); if (s.tab !== 2) r = s.slug ? (x => (x.length ? x : r))(inLeague(r, s.slug)) : r.filter(m => topFive.includes(m.a?.home) || topFive.includes(m.b?.home));
      r = r.filter(m => (!kind || m.kind === kind) && (!q || bare(m.player + '|' + m.from + '|' + m.to + '|' + (m.a?.name || '') + '|' + (m.b?.name || '')).includes(q)));
      if (s.tab === 1) { r = r.filter(m => m.value).sort((a, b) => b.value - a.value); if (!r.length) return empty('No fees listed here', q ? 'Try a different name.' : "This league's list doesn't say what the deals cost."); return h`<p class="small" style="padding:4px 20px 8px">Only deals where the fee is known.</p><div class="panel">${r.slice(0, s.many).map(moveRow)}</div>${r.length > s.many && more}${source(all.copied)}`; }
      if (!r.length) return empty('No deals found', q ? 'Check the spelling, or try the club.' : 'Try another league or type of deal.');
      const quiet = !q && !kind && s.tab === 0 && r[0].date && Date.now() - new Date(r[0].date) > 30 * 864e5 && h`<div class="panel"><p class="small" style="padding:16px 18px 4px">No newer deals are listed here yet. They fill in as the next transfer window gets going.</p><div style="padding:8px 14px 16px">${pill("See today's rumours", 'tab:3')}</div></div>`; const days = new Map(); for (const m of r.slice(0, s.many)) days.set(m.date, [...(days.get(m.date) || []), m]);
      return h`${quiet}${[...days].map(([d, ms]) => h`<div data-day="${d || 'x'}">${heading(d ? dayName(d) : 'Date not listed')}<div class="panel">${ms.map(moveRow)}</div></div>`)}${r.length > s.many && more}${source(all.copied)}`;
    })}`);
  },
  act: { ...dealActs(p => p.l?.data), tab(v, p) { Object.assign(p.s, { tab: +v, kind: 0, many: 40 }); }, kind(v, p) { p.s.kind = +v; p.s.many = 40; }, league(v, p) { p.s.slug = v; p.s.many = 40; }, find: () => nav(go('search')) },
};
const more = h`<div class="c" style="padding:16px">${pill('Show more', 'more')}</div>`;
const field = v => h`<div class="field">${icon('Search', 19, 'var(--soft)')}<input data-in="q" value="${v || ''}" placeholder="Find a player or club" aria-label="Find a player or club" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search">${v && round('Close', 'Clear', 'clear:q')}</div>`;

/** The Transfers tab on a club's page. */
export const hasMarket = slug => markets.some(m => m.slug === slug);
export function clubDeals(p, id, slug) {
  const l = (p.deals = p.load('moves', () => marketOf(slug)));
  return shown(l, all => {
    const mine = all.filter(m => m.fromId === id || m.toId === id), into = mine.filter(m => m.toId === id), out = mine.filter(m => m.fromId === id && m.toId !== id), sum = x => x.reduce((n, m) => n + (m.value || 0), 0), euro = n => (n ? `€${n >= 1e8 ? Math.round(n / 1e6) : Math.round(n / 1e5) / 10}m` : '–');
    if (!mine.length) return empty('No deals listed', "This club's transfers aren't in the list yet.");
    const block = (t, x) => x.length > 0 && h`${heading(t)}<div class="panel">${x.map(moveRow)}</div>`, known = sum(into) + sum(out) > 0;
    return h`<div class="panel"><div class="cols">${[[into.length, 'in'], [out.length, 'out'], ...(known ? [[euro(sum(into)), 'spent'], [euro(sum(out)), 'received']] : [])].map(([v, k]) => h`<div><div class="title">${v}</div><div class="small">${k}</div></div>`)}</div>${known && h`<p class="tiny c" style="padding:0 16px 12px">Money counts known fees only, roughly converted to euros.</p>`}</div>${block('In', into)}${block('Out', out)}${source(all.copied)}`;
  });
}
