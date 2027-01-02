/**
 * A report's paper as the browser prints it (docs/reports-and-sponsor.md section 12.4): the sheet that the page in the app and the
 * live link show, on A4, in the measures of reports/measure.ts. Dates stand in one column at the start, names beside them, and one
 * line across marks the paper's own day. English and Arabic together share a sheet across, each row beside its other half.
 *
 * What is seen without words is there for whoever hears it: the title is the page's first heading, each part has its own, rows are
 * a table's with a head for every column, also where the head isn't printed, and each language is read through before the other.
 */
import type { PaperPart, PaperPiece, PaperRow, PaperWords, ReportPaper } from '@almodeer/domain';
import { interpolate, lineDirection, messages, onPaperWords, type Locale } from '@almodeer/i18n';
import { samePage } from '@almodeer/domain';
import { endOf, endWhole, LEADING, LETTERHEAD, type Sheet } from '../../reports/measure';
import { accentForHeadings, isolatedParts, type ExportBranding } from '../render';
import { CHART_WIDTH, drawReportChart } from '../reportCharts';
import { paperFaces } from './letters';
import type { PaperVersion } from './versions';

/** What a paper wears whatever it says: whose it is, for which project, and what an organisation's template adds. */
export interface PaperDress extends Pick<ExportBranding, 'logo' | 'accent' | 'header' | 'footer'> {
  organisation: string;
  project: string;
}

const INK = '#111113';
const MUTE = '#5f5f66';
const HAIR = '#dcdce0';
const LATE = '#b3261e';
/** The line of dates after today. */
const AHEAD = '#b4b4bb';
const MM_PER_POINT = 25.4 / 72;

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** A word with a hyphen stays on one line, as "go-live" reads. */
const printed = (s: string) => escape(s).replace(/(?<![\p{L}\d])[\p{L}\d]+(?:-[\p{L}\d]+)+/gu, (word) => (word.length > 24 ? word : `<span class="w">${word}</span>`));
const mm = (n: number) => `${Math.round(n * 100) / 100}mm`;
const dirOf = (language: Locale) => (language === 'ar' ? 'rtl' : 'ltr');

/**
 * Words in the paper's own direction. A name in the other language keeps its own inside it, and a line that is all one stands at
 * the paper's start with its full stop where it belongs.
 */
function said(text: string, language: Locale): string {
  const base = dirOf(language);
  const piece = (part: string, dir: 'ltr' | 'rtl') => (dir === base ? printed(part) : `<bdi dir="${dir}" lang="${dir === 'rtl' ? 'ar' : 'en'}">${printed(part)}</bdi>`);
  const line = lineDirection(text, base);
  if (line !== base) return piece(isolatedParts(text).map((p) => p.text).join(''), line);
  const parts = isolatedParts(text);
  return parts
    .map((p, i) => {
      // What closes a clause right after a name stays on the name's line.
      const [closes] = (parts[i - 1]?.isolated && !p.isolated && /^[,.:;!?)»”،؛؟]+/.exec(p.text)) || [''];
      if (!p.isolated) return printed(p.text.slice(closes.length));
      const [after] = (!parts[i + 1]?.isolated && /^[,.:;!?)»”،؛؟]+/.exec(parts[i + 1]?.text ?? '')) || [''];
      const name = piece(p.text, lineDirection(p.text, base));
      return after ? `<span class="k">${name}${escape(after)}</span>` : name;
    })
    .join('');
}

const words = (w: PaperWords | null, language: Locale) => (w ? said(w.text, language).replaceAll('\n', '<br>') : '');

/** A line of a part that is no table: its words stand under the names. */
const under = (cls: string, html: string, tag = 'p') => `<${tag} class="at ${cls}">${html}</${tag}>`;

function row(r: PaperRow, part: Extract<PaperPart, { kind: 'dates' | 'rows' }>, i: number, language: Locale, hasEnd: boolean): string {
  const now = part.kind === 'dates' ? part.now.before : -1;
  const cls = [
    part.kind === 'dates' && i === 0 && 'first',
    part.kind === 'dates' && i === part.rows.length - 1 && 'last',
    part.kind === 'dates' && (i >= now ? 'ahead' : ''),
    part.kind === 'dates' && i === now && 'next',
    part.kind === 'dates' && i > now && 'later',
    r.mark,
    r.dayIs === 'passed' && 'passed',
    r.dayIs === 'none' && 'dayless',
  ]
    .filter(Boolean)
    .join(' ');
  const name = `<b>${said(r.name, language)}</b>${r.state ? ` <span class="state">${words(r.state, language)}</span>` : ''}${r.note ? `<span class="note">${words(r.note, language)}</span>` : ''}`;
  return `<tr role="row" class="${cls}"><td role="cell" class="d">${words(r.day, language)}</td><th role="rowheader" scope="row" class="n">${name}</th>${hasEnd ? `<td role="cell" class="e">${words(r.end, language)}</td>` : ''}</tr>`;
}

/** The rows of a part as a table: the days, the names, and what stands at the end where any row has something there. */
function table(part: Extract<PaperPart, { kind: 'dates' | 'rows' }>, language: Locale, sheet: Sheet): string {
  const end = endOf(part, sheet);
  const span = end ? 3 : 2;
  const body = part.rows.flatMap((r, i) => {
    const one = row(r, part, i, language, end > 0);
    if (part.kind === 'rows') return [one];
    return [
      ...(part.fold?.before === i ? [`<tr role="row" class="fold ${i >= part.now.before ? 'ahead' : ''}"><td role="cell" class="d"></td><td role="cell" class="n" colspan="${span - 1}">${said(part.fold.words, language)}</td></tr>`] : []),
      ...(part.now.before === i ? [nowRow(part, language, span)] : []),
      one,
    ];
  });
  if (part.kind === 'dates' && part.now.before >= part.rows.length) body.push(nowRow(part, language, span));
  const head = [part.cols.day, part.cols.name, ...(end ? [part.cols.end] : [])]
    .map((h, i) => (part.cols.quiet || i === 1 ? `<th role="columnheader" scope="col" class="unseen">${said(h, language)}</th>` : `<th role="columnheader" scope="col" class="${i === 0 ? 'd' : 'e'}"><span>${said(h, language)}</span></th>`))
    .join('');
  const cols = `<colgroup><col style="width:${mm(sheet.days + sheet.gap)}"><col>${end ? `<col style="width:${mm(end + sheet.gap)}">` : ''}</colgroup>`;
  return `<table role="table" class="${part.kind}${endWhole(part, sheet) ? ' whole' : ''}" style="--cols:${mm(sheet.days + sheet.gap)} minmax(0,1fr)${end ? ` ${mm(end + sheet.gap)}` : ''}">${cols}<thead role="rowgroup" class="${part.cols.quiet ? '' : part.lead ? 'below' : 'beside'}"><tr role="row">${head}</tr></thead><tbody role="rowgroup">${body.join('')}</tbody></table>${part.more ? under('more', said(part.more, language)) : ''}`;
}

const nowRow = (part: Extract<PaperPart, { kind: 'dates' }>, language: Locale, span: number) =>
  `<tr role="row" class="now ${part.now.before === 0 ? 'first' : ''} ${part.now.before >= part.rows.length ? 'last' : ''}"><td role="cell" colspan="${span}"><span class="line"><b>${said(part.now.day, language)}</b><i></i><span>${said(part.now.words, language)}</span></span></td></tr>`;

function piece(p: PaperPiece, language: Locale, width: number): string {
  switch (p.kind) {
    case 'line':
      return under('line-of', `${p.lead ? `<b>${said(p.lead, language)}</b>` : ''}${words(p.words, language)}`);
    case 'figures':
      return under('figures', p.rows.map((f) => `<div><dt>${said(f.label, language)}</dt><dd><b>${words(f.value, language)}</b>${f.note ? `<span class="note">${said(f.note, language)}</span>` : ''}</dd></div>`).join(''), 'dl');
    case 'table': {
      const cells = (row: readonly string[], tag: 'th' | 'td') => row.map((c, i) => (tag === 'th' ? `<th role="columnheader" scope="col">${said(c, language)}</th>` : `<td role="cell"${i === 0 ? ' class="own"' : ''}>${said(c, language)}</td>`)).join('');
      return `<div class="grid${p.header.length > 6 ? ' many' : ''}">${p.title ? `<h3>${said(p.title, language)}</h3>` : ''}<table role="table"><thead role="rowgroup"><tr role="row">${cells(p.header, 'th')}</tr></thead><tbody role="rowgroup">${p.rows.map((r) => `<tr role="row">${cells(r, 'td')}</tr>`).join('')}</tbody></table></div>`;
    }
    case 'chart': {
      const drawn = drawReportChart(p.chart, width, language);
      return `<figure role="img" aria-label="${escape(p.chart.alt)}">${drawn.svg}</figure>`;
    }
  }
}

function partHtml(part: PaperPart, language: Locale, sheet: Sheet): string {
  const heading = `<h2 class="at">${said(part.heading, language)}</h2>${part.lead ? under('lead', said(part.lead, language)) : ''}`;
  switch (part.kind) {
    case 'dates':
    case 'rows':
      return `<section class="part">${heading}${table(part, language, sheet)}</section>`;
    case 'facts':
      return `<section class="part"><div class="facts${part.facts.length % 2 ? ' odd' : ''}"><h2 class="unseen">${said(part.heading, language)}</h2>${part.lead ? `<p class="lead">${said(part.lead, language)}</p>` : ''}${part.facts
        .map((f) => `<div class="fact"><h3>${said(f.label, language)}</h3><p class="v">${words(f.value, language)}</p>${f.note ? `<p class="s">${words(f.note, language)}</p>` : ''}</div>`)
        .join('')}</div></section>`;
    case 'pieces':
      return `<section class="part">${heading}${part.pieces.map((p) => piece(p, language, sheet.halves === 2 ? CHART_WIDTH.pageColumn : CHART_WIDTH.page)).join('')}</section>`;
  }
}

/** Everything a paper says in one language, in the order it is read. */
function body({ paper }: PaperVersion, sheet: Sheet): string {
  const l = paper.language;
  return [
    `<header class="at title"><h1>${said(paper.title, l)}</h1><p>${said(paper.period, l)}</p>${paper.to ? `<p>${said(paper.to, l)}</p>` : ''}${paper.corrected ? `<p class="corrected">${said(paper.corrected, l)}</p>` : ''}</header>`,
    `<div class="at opening">${paper.head ? `<p class="head">${said(paper.head, l)}</p>` : ''}${paper.sub ? `<p class="sub">${said(paper.sub, l)}</p>` : ''}${paper.points.length ? `<ul>${paper.points.map((p) => `<li>${said(p, l)}</li>`).join('')}</ul>` : ''}</div>`,
    ...paper.parts.map((p) => partHtml(p, l, sheet)),
    ...paper.quiet.map((q) => under('nil', words(q.words, l))),
    ...(paper.notes.length ? [`<ul class="at notes">${paper.notes.map((n) => `<li>${said(n, l)}</li>`).join('')}</ul>`] : []),
  ].join('');
}

/** How many rows of the sheet's grid a half takes: each heading, each row and each line of its own. */
function rowsOf(paper: ReportPaper): number {
  const of = (part: PaperPart) => {
    const head = 1 + (part.lead ? 1 : 0);
    if (part.kind === 'facts') return 1;
    if (part.kind === 'pieces') return head + part.pieces.length;
    return head + 1 + part.rows.length + (part.kind === 'dates' ? 1 + (part.fold ? 1 : 0) : 0) + (part.more ? 1 : 0);
  };
  return 2 + paper.parts.reduce((n, p) => n + of(p), 0) + paper.quiet.length + (paper.notes.length ? 1 : 0);
}

/** A line of text's height, and where a mark of a size stands to be in the middle of it. */
const lineOf = (points: number, leading: number) => points * MM_PER_POINT * leading;
/** How far words of a size stand above the foot of their line, by the measures of Inter. */
const base = (points: number) => points * MM_PER_POINT * ((LEADING.en.text - 1.21) / 2 + 0.241);

function style(sheet: Sheet, language: Locale, dress: PaperDress, numbered: boolean, size: number, papers: readonly PaperVersion[]): string {
  const at = mm(sheet.days + sheet.gap);
  const half = sheet.row / 2;
  const small = sheet.halves === 2;
  const mark = small ? 2.2 : 2.5;
  const middle = (l: Locale) => half + lineOf(sheet.text, LEADING[l].text) / 2;
  const accent = dress.accent ? `#${dress.accent}` : INK;
  // The line takes any colour; words take it only where they can be read in it.
  const accentWords = dress.accent && accentForHeadings(dress.accent) ? accent : INK;
  // The heads of the columns stand on the heading's own line: as far above its foot as its own words do.
  const under = sheet.underHeading + base(sheet.heading) - base(sheet.cols);
  const colsLine = under + lineOf(sheet.cols, LEADING.en.text);
  const rtl = language === 'ar';
  const [start, end] = rtl ? ['right', 'left'] : ['left', 'right'];
  const said = (text: string) => `"${text.replace(/["\\]/g, '\\$&').replace(/\n/g, '\\a ')}"`;
  const inMargin = (dir: 'ltr' | 'rtl', at: string) => `font:400 ${sheet.foot}pt 'Paper Arabic','Paper Latin';color:${MUTE};white-space:pre;direction:${dir};text-align:${at}`;
  // A template's own words run in their own direction, whatever the paper's language.
  const lines = (text: string) => `content:${said(text)};${inMargin(lineDirection(text, dirOf(language)), start)}`;
  const pageOf = (l: Locale) => `"${interpolate(onPaperWords(l).page, { page: '" counter(page) "', pages: '" counter(pages) "' })}"`;
  const last = papers.at(-1)!.paper.language;
  // The colour is the line of the paper's own day; a paper with no dates on it wears it on the lines it does have.
  const dated = papers.some((p) => p.paper.parts.some((part) => part.kind === 'dates'));
  return `${paperFaces()}
@page{size:${sheet.width}mm ${sheet.height}mm;margin:${sheet.top}mm ${sheet.side}mm ${sheet.bottom}mm;
${dress.header ? `@top-${start}{${lines(dress.header)}}` : numbered ? papers.map(({ paper: { title, language: l } }, i) => `@top-${i ? end : start}{content:${said(title)};${inMargin(dirOf(l), i ? end : start)}}`).join('') : ''}
${numbered ? `@bottom-${end}{content:${pageOf(last)};${inMargin(dirOf(last), end)}}` : ''}
${dress.footer ? `@bottom-${start}{${lines(dress.footer)}}` : numbered && papers.length > 1 ? `@bottom-${start}{content:${pageOf(language)};${inMargin(dirOf(language), start)}}` : ''}}
${numbered && !dress.header ? `@page:first{@top-left{content:none}@top-right{content:none}}` : ''}
*{box-sizing:border-box;margin:0;padding:0}
/* Inter's shapes for a bracket beside a capital have no letter of their own in a PDF: whoever hears or copies it would lose the bracket. */
body{color:${INK};font-family:'Paper Arabic','Paper Latin';font-feature-settings:'calt' 0;font-size:${sheet.text}pt;-webkit-print-color-adjust:exact}
[lang=en]{line-height:${LEADING.en.text}}[lang=ar]{line-height:${LEADING.ar.text}}bdi{line-height:inherit}
.sheet{display:flex;flex-direction:column;min-height:${mm((sheet.height - sheet.top - sheet.bottom - 0.5) / size)}}
.top{display:flex;justify-content:space-between;align-items:center;gap:8mm;color:${MUTE};font-size:9pt;min-height:${LETTERHEAD}mm}
.top img{display:block}.top .org{color:${INK};font-weight:600}
.at{margin-inline-start:${at}}
.title{margin-top:${mm(sheet.aboveTitle)}}.title h1{font-size:${sheet.text}pt;font-weight:600}.title p{color:${MUTE}}.title .corrected{color:${INK};font-weight:600}
.head{margin-top:${mm(sheet.aboveHead)};font-size:${sheet.head}pt;font-weight:600;letter-spacing:-.016em;text-wrap:balance;line-height:${LEADING.en.head}}
[lang=ar] .head bdi,[lang=ar] .head .k{display:inline-block}[lang=ar] .head{letter-spacing:0;line-height:${LEADING.ar.head}}
.sub{margin-top:${small ? 1.6 : 3}mm;font-size:${sheet.sub}pt}
.opening ul{margin-top:${small ? 1.6 : 3}mm;list-style:none}.opening li{margin-top:1.4mm;padding-inline-start:4mm;position:relative}
.opening li::before{content:'';position:absolute;inset-inline-start:0;top:${mm(lineOf(sheet.text, 1.5) / 2 - 0.15)};width:2.2mm;height:.3mm;background:${MUTE}}
h2{margin-top:${mm(sheet.abovePart)};padding-bottom:${mm(sheet.underHeading)};font-size:${sheet.heading}pt;font-weight:600;letter-spacing:-.006em;break-after:avoid}
[lang=ar] h2{letter-spacing:0}
.lead{padding-bottom:${mm(sheet.underHeading)};break-after:avoid}
table{width:100%;border-collapse:separate;border-spacing:0;table-layout:fixed}
tr{break-inside:avoid}
/* One row alone is neither left at the foot of a page nor sent to the next. */
tbody tr:first-child:not(:last-child),tbody tr:nth-last-child(2){break-after:avoid}
th,td{font-weight:400;text-align:start;vertical-align:top;overflow-wrap:break-word}
tbody .d,tbody .n,tbody .e{border-top:.25mm solid ${HAIR};padding-block:${mm(half)}}
.d{padding-inline-end:${mm(sheet.gap)}}
tbody .d{font-weight:600}.dayless .d{color:${MUTE}}.passed .d{color:${LATE}}
b{font-weight:600}
.n,.note,.s,.sub,.nil{text-wrap:pretty}
.n b{margin-inline-end:1.6mm}.state{display:inline-block}.w{white-space:nowrap}.note{display:block;color:${MUTE};font-weight:400}
.e{text-align:end;padding-inline-start:${mm(sheet.gap)};color:${MUTE}}
.whole tbody .e{white-space:nowrap}

thead{break-after:avoid}
.beside th,.below th{position:relative;height:${mm(colsLine)};padding:0}
.beside span,.below span{position:absolute;bottom:${mm(under)};white-space:nowrap;color:${MUTE};font-size:${sheet.cols}pt}
.beside .d span{inset-inline-start:0}.beside .e span,.below .e span{inset-inline-end:0}
.part>table:has(>.beside),.lined .beside tr{margin-top:-${mm(colsLine)}}.lined .part>table{margin:0}
.unseen{color:transparent!important;font-size:1pt!important;line-height:1!important;letter-spacing:0;margin:0!important;padding:0 .5mm!important;border:0!important;height:0}
.dates .n{position:relative;padding-inline-start:${mm(sheet.line)}}
.dates tbody .n::before{content:'';position:absolute;z-index:1;inset-inline-start:0;top:${mm(middle('en') - mark / 2)};width:${mm(mark)};height:${mm(mark)};transform:rotate(45deg);border:.36mm solid ${INK};background:#fff}
[lang=ar] .dates tbody .n::before{top:${mm(middle('ar') - mark / 2)}}
.dates .done .n::before{background:${INK}}
.dates tbody .dot .n::before{border-radius:50%;width:1.9mm;height:1.9mm;margin:${mm((mark - 1.9) / 2)};transform:none}
.dates tbody .n::after,.now td::after{content:'';position:absolute;inset-inline-start:${mm(mark / 2 - 0.15)};top:-.25mm;bottom:0;width:.3mm;background:${INK}}
.dates tbody .ahead .n::after{background:${AHEAD}}
.dates tbody .first .n::after{top:${mm(middle('en'))}}.dates tbody .last .n::after{bottom:auto;height:${mm(middle('en') + 0.25)}}
.dates .fold .n::before{display:none}.fold .n{color:${MUTE}}
.dates .later .d,.dates .later b{font-weight:500}
.now td{position:relative;padding:0;break-after:avoid}
.now td::after{inset-inline-start:calc(${at} + ${mm(mark / 2 - 0.15)});bottom:50%}
.now.first td::after,.now.last td::after{display:none}
.now .line{display:flex;align-items:center;gap:2.4mm;font-size:${small ? 7.8 : 9}pt;color:${accentWords};line-height:1.25;margin-block:-.6mm .2mm}
.now i{flex:1;height:.5mm;background:${accent}}
.now+tr .d,.now+tr .n,.now+tr .e{border-top-color:transparent}
.dates tbody .now+tr .n::after{top:-${mm(lineOf(9, 1.25) / 2)}}
.more{margin-top:${mm(1 - half * 0.8)};color:${MUTE}}
.facts{margin-top:${mm(sheet.abovePart)};border-top:.5mm solid ${INK};padding-top:3.4mm;display:grid;grid-template-columns:1fr 1fr;column-gap:${small ? 6 : 10}mm;break-inside:avoid}
.facts.odd .fact:nth-of-type(1):not(:last-of-type),.facts:not(.odd) .fact:nth-of-type(-n+2):not(:nth-last-of-type(-n+2)){margin-bottom:3mm}
.facts h3{font-weight:400;font-size:inherit;color:${MUTE}}
.facts .lead,.facts .unseen,.facts.odd .fact:nth-of-type(1){grid-column:1/-1}
.facts .v{font-size:${sheet.fact}pt;font-weight:600;letter-spacing:-.012em;line-height:${LEADING.en.fact};margin:.6mm 0 1.4mm}
[lang=ar] .facts .v{letter-spacing:0;line-height:${LEADING.ar.fact}}.facts .s{color:${MUTE}}
.line-of{border-top:.25mm solid ${HAIR};padding-block:${mm(half)};break-inside:avoid}
.figures div{display:flex;justify-content:space-between;gap:6mm;border-top:.25mm solid ${HAIR};padding-block:${mm(half)};break-inside:avoid}
.figures dt{color:${MUTE};flex-shrink:0;max-width:55%}.figures dd{text-align:end}
.grid{margin-top:2mm}.grid h3{font-size:inherit;font-weight:600;padding-bottom:1.4mm;break-after:avoid}
.grid table{table-layout:auto}.grid th{padding:0 0 1.4mm;color:${MUTE};font-size:${sheet.cols}pt;vertical-align:bottom}.grid td{border-top:.25mm solid ${HAIR};padding-block:${mm(half)};color:${MUTE}}.grid .own{color:${INK};font-weight:500}
.grid th+th,.grid td+td{padding-inline-start:4mm}.grid.many{font-size:.86em}
figure{margin-top:2mm;break-inside:avoid}figure svg{display:block;max-width:100%;height:auto}
.nil{margin-top:${mm(sheet.aboveQuiet)};color:${MUTE};break-inside:avoid}.nil+.nil{margin-top:1.4mm}
.notes{margin-top:${mm(sheet.aboveQuiet)};color:${MUTE};font-size:${sheet.foot}pt;list-style:none}
.foot{margin-top:auto;break-inside:avoid;color:${MUTE};font-size:${sheet.foot}pt}
${dated ? '' : `.facts{border-top-color:${accent}}.foot div{border-top:.5mm solid ${accent}!important}`}
.foot div{margin-top:${numbered ? 8 : 3}mm;border-top:.25mm solid ${HAIR};padding-top:3mm;display:flex;justify-content:space-between;gap:8mm}
.pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);column-gap:${mm(sheet.between)}}
.lined .half{display:grid;grid-template-rows:subgrid;grid-template-columns:minmax(0,1fr);align-content:start}
.lined .half section,.lined .half .part>table,.lined .half .part>table>thead,.lined .half .part>table>tbody{display:contents}
.lined .part>table>colgroup{display:none}.lined thead tr{break-after:avoid}
.lined .part>table tr{display:grid;grid-template-columns:var(--cols)}
.lined .now td{grid-column:1/-1}.lined .fold .n{grid-column:2/-1}`;
}

/** The logo at the head of the sheet, or the organisation's name where it has none. */
function letterhead({ logo, organisation, project }: PaperDress, language: Locale): string {
  const scale = logo ? Math.min(LETTERHEAD / logo.height, 48 / logo.width) : 1;
  const mark = logo ? `<img src="data:image/${logo.type};base64,${Buffer.from(logo.data).toString('base64')}" style="width:${mm(logo.width * scale)};height:${mm(logo.height * scale)}" alt="${escape(logo.alt)}">` : `<span class="org">${said(organisation, language)}</span>`;
  return `<div class="top">${mark}<span>${said(project, language)}</span></div>`;
}

/** The page the browser prints. `numbered`: it came to more than one page, so each says which it is and, after the first, whose. `size`: what the browser prints it at. */
export function paperHtml(versions: readonly PaperVersion[], dress: PaperDress, sheet: Sheet, { numbered = false, size = 1 }: { numbered?: boolean; size?: number }): string {
  const [one, two] = versions;
  const language = one!.paper.language;
  const made = (l: Locale) => said(messages(l).exports.preparedWith, l);
  const foot = (v: PaperVersion) => `<span>${v.approved ? said(v.approved, v.paper.language) : ''}</span>`;
  // Rows of the two languages stand level where each row keeps to one page; the rows of a table or of figures go on to the next by themselves.
  const whole = (p: ReportPaper) => p.parts.every((part) => part.kind !== 'pieces' || part.pieces.every((x) => x.kind === 'line' || x.kind === 'chart'));
  const lined = two && samePage(one!.paper, two.paper) && whole(one!.paper) && whole(two.paper);
  const half = (v: PaperVersion) => `<div class="half" lang="${v.paper.language}" dir="${dirOf(v.paper.language)}"${lined ? ` style="grid-row:span ${rowsOf(v.paper)}"` : ''}>${body(v, sheet)}</div>`;
  const content = two
    ? `<div class="pair${lined ? ' lined' : ''}">${half(one!)}${half(two)}</div><footer class="foot"><div>${foot(one!)}<span lang="ar" dir="rtl">${two.approved ? said(two.approved, 'ar') : ''}</span></div></footer>`
    : `${body(one!, sheet)}<footer class="foot"><div>${foot(one!)}<span>${made(language)}</span></div></footer>`;
  return `<!doctype html><html lang="${language}" dir="${dirOf(language)}"><head><meta charset="utf-8"><title>${escape(one!.paper.title)}</title><style>${style(sheet, language, dress, numbered, size, versions)}</style></head><body><main class="sheet">${letterhead(dress, language)}${content}</main></body></html>`;
}
