/**
 * Reads a Word document (.docx) into paragraphs by reading its XML directly.
 *
 * Word draws clause numbers ("4.2", "(b)", "المادة ٥") from numbering definitions rather than
 * storing them as text, so plain-text converters lose them. This rebuilds every number the way
 * Word does: from the list a paragraph or its style belongs to, the level, the level's format and
 * the running counters. Tracked deletions are left out; tracked insertions are kept.
 */
import { strFromU8 } from 'fflate';
import { XMLParser } from 'fast-xml-parser';
import type { Paragraph, Refusal } from './types';
import { MAX_PAGES } from './types';
import { MAX_WORD_TEXT, openPackage } from './openPackage';
import { cleanText } from './text';

type Node = Record<string, unknown> & { ':@'?: Record<string, string> };

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: '',
  trimValues: false,
  parseTagValue: false,
  parseAttributeValue: false,
  processEntities: true,
  htmlEntities: false,
});

function tagOf(node: Node): string {
  for (const key of Object.keys(node)) if (key !== ':@') return key;
  return '';
}
function kids(node: Node): Node[] {
  return (node[tagOf(node)] as Node[] | undefined) ?? [];
}
function attr(node: Node | undefined, name: string): string | undefined {
  return node?.[':@']?.[name];
}
function child(node: Node | undefined, tag: string): Node | undefined {
  return node ? kids(node).find((k) => tagOf(k) === tag) : undefined;
}
function textOf(node: Node): string {
  return kids(node)
    .map((k) => (typeof k['#text'] === 'string' ? (k['#text'] as string) : ''))
    .join('');
}

interface Level {
  start: number;
  format: string;
  text: string;
  legal: boolean;
  suffix: string;
}

interface Numbering {
  abstract: Map<string, Map<number, Level>>;
  nums: Map<string, { abstractId: string; starts: Map<number, number> }>;
}

function readNumbering(xml: string | undefined): Numbering {
  const result: Numbering = { abstract: new Map(), nums: new Map() };
  if (!xml) return result;
  const root = (parser.parse(xml) as Node[]).find((n) => tagOf(n) === 'w:numbering');
  if (!root) return result;
  for (const node of kids(root)) {
    const tag = tagOf(node);
    if (tag === 'w:abstractNum') {
      const levels = new Map<number, Level>();
      for (const lvl of kids(node).filter((k) => tagOf(k) === 'w:lvl')) {
        levels.set(Number(attr(lvl, 'w:ilvl') ?? 0), {
          start: Number(attr(child(lvl, 'w:start'), 'w:val') ?? 1),
          format: attr(child(lvl, 'w:numFmt'), 'w:val') ?? 'decimal',
          text: attr(child(lvl, 'w:lvlText'), 'w:val') ?? '',
          legal: child(lvl, 'w:isLgl') !== undefined,
          suffix: attr(child(lvl, 'w:suff'), 'w:val') ?? 'tab',
        });
      }
      result.abstract.set(attr(node, 'w:abstractNumId') ?? '', levels);
    } else if (tag === 'w:num') {
      const starts = new Map<number, number>();
      for (const o of kids(node).filter((k) => tagOf(k) === 'w:lvlOverride')) {
        const s = attr(child(o, 'w:startOverride'), 'w:val');
        if (s !== undefined) starts.set(Number(attr(o, 'w:ilvl') ?? 0), Number(s));
      }
      result.nums.set(attr(node, 'w:numId') ?? '', { abstractId: attr(child(node, 'w:abstractNumId'), 'w:val') ?? '', starts });
    }
  }
  return result;
}

interface Style {
  basedOn?: string;
  numId?: string;
  ilvl?: number;
  heading?: number;
}

function readStyles(xml: string | undefined): Map<string, Style> {
  const styles = new Map<string, Style>();
  if (!xml) return styles;
  const root = (parser.parse(xml) as Node[]).find((n) => tagOf(n) === 'w:styles');
  if (!root) return styles;
  for (const s of kids(root).filter((k) => tagOf(k) === 'w:style')) {
    const pPr = child(s, 'w:pPr');
    const numPr = child(pPr, 'w:numPr');
    const name = attr(child(s, 'w:name'), 'w:val') ?? '';
    const named = /^heading\s*(\d)$/i.exec(name);
    const outline = attr(child(pPr, 'w:outlineLvl'), 'w:val');
    styles.set(attr(s, 'w:styleId') ?? '', {
      basedOn: attr(child(s, 'w:basedOn'), 'w:val'),
      numId: attr(child(numPr, 'w:numId'), 'w:val'),
      ilvl: attr(child(numPr, 'w:ilvl'), 'w:val') !== undefined ? Number(attr(child(numPr, 'w:ilvl'), 'w:val')) : undefined,
      heading: named ? Number(named[1]) : /^title$/i.test(name) ? 1 : outline !== undefined && Number(outline) < 9 ? Number(outline) + 1 : undefined,
    });
  }
  return styles;
}

/** Follows a style's basedOn chain for the first value of a field. */
function fromStyle<K extends keyof Style>(styles: Map<string, Style>, id: string | undefined, key: K): Style[K] {
  const seen = new Set<string>();
  while (id && !seen.has(id)) {
    seen.add(id);
    const s = styles.get(id);
    if (!s) return undefined;
    if (s[key] !== undefined) return s[key];
    id = s.basedOn;
  }
  return undefined;
}

const ARABIC_ALPHA = 'أبتثجحخدذرزسشصضطظعغفقكلمنهوي';
const ARABIC_ABJAD = ['أ', 'ب', 'ج', 'د', 'هـ', 'و', 'ز', 'ح', 'ط', 'ي', 'ك', 'ل', 'م', 'ن', 'س', 'ع', 'ف', 'ص', 'ق', 'ر', 'ش', 'ت', 'ث', 'خ', 'ذ', 'ض', 'ظ', 'غ'];

function roman(n: number): string {
  const table: [number, string][] = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']];
  let out = '';
  for (const [v, s] of table) while (n >= v) {
    out += s;
    n -= v;
  }
  return out;
}

function letters(n: number, alphabet: string[]): string {
  const size = alphabet.length;
  const index = (n - 1) % size;
  const repeat = Math.floor((n - 1) / size) + 1;
  return alphabet[index]!.repeat(repeat);
}

export function formatNumber(n: number, format: string): string {
  switch (format) {
    case 'lowerLetter':
      return letters(n, Array.from('abcdefghijklmnopqrstuvwxyz'));
    case 'upperLetter':
      return letters(n, Array.from('ABCDEFGHIJKLMNOPQRSTUVWXYZ'));
    case 'lowerRoman':
      return roman(n);
    case 'upperRoman':
      return roman(n).toUpperCase();
    case 'decimalZero':
      return n < 10 ? `0${n}` : String(n);
    case 'arabicAlpha':
      return letters(n, Array.from(ARABIC_ALPHA));
    case 'arabicAbjad':
      return letters(n, ARABIC_ABJAD);
    case 'hindiNumbers':
      return String(n).replace(/\d/g, (d) => String.fromCharCode(0x0660 + Number(d)));
    default:
      return String(n);
  }
}

class Counters {
  private byAbstract = new Map<string, (number | undefined)[]>();
  private used = new Set<string>();

  constructor(private numbering: Numbering) {}

  /** The label Word draws for a paragraph in list numId at level ilvl, or null for bullets and unnumbered levels. */
  next(numId: string, ilvl: number): { label: string; suffix: string } | null {
    const num = this.numbering.nums.get(numId);
    if (!num) return null;
    const levels = this.numbering.abstract.get(num.abstractId);
    const level = levels?.get(ilvl);
    if (!levels || !level) return null;
    const counts = this.byAbstract.get(num.abstractId) ?? [];
    this.byAbstract.set(num.abstractId, counts);
    const key = `${numId}:${ilvl}`;
    const override = num.starts.get(ilvl);
    if (override !== undefined && !this.used.has(key)) counts[ilvl] = override - 1;
    this.used.add(key);
    counts[ilvl] = counts[ilvl] === undefined ? level.start : counts[ilvl]! + 1;
    for (let deeper = ilvl + 1; deeper < 9; deeper++) counts[deeper] = undefined;
    if (level.format === 'bullet' || level.format === 'none') return null;
    const label = level.text.replace(/%(\d)/g, (_, d: string) => {
      const at = Number(d) - 1;
      const l = levels.get(at);
      const value = counts[at] ?? l?.start ?? 1;
      return formatNumber(value, level.legal ? 'decimal' : (l?.format ?? 'decimal'));
    });
    return label.trim() ? { label: label.trim(), suffix: level.suffix } : null;
  }
}

const SKIP = new Set(['w:del', 'w:moveFrom', 'w:instrText', 'w:delText', 'w:drawing', 'w:pict', 'mc:AlternateContent', 'w:footnoteReference', 'w:endnoteReference', 'w:commentReference']);

export function readDocx(bytes: Uint8Array): { paragraphs: Paragraph[]; pageCount: number } | Refusal {
  let files: Record<string, Uint8Array>;
  try {
    files = openPackage(bytes, (name) => /^(word\/(document|numbering|styles)\.xml|docProps\/app\.xml|EncryptionInfo)$/.test(name), MAX_WORD_TEXT);
  } catch {
    return { refused: 'unreadable' };
  }
  if (files['EncryptionInfo']) return { refused: 'password' };
  const documentXml = files['word/document.xml'];
  if (!documentXml) return { refused: 'unreadable' };
  const read = (name: string) => (files[name] ? strFromU8(files[name]) : undefined);
  const numbering = readNumbering(read('word/numbering.xml'));
  const styles = readStyles(read('word/styles.xml'));
  const counters = new Counters(numbering);
  const declaredPages = Number(/<Pages>(\d+)<\/Pages>/.exec(read('docProps/app.xml') ?? '')?.[1] ?? 0);

  const root = (parser.parse(strFromU8(documentXml)) as Node[]).find((n) => tagOf(n) === 'w:document');
  const body = child(root, 'w:body');
  if (!body) return { refused: 'unreadable' };

  const paragraphs: Paragraph[] = [];
  let page = 1;
  let justBroke = false;
  // The page of the first visible text in the paragraph or table row being read. Word marks a page
  // that begins with a paragraph inside that paragraph's first run, so the page in effect when the
  // paragraph opens can be the previous one.
  let firstText: number | null = null;

  // How each section starts, in document order, the body's own last. Word stores a section's start
  // (a new page, or continuing on the same page) in that section's properties, so the break at the
  // end of a section takes its kind from the section after it.
  const sectionStarts: string[] = [];
  const collectSections = (nodes: Node[]) => {
    for (const n of nodes) {
      const tag = tagOf(n);
      if (tag === 'w:p') {
        const sectPr = child(child(n, 'w:pPr'), 'w:sectPr');
        if (sectPr) sectionStarts.push(attr(child(sectPr, 'w:type'), 'w:val') ?? 'nextPage');
      } else if (tag === 'w:sdt') collectSections(kids(child(n, 'w:sdtContent') ?? n));
      else if (tag === 'w:customXml' || tag === 'w:ins' || tag === 'w:moveTo') collectSections(kids(n));
    }
  };
  collectSections(kids(body));
  sectionStarts.push(attr(child(child(body, 'w:sectPr'), 'w:type'), 'w:val') ?? 'nextPage');
  let section = 0;

  const runText = (nodes: Node[]): string => {
    let out = '';
    for (const n of nodes) {
      const tag = tagOf(n);
      if (SKIP.has(tag) || tag === 'w:pPr' || tag === 'w:rPr') continue;
      switch (tag) {
        case 'w:t':
          out += textOf(n);
          if (textOf(n).trim()) {
            justBroke = false;
            firstText ??= page;
          }
          break;
        case 'w:tab':
        case 'w:ptab':
          out += ' ';
          break;
        case 'w:br':
          if (attr(n, 'w:type') === 'page') {
            page++;
            justBroke = true;
          } else out += ' ';
          break;
        case 'w:cr':
          out += ' ';
          break;
        case 'w:noBreakHyphen':
          out += '-';
          break;
        case 'w:lastRenderedPageBreak':
          if (!justBroke) page++;
          justBroke = false;
          break;
        default:
          out += runText(kids(n));
      }
    }
    return out;
  };

  const paragraph = (p: Node) => {
    const pPr = child(p, 'w:pPr');
    if (child(pPr, 'w:pageBreakBefore') && paragraphs.length > 0 && !justBroke) {
      page++;
      justBroke = true;
    }
    const styleId = attr(child(pPr, 'w:pStyle'), 'w:val');
    const numPr = child(pPr, 'w:numPr');
    const numId = attr(child(numPr, 'w:numId'), 'w:val') ?? fromStyle(styles, styleId, 'numId');
    const ilvlRaw = attr(child(numPr, 'w:ilvl'), 'w:val');
    const ilvl = ilvlRaw !== undefined ? Number(ilvlRaw) : (fromStyle(styles, styleId, 'ilvl') ?? 0);
    firstText = null;
    const body = runText(kids(p));
    const pageStart = firstText ?? page;
    const text = cleanText(body);
    const numberingLabel = numId && numId !== '0' && text ? counters.next(numId, ilvl) : null;
    if (text) {
      const label = numberingLabel ? cleanText(numberingLabel.label) : '';
      const full = label ? `${label} ${text}` : text;
      const heading = fromStyle(styles, styleId, 'heading');
      paragraphs.push({
        text: full,
        pageStart,
        pageEnd: page,
        ...(label ? { numbering: label } : {}),
        ...(heading !== undefined ? { headingLevel: heading } : {}),
      });
    }
    if (child(pPr, 'w:sectPr')) {
      section++;
      const start = sectionStarts[section] ?? 'nextPage';
      if (start !== 'continuous' && start !== 'nextColumn') {
        page++;
        // A section that must start on an odd or even page leaves a blank page when the next one has the other parity.
        if ((start === 'oddPage' && page % 2 === 0) || (start === 'evenPage' && page % 2 === 1)) page++;
        justBroke = true;
      }
    }
  };

  const block = (nodes: Node[]) => {
    for (const n of nodes) {
      const tag = tagOf(n);
      if (tag === 'w:p') paragraph(n);
      else if (tag === 'w:tbl') {
        for (const row of kids(n).filter((k) => tagOf(k) === 'w:tr')) {
          firstText = null;
          const cells = kids(row)
            .filter((k) => tagOf(k) === 'w:tc')
            .map((cell) =>
              cleanText(
                kids(cell)
                  .filter((k) => tagOf(k) === 'w:p')
                  .map((cp) => runText(kids(cp)))
                  .join(' '),
              ),
            )
            .filter(Boolean);
          if (cells.length > 0) paragraphs.push({ text: cells.join(' | '), pageStart: firstText ?? page, pageEnd: page, row: true });
        }
      } else if (tag === 'w:sdt') block(kids(child(n, 'w:sdtContent') ?? n));
      else if (tag === 'w:customXml' || tag === 'w:ins' || tag === 'w:moveTo') block(kids(n));
    }
  };
  block(kids(body));

  const pageCount = Math.max(declaredPages, page);
  if (pageCount > MAX_PAGES) return { refused: 'too_many_pages' };
  if (paragraphs.length === 0) return { refused: 'empty' };
  return { paragraphs, pageCount };
}
