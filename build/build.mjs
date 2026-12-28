import { mkdirSync, writeFileSync } from 'node:fs';
import { chart, randomFrom, relief } from './sea.mjs';
import { commands, outline, text, widthOf, wrapText } from './type.mjs';

const OUT = new URL('../assets/', import.meta.url);
mkdirSync(OUT, { recursive: true });

const THEMES = {
  light: {
    // shallow to deep
    sea: ['#EDF3F6', '#DFE9EF', '#CFDEE7', '#BDD0DC', '#A9C1D0', '#93B0C3'],
    iso: '#17405F', isoA: 0.26, sound: '#17405F', soundA: 0.6,
    land: '#12212E', card: '#FFFFFF', edge: '#CBD8E0', ink: '#12212E', ink2: '#455868', ink3: '#5A6C7C',
    win: '#FFFFFF', winEdge: '#9FB6C5', bar: '#E6EDF1', soft: '#D3DFE7', mid: '#8FA9BA', deep: '#17405F',
    amber: '#B4610F', amberSoft: '#F3DFC6', gold: '#A87A0C', goldSoft: '#F2E3B5',
    plus: '#0C7373', plusSoft: '#D5ECEA', minus: '#A34707', minusSoft: '#F7E3D5', blue: '#1D5BD6',
  },
  dark: {
    sea: ['#285474', '#214863', '#1A3C54', '#153146', '#102638', '#0C1C2A'],
    iso: '#9DBBD0', isoA: 0.24, sound: '#9DBBD0', soundA: 0.62,
    land: '#F0F6F9', card: '#0F1A25', edge: '#25394A', ink: '#E8F0F5', ink2: '#A9BDCB', ink3: '#8AA0B1',
    win: '#0E1B27', winEdge: '#4F7B9C', bar: '#1A2E40', soft: '#24405A', mid: '#5E88A6', deep: '#9DBBD0',
    amber: '#F0AE6E', amberSoft: '#4A3420', gold: '#E8C86C', goldSoft: '#4A4020',
    plus: '#5CC8C0', plusSoft: '#12403F', minus: '#F0A07A', minusSoft: '#452A20', blue: '#8CBCF5',
  },
};

const LEVELS = [0.1, 0.2, 0.3, 0.41, 0.52, 0.62, 0.72, 0.81, 0.89, 0.95];
const n = (v) => +v.toFixed(2);
const rect = (x, y, w, h, fill, r = 0, more = '') => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}"${r ? ` rx="${r}"` : ''} fill="${fill}"${more}/>`;
const line = (d, stroke, width = 1.5, more = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"${more}/>`;
const circle = (x, y, r, fill, more = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${r}" fill="${fill}"${more}/>`;
const arrow = (x, y, w, stroke) => line(`M${x} ${y}h${w}m-3.500-3.500l3.500 3.500l-3.500 3.500`, stroke, 1.4);
const svg = (w, h, label, body, style = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" role="img" aria-label="${label}"><title>${label}</title>${style}${body}</svg>\n`;
const save = (name, content) => { writeFileSync(new URL(name, OUT), content); console.log(name.padEnd(34), (content.length / 1024).toFixed(0) + ' KB'); };

// GitHub rewrites the whole media attribute of a themed <source> when a theme is picked by hand, so a query
// such as "narrow and dark" would leak to wide screens. A phone gets one file that switches the theme itself.
const phone = {};
const publish = (file, mode, content) => {
  if (!file.endsWith('-phone')) return save(`${file}-${mode}.svg`, content);
  (phone[file] ??= {})[mode] = content;
  if (mode !== 'dark') return;
  const inner = (text) => text.replace(/^<svg[^>]*><title>.*?<\/title>/, '').replace(/<\/svg>\n$/, '');
  const { light, dark } = phone[file];
  save(`${file}.svg`, `${light.match(/^<svg[^>]*><title>.*?<\/title>/)[0]}<style>.on-dark{display:none}@media (prefers-color-scheme:dark){.on-dark{display:inline}.on-light{display:none}}</style>`
    + `<g class="on-light">${inner(light)}</g><g class="on-dark">${inner(dark)}</g></svg>\n`);
};

const bands = (paths, t, echo) => rect(0, 0, 2000, 2000, t.sea[0]) + paths.map((d, i) =>
  `<path${echo ? ` class="${echo}" style="animation-delay:${n(i * 0.42)}s"` : ''} d="${d}" fill="${t.sea[Math.min(5, Math.floor((i + 1) / 2))]}" stroke="${t.iso}" stroke-opacity="${t.isoA}" stroke-width=".8"/>`).join('');

/* ── Header: the name is an island, the isobaths run around it ─────────────── */

function polyline(cmds) {
  const points = [];
  let x = 0, y = 0;
  const push = (fn, count) => { for (let i = 1; i <= count; i++) points.push(fn(i / count)); };
  for (const { command, args: a } of cmds) {
    const [sx, sy] = [x, y];
    if (command === 'lineTo') push((t) => [sx + (a[0] - sx) * t, sy + (a[1] - sy) * t], Math.max(1, Math.ceil(Math.hypot(a[0] - sx, a[1] - sy) / 3)));
    if (command === 'quadraticCurveTo') push((t) => [(1 - t) ** 2 * sx + 2 * (1 - t) * t * a[0] + t * t * a[2], (1 - t) ** 2 * sy + 2 * (1 - t) * t * a[1] + t * t * a[3]], 5);
    if (command === 'bezierCurveTo') push((t) => [(1 - t) ** 3 * sx + 3 * (1 - t) ** 2 * t * a[0] + 3 * (1 - t) * t * t * a[2] + t ** 3 * a[4], (1 - t) ** 3 * sy + 3 * (1 - t) ** 2 * t * a[1] + 3 * (1 - t) * t * t * a[3] + t ** 3 * a[5]], 6);
    if (a.length) { x = a.at(-2); y = a.at(-1); }
  }
  return points;
}

function header(file, w, h, name, nick, step) {
  const land = commands('Assanali', name.x, name.y, { font: 600, size: name.size, track: -name.size * 0.025 });
  const second = commands('kazuhaa99', nick.x, nick.y, { font: 'mono', size: nick.size });
  const shore = [...polyline(land), ...polyline(second)];
  const bed = relief('kazuhaa99');
  const away = (x, y) => { let best = 1e9; for (const [a, b] of shore) { const d = (a - x) ** 2 + (b - y) ** 2; if (d < best) best = d; } return Math.sqrt(best); };
  const field = (x, y) => {
    const d = away(x, y);
    return (1 - Math.exp(-d / 95)) * 0.95 + bed(x / 7.5, y / 7.5) * 1.05 * Math.min(1, d / 60);
  };
  const paths = chart(field, w, h, step, LEVELS);

  const random = randomFrom('kazuhaa99');
  const soundings = [];
  const gap = 74;
  for (let r = 0; r * gap < h; r++) for (let c = 0; c * gap < w; c++) {
    const x = (c + 0.15 + random() * 0.6) * gap, y = (r + 0.3 + random() * 0.55) * gap;
    if (random() < 0.3 || away(x + 5, y - 4) < 26 || x > w - 34 || x < 16 || y > h - 18 || y < 24) continue;
    soundings.push([x, y, Math.round(2 + field(x, y) * 27)]);
  }
  // Chart border: a scale bar with alternating divisions.
  const cell = w / Math.round(w / 53), side = h / Math.round(h / 53);
  let frame = '';
  for (let i = 0; i * cell < w - 1; i++) frame += i % 2 ? '' : `M${n(i * cell)} 0h${n(cell)}v5h${n(-cell)}zM${n(i * cell)} ${h - 5}h${n(cell)}v5h${n(-cell)}z`;
  for (let i = 0; i * side < h - 1; i++) frame += i % 2 ? '' : `M0 ${n(i * side)}h5v${n(side)}h-5zM${w - 5} ${n(i * side)}h5v${n(side)}h-5z`;

  for (const [mode, t] of Object.entries(THEMES)) {
    const style = `<style>.${mode}{animation:e-${mode} 11s ease-in-out infinite}@keyframes e-${mode}{0%,16%,100%{stroke-opacity:${t.isoA}}6%{stroke-opacity:.8}}@media (prefers-reduced-motion:reduce){.${mode}{animation:none}}</style>`;
    publish(file, mode, svg(w, h, 'Assanali, kazuhaa99',
      `<clipPath id="c-${mode}"><rect width="${w}" height="${h}" rx="10"/></clipPath><g clip-path="url(#c-${mode})">${bands(paths, t, mode)}`
      + `<g fill-opacity="${t.soundA}">${soundings.map(([x, y, m]) => text(String(m), x, y, t.sound, { font: 'mono', size: 10 })).join('')}</g>`
      + `<path fill="${t.land}" d="${outline(land, 1)}"/><path fill="${t.land}" d="${outline(second)}"/>`
      + `<path fill="${t.iso}" fill-opacity=".55" d="${frame}"/><rect x="5" y="5" width="${w - 10}" height="${h - 10}" fill="none" stroke="${t.iso}" stroke-opacity=".55"/></g>`, style));
  }
}

/* ── Drawings: what each project does. Origin is the top left of the picture ── */

function frame(x, y, w, h, t, dots = true) {
  return rect(x, y, w, h, t.win, 6, ` stroke="${t.winEdge}"`)
    + `<path d="M${x + 0.5} ${y + 15}v-9a5.500 5.500 0 0 1 5.500-5.500h${w - 12}a5.500 5.500 0 0 1 5.500 5.500v9z" fill="${t.bar}"/>`
    + (dots ? [0, 1, 2].map((i) => circle(x + 10 + i * 8, y + 8, 2.2, t.mid)).join('') : '');
}

const ART = {
  // A server as a desktop: terminal, disk map, load graph.
  isobath(t, w, h) {
    const s = Math.min(w / 420, h / 250), ox = (w - 420 * s) / 2, oy = (h - 250 * s) / 2;
    let o = `<g transform="translate(${n(ox)} ${n(oy)}) scale(${n(s)})">`;
    o += frame(28, 24, 214, 122, t);
    const cells = [[36, 48, 92, 58, t.deep], [36, 109, 58, 29, t.blue], [97, 109, 31, 29, t.mid], [131, 48, 62, 38, t.plus], [196, 48, 38, 38, t.soft], [131, 89, 46, 49, t.amber], [180, 89, 54, 23, t.mid], [180, 115, 54, 23, t.soft]];
    o += cells.map(([x, y, a, b, c]) => rect(x, y, a, b, c, 2)).join('');
    o += frame(262, 44, 130, 84, t);
    o += line('M272 112l12-10 12 5 13-22 12 12 13-6 12-15 13 18 12-7 11-9', t.blue, 2) + line('M272 118h110', t.soft, 1);
    o += rect(150, 122, 206, 104, '#0E1B27', 6, ` stroke="${t.winEdge}"`) + [0, 1, 2].map((i) => circle(160 + i * 8, 131, 2.2, '#5E88A6')).join('');
    const mono = { font: 'mono', size: 10.5 };
    o += text('deploy@web-01:~$', 162, 156, '#8CBCF5', mono) + text('df -h /', 270, 156, '#D6E2EA', mono);
    o += rect(162, 168, 116, 5, '#2B4256', 2) + rect(162, 180, 150, 5, '#2B4256', 2) + rect(162, 192, 88, 5, '#2B4256', 2);
    o += text('$', 162, 214, '#8CBCF5', mono) + rect(173, 205, 6, 11, '#D6E2EA');
    return o + '</g>';
  },
  // Sound becomes a tab that a hand can play.
  fretwise(t, w) {
    let o = rect(28, 16, w - 56, 112, t.win, 6, ` stroke="${t.winEdge}"`);
    const random = randomFrom('fretwise');
    let wave = '';
    for (let i = 0; i < 27; i++) { const a = 3 + random() * 15 * (0.45 + 0.55 * Math.abs(Math.sin(i / 3.2))); wave += `M${42 + i * 4.4} ${n(72 - a)}v${n(a * 2)}`; }
    o += line(wave, t.amber, 2.2);
    o += arrow(168, 72, 15, t.ink3);
    const top = 34, gap = 15, left = 198, right = w - 42;
    for (let s = 0; s < 6; s++) o += line(`M${left} ${top + s * gap}H${right}`, t.mid, 0.9);
    o += line(`M${left} ${top}v${gap * 5}M${right} ${top}v${gap * 5}`, t.mid, 1.4);
    // Em, G and D shapes: never more than three frets apart.
    const notes = [[0, 5, '0'], [0, 4, '2'], [0, 3, '2'], [1, 2, '0'], [2, 1, '0'], [3, 0, '0'], [4, 5, '3'], [4, 4, '2'], [5, 2, '0'], [6, 0, '3'], [7, 3, '0'], [7, 2, '2'], [8, 1, '3'], [8, 0, '2']];
    const dx = (right - left - 28) / 8;
    for (const [c, s, f] of notes) {
      const x = left + 14 + c * dx, y = top + s * gap;
      o += rect(x - 5.5, y - 6.5, 11, 13, t.win) + text(f, x, y + 4.3, c === 4 ? t.amber : t.ink, { font: 'monob', size: 12, anchor: 'middle' });
    }
    return o + line(`M${n(left + 14 + 4 * dx + 9)} ${top - 7}v${gap * 5 + 14}`, t.amber, 1.6);
  },
  // The feed line and the diff behind it. The numbers come from the project README.
  dota(t, w) {
    let o = rect(28, 16, w - 56, 112, t.win, 6, ` stroke="${t.winEdge}"`);
    const m = { font: 'mono', size: 11.5 }, b = { font: 'monob', size: 11.5 };
    const rows = [['570', 'Dota 2', '6970', '6971'], ['570', 'SDR Config', '1793670783', '1793736599']];
    rows.forEach(([id, label, from, to], i) => {
      const y = 38 + i * 20;
      o += circle(43, y - 4, 2.6, t.blue) + text(id, 53, y, t.ink3, m) + text(label, 84, y, t.ink, m);
      o += text(from, 262, y, t.ink3, { ...m, anchor: 'end' }) + arrow(271, y - 4, 14, t.ink3) + text(to, 296, y, t.ink, b);
    });
    o += line(`M29 70H${w - 29}`, t.soft, 1);
    const bar = (y, kind, parts) => {
      if (kind) o += rect(29, y - 7, w - 58, 14, kind > 0 ? t.plusSoft : t.minusSoft) + line(kind > 0 ? `M39 ${y}h7m-3.500-3.500v7` : `M39 ${y}h7`, kind > 0 ? t.plus : t.minus, 1.5);
      let x = 56;
      for (const [len, hot] of parts) { o += rect(x, y - 2, len, 4, hot ? (kind > 0 ? t.plus : t.minus) : t.mid, 2, hot ? '' : ' opacity=".6"'); x += len + 7; }
    };
    bar(82, 0, [[64], [38]]); bar(96, -1, [[46], [80], [30, 1]]); bar(110, 1, [[46], [80], [44, 1]]);
    return o + rect(56, 120, 90, 3.5, t.mid, 2, ' opacity=".6"');
  },
  // Tasks, habits and money on one screen.
  personal(t, w) {
    const each = (w - 56 - 20) / 3;
    let o = '';
    for (let i = 0; i < 3; i++) o += rect(28 + i * (each + 10), 16, each, 112, t.win, 6, ` stroke="${t.winEdge}"`);
    [[1, 52], [1, 38], [0, 58], [0, 30]].forEach(([done, len], i) => {
      const y = 36 + i * 21;
      o += done ? rect(40, y - 1, 12, 12, t.plus, 3) + line(`M43 ${y + 5}l2.500 2.500 4-4.500`, t.win, 1.6) : rect(40.5, y - 0.5, 11, 11, 'none', 3, ` stroke="${t.mid}" stroke-width="1.300"`);
      o += rect(60, y + 3, len, 4.5, done ? t.mid : t.ink2, 2);
    });
    const hx = 28 + each + 10 + 13, random = randomFrom('habits');
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) o += rect(hx + c * 15, 28 + r * 15, 11.5, 11.5, r * 6 + c > 33 ? t.bar : random() < 0.24 ? t.soft : t.deep, 3);
    const fx = 28 + 2 * (each + 10) + 13;
    [34, 52, 44, 66, 58, 78].forEach((v, i) => { o += rect(fx + i * 15, 116 - v, 10, v, i === 5 ? t.amber : t.mid, 2); });
    return o;
  },
  // Posters in a row, one of them a favourite.
  movies(t, w) {
    const pw = 76, gap = 14, x0 = (w - pw * 4 - gap * 3) / 2;
    const skies = [t.deep, t.amber, t.plus, t.blue];
    let o = '';
    for (let i = 0; i < 4; i++) {
      const x = x0 + i * (pw + gap), y = 18;
      o += `<clipPath id="p${i}"><rect x="${x}" y="${y}" width="${pw}" height="108" rx="5"/></clipPath><g clip-path="url(#p${i})">${rect(x, y, pw, 108, t.win)}`;
      if (i === 0) o += rect(x, y, pw, 82, t.soft) + circle(x + 50, y + 28, 13, t.gold) + `<path d="M${x} ${y + 82}V${y + 62}l22-22 18 20 14-12 22 24v10z" fill="${skies[0]}"/>`;
      if (i === 1) o += rect(x, y, pw, 82, t.amberSoft) + `<path d="M${x} ${y + 82}V${y + 58}q20-16 40-4t36-8v36z" fill="${skies[1]}"/>` + circle(x + 22, y + 24, 8, t.amber);
      if (i === 2) o += rect(x, y, pw, 82, t.plusSoft) + [0, 1, 2, 3, 4].map((k) => rect(x + 6 + k * 14, y + [40, 24, 50, 14, 34][k], 9, 80, skies[2])).join('');
      if (i === 3) o += rect(x, y, pw, 82, t.bar) + [30, 21, 12].map((r, k) => circle(x + 38, y + 41, r, [t.mid, t.win, skies[3]][k])).join('');
      o += rect(x, y + 82, pw, 26, t.win) + rect(x + 8, y + 90, [44, 36, 50, 40][i], 4, t.ink2, 2) + rect(x + 8, y + 98, 22, 3.5, t.mid, 2) + '</g>';
      o += rect(x, y, pw, 108, 'none', 5, ` stroke="${i === 0 ? t.gold : t.winEdge}" stroke-width="${i === 0 ? 2 : 1}"`);
    }
    const sx = x0 + pw - 4, sy = 22;
    let star = '';
    for (let k = 0; k < 10; k++) { const r = k % 2 ? 3 : 7, a = -Math.PI / 2 + (k * Math.PI) / 5; star += `${k ? 'L' : 'M'}${n(sx + r * Math.cos(a))} ${n(sy + r * Math.sin(a))}`; }
    return o + circle(sx, sy, 11.5, t.win, ` stroke="${t.gold}" stroke-width="2"`) + `<path d="${star}z" fill="${t.gold}"/>`;
  },
  // The real status flow of a task.
  tasks(t, w) {
    const names = ['TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'], gap = 10, cw = (w - 56 - gap * 3) / 4;
    const load = [[40, 28, 46], [34, 48], [44], [30, 42, 36]], tone = [t.mid, t.blue, t.amber, t.plus];
    let o = '';
    names.forEach((label, i) => {
      const x = 28 + i * (cw + gap);
      o += rect(x, 16, cw, 112, t.win, 6, ` stroke="${t.winEdge}"`) + text(label, x + 9, 33, t.ink, { font: 'monob', size: 9.6 });
      load[i].forEach((len, k) => { o += rect(x + 8, 42 + k * 28, cw - 16, 23, t.bar, 3) + rect(x + 8, 42 + k * 28, 3, 23, tone[i], 1.5) + rect(x + 17, 51 + k * 28, len, 4.5, t.ink3, 2); });
    });
    return o;
  },
  // A used refresh token is revoked and a new pair is issued.
  jwt(t, w) {
    const m = { font: 'monob', size: 11 };
    const token = (x, y, wide, dead) => {
      const parts = [[0.24, t.amber], [0.46, t.blue], [0.3, t.plus]];
      let o = rect(x, y, wide, 34, t.win, 6, ` stroke="${t.winEdge}"${dead ? ' stroke-dasharray="4 3"' : ''}`), at = x + 12;
      const room = wide - 24 - 20;
      parts.forEach(([share, color], i) => { o += rect(at, y + 14, room * share, 6, dead ? t.mid : color, 3); at += room * share; if (i < 2) { o += circle(at + 5, y + 20, 1.6, t.ink3); at += 10; } });
      return o + (dead ? line(`M${x + 8} ${y + 17}H${x + wide - 8}`, t.minus, 1.6) : '');
    };
    const l = 28, tw = 152, r = w - 28 - tw;
    let o = token(l, 55, tw, true) + token(r, 26, tw) + token(r, 84, tw);
    o += line(`M${l + tw + 8} 72C${l + tw + 32} 72 ${r - 34} 43 ${r - 9} 43m-4-4l4 4-4 4M${l + tw + 8} 72C${l + tw + 32} 72 ${r - 34} 101 ${r - 9} 101m-4-4l4 4-4 4`, t.ink2, 1.5);
    const tag = (label, x, y, color) => { const wide = widthOf(label, 'monob', 11) + 12; return rect(x - 6, y - 11, wide, 15, t.win, 3) + text(label, x, y, color, m); };
    return o + tag('revoked', l + 6, 107, t.minus) + tag('access', r + 6, 21, t.ink) + tag('refresh', r + 6, 79, t.ink);
  },
};

/* ── Cards ─────────────────────────────────────────────────────────────────── */

// Transparent strip under a card: GitHub strips CSS, so the space between rows lives in the picture.
const GAP = 6;

const seabed = (seed, w, h) => { const bed = relief(seed); return chart((x, y) => bed(x / 6, y / 6), w, h, 5, LEVELS.filter((_, i) => i % 2 === 0)); };
const quiet = (paths, t) => rect(0, 0, 2000, 2000, t.sea[0]) + paths.map((d, i) => `<path d="${d}" fill="${t.sea[Math.min(4, i + 1 - (i > 2 ? 1 : 0))]}" stroke="${t.iso}" stroke-opacity="${t.isoA}" stroke-width=".8"/>`).join('');

function card({ file, repo, title, about, stack, art }) {
  const w = 418, pic = 144, h = 268, paths = seabed(repo, w, pic);
  const lines = wrapText(about, w - 48, 400, 14.5);
  if (lines.length > 2) throw new Error(`${repo}: ${lines.length} lines`);
  for (const [mode, t] of Object.entries(THEMES)) {
    publish(file, mode, svg(w, h + GAP, `${title}: ${about}`,
      `<clipPath id="c-${mode}"><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="9.500"/></clipPath><g clip-path="url(#c-${mode})">${rect(0, 0, w, h, t.card)}`
      + `<svg width="${w}" height="${pic}">${quiet(paths, t)}</svg>${ART[art](t, w, pic)}${rect(0, pic, w, 1, t.edge)}`
      + text(title, 24, pic + 34, t.ink, { font: 600, size: 20 })
      + lines.map((l, i) => text(l, 24, pic + 58 + i * 20, t.ink2, { size: 14.5 })).join('')
      + text(stack, 24, pic + 106, t.ink3, { font: 'mono', size: 12 })
      + `</g><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="9.500" fill="none" stroke="${t.edge}"/>`));
  }
}

const LOGO = '<path fill="#17405F" d="M0 0h20v20H0Z"/><path fill="#4F7B9C" d="M0 16.2C3.2 16.6 5.2 14.2 7.8 13.1 10.9 11.8 12.2 10.5 12.6 7.6 13 4.9 16.4 3.6 16.9 0H0Z"/><path fill="#9DBBD0" d="M0 11.4C2.6 11.6 4.1 10.1 5.9 8.9 8.2 7.4 9 6.4 9.2 4.3 9.4 2.5 11.4 1.7 11.8 0H0Z"/><path fill="#E3ECF1" d="M0 6.300C1.8 6.3 2.8 5.3 4 4.3 5.3 3.2 5.7 1.6 6.6 0H0Z"/><path fill="#4F7B9C" d="M13.2 15.600c.2-1.7 1.7-2.9 3.2-2.5 1.5.4 1.9 1.9 1.3 3.2-.6 1.3-1.9 1.9-3.1 1.5-1-.3-1.5-1.2-1.4-2.200Z"/>';

function lead(file, w, h, wide) {
  const about = 'An SSH server that looks like a small desktop. See what is on the disk and what can be cleaned up, move files, watch the load, or just open a terminal.';
  const stack = ['Electron', 'React', 'TypeScript'];
  const px = wide ? 372 : 0, py = 0, pw = w - px, ph = wide ? h : 236, left = wide ? 32 : 24, top = wide ? 40 : ph + 26;
  const paths = seabed('isobath', pw, ph), size = wide ? 16 : 15.5;
  const lines = wrapText(about, (wide ? px : w) - left * 2, 400, size);
  for (const [mode, t] of Object.entries(THEMES)) {
    publish(file, mode, svg(w, h, `Isobath: ${about}`,
      `<clipPath id="c-${mode}"><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="9.500"/></clipPath><clipPath id="l-${mode}"><rect width="20" height="20" rx="5"/></clipPath><g clip-path="url(#c-${mode})">${rect(0, 0, w, h, t.card)}`
      + `<svg x="${px}" y="${py}" width="${pw}" height="${ph}">${quiet(paths, t)}${ART.isobath(t, pw, ph)}</svg>${wide ? rect(px, 0, 1, h, t.edge) : rect(0, ph, w, 1, t.edge)}`
      + `<g transform="translate(${left} ${top}) scale(1.9)" clip-path="url(#l-${mode})">${LOGO}</g>`
      + text('Isobath', left + 52, top + 28.5, t.ink, { font: 600, size: 28, track: -0.3 })
      + lines.map((l, i) => text(l, left, top + 70 + i * 23, t.ink2, { size })).join('')
      + text(stack.join('  '), left, h - (wide ? 32 : 24), t.ink3, { font: 'mono', size: 12.5 })
      + `</g><rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="9.500" fill="none" stroke="${t.edge}"/>`));
  }
}

header('header', 840, 260, { x: 64, y: 152, size: 112 }, { x: 70, y: 192, size: 19 }, 3);
header('header-phone', 418, 220, { x: 36, y: 122, size: 82 }, { x: 41, y: 156, size: 17 }, 3);
lead('isobath', 840, 264, true);
lead('isobath-phone', 418, 440, false);
[
  { file: 'fretwise', repo: 'fretwise', title: 'Fretwise', about: 'Turns a recording into guitar tabs that a hand can actually play, with export to Guitar Pro.', stack: 'Python  FastAPI  Demucs  React', art: 'fretwise' },
  { file: 'dota-2-changes', repo: 'dota-2-changes', title: 'Dota 2 Change Explorer', about: 'Dota 2 updates as readable diffs, with every change explained in Russian and English.', stack: 'TypeScript  Next.js  Fastify  Postgres', art: 'dota' },
  { file: 'personal-os', repo: 'personal-os', title: 'Personal OS', about: 'Tasks, goals, habits and personal finances in one private place, with iPhone and Mac apps.', stack: 'TypeScript  React  FastAPI  Postgres', art: 'personal' },
  { file: 'movie-gallery', repo: 'Movie-Gallery', title: 'Cinéma', about: 'A movie catalogue with TMDB search, genre filters and a list of favourites.', stack: 'JavaScript  React  Vite', art: 'movies' },
  { file: 'task-management-system', repo: 'task-management-system', title: 'Task Management System', about: 'A REST API for team tasks: roles, comments, attachments and deadline reminders.', stack: 'Java  Spring Boot  Postgres  Docker', art: 'tasks' },
  { file: 'spring-jwt-auth', repo: 'spring-jwt-auth', title: 'Spring JWT Auth', about: 'An auth service that rotates refresh tokens and can revoke any token it has issued.', stack: 'Java  Spring Security  MongoDB', art: 'jwt' },
].forEach(card);
