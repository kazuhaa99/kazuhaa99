// Text as outlines: an SVG inside <img> cannot load web fonts, so letters are drawn as paths.
import { fileURLToPath } from 'node:url';
import { openSync } from 'fontkit';

const file = (family, weight) => openSync(fileURLToPath(import.meta.resolve(`@fontsource/ibm-plex-${family}/files/ibm-plex-${family}-latin-${weight}-normal.woff2`)));
const FONTS = { 400: file('sans', 400), 500: file('sans', 500), 600: file('sans', 600), mono: file('mono', 400), monob: file('mono', 500) };

function run(text, font, size, track) {
  const f = FONTS[font], k = size / f.unitsPerEm;
  const { glyphs, positions } = f.layout(text);
  let x = 0;
  const placed = glyphs.map((g, i) => {
    if (g.id === 0) throw new Error(`No glyph in "${text}"`);
    const at = x + positions[i].xOffset * k;
    x += positions[i].xAdvance * k + track;
    return { g, at };
  });
  return { placed, k, width: x - track };
}

export const widthOf = (text, font, size, track = 0) => run(text, font, size, track).width;

/** Absolute path commands of a line of text. */
export function commands(text, x, y, { font = 400, size = 14, track = 0, anchor = 'start' } = {}) {
  const { placed, k, width } = run(text, font, size, track);
  const x0 = anchor === 'end' ? x - width : anchor === 'middle' ? x - width / 2 : x;
  return placed.flatMap(({ g, at }) => g.path.commands.map(({ command, args }) => ({
    command, args: args.map((v, i) => (i % 2 ? y - v * k : x0 + at + v * k)),
  })));
}

const LETTER = { moveTo: 'M', lineTo: 'L', quadraticCurveTo: 'Q', bezierCurveTo: 'C', closePath: 'Z' };
export const outline = (cmds, digits = 2) => cmds.map(({ command, args }) => LETTER[command] + args.map((v) => +v.toFixed(digits)).join(' ')).join('');
export const text = (value, x, y, fill, options) => `<path fill="${fill}" d="${outline(commands(value, x, y, options), options?.size > 40 ? 1 : 2)}"/>`;

/** Greedy line breaking by real widths. */
export function wrapText(value, width, font, size) {
  const lines = [''];
  for (const word of value.split(' ')) {
    const next = lines.at(-1) ? `${lines.at(-1)} ${word}` : word;
    if (widthOf(next, font, size) <= width) lines[lines.length - 1] = next;
    else lines.push(word);
  }
  return lines;
}
