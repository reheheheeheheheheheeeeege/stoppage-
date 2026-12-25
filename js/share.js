// Pictures for sharing: a match card and a lineup.
import { S, Kit, clock, dayName, minute, last } from './ui.js';
import { dayOf } from './feed.js';
import { GOALS } from './model.js';
import { toast } from './app.js';

const canvas = async (w, ht) => { await Promise.all([document.fonts.load('800 40px Sofia'), document.fonts.load('600 40px Inter')]).catch(() => {}); const c = document.createElement('canvas'); c.width = w; c.height = ht; return [c, c.getContext('2d')]; };
function text(g, s, x, y, size, weight, { tall = true, color = '#fff', align = 'center', max = 1e4 } = {}) { const set = () => (g.font = `${weight} ${size}px ${tall ? 'Sofia' : 'Inter'}, sans-serif`); set(); while (g.measureText(s).width > max && size > 16) { size -= 2; set(); } g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); }
const badge = async u => { for (const src of [u.replace('/500/', '/500-dark/'), u]) { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = src.startsWith('https://a.espncdn.com/') ? `https://a.espncdn.com/combiner/i?img=${src.slice(22)}&w=220&h=220` : src; try { await i.decode(); return i; } catch { /* next one */ } } return null; };
async function send(c, name) {
  const b = await new Promise(r => c.toBlob(r, 'image/png')), f = new File([b], name + '.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [f] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [f] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5e3); toast('Picture saved to your downloads.');
}
export async function shareMatch(m, hide) {
  const [[c, g], h, a] = await Promise.all([canvas(1200, 675), badge(m.home.team.logo), badge(m.away.team.logo)]), [hc, ac] = Kit.pair(m.home.team, m.away.team), f = g.createLinearGradient(0, 100, 1200, 500); f.addColorStop(0, Kit.deep(hc)); f.addColorStop(1, Kit.deep(ac)); g.fillStyle = f; g.fillRect(0, 0, 1200, 675);
  g.strokeStyle = 'rgba(255,255,255,.04)'; g.lineWidth = 2; for (let x = -675; x < 1200; x += 14) { g.beginPath(); g.moveTo(x, 675); g.lineTo(x + 675, 0); g.stroke(); }
  const T = (s, x, y, z, w, max, color = '#fff') => text(g, s, x, y, z, w, { tall: false, max, color }), sc = v => (hide ? '–' : String(v || 0)); T(m.league, 600, 74, 34, 600, 1000, 'rgba(255,255,255,.87)'); if (h) g.drawImage(h, 110, 170, 220, 220); if (a) g.drawImage(a, 870, 170, 220, 220);
  T(m.home.team.short, 220, 455, 46, 700, 380); T(m.away.team.short, 980, 455, 46, 700, 380); if (m.scored) { text(g, sc(m.home.score), 470, 395, 270, 800); text(g, sc(m.away.score), 730, 395, 270, 800); } else text(g, clock(m.date), 600, 330, 150, 800, { max: 460 }); T(m.scored ? (hide ? dayName(dayOf(m.date)) : m.label) : dayName(dayOf(m.date)), 600, 455, 38, 600);
  if (!hide) for (const [s, x] of [[m.home, 220], [m.away, 980]]) { const by = new Map(); for (const e of m.events) if (e.teamId === s.team.id && GOALS.includes(e.kind) && !e.shootout) by.set(e.who, [...(by.get(e.who) || []), minute(e.minute)]); [...by].slice(0, 4).forEach(([w, t], i) => T(`${last(w)} ${t.join(', ')}`, x, 510 + i * 38, 29, 500, 420, 'rgba(255,255,255,.9)')); }
  return send(c, 'stoppage');
}
export async function shareEleven(e) {
  const [c, g] = await canvas(1080, 1350), f = g.createLinearGradient(0, 0, 0, 1350); f.addColorStop(0, '#006a00'); f.addColorStop(1, '#000c00'); g.fillStyle = f; g.fillRect(0, 0, 1080, 1350); g.fillStyle = 'rgba(0,0,0,.07)'; for (let i = 0; i < 9; i += 2) g.fillRect(0, 150 * i, 1080, 150);
  g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = 4; g.strokeRect(260, 1130, 560, 220); g.beginPath(); g.arc(540, 130, 150, 0, 7); g.moveTo(0, 130); g.lineTo(1080, 130); g.stroke(); text(g, e.name, 60, 96, 72, 900, { align: 'left', max: 740 }); text(g, e.form, 1020, 96, 56, 800, { align: 'right' });
  let i = 1; const rows = [[0], ...e.form.split('-').map(n => Array.from({ length: +n }, () => i++))], gap = 1080 / rows.length, shirt = new Path2D('M33 6C40 17 60 17 67 6L97 22L87 46L77 41V95H23V41L13 46L3 22Z'), ink = Kit.dark(e.col) ? '#10151c' : '#fff';
  rows.forEach((r, n) => { const y = 1140 - n * gap * 0.98; r.forEach((k, j) => { const x = (1080 / r.length) * (j + 0.5); g.save(); g.translate(x - 65, y - 65); g.scale(1.3, 1.3); g.fillStyle = e.col; g.fill(shirt); g.restore(); text(g, String(k + 1), x, y + 32, 58, 800, { color: ink }); if (e.names[k]) text(g, last(e.names[k]), x, y + 106, 36, 700, { tall: false, max: 1080 / r.length - 14 }); }); });
  return send(c, 'lineup');
}
