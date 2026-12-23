/**
 * Writes the tables of docs/ui/house-style.md from the kit, so the rules and the code can't say different things.
 * Each table stands between <!-- name:start --> and <!-- name:end -->. The build runs it.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { color, columns, bandPad, forms as widths, type } from './tokens.mjs';
import { FORMS, inBoth } from './forms.mjs';
import { env, L, days, byDays, late, lateWords, before, workingDays } from './lib/env.mjs';

const LOOKS = ['light', 'dark']; const SIZES = ['desktop', 'tablet', 'phone'];
const lum = (hex) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${head.map(() => '---').join('|')}|`, ...rows.map((r) => `| ${r.join(' | ')} |`)].join('\n');

const typeTable = () => {
  const cell = (t, lang) => SIZES.map((s) => t[lang][s].slice(0, 2).join('/')).join(' · '); const use = {
    lead: 'The large thing. One a page, on briefs only', title: 'The heading of a part; a figure that is the point of its drawing; a date to choose', name: 'A question, a sub-heading, the end of a line in a drawing', body: 'Text. At 600, a record’s name; at 500, a row to press', note: 'The line under a name; labels in a drawing', small: 'Axis words, sources, help under a field',
  };
  return table(['Style', 'Weight', 'Latin, desktop · tablet · phone', 'Tracking', 'Arabic, desktop · tablet · phone', 'Grows to', 'Used for'], Object.entries(type).map(([k, t]) => [`\`${k}\``, t.weight, cell(t, 'en'), [...new Set(SIZES.map((s) => t.en[s][2]))].map((n) => (n ? `${n} em`.replace('-', '−') : '0')).join(' · '), cell(t, 'ar'), t.grow ? `${t.grow} times` : 'as asked', use[k]]));
};

/** Each role: its job, what it must stand out from, and by how much. */
const ROLES = [
  ['paper', 'The page'], ['quiet', 'A band that changes the subject; the list beside an open entry; the phone deck’s ground'], ['raised', 'A card to pick up, choose or answer; menus; Deputy'], ['fill', 'A button that can’t be pressed yet'],
  ['ink', 'Words, what has happened, the plan’s outline', 4.5], ['mute', 'The second line, axis words', 4.5], ['planned', 'Connectors, days to come, the trace of an old line', 3], ['hair', 'A line between rows, a month. It only separates'], ['control', 'The edge of a field, an answer or an outlined button', 3],
  ['late', 'A mark past its date or over its budget', 3], ['lateInk', 'The same in words', 4.5], ['risk', 'The at-risk stone, always with its edge'], ['riskEdge', 'That edge', 3], ['riskInk', 'At risk in words', 4.5], ['today', 'The today line and its word', 4.5], ['focus', 'The focus ring', 3],
  ['accent', 'The one action; the mark of where you are'], ['accentHover', 'The action under a pointer'], ['accentInk', 'Orange words and icons on the rail and the tab bar', 4.5], ['faceUs', 'Our side’s faces, the sponsor included; initials in ink'], ['faceClient', 'The client’s faces; white initials', 3], ['faceVendor', 'A vendor’s faces; white initials', 3],
];
const colourTable = () => table(['Role', 'Light', 'Dark', 'Job', 'Least contrast, light · dark'], ROLES.map(([k, job, need]) => {
  const worst = LOOKS.map((l) => Math.min(...['paper', 'quiet', 'raised'].map((g) => contrast(color[l][k], color[l][g]))));
  if (need && worst.some((n) => n < need)) throw new Error(`${k} has ${worst.map((n) => n.toFixed(2)).join(' and ')}, below ${need}`);
  return [`\`${k}\``, color.light[k].toUpperCase(), color.dark[k].toUpperCase(), job, need ? worst.map((n) => n.toFixed(2)).join(' · ') : ''];
}));
const pairs = () => LOOKS.map((l) => { const c = color[l]; const n = (a, b) => contrast(c[a], c[b]).toFixed(2); return `${l[0].toUpperCase()}${l.slice(1)}: ink on the action ${n('onAccent', 'accent')}, under a pointer ${n('onAccent', 'accentHover')}; initials on our faces ${n('onFaceUs', 'faceUs')}, the client’s ${n('onFace', 'faceClient')}, a vendor’s ${n('onFace', 'faceVendor')}`; }).join('. ') + '.';

const FRAMES = ['desktop', 'railed', 'tablet', 'phone'];
const columnTable = () => table(['', 'Desktop, from 1100', 'Desktop, sidebar folded', 'Tablet, 700 to 1099', 'Phone, to 699'], [
  ['Content starts at', ...FRAMES.map((s) => columns[s].start)], ['Content ends before the edge', ...FRAMES.map((s) => columns[s].end)], ['Between columns', ...FRAMES.map((s) => columns[s].gutter)], ['Above and below a band', ...FRAMES.map((s) => bandPad[s] ?? bandPad.desktop)], ['Widest content', ...FRAMES.map((s) => columns[s].max.toLocaleString('en-US'))],
]);
const NAMES = { chain: 'Chain of faces', slip: 'Slip line', post: 'The post', cascade: 'The cascade', wait: 'The wait', moves: 'Work that moves', countdown: 'Days to a date', compare: 'Changes side by side' };
const WHAT = { chain: 'standing · in two rows · in one', slip: 'standing · lying, words under · lying', post: 'words above each lane · beside, close · beside', cascade: 'the name over its bar, dates beside it · names in a column', wait: 'the landing’s words at the far edge · under the landing', moves: 'the name over its bar · names in a column', countdown: 'narrow names under the dates · wide ones; the days share the width', compare: 'a list, two lines each · a list with two dates · a table' };
const widthTable = () => table(['Drawing', 'Changes at', 'Its forms, narrowest first'], Object.entries(widths).map(([k, w]) => [NAMES[k], w.join(' and '), WHAT[k]]));

const KINDS = { trouble: 'Trouble', good: 'Good news', clear: 'Nothing to do', new: 'A day old', little: 'Too little data' };
const formsTable = () => Object.values(FORMS).map((p) => `**${p.name}**\n\n${table(['Case', 'When it is true', 'English', 'Arabic'], Object.values(p.forms).map((f) => { const [en, ar] = inBoth(f); const one = ([lines, under]) => `${lines.join(' / ')}${under ? `<br>_${under.replace(/<[^>]+>/g, '')}_` : ''}`; return [KINDS[f.kind], f.when, one(en), `<bdi dir="rtl" lang="ar">${one(ar)}</bdi>`]; }))}`).join('\n\n');

/** Every counted phrase at one, two, three and eleven, because Arabic changes at each and the demo project shows only some. */
const COUNTS = [
  ['A milestone past its date', (n) => lateWords(n)], ['A milestone before its date', (n) => lateWords(-n)], ['A task past its date', (n) => late(n)], ['Two dates in the contract', (n) => lateWords(n + 7, n)],
  ['Work that moves later', (n) => L(`${days(n)} later`, `أبعد ${byDays(n)}`)], ['Work that moves sooner', (n) => L(`${days(n)} sooner`, `أبكر ${byDays(n)}`)], ['Past the contract', (n) => L(`${days(n)} after the contract`, `بعد موعد العقد ${byDays(n)}`)],
  ['Days left', (n) => days(n)], ['Room before go-live, in weeks', (n) => before(n * 7)], ['Length of work', (n) => workingDays(n)],
];
const countsTable = () => { const was = { ...env }; const both = (n, say) => ['en', 'ar'].map((l) => { env.lang = l; env.rtl = l === 'ar'; const t = say(n); return l === 'ar' ? `<bdi dir="rtl" lang="ar">${t}</bdi>` : t; }).join('<br>'); const out = table(['', '1', '2', '3', '11'], COUNTS.map(([name, say]) => [name, ...[1, 2, 3, 11].map((n) => both(n, say))])); Object.assign(env, was); return out; };

export const tables = { counts: countsTable, type: typeTable, colour: colourTable, pairs, columns: columnTable, widths: widthTable, forms: formsTable };
export function write(file) {
  let text = readFileSync(file, 'utf8');
  for (const [name, make] of Object.entries(tables)) {
    const at = new RegExp(`(<!-- ${name}:start -->\\n)[\\s\\S]*?(<!-- ${name}:end -->)`); if (!at.test(text)) throw new Error(`${file} has no place for ${name}`);
    text = text.replace(at, (_, a, b) => `${a}\n${make()}\n\n${b}`);
  }
  writeFileSync(file, text);
}
