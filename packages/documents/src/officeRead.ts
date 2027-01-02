/**
 * Reads exported Word and PowerPoint files back as the reader of each would meet them: every
 * paragraph with its text and direction, the runs that make it up, the tables, and the pictures with
 * their alternative text, their PNG and the SVG beside it. Exports are checked with these after they
 * are written (docs/reports-and-sponsor.md section 1, item 2): each block's text in the right
 * language and direction, no field left in braces, and each chart the exact drawing it was given.
 * Contracts are read for their clauses by `readDocx` instead.
 */
import { strFromU8 } from 'fflate';
import { openPackage } from './openPackage';
import { ancestor, childElements, descendants, firstChild, parseXml, type XmlElement } from './xmlTree';

export interface ReadRun {
  text: string;
  rtl: boolean;
  /** The language tag a PowerPoint run carries, or null. */
  lang: string | null;
}

export interface ReadParagraph {
  text: string;
  rtl: boolean;
  runs: ReadRun[];
}

export interface ReadPicture {
  name: string;
  alt: string;
  png: Uint8Array | null;
  svg: string | null;
}

export interface ReadTable {
  rtl: boolean;
  rows: ReadParagraph[][];
  /** Its own name and what is said of its columns, which only whoever hears the file meets. */
  name: string;
  description: string;
  /** Its first row, where the table has a head. */
  head: ReadParagraph[] | null;
}

export interface ReadSlide {
  number: number;
  title: string | null;
  /** Every paragraph of its text boxes, in order, then those of its tables' cells. */
  paragraphs: ReadParagraph[];
  tables: ReadTable[];
  pictures: ReadPicture[];
}

const on = (v: string | undefined) => v === undefined || v === '1' || v === 'true' || v === 'on';

/** Resolves a relationship target against the part that holds it ("ppt/slides/slide1.xml" + "../media/image1.png"). */
export function resolvePart(from: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = from.split('/').slice(0, -1);
  for (const seg of target.split('/')) {
    if (seg === '..') parts.pop();
    else if (seg !== '.') parts.push(seg);
  }
  return parts.join('/');
}

export function relsPath(part: string): string {
  const i = part.lastIndexOf('/');
  return `${part.slice(0, i)}/_rels/${part.slice(i + 1)}.rels`;
}

/** A part's relationships by id: target part and type. */
export function readRels(files: Record<string, Uint8Array>, part: string): Map<string, { target: string; type: string; external: boolean }> {
  const out = new Map<string, { target: string; type: string; external: boolean }>();
  const raw = files[relsPath(part)];
  if (!raw) return out;
  for (const r of childElements(parseXml(strFromU8(raw)), 'Relationship')) {
    const external = r.attrs.TargetMode === 'External';
    out.set(r.attrs.Id ?? '', { target: external ? (r.attrs.Target ?? '') : resolvePart(part, r.attrs.Target ?? ''), type: r.attrs.Type ?? '', external });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// PowerPoint.

function drawingParagraph(p: XmlElement): ReadParagraph {
  const runs: ReadRun[] = [];
  for (const c of childElements(p)) {
    if (c.name === 'a:r' || c.name === 'a:fld') {
      const rPr = firstChild(c, 'a:rPr');
      const rtl = firstChild(rPr, 'a:rtl');
      const text = descendants(c, 'a:t').map((t) => t.children.map((x) => (x.kind === 'text' ? x.text : '')).join('')).join('');
      if (text) runs.push({ text, rtl: rtl ? on(rtl.attrs.val) : false, lang: rPr?.attrs.lang ?? null });
    } else if (c.name === 'a:br') runs.push({ text: '\n', rtl: false, lang: null });
  }
  return { text: runs.map((r) => r.text).join(''), rtl: firstChild(p, 'a:pPr')?.attrs.rtl === '1', runs };
}

const SVG_EXT = '{96DAC541-7B7A-43D3-8B79-37D633B846F1}';

function picture(pic: XmlElement, files: Record<string, Uint8Array>, rels: ReturnType<typeof readRels>, blipTag: string, nvTag: string): ReadPicture {
  const nv = descendants(pic, nvTag)[0];
  const blip = descendants(pic, blipTag)[0];
  const media = (id: string | undefined) => (id ? files[rels.get(id)?.target ?? ''] : undefined);
  const png = media(blip?.attrs['r:embed']);
  const svgBlip = blip ? descendants(blip, 'a:ext').find((e) => e.attrs.uri === SVG_EXT) : undefined;
  const svgId = svgBlip ? childElements(svgBlip)[0]?.attrs['r:embed'] : undefined;
  const svg = media(svgId);
  return { name: nv?.attrs.name ?? '', alt: nv?.attrs.descr ?? '', png: png ?? null, svg: svg ? strFromU8(svg) : null };
}

/** The slides of a deck in their order, each with its text, tables and pictures. */
export function readPptx(bytes: Uint8Array): ReadSlide[] {
  const files = openPackage(bytes);
  const presentation = 'ppt/presentation.xml';
  const rels = readRels(files, presentation);
  const pres = parseXml(strFromU8(files[presentation]!));
  const ids = descendants(pres, 'p:sldId');
  return ids.map((sid, i) => {
    const part = rels.get(sid.attrs['r:id'] ?? '')!.target;
    const root = parseXml(strFromU8(files[part]!));
    const slideRels = readRels(files, part);
    const paragraphs: ReadParagraph[] = [];
    const tables: ReadTable[] = [];
    const pictures: ReadPicture[] = [];
    let title: string | null = null;
    for (const sp of descendants(root, 'p:sp')) {
      const ph = descendants(sp, 'p:ph')[0];
      const paras = descendants(sp, 'a:p').map(drawingParagraph);
      if (ph && (ph.attrs.type === 'title' || ph.attrs.type === 'ctrTitle')) title = paras.map((p) => p.text).join('\n');
      paragraphs.push(...paras);
    }
    for (const tbl of descendants(root, 'a:tbl')) {
      const rows = childElements(tbl, 'a:tr').map((tr) =>
        childElements(tr, 'a:tc').map((tc) => {
          const paras = descendants(tc, 'a:p').map(drawingParagraph);
          return { text: paras.map((p) => p.text).join('\n'), rtl: paras.some((p) => p.rtl), runs: paras.flatMap((p) => p.runs) };
        }),
      );
      const properties = firstChild(tbl, 'a:tblPr')?.attrs;
      const frame = ancestor(tbl, 'p:graphicFrame');
      const nv = frame ? descendants(frame, 'p:cNvPr')[0]?.attrs : undefined;
      tables.push({ rtl: properties?.rtl === '1', rows, name: nv?.name ?? '', description: nv?.descr ?? '', head: properties?.firstRow === '1' ? (rows[0] ?? null) : null });
      paragraphs.push(...rows.flat());
    }
    for (const pic of descendants(root, 'p:pic')) pictures.push(picture(pic, files, slideRels, 'a:blip', 'p:cNvPr'));
    return { number: i + 1, title, paragraphs, tables, pictures };
  });
}

// ---------------------------------------------------------------------------------------------
// Word.

export interface ReadDocxLayout {
  /** Every paragraph of the body in document order, those in tables and text boxes included. */
  paragraphs: ReadParagraph[];
  headers: ReadParagraph[][];
  footers: ReadParagraph[][];
  pictures: ReadPicture[];
  tables: ReadTable[];
}

function wordParagraph(p: XmlElement): ReadParagraph {
  const runs: ReadRun[] = [];
  for (const r of descendants(p, 'w:r')) {
    // A run inside a text box belongs to the text box's own paragraph, and a deleted run to no one.
    if (ancestor(r, 'w:p') !== p || ancestor(r, 'w:del')) continue;
    const rtl = firstChild(firstChild(r, 'w:rPr'), 'w:rtl');
    let text = '';
    for (const c of childElements(r)) {
      if (c.name === 'w:t') text += c.children.map((x) => (x.kind === 'text' ? x.text : '')).join('');
      else if (c.name === 'w:tab') text += '\t';
      else if (c.name === 'w:br' || c.name === 'w:cr') text += '\n';
    }
    if (text) runs.push({ text, rtl: rtl ? on(rtl.attrs['w:val']) : false, lang: null });
  }
  const bidi = firstChild(firstChild(p, 'w:pPr'), 'w:bidi');
  return { text: runs.map((r) => r.text).join(''), rtl: bidi ? on(bidi.attrs['w:val']) : false, runs };
}

/** One paragraph for each cell, a table inside a cell left out. */
function wordTable(table: XmlElement): ReadTable {
  const properties = firstChild(table, 'w:tblPr');
  const said = (name: string) => firstChild(properties, name)?.attrs['w:val'] ?? '';
  const bidi = firstChild(properties, 'w:bidiVisual');
  const rows = childElements(table, 'w:tr');
  const cells = (row: XmlElement) =>
    childElements(row, 'w:tc').map((cell) => {
      const paragraphs = childElements(cell, 'w:p').map(wordParagraph);
      return { text: paragraphs.map((p) => p.text).join('\n'), rtl: paragraphs.some((p) => p.rtl), runs: paragraphs.flatMap((p) => p.runs) };
    });
  const head = rows[0] && firstChild(firstChild(rows[0], 'w:trPr'), 'w:tblHeader');
  return { rtl: bidi ? on(bidi.attrs['w:val']) : false, name: said('w:tblCaption'), description: said('w:tblDescription'), rows: rows.map(cells), head: head && on(head.attrs['w:val']) ? cells(rows[0]!) : null };
}

/** A Word file's paragraphs with their direction, its headers and footers, its pictures and its tables. */
export function readDocxLayout(bytes: Uint8Array): ReadDocxLayout {
  const files = openPackage(bytes);
  const main = 'word/document.xml';
  const rels = readRels(files, main);
  const root = parseXml(strFromU8(files[main]!));
  const paragraphs = descendants(root, 'w:p').map(wordParagraph);
  const partParagraphs = (type: string) =>
    [...rels.values()]
      .filter((r) => r.type.endsWith(`/${type}`) && files[r.target])
      .map((r) => descendants(parseXml(strFromU8(files[r.target]!)), 'w:p').map(wordParagraph));
  const pictures = descendants(root, 'pic:pic').map((pic) => {
    const read = picture(pic, files, rels, 'a:blip', 'pic:cNvPr');
    // Word keeps the alternative text on the drawing's own properties.
    const docPr = ancestor(pic, 'wp:inline') ?? ancestor(pic, 'wp:anchor');
    const described = docPr ? firstChild(docPr, 'wp:docPr')?.attrs.descr : undefined;
    return { ...read, alt: described ?? read.alt };
  });
  return { paragraphs, headers: partParagraphs('header'), footers: partParagraphs('footer'), pictures, tables: descendants(root, 'w:tbl').map(wordTable) };
}
