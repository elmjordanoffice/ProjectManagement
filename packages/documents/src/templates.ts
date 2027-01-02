/**
 * Organisation templates (docs/reports-and-sponsor.md section 12.6): Word (.docx) and PowerPoint
 * (.pptx, .potx) files with named fields typed in double braces, read for their fields and filled by
 * our own code over the package's XML, so the template's fonts, colours, headers and footers stay
 * its own. A field is found however its characters are formatted, even split over several runs.
 *
 * Reading (`readTemplate`) knows the file by its content, refuses what cannot be filled, and lists
 * every field with where it sits and whether it stands alone in its paragraph or text box. Which
 * names are fields Almodeer fills is the caller's list, not this module's.
 *
 * Filling (`fillTemplate`) puts a value in every field: text into the run where the field starts,
 * each value in its own direction; a list as paragraphs in the field's own style; a table; a picture
 * (an SVG with its PNG fallback). A field whose block the audience leaves out is removed with its
 * paragraph in Word or its text box in PowerPoint, and a slide whose fields are all left out is
 * dropped. A table too long for its text box continues on copies of its slide. No braces are left.
 */
import { strFromU8, strToU8, zipSync } from 'fflate';
import { openPackage } from './openPackage';
import { relsPath, resolvePart } from './officeRead';
import { pictureXml, plainTable, tableXml, type PptxParagraph } from './pptx';
import { ancestor, applyEdits, childElements, descendants, escapeXml, firstChild, innerOf, openTagOf, parseXml, sourceOf, type XmlEdit, type XmlElement } from './xmlTree';

export const MAX_TEMPLATE_BYTES = 10 * 1024 * 1024;

export type TemplateFormat = 'docx' | 'pptx' | 'potx';
export type TemplateRefusal = 'pdf' | 'encrypted' | 'macros' | 'too_large' | 'unsupported' | 'unreadable';

export interface FieldPlace {
  part: 'page' | 'slide' | 'master' | 'header' | 'footer' | 'notes';
  /** The page or slide, from 1; 0 where no number applies. */
  number: number;
}

export interface TemplateField {
  /** The name between the braces, without spaces: "project.name". */
  name: string;
  /** The field as typed, braces included. */
  written: string;
  place: FieldPlace;
  /** Alone in its paragraph (Word) or its text box (PowerPoint), as a list, table or picture must be. */
  alone: boolean;
  /** How wide its place is, in pixels at 96 to the inch: the page's text width in Word, its text box in PowerPoint. */
  room: number;
}

export interface TemplateInfo {
  format: TemplateFormat;
  fields: TemplateField[];
  /** The theme's first accent colour, six hex digits, or null. */
  accent: string | null;
  /** The plain text of a Word template's first header and footer, fields as written; null when none. */
  header: string | null;
  footer: string | null;
}

export type FillText = { text: string; rtl: boolean };

export type FillValue =
  | ({ kind: 'text' } & FillText)
  | { kind: 'list'; items: FillText[] }
  | { kind: 'table'; header: FillText[]; rows: FillText[][]; rtl: boolean }
  /** `width` and `height`: the size to place it at, in pixels at 96 to the inch; it is made smaller to fit its place. */
  | { kind: 'image'; png: Uint8Array; svg: string | null; width: number; height: number; alt: string }
  /** The audience leaves this block out. */
  | { kind: 'omit' };

const FIELD = /\{\{([^{}]{1,100})\}\}/g;
/** The name inside the braces, with any spaces typed around or inside it taken out. */
const nameOf = (inner: string) => inner.replace(/\s+/g, '');

const MAIN_TYPES: Record<string, TemplateFormat | 'macros' | 'unsupported'> = {
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml': 'docx',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml': 'pptx',
  'application/vnd.openxmlformats-officedocument.presentationml.template.main+xml': 'potx',
  'application/vnd.ms-word.document.macroEnabled.main+xml': 'macros',
  'application/vnd.ms-word.template.macroEnabledTemplate.main+xml': 'macros',
  'application/vnd.ms-powerpoint.presentation.macroEnabled.main+xml': 'macros',
  'application/vnd.ms-powerpoint.template.macroEnabled.main+xml': 'macros',
  'application/vnd.ms-powerpoint.slideshow.macroEnabled.main+xml': 'macros',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.template.main+xml': 'unsupported',
  'application/vnd.openxmlformats-officedocument.presentationml.slideshow.main+xml': 'unsupported',
};

type Files = Record<string, Uint8Array>;

/** Opens the package, or says why it cannot be a template. */
function open(bytes: Uint8Array): { format: TemplateFormat; files: Files; main: string } | { refused: TemplateRefusal } {
  if (bytes.byteLength > MAX_TEMPLATE_BYTES) return { refused: 'too_large' };
  const head = Array.from(bytes.subarray(0, 4));
  if (head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46) return { refused: 'pdf' };
  if (head[0] === 0xd0 && head[1] === 0xcf && head[2] === 0x11 && head[3] === 0xe0) {
    // A password-protected Office file is a compound file holding an EncryptionInfo stream; any other is an old binary format.
    const marker = new Uint8Array([...'EncryptionInfo'].flatMap((c) => [c.charCodeAt(0), 0]));
    for (let i = 0; i + marker.length <= bytes.length; i++) if (marker.every((b, j) => bytes[i + j] === b)) return { refused: 'encrypted' };
    return { refused: 'unsupported' };
  }
  if (!(head[0] === 0x50 && head[1] === 0x4b && head[2] === 0x03 && head[3] === 0x04)) return { refused: 'unsupported' };
  let files: Files;
  try {
    files = openPackage(bytes);
  } catch {
    return { refused: 'unreadable' };
  }
  const types = files['[Content_Types].xml'];
  if (!types) return { refused: 'unreadable' };
  let typesXml: XmlElement;
  try {
    typesXml = parseXml(strFromU8(types));
  } catch {
    return { refused: 'unreadable' };
  }
  if (Object.keys(files).some((f) => /vbaProject\.bin$/i.test(f))) return { refused: 'macros' };
  for (const o of childElements(typesXml, 'Override')) {
    const kind = MAIN_TYPES[o.attrs.ContentType ?? ''];
    if (!kind) continue;
    if (kind === 'macros' || kind === 'unsupported') return { refused: kind };
    const main = (o.attrs.PartName ?? '').replace(/^\//, '');
    if (!files[main]) return { refused: 'unreadable' };
    return { format: kind, files, main };
  }
  return { refused: 'unsupported' };
}

const read = (files: Files, part: string) => strFromU8(files[part]!);

function relsOf(files: Files, part: string): { id: string; type: string; target: string }[] {
  const raw = files[relsPath(part)];
  if (!raw) return [];
  return childElements(parseXml(strFromU8(raw)), 'Relationship')
    .filter((r) => r.attrs.TargetMode !== 'External')
    .map((r) => ({ id: r.attrs.Id ?? '', type: (r.attrs.Type ?? '').split('/').pop() ?? '', target: resolvePart(part, r.attrs.Target ?? '') }));
}

function accentOf(files: Files, themePart: string | undefined): string | null {
  if (!themePart || !files[themePart]) return null;
  const accent = descendants(parseXml(read(files, themePart)), 'a:accent1')[0];
  const colour = accent ? (firstChild(accent, 'a:srgbClr')?.attrs.val ?? firstChild(accent, 'a:sysClr')?.attrs.lastClr) : undefined;
  return colour && /^[0-9a-fA-F]{6}$/.test(colour) ? colour.toUpperCase() : null;
}

// ---------------------------------------------------------------------------------------------
// Text pieces: the characters of a paragraph as the reader sees them, with the element each sits in.

interface Piece {
  el: XmlElement;
  text: string;
  /** Where its text starts in the paragraph's text. */
  at: number;
}

interface Match {
  name: string;
  written: string;
  start: number;
  end: number;
}

const DELETED = ['w:del', 'w:moveFrom'];

/** The text elements that belong to a paragraph itself, not to a paragraph nested in it, nor deleted. */
function piecesOf(p: XmlElement, textTag: 'w:t' | 'a:t'): Piece[] {
  const pieces: Piece[] = [];
  let at = 0;
  for (const t of descendants(p, textTag)) {
    if (ancestor(t, p.name) !== p || DELETED.some((d) => ancestor(t, d))) continue;
    const text = t.children.map((c) => (c.kind === 'text' ? c.text : '')).join('');
    pieces.push({ el: t, text, at });
    at += text.length;
  }
  return pieces;
}

function matchesIn(text: string): Match[] {
  return [...text.matchAll(FIELD)].map((m) => ({ name: nameOf(m[1]!), written: m[0], start: m.index, end: m.index + m[0].length }));
}

// ---------------------------------------------------------------------------------------------
// Reading.

/** The parts of a Word file that can hold fields, each with where it sits. */
function wordParts(files: Files, main: string): { part: string; place: FieldPlace['part'] }[] {
  const rels = relsOf(files, main);
  const of = (type: string, place: FieldPlace['part']) => rels.filter((r) => r.type === type && files[r.target]).map((r) => ({ part: r.target, place }));
  return [{ part: main, place: 'page' as const }, ...of('header', 'header'), ...of('footer', 'footer'), ...of('footnotes', 'notes'), ...of('endnotes', 'notes')];
}

/** The slides of a deck in order, then its layouts and masters. */
function slideParts(files: Files, main: string): { slides: { part: string; rid: string }[]; others: string[] } {
  const rels = relsOf(files, main);
  const byId = new Map(rels.map((r) => [r.id, r]));
  const slides = descendants(parseXml(read(files, main)), 'p:sldId').flatMap((s) => {
    const r = byId.get(s.attrs['r:id'] ?? '');
    return r && files[r.target] ? [{ part: r.target, rid: r.id }] : [];
  });
  const others = Object.keys(files)
    .filter((f) => /^ppt\/(slideLayouts\/slideLayout|slideMasters\/slideMaster)\d+\.xml$/.test(f))
    .sort();
  return { slides, others };
}

/** Pages a Word body's paragraphs fall on, as far as the file records its page breaks. */
function pagesOf(body: XmlElement): Map<XmlElement, number> {
  const pages = new Map<XmlElement, number>();
  let page = 1;
  let justBroke = false;
  for (const p of descendants(body, 'w:p')) {
    const pPr = firstChild(p, 'w:pPr');
    if (firstChild(pPr, 'w:pageBreakBefore') && pages.size > 0 && !justBroke) page++;
    pages.set(p, page);
    for (const el of descendants(p, 'w:br').concat(descendants(p, 'w:lastRenderedPageBreak'))) {
      if (el.name === 'w:br' && el.attrs['w:type'] === 'page') {
        page++;
        justBroke = true;
      } else if (el.name === 'w:lastRenderedPageBreak') {
        if (!justBroke) page++;
        justBroke = false;
      }
    }
    if (firstChild(pPr, 'w:sectPr')) {
      const type = firstChild(firstChild(pPr, 'w:sectPr'), 'w:type')?.attrs['w:val'];
      if (type !== 'continuous') {
        page++;
        justBroke = true;
      }
    }
  }
  return pages;
}

/** Reads a template for its fields, or says why it cannot be filled. */
export function readTemplate(bytes: Uint8Array): TemplateInfo | { refused: TemplateRefusal } {
  const opened = open(bytes);
  if ('refused' in opened) return opened;
  const { format, files, main } = opened;
  try {
    return format === 'docx' ? readWord(files, main) : readSlides(files, main, format);
  } catch {
    return { refused: 'unreadable' };
  }
}

/** The width text runs in on a Word file's last section, in twips; A4 with 1-inch margins when the file does not say. */
function wordTextWidth(docXml: string): number {
  const sect = descendants(firstChild(parseXml(docXml), 'w:body')!, 'w:sectPr').pop();
  const pgSz = firstChild(sect, 'w:pgSz');
  const pgMar = firstChild(sect, 'w:pgMar');
  const width = pgSz && pgMar ? Number(pgSz.attrs['w:w']) - Number(pgMar.attrs['w:left'] ?? pgMar.attrs['w:start'] ?? 0) - Number(pgMar.attrs['w:right'] ?? pgMar.attrs['w:end'] ?? 0) : NaN;
  return Number.isFinite(width) && width > 0 ? width : 9026;
}

const twipsToPixels = (twips: number) => Math.round((twips / 1440) * 96);

function readWord(files: Files, main: string): TemplateInfo {
  const fields: TemplateField[] = [];
  const room = twipsToPixels(wordTextWidth(read(files, main)));
  for (const { part, place } of wordParts(files, main)) {
    const root = parseXml(read(files, part));
    const pages = place === 'page' ? pagesOf(root) : null;
    for (const p of descendants(root, 'w:p')) {
      const text = piecesOf(p, 'w:t')
        .map((x) => x.text)
        .join('');
      for (const m of matchesIn(text)) fields.push({ name: m.name, written: m.written, place: { part: place, number: pages?.get(p) ?? 0 }, alone: text.trim() === m.written, room });
    }
  }
  const rels = relsOf(files, main);
  const root = parseXml(read(files, main));
  const body = firstChild(root, 'w:body')!;
  // The first section's own header and footer: the default one, else the first named.
  const firstSect = descendants(body, 'w:sectPr')[0];
  const plain = (type: 'header' | 'footer') => {
    const refs = firstSect ? childElements(firstSect, `w:${type}Reference`) : [];
    const ref = refs.find((r) => r.attrs['w:type'] === 'default') ?? refs[0];
    const target = ref ? rels.find((r) => r.id === ref.attrs['r:id'])?.target : rels.find((r) => r.type === type)?.target;
    if (!target || !files[target]) return null;
    const lines = descendants(parseXml(read(files, target)), 'w:p')
      .map((p) => piecesOf(p, 'w:t').map((x) => x.text).join('').trim())
      .filter(Boolean);
    return lines.length > 0 ? lines.join('\n') : null;
  };
  return { format: 'docx', fields, accent: accentOf(files, rels.find((r) => r.type === 'theme')?.target), header: plain('header'), footer: plain('footer') };
}

/** The shape a PowerPoint paragraph sits in, and whether the field is the whole of that shape's text. */
function shapeOf(p: XmlElement): XmlElement | null {
  const sp = ancestor(p, 'p:sp');
  return sp && !ancestor(p, 'a:tc') ? sp : null;
}

function shapeText(sp: XmlElement): string {
  return descendants(sp, 'a:p')
    .map((p) => piecesOf(p, 'a:t').map((x) => x.text).join(''))
    .join('\n');
}

function readSlides(files: Files, main: string, format: TemplateFormat): TemplateInfo {
  const fields: TemplateField[] = [];
  const { slides, others } = slideParts(files, main);
  const slideSize = slideSizeOf(files, main);
  const scan = (part: string, place: FieldPlace) => {
    const root = parseXml(read(files, part));
    for (const p of descendants(root, 'a:p')) {
      const text = piecesOf(p, 'a:t')
        .map((x) => x.text)
        .join('');
      const sp = shapeOf(p);
      const cell = ancestor(p, 'a:tc');
      const room = sp ? boxOf(sp, files, part, slideSize).width : cell ? Number(cell.attrs.w ?? 0) / EMU || slideSize.width / 4 : slideSize.width;
      for (const m of matchesIn(text)) fields.push({ name: m.name, written: m.written, place, alone: !!sp && shapeText(sp).trim() === m.written, room: Math.round(room) });
    }
  };
  slides.forEach((s, i) => scan(s.part, { part: 'slide', number: i + 1 }));
  for (const part of others) scan(part, { part: 'master', number: 0 });
  const master = others.find((o) => o.startsWith('ppt/slideMasters/'));
  const theme = master ? relsOf(files, master).find((r) => r.type === 'theme')?.target : undefined;
  return { format, fields, accent: accentOf(files, theme), header: null, footer: null };
}

/** Fills the fields of a line of plain text, such as a header for the PDF: text values in, anything else out. */
export function fillPlainText(text: string, values: Record<string, FillValue>): string {
  return text
    .replace(FIELD, (_, inner: string) => {
      const v = values[nameOf(inner)];
      return v?.kind === 'text' ? v.text : '';
    })
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
}

// ---------------------------------------------------------------------------------------------
// Properties, edited with their children kept in the order the file format requires.

const WORD_PPR = ['w:pStyle', 'w:keepNext', 'w:keepLines', 'w:pageBreakBefore', 'w:framePr', 'w:widowControl', 'w:numPr', 'w:suppressLineNumbers', 'w:pBdr', 'w:shd', 'w:tabs', 'w:suppressAutoHyphens', 'w:kinsoku', 'w:wordWrap', 'w:overflowPunct', 'w:topLinePunct', 'w:autoSpaceDE', 'w:autoSpaceDN', 'w:bidi', 'w:adjustRightInd', 'w:snapToGrid', 'w:spacing', 'w:ind', 'w:contextualSpacing', 'w:mirrorIndents', 'w:suppressOverlap', 'w:jc', 'w:textDirection', 'w:textAlignment', 'w:textboxTightWrap', 'w:outlineLvl', 'w:divId', 'w:cnfStyle', 'w:rPr', 'w:sectPr', 'w:pPrChange'];
const WORD_RPR = ['w:rStyle', 'w:rFonts', 'w:b', 'w:bCs', 'w:i', 'w:iCs', 'w:caps', 'w:smallCaps', 'w:strike', 'w:dstrike', 'w:outline', 'w:shadow', 'w:emboss', 'w:imprint', 'w:noProof', 'w:snapToGrid', 'w:vanish', 'w:webHidden', 'w:color', 'w:spacing', 'w:w', 'w:kern', 'w:position', 'w:sz', 'w:szCs', 'w:highlight', 'w:u', 'w:effect', 'w:bdr', 'w:shd', 'w:fitText', 'w:vertAlign', 'w:rtl', 'w:cs', 'w:em', 'w:lang', 'w:eastAsianLayout', 'w:specVanish', 'w:oMath', 'w:rPrChange'];
const DRAWING_RPR = ['a:ln', 'a:noFill', 'a:solidFill', 'a:gradFill', 'a:blipFill', 'a:pattFill', 'a:grpFill', 'a:effectLst', 'a:effectDag', 'a:highlight', 'a:uLnTx', 'a:uLn', 'a:uFillTx', 'a:uFill', 'a:latin', 'a:ea', 'a:cs', 'a:sym', 'a:hlinkClick', 'a:hlinkMouseOver', 'a:rtl', 'a:extLst'];

/** The tag that opens an element, of one that is written as empty ("<w:p/>"). */
const opening = (tag: string): string => (tag.endsWith('/>') ? `${tag.slice(0, -2).trimEnd()}>` : tag);

/**
 * A properties element (`w:pPr`, `w:rPr`, `a:rPr`) with one child set or taken out, the rest as
 * written. `source` may be empty, for an element not written yet.
 */
function setChild(source: string, tag: string, name: string, child: string | null, order: readonly string[]): string {
  if (!source) return child ? `<${tag}>${child}</${tag}>` : '';
  const el = parseXml(source);
  const kids = childElements(el);
  const existing = kids.find((k) => k.name === name);
  const open = openTagOf(source, el);
  const selfClosing = el.inner.start === el.end;
  const startTag = selfClosing ? opening(open) : open;
  let inner = selfClosing ? '' : innerOf(source, el);
  const offset = el.inner.start;
  if (existing) {
    inner = inner.slice(0, existing.start - offset) + (child ?? '') + inner.slice(existing.end - offset);
  } else if (child) {
    const rank = order.indexOf(name);
    const after = kids.find((k) => order.indexOf(k.name) > rank);
    const at = after ? after.start - offset : inner.length;
    inner = inner.slice(0, at) + child + inner.slice(at);
  }
  return `${startTag}${inner}</${el.name}>`;
}

/** A Word paragraph's properties with its direction set. */
const wordPPr = (pPr: string, rtl: boolean) => setChild(pPr, 'w:pPr', 'w:bidi', rtl ? '<w:bidi/>' : null, WORD_PPR);
/** A Word run's properties with its direction, and boldness when asked, set. */
function wordRPr(rPr: string, rtl: boolean, bold?: boolean): string {
  let out = setChild(rPr, 'w:rPr', 'w:rtl', rtl ? '<w:rtl/>' : null, WORD_RPR);
  if (bold) out = setChild(setChild(out, 'w:rPr', 'w:b', '<w:b/>', WORD_RPR), 'w:rPr', 'w:bCs', '<w:bCs/>', WORD_RPR);
  return out;
}
/** A PowerPoint run's properties in a direction, with the language tag to match. */
function drawingRPr(rPr: string, rtl: boolean): string {
  let out = setChild(rPr || '<a:rPr/>', 'a:rPr', 'a:rtl', rtl ? '<a:rtl val="1"/>' : null, DRAWING_RPR);
  const el = parseXml(out);
  const lang = el.attrs.lang;
  const wanted = rtl ? (lang?.startsWith('ar') ? lang : 'ar-SA') : lang && !lang.startsWith('ar') ? lang : 'en-GB';
  out = lang ? out.replace(/^<a:rPr([^>]*?)\slang="[^"]*"/, `<a:rPr$1 lang="${wanted}"`) : out.replace(/^<a:rPr/, `<a:rPr lang="${wanted}"`);
  // A run whose words were changed is no longer what a spelling check marked.
  return out.replace(/\serr="1"/, '');
}

const isRtlWordRun = (rPr: XmlElement | undefined) => {
  const r = firstChild(rPr, 'w:rtl');
  return !!r && r.attrs['w:val'] !== '0' && r.attrs['w:val'] !== 'false';
};
const isRtlDrawingRun = (rPr: XmlElement | undefined) => {
  const r = firstChild(rPr, 'a:rtl');
  return !!r && r.attrs.val !== '0' && r.attrs.val !== 'false';
};

// ---------------------------------------------------------------------------------------------
// Filling text fields inside a paragraph's runs.

/**
 * The edits that put text values into a paragraph's fields. Each field's characters are taken out of
 * the text elements they sit in, and the value goes where the field starts. A value whose direction
 * differs from that run's gets a run of its own, with the run's formatting and its own direction.
 */
function textEdits(xml: string, p: XmlElement, kind: 'word' | 'drawing', values: Record<string, FillValue>): XmlEdit[] {
  const textTag = kind === 'word' ? 'w:t' : 'a:t';
  const runTag = kind === 'word' ? 'w:r' : 'a:r';
  const pieces = piecesOf(p, textTag);
  const text = pieces.map((x) => x.text).join('');
  const matches = matchesIn(text);
  if (matches.length === 0) return [];
  const edits: XmlEdit[] = [];
  for (const piece of pieces) {
    const from = piece.at;
    const to = piece.at + piece.text.length;
    if (!matches.some((m) => m.start < to && m.end > from)) continue;
    const run = ancestor(piece.el, runTag);
    const rPrEl = run ? firstChild(run, kind === 'word' ? 'w:rPr' : 'a:rPr') : undefined;
    const rPr = rPrEl ? sourceOf(xml, rPrEl) : '';
    const runRtl = kind === 'word' ? isRtlWordRun(rPrEl) : isRtlDrawingRun(rPrEl);
    const runOpen = run ? openTagOf(xml, run) : `<${runTag}>`;
    // The piece's text as segments: kept characters, and values where a field starts in this piece.
    const segments: { text: string; value?: FillText }[] = [];
    let i = from;
    while (i < to) {
      const m = matches.find((x) => i >= x.start && i < x.end);
      if (!m) {
        const next = Math.min(to, ...matches.filter((x) => x.start > i).map((x) => x.start));
        segments.push({ text: text.slice(i, next) });
        i = next;
        continue;
      }
      if (i === m.start) {
        const v = values[m.name];
        if (!v || v.kind !== 'text') throw new Error(`No text for {{${m.name}}}`);
        segments.push({ text: v.text, value: v });
      }
      i = Math.min(to, m.end);
    }
    const tOpen = kind === 'word' ? '<w:t xml:space="preserve">' : '<a:t>';
    const tClose = kind === 'word' ? '</w:t>' : '</a:t>';
    const flips = (seg: { value?: FillText }) => !!seg.value && seg.value.rtl !== runRtl && !!run;
    const kept = segments.filter((seg) => seg.text.length > 0);
    // A value that is the whole of its run's only text turns that run's direction; otherwise it gets a run of its own.
    if (run && kept.length === 1 && flips(kept[0]!) && childElements(run, textTag).length === 1) {
      const own = kind === 'word' ? wordRPr(rPr, kept[0]!.value!.rtl) : drawingRPr(rPr, kept[0]!.value!.rtl);
      edits.push(rPrEl ? { start: rPrEl.start, end: rPrEl.end, text: own } : { start: run.inner.start, end: run.inner.start, text: own });
      edits.push({ start: piece.el.start, end: piece.el.end, text: `${tOpen}${escapeXml(kept[0]!.text)}${tClose}` });
      continue;
    }
    let out = tOpen;
    for (const seg of segments) {
      if (flips(seg)) {
        const own = kind === 'word' ? wordRPr(rPr, seg.value!.rtl) : drawingRPr(rPr, seg.value!.rtl);
        out += `${tClose}</${runTag}>${runOpen}${own}${tOpen}${escapeXml(seg.text)}${tClose}</${runTag}>${runOpen}${rPr}${tOpen}`;
      } else out += escapeXml(seg.text);
    }
    out += tClose;
    edits.push({ start: piece.el.start, end: piece.el.end, text: out });
  }
  return edits;
}

// ---------------------------------------------------------------------------------------------
// Word.

const R_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const EMU = 9525;

interface WordCtx {
  files: Files;
  part: string;
  /** New relationships for this part, and the next free id among them. */
  rels: string[];
  nextRel: number;
  media: () => number;
  docPr: () => number;
  /** The width text runs in, in twips. */
  textWidth: number;
}

function wordImage(v: Extract<FillValue, { kind: 'image' }>, ctx: WordCtx): string {
  const room = (ctx.textWidth / 1440) * 96;
  const scale = Math.min(1, room / v.width);
  const cx = Math.round(v.width * scale * EMU);
  const cy = Math.round(v.height * scale * EMU);
  const n = ctx.media();
  const pngId = `rIdAlmodeer${ctx.nextRel++}`;
  ctx.files[`word/media/almodeer${n}.png`] = v.png;
  ctx.rels.push(`<Relationship Id="${pngId}" Type="${R_NS}/image" Target="media/almodeer${n}.png"/>`);
  let svgExt = '';
  if (v.svg !== null) {
    const svgId = `rIdAlmodeer${ctx.nextRel++}`;
    ctx.files[`word/media/almodeer${n}.svg`] = strToU8(v.svg);
    ctx.rels.push(`<Relationship Id="${svgId}" Type="${R_NS}/image" Target="media/almodeer${n}.svg"/>`);
    svgExt = `<a:extLst><a:ext uri="{96DAC541-7B7A-43D3-8B79-37D633B846F1}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="${svgId}"/></a:ext></a:extLst>`;
  }
  const id = ctx.docPr();
  const alt = escapeXml(v.alt);
  return (
    `<w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${id}" name="Picture ${id}" descr="${alt}"/>` +
    `<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
    `<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">` +
    `<pic:nvPicPr><pic:cNvPr id="${id}" name="Picture ${id}" descr="${alt}"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip xmlns:r="${R_NS}" r:embed="${pngId}">${svgExt}</a:blip><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`
  );
}

function wordTable(v: Extract<FillValue, { kind: 'table' }>, rPr: string, ctx: WordCtx): string {
  const cols = Math.max(1, v.header.length, ...v.rows.map((r) => r.length));
  const width = Math.floor(ctx.textWidth / cols);
  const line = '<w:{side} w:val="single" w:sz="4" w:space="0" w:color="D4D4DC"/>';
  const borders = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => line.replace('{side}', s)).join('');
  const cell = (c: FillText | undefined, header: boolean) =>
    `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${header ? '<w:shd w:val="clear" w:color="auto" w:fill="F1F1F4"/>' : ''}</w:tcPr>` +
    `<w:p>${wordPPr('<w:pPr><w:spacing w:before="0" w:after="0"/></w:pPr>', c?.rtl ?? v.rtl)}<w:r>${wordRPr(rPr, c?.rtl ?? v.rtl, header)}<w:t xml:space="preserve">${escapeXml(c?.text ?? '')}</w:t></w:r></w:p></w:tc>`;
  const row = (r: FillText[], header: boolean) => `<w:tr>${header ? '<w:trPr><w:tblHeader/></w:trPr>' : ''}${Array.from({ length: cols }, (_, i) => cell(r[i], header)).join('')}</w:tr>`;
  return (
    `<w:tbl><w:tblPr>${v.rtl ? '<w:bidiVisual/>' : ''}<w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${borders}</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr>` +
    `<w:tblGrid>${Array.from({ length: cols }, () => `<w:gridCol w:w="${width}"/>`).join('')}</w:tblGrid>` +
    `${v.header.length > 0 ? row(v.header, true) : ''}${v.rows.map((r) => row(r, false)).join('')}</w:tbl>`
  );
}

/** The paragraph's properties without its section break, for the copies made of it. */
const withoutSection = (pPr: string) => (pPr ? setChild(pPr, 'w:pPr', 'w:sectPr', null, WORD_PPR) : '');

/** An empty paragraph that keeps what must stay: the paragraph's own properties, with its section break. */
const emptyParagraph = (xml: string, p: XmlElement) => {
  const pPr = firstChild(p, 'w:pPr');
  return `${opening(openTagOf(xml, p))}${pPr ? sourceOf(xml, pPr) : ''}</w:p>`;
};

/** The edits that fill one Word part. */
function fillWordPart(xml: string, values: Record<string, FillValue>, ctx: WordCtx): string {
  const root = parseXml(xml);
  const edits: XmlEdit[] = [];
  const replaced: { start: number; end: number }[] = [];
  const inside = (el: XmlElement) => replaced.some((r) => el.start >= r.start && el.end <= r.end);
  // How many paragraphs each container still holds as fields are left out: a cell, header or body keeps at least one.
  const remaining = new Map<XmlElement, number>();
  for (const p of descendants(root, 'w:p')) {
    if (inside(p)) continue;
    const pieces = piecesOf(p, 'w:t');
    const text = pieces.map((x) => x.text).join('');
    const matches = matchesIn(text);
    if (matches.length === 0) continue;
    const missing = matches.filter((m) => !values[m.name]).map((m) => m.written);
    if (missing.length > 0) throw new Error(`No value for ${missing.join(', ')}`);
    const pPrEl = firstChild(p, 'w:pPr');
    const pPr = pPrEl ? sourceOf(xml, pPrEl) : '';
    const firstRun = ancestor(pieces.find((x) => x.at + x.text.length > matches[0]!.start)!.el, 'w:r');
    const rPrEl = firstRun ? firstChild(firstRun, 'w:rPr') : undefined;
    const rPr = rPrEl ? sourceOf(xml, rPrEl) : '';
    const pOpen = opening(openTagOf(xml, p));
    const replace = (out: string) => {
      edits.push({ start: p.start, end: p.end, text: out });
      replaced.push({ start: p.start, end: p.end });
    };
    // A paragraph must remain where its container needs one, and one holding a section break keeps it.
    const container = p.parent!;
    const remove = () => {
      const left = (remaining.get(container) ?? childElements(container, 'w:p').length) - 1;
      const keep = left === 0 || !!firstChild(pPrEl, 'w:sectPr');
      if (!keep) remaining.set(container, left);
      replace(keep ? emptyParagraph(xml, p) : '');
    };
    if (matches.some((m) => values[m.name]!.kind === 'omit')) {
      remove();
      continue;
    }
    const alone = matches.length === 1 && text.trim() === matches[0]!.written;
    const v = values[matches[0]!.name]!;
    if (alone && v.kind === 'list') {
      if (v.items.length === 0) remove();
      else {
        const keep = withoutSection(pPr);
        replace(
          v.items
            .map((item, i) => {
              const props = i === v.items.length - 1 ? pPr : keep;
              return `${pOpen}${wordPPr(props, item.rtl)}<w:r>${wordRPr(rPr, item.rtl)}<w:t xml:space="preserve">${escapeXml(item.text)}</w:t></w:r></w:p>`;
            })
            .join(''),
        );
      }
      continue;
    }
    if (alone && v.kind === 'table') {
      // A table cannot end a cell, a header or the body before its section; an empty paragraph follows it.
      replace(`${wordTable(v, rPr, ctx)}${pOpen}${pPr}</w:p>`);
      continue;
    }
    if (alone && v.kind === 'image') {
      replace(`${pOpen}${pPr}${wordImage(v, ctx)}</w:p>`);
      continue;
    }
    const wrong = matches.find((m) => values[m.name]!.kind !== 'text');
    if (wrong) throw new Error(`${wrong.written} must stand alone in its paragraph`);
    if (alone && v.kind === 'text' && pPrEl) edits.push({ start: pPrEl.start, end: pPrEl.end, text: wordPPr(pPr, v.rtl) });
    else if (alone && v.kind === 'text' && v.rtl) edits.push({ start: p.inner.start, end: p.inner.start, text: wordPPr('', true) });
    edits.push(...textEdits(xml, p, 'word', values));
  }
  return applyEdits(xml, edits);
}

function addRels(files: Files, part: string, rels: string[]): void {
  if (rels.length === 0) return;
  const path = relsPath(part);
  const existing = files[path] ? strFromU8(files[path]) : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`;
  files[path] = strToU8(existing.replace(/<\/Relationships>\s*$/, `${rels.join('')}</Relationships>`));
}

function addDefaults(files: Files, used: { png: boolean; svg: boolean }): void {
  let types = strFromU8(files['[Content_Types].xml']!);
  const add = (ext: string, type: string) => {
    if (!new RegExp(`Extension="${ext}"`, 'i').test(types)) types = types.replace(/<Types([^>]*)>/, `<Types$1><Default Extension="${ext}" ContentType="${type}"/>`);
  };
  if (used.png) add('png', 'image/png');
  if (used.svg) add('svg', 'image/svg+xml');
  files['[Content_Types].xml'] = strToU8(types);
}

function fillWord(files: Files, main: string, values: Record<string, FillValue>): void {
  const textWidth = wordTextWidth(read(files, main));
  let media = Object.keys(files).filter((f) => f.startsWith('word/media/')).length;
  let docPr = 0;
  for (const f of Object.keys(files)) if (/^word\/.*\.xml$/.test(f)) for (const m of strFromU8(files[f]!).matchAll(/<wp:docPr\b[^>]*\bid="(\d+)"/g)) docPr = Math.max(docPr, Number(m[1]));
  const used = { png: false, svg: false };
  for (const { part } of wordParts(files, main)) {
    const ctx: WordCtx = {
      files,
      part,
      rels: [],
      nextRel: 1,
      media: () => {
        used.png = true;
        do media++;
        while (files[`word/media/almodeer${media}.png`]);
        return media;
      },
      docPr: () => ++docPr,
      textWidth,
    };
    const filled = fillWordPart(read(files, part), values, ctx);
    if (ctx.rels.some((r) => r.includes('.svg"'))) used.svg = true;
    files[part] = strToU8(filled);
    addRels(files, part, ctx.rels);
  }
  addDefaults(files, used);
}

// ---------------------------------------------------------------------------------------------
// PowerPoint.

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

const xfrmBox = (xfrm: XmlElement | undefined): Box | null => {
  const off = firstChild(xfrm, 'a:off');
  const ext = firstChild(xfrm, 'a:ext');
  if (!off || !ext) return null;
  return { x: Number(off.attrs.x) / EMU, y: Number(off.attrs.y) / EMU, width: Number(ext.attrs.cx) / EMU, height: Number(ext.attrs.cy) / EMU };
};

/** The slide's size, from the presentation. */
function slideSizeOf(files: Files, main: string): Box {
  const sldSz = firstChild(parseXml(read(files, main)), 'p:sldSz');
  return { x: 0, y: 0, width: Number(sldSz?.attrs.cx ?? 12192000) / EMU, height: Number(sldSz?.attrs.cy ?? 6858000) / EMU };
}

/** Where a shape sits: its own position, or its placeholder's on the layout, then on the master. */
function boxOf(sp: XmlElement, files: Files, part: string, slideSize: Box): Box {
  const own = xfrmBox(firstChild(firstChild(sp, 'p:spPr'), 'a:xfrm'));
  if (own) return own;
  const ph = descendants(sp, 'p:ph')[0];
  if (ph) {
    let from = part;
    for (let depth = 0; depth < 2; depth++) {
      const up = relsOf(files, from).find((r) => r.type === 'slideLayout' || r.type === 'slideMaster');
      if (!up || !files[up.target]) break;
      const holder = descendants(parseXml(read(files, up.target)), 'p:sp').find((s) => {
        const p2 = descendants(s, 'p:ph')[0];
        return p2 && (ph.attrs.idx !== undefined ? p2.attrs.idx === ph.attrs.idx : (p2.attrs.type ?? 'body') === (ph.attrs.type ?? 'body'));
      });
      const box = holder ? xfrmBox(firstChild(firstChild(holder, 'p:spPr'), 'a:xfrm')) : null;
      if (box) return box;
      from = up.target;
    }
  }
  return { x: slideSize.width * 0.05, y: slideSize.height * 0.2, width: slideSize.width * 0.9, height: slideSize.height * 0.7 };
}

/**
 * The room a table or picture has: its text box, grown down to the slide's bottom margin, since a
 * box drawn for one line of field text says where the block starts, not how tall it may be.
 */
const roomOf = (box: Box, slide: Box): Box => ({ ...box, height: Math.max(box.height, slide.height * 0.94 - box.y) });

/** The size, in points, a field's run is set in, for estimating how many table rows fit. */
const runSize = (rPr: XmlElement | undefined) => (rPr?.attrs.sz ? Number(rPr.attrs.sz) / 100 : 18);

interface SlideCtx {
  files: Files;
  part: string;
  rels: string[];
  nextRel: number;
  media: () => number;
  nextId: () => number;
  slideSize: Box;
}

function slideImage(v: Extract<FillValue, { kind: 'image' }>, box: Box, name: string, ctx: SlideCtx): string {
  const scale = Math.min(box.width / v.width, box.height / v.height);
  const w = v.width * scale;
  const h = v.height * scale;
  const n = ctx.media();
  const png = `rIdAlmodeer${ctx.nextRel++}`;
  ctx.files[`ppt/media/almodeer${n}.png`] = v.png;
  ctx.rels.push(`<Relationship Id="${png}" Type="${R_NS}/image" Target="../media/almodeer${n}.png"/>`);
  let svg: string | null = null;
  if (v.svg !== null) {
    svg = `rIdAlmodeer${ctx.nextRel++}`;
    ctx.files[`ppt/media/almodeer${n}.svg`] = strToU8(v.svg);
    ctx.rels.push(`<Relationship Id="${svg}" Type="${R_NS}/image" Target="../media/almodeer${n}.svg"/>`);
  }
  return pictureXml(ctx.nextId(), name, v.alt, { png, svg }, { x: box.x + (box.width - w) / 2, y: box.y, width: w, height: h });
}

const asParagraph = (t: FillText, size: number): PptxParagraph => ({ runs: [{ text: t.text, rtl: t.rtl }], rtl: t.rtl, size });

/** How many of a table's rows fit a box under its header, at least one. */
function rowsThatFit(v: Extract<FillValue, { kind: 'table' }>, box: Box, size: number): number {
  const line = (size * 96) / 72;
  const cols = Math.max(1, v.header.length, ...v.rows.map((r) => r.length));
  const charsPerLine = Math.max(4, Math.floor((box.width / cols - 16) / (line * 0.53)));
  const height = (r: FillText[]) => Math.max(1, ...r.map((c) => Math.ceil(c.text.length / charsPerLine))) * line * 1.25 + 10;
  let used = v.header.length > 0 ? height(v.header) : 0;
  let n = 0;
  while (n < v.rows.length && used + height(v.rows[n]!) <= box.height) used += height(v.rows[n++]!);
  return Math.max(1, n);
}

interface SlideFill {
  xml: string;
  /** Fields found on the slide, and how many of them were left out. */
  fields: number;
  omitted: number;
  /** For each table field, the rows still to place on copies of the slide. */
  more: Map<string, FillText[][]>;
}

/**
 * Fills one slide, layout or master. `tableRows`, for a continuation, holds each table's rows still to
 * place on this copy; a table with none left is removed with its text box.
 */
function fillSlidePart(xml: string, values: Record<string, FillValue>, ctx: SlideCtx, tableRows: Map<string, FillText[][]> | null): SlideFill {
  const root = parseXml(xml);
  const edits: XmlEdit[] = [];
  const replaced: { start: number; end: number }[] = [];
  const inside = (el: XmlElement) => replaced.some((r) => el.start >= r.start && el.end <= r.end);
  const more = new Map<string, FillText[][]>();
  let fields = 0;
  let omitted = 0;
  const mfont = { latin: '+mn-lt', complex: '+mn-cs' };
  for (const sp of descendants(root, 'p:sp')) {
    if (inside(sp)) continue;
    const paras = descendants(sp, 'a:p');
    const all = paras.flatMap((p) => matchesIn(piecesOf(p, 'a:t').map((x) => x.text).join('')));
    if (all.length === 0) continue;
    fields += all.length;
    const missing = all.filter((m) => !values[m.name]).map((m) => m.written);
    if (missing.length > 0) throw new Error(`No value for ${missing.join(', ')}`);
    const drop = () => {
      edits.push({ start: sp.start, end: sp.end, text: '' });
      replaced.push({ start: sp.start, end: sp.end });
    };
    if (all.some((m) => values[m.name]!.kind === 'omit')) {
      omitted += all.filter((m) => values[m.name]!.kind === 'omit').length;
      drop();
      continue;
    }
    const alone = all.length === 1 && shapeText(sp).trim() === all[0]!.written;
    const name = all[0]!.name;
    const v = values[name]!;
    const fieldPara = paras.find((p) => matchesIn(piecesOf(p, 'a:t').map((x) => x.text).join('')).length > 0)!;
    const firstRun = ancestor(piecesOf(fieldPara, 'a:t').find((x) => x.text.includes('{'))?.el ?? piecesOf(fieldPara, 'a:t')[0]!.el, 'a:r');
    const rPrEl = firstRun ? firstChild(firstRun, 'a:rPr') : undefined;
    const rPr = rPrEl ? sourceOf(xml, rPrEl) : '';
    if (alone && v.kind === 'list') {
      const txBody = firstChild(sp, 'p:txBody')!;
      const pPrEl = firstChild(fieldPara, 'a:pPr');
      const items = v.items.map((item) => {
        const pPr = setPPrDirection(pPrEl ? sourceOf(xml, pPrEl) : '', item.rtl);
        return `<a:p>${pPr}<a:r>${drawingRPr(rPr, item.rtl)}<a:t>${escapeXml(item.text)}</a:t></a:r></a:p>`;
      });
      if (items.length === 0) {
        omitted += 1;
        drop();
        continue;
      }
      edits.push({ start: paras[0]!.start, end: paras[paras.length - 1]!.end, text: items.join('') });
      replaced.push({ start: txBody.start, end: txBody.end });
      continue;
    }
    if (alone && v.kind === 'table') {
      const box = roomOf(boxOf(sp, ctx.files, ctx.part, ctx.slideSize), ctx.slideSize);
      const size = runSize(rPrEl);
      // On a continuation, a table holds only its rows still to place, and one with none left is removed.
      const pending = tableRows ? (tableRows.get(name) ?? []) : v.rows;
      if (pending.length === 0 && tableRows) {
        drop();
        continue;
      }
      const fit = rowsThatFit({ ...v, rows: pending }, box, size);
      if (pending.length > fit) more.set(name, pending.slice(fit));
      const table = plainTable(`Table ${name}`, { header: v.header.map((c) => asParagraph(c, size)), rows: pending.slice(0, fit).map((r) => r.map((c) => asParagraph(c, size))), rtl: v.rtl }, box.width);
      const xml = tableXml(ctx.nextId(), table, box, { fonts: mfont, languages: { ltr: 'en-GB', rtl: 'ar-SA' } });
      edits.push({ start: sp.start, end: sp.end, text: xml });
      replaced.push({ start: sp.start, end: sp.end });
      continue;
    }
    if (alone && v.kind === 'image') {
      edits.push({ start: sp.start, end: sp.end, text: slideImage(v, roomOf(boxOf(sp, ctx.files, ctx.part, ctx.slideSize), ctx.slideSize), name, ctx) });
      replaced.push({ start: sp.start, end: sp.end });
      continue;
    }
    const wrong = all.find((m) => values[m.name]!.kind !== 'text');
    if (wrong) throw new Error(`${wrong.written} must stand alone in its text box`);
    for (const p of paras) {
      const ms = matchesIn(piecesOf(p, 'a:t').map((x) => x.text).join(''));
      if (ms.length === 0) continue;
      const own = piecesOf(p, 'a:t').map((x) => x.text).join('').trim();
      if (ms.length === 1 && own === ms[0]!.written) {
        const tv = values[ms[0]!.name] as Extract<FillValue, { kind: 'text' }>;
        const pPrEl = firstChild(p, 'a:pPr');
        if (pPrEl) edits.push({ start: pPrEl.start, end: pPrEl.end, text: setPPrDirection(sourceOf(xml, pPrEl), tv.rtl) });
        else if (tv.rtl) edits.push({ start: p.inner.start, end: p.inner.start, text: setPPrDirection('', true) });
      }
      edits.push(...textEdits(xml, p, 'drawing', values));
    }
  }
  // Fields in the cells of the slide's own tables take text only.
  for (const tc of descendants(root, 'a:tc')) {
    if (inside(tc)) continue;
    for (const p of descendants(tc, 'a:p')) {
      const ms = matchesIn(piecesOf(p, 'a:t').map((x) => x.text).join(''));
      if (ms.length === 0) continue;
      fields += ms.length;
      for (const m of ms) {
        const v = values[m.name];
        if (!v) throw new Error(`No value for ${m.written}`);
        if (v.kind === 'omit') omitted++;
        else if (v.kind !== 'text') throw new Error(`${m.written} must stand alone in its text box`);
      }
      const blanks = Object.fromEntries(ms.map((m) => [m.name, values[m.name]!.kind === 'omit' ? { kind: 'text' as const, text: '', rtl: false } : values[m.name]!]));
      edits.push(...textEdits(xml, p, 'drawing', { ...values, ...blanks }));
    }
  }
  return { xml: applyEdits(xml, edits), fields, omitted, more };
}

/** A PowerPoint paragraph's properties in a direction: aligned to its start unless centred or justified. */
function setPPrDirection(pPr: string, rtl: boolean): string {
  const source = pPr || '<a:pPr/>';
  const el = parseXml(source);
  const algn = el.attrs.algn;
  const keep = algn === 'ctr' || algn === 'just' || algn === 'dist';
  let open = openTagOf(source, el);
  const set = (attr: string, value: string) => {
    open = new RegExp(`\\s${attr}="[^"]*"`).test(open) ? open.replace(new RegExp(`\\s${attr}="[^"]*"`), ` ${attr}="${value}"`) : open.replace(/^<a:pPr/, `<a:pPr ${attr}="${value}"`);
  };
  set('rtl', rtl ? '1' : '0');
  if (!keep) set('algn', rtl ? 'r' : 'l');
  return open + source.slice(el.inner.start);
}

/** The title of a slide, made the continuation's title. */
function retitle(xml: string, continued: (title: string) => string): string {
  const root = parseXml(xml);
  const title = descendants(root, 'p:sp').find((sp) => {
    const ph = descendants(sp, 'p:ph')[0];
    return ph && (ph.attrs.type === 'title' || ph.attrs.type === 'ctrTitle');
  });
  if (!title) return xml;
  const texts = descendants(title, 'a:t');
  if (texts.length === 0) return xml;
  const words = texts.map((t) => t.children.map((c) => (c.kind === 'text' ? c.text : '')).join('')).join('');
  return applyEdits(
    xml,
    texts.map((t, i) => ({ start: t.start, end: t.end, text: `<a:t>${i === 0 ? escapeXml(continued(words)) : ''}</a:t>` })),
  );
}

function fillSlides(files: Files, main: string, format: TemplateFormat, values: Record<string, FillValue>, continued: (title: string) => string): void {
  const slideSize = slideSizeOf(files, main);
  let media = Object.keys(files).filter((f) => f.startsWith('ppt/media/')).length;
  const used = { png: false, svg: false };
  const ctxFor = (part: string, root: string): SlideCtx => {
    let id = Math.max(1, ...[...root.matchAll(/<p:cNvPr\b[^>]*\bid="(\d+)"/g)].map((m) => Number(m[1])));
    return {
      files,
      part,
      rels: [],
      nextRel: 1,
      media: () => {
        used.png = true;
        do media++;
        while (files[`ppt/media/almodeer${media}.png`]);
        return media;
      },
      nextId: () => ++id,
      slideSize,
    };
  };
  const finish = (part: string, ctx: SlideCtx) => {
    if (ctx.rels.some((r) => r.includes('.svg"'))) used.svg = true;
    addRels(files, part, ctx.rels);
  };
  const { slides, others } = slideParts(files, main);
  for (const part of others) {
    const source = read(files, part);
    const ctx = ctxFor(part, source);
    files[part] = strToU8(fillSlidePart(source, values, ctx, null).xml);
    finish(part, ctx);
  }
  // Slides to drop, and copies to add after a slide, in order.
  const dropped: { part: string; rid: string }[] = [];
  const copies = new Map<string, string[]>();
  let slideCount = Object.keys(files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f)).length;
  for (const s of slides) {
    const source = read(files, s.part);
    const ctx = ctxFor(s.part, source);
    const filled = fillSlidePart(source, values, ctx, null);
    if (filled.fields > 0 && filled.omitted === filled.fields) {
      dropped.push(s);
      continue;
    }
    files[s.part] = strToU8(filled.xml);
    finish(s.part, ctx);
    let pending = filled.more;
    const added: string[] = [];
    while (pending.size > 0) {
      do slideCount++;
      while (files[`ppt/slides/slide${slideCount}.xml`]);
      const part = `ppt/slides/slide${slideCount}.xml`;
      const copyCtx = ctxFor(part, source);
      // A copy keeps the slide's layout but not its notes, which belong to the slide itself.
      const ownRels = files[relsPath(s.part)] ? strFromU8(files[relsPath(s.part)]!) : '';
      files[relsPath(part)] = strToU8(ownRels.replace(/<Relationship\b[^>]*\/notesSlide"[^>]*\/>/g, '').replace(/<Relationship\b[^>]*Id="rIdAlmodeer\d+"[^>]*\/>/g, ''));
      const next = fillSlidePart(source, values, copyCtx, pending);
      files[part] = strToU8(retitle(next.xml, continued));
      finish(part, copyCtx);
      added.push(part);
      pending = next.more;
    }
    if (added.length > 0) copies.set(s.part, added);
  }
  // The presentation's slide list, relationships and content types follow the slides dropped and added.
  let presXml = read(files, main);
  const presRelsPath = relsPath(main);
  let presRels = strFromU8(files[presRelsPath]!);
  let types = strFromU8(files['[Content_Types].xml']!);
  for (const d of dropped) {
    presXml = presXml.replace(new RegExp(`<p:sldId\\b[^>]*r:id="${d.rid}"[^>]*/>`), '');
    presRels = presRels.replace(new RegExp(`<Relationship\\b[^>]*Id="${d.rid}"[^>]*/>`), '');
    types = types.replace(new RegExp(`<Override\\b[^>]*PartName="/${d.part}"[^>]*/>`), '');
    const notes = relsOf(files, d.part).filter((r) => r.type === 'notesSlide');
    for (const n of notes) {
      delete files[n.target];
      delete files[relsPath(n.target)];
      types = types.replace(new RegExp(`<Override\\b[^>]*PartName="/${n.target}"[^>]*/>`), '');
    }
    delete files[d.part];
    delete files[relsPath(d.part)];
  }
  let maxId = Math.max(255, ...[...presXml.matchAll(/<p:sldId\b[^>]*\bid="(\d+)"/g)].map((m) => Number(m[1])));
  let relNo = 0;
  for (const [original, added] of copies) {
    const rid = slides.find((s) => s.part === original)!.rid;
    const entries = added.map((part) => {
      const id = `rIdAlmodeerSlide${++relNo}`;
      presRels = presRels.replace(/<\/Relationships>\s*$/, `<Relationship Id="${id}" Type="${R_NS}/slide" Target="${part.replace('ppt/', '')}"/></Relationships>`);
      types = types.replace(/<\/Types>\s*$/, `<Override PartName="/${part}" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>`);
      return `<p:sldId id="${++maxId}" r:id="${id}"/>`;
    });
    presXml = presXml.replace(new RegExp(`(<p:sldId\\b[^>]*r:id="${rid}"[^>]*/>)`), `$1${entries.join('')}`);
  }
  if (format === 'potx') types = types.replace('presentationml.template.main+xml', 'presentationml.presentation.main+xml');
  files[main] = strToU8(presXml);
  files[presRelsPath] = strToU8(presRels);
  files['[Content_Types].xml'] = strToU8(types);
  addDefaults(files, used);
}

// ---------------------------------------------------------------------------------------------

/**
 * Fills every field of a template with its value and returns the file: a .docx for Word, a .pptx for
 * PowerPoint (a .potx becomes a presentation). Throws when a field has no value, or when a list, table
 * or picture does not stand alone; templates are checked for both when uploaded.
 */
export function fillTemplate(bytes: Uint8Array, values: Record<string, FillValue>, options: { continued: (title: string) => string }): Uint8Array {
  const opened = open(bytes);
  if ('refused' in opened) throw new Error(`Not a template: ${opened.refused}`);
  const { format, files, main } = opened;
  if (format === 'docx') fillWord(files, main, values);
  else fillSlides(files, main, format, values, options.continued);
  return zipSync(files, { level: 6 });
}

