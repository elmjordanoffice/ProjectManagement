/**
 * PowerPoint files (.pptx) written directly as the zipped XML they are, as the Excel writer does, so
 * the server needs no presentation library (docs/architecture.md section 2; docs/reports-and-
 * sponsor.md section 12.7). A deck is a list of slides on a 16:9 page of 1280 by 720 pixels at 96 to the
 * inch, each with a title and shapes, in the order they are read: words, tables, pictures, lines and
 * marks, each in the box it is given. Whoever makes the deck measures its words and cuts them into slides.
 *
 * A picture is an SVG with the PNG fallback PowerPoint needs, embedded as Office 2016 and later embed
 * SVG, so a chart keeps the exact drawing it was given. Each paragraph and run carries its own direction:
 * a right-to-left paragraph is aligned to the right, its runs marked right to left, in the language tag
 * and the complex-script font given.
 */
import { strToU8, zipSync } from 'fflate';
import { escapeXml } from './xmlTree';

export interface PptxRun {
  text: string;
  rtl: boolean;
  bold?: boolean;
  /** Six hex digits. */
  color?: string;
  /** The slide's own number, which PowerPoint keeps right when the slides are moved. */
  number?: boolean;
}

export interface PptxParagraph {
  runs: PptxRun[];
  rtl: boolean;
  bullet?: boolean;
  /** Points. */
  size?: number;
  bold?: boolean;
  color?: string;
  /** Where its words stand, when that isn't its reading start. */
  align?: 'end' | 'center';
  /** The height of a line, the room over the paragraph and under it, and how far in it stands from its start, in points. */
  line?: number;
  before?: number;
  after?: number;
  indent?: number;
}

export interface PptxImage {
  /** The drawing itself; null for a picture that is only a bitmap, such as a logo. */
  svg: string | null;
  png: Uint8Array;
  /** Its size in pixels at 96 to the inch, before it is fitted to its place. */
  width: number;
  height: number;
  /** Alternative text: the visual's text equivalent. */
  alt: string;
}

export interface PptxBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PptxEdge {
  /** Six hex digits. */
  color: string;
  /** Points. */
  weight: number;
}

export interface PptxCell {
  paragraphs: PptxParagraph[];
  /** Six hex digits; none where the slide shows through. */
  fill?: string;
  /** The line over it. */
  top?: PptxEdge;
  /** A line all round it, its top too. */
  around?: PptxEdge;
  /** Pixels between its edges and its words. */
  pad: { x: number; top: number; bottom: number };
  anchor?: 'middle' | 'bottom';
}

export interface PptxTable {
  /** Its name and what its columns hold, for whoever hears it. */
  name: string;
  description?: string;
  /** Each column's width, in reading order. */
  widths: number[];
  /** The first row is the head of the columns. */
  head: boolean;
  rows: { height: number; cells: PptxCell[] }[];
  rtl: boolean;
}

export type PptxShape =
  | { kind: 'text'; box: PptxBox; paragraphs: PptxParagraph[]; anchor?: 'middle' | 'bottom' }
  | { kind: 'table'; x: number; y: number; table: PptxTable }
  /** Shown as large as its box lets it be. `end`: at the right of a box that is wider. */
  | { kind: 'image'; box: PptxBox; image: PptxImage; end?: boolean }
  /** Drawn for the eye alone, and passed over by whoever hears the slide. */
  | { kind: 'drawing'; name: string; marks: ({ shape: 'diamond' | 'ellipse'; box: PptxBox; fill: string; edge: PptxEdge } | { shape: 'line'; box: PptxBox; edge: PptxEdge })[] };

export interface PptxSlide {
  /** Its title, which PowerPoint lists it by; `box` is where it stands. */
  title: { paragraph: PptxParagraph; box: PptxBox };
  shapes: PptxShape[];
}

export interface PptxDeck {
  title: string;
  creator?: string;
  slides: PptxSlide[];
  /** The theme's accent colour, six hex digits. */
  accent?: string;
  fonts?: { latin: string; complex: string };
  /** Language tags for left-to-right and right-to-left runs. */
  languages?: { ltr: string; rtl: string };
  /** The deck itself is read from the right: PowerPoint lists its slides so. */
  rtl?: boolean;
}

// ---------------------------------------------------------------------------------------------
// Geometry, in pixels at 96 to the inch; one pixel is 9525 EMU.

export const SLIDE = { width: 1280, height: 720 } as const;
const EMU = 9525;
/** Where a slide's title stands unless it is given another place. */
const TITLE: PptxBox = { x: 48, y: 32, width: SLIDE.width - 96, height: 72 };
const SIZES = { title: 26, body: 16, table: 12 } as const;
const CELL_PAD = { x: 8, y: 5 };

const emu = (pixels: number) => Math.round(pixels * EMU);
const points = (pt: number) => Math.round(pt * 12700);

/** About how many lines a paragraph takes in a width, at its size; it errs on the wide side. */
function linesOf(p: PptxParagraph, width: number, size: number): number {
  const text = p.runs.map((r) => r.text).join('');
  const charWidth = ((size * 96) / 72) * 0.53;
  const room = Math.max(1, Math.floor((width - (p.bullet ? 24 : 0)) / charWidth));
  return text.split('\n').reduce((n, part) => n + Math.max(1, Math.ceil(part.length / room)), 0);
}

function fitImage(img: PptxImage, width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, width / img.width, height / img.height);
  return { width: img.width * scale, height: img.height * scale };
}

// ---------------------------------------------------------------------------------------------
// Slide XML.

const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const SVG_EXT = '{96DAC541-7B7A-43D3-8B79-37D633B846F1}';
const DECORATIVE = '<a:extLst><a:ext uri="{C183D7F6-B498-43B3-948B-1728B52AA6E4}"><adec:decorative xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></a:ext></a:extLst>';
/** What a slide's number is known by, the same in every file. */
const NUMBER_FIELD = '{7D9AE0C2-5B1C-4E0E-9A54-6E2F0A1B3C4D}';
const INK = '1B1B1F';
const MUTED = '5B5B66';
const RULE = 'D4D4DC';
const HEAD_FILL = 'F1F1F4';

interface Ctx {
  fonts: { latin: string; complex: string };
  languages: { ltr: string; rtl: string };
}

/** A run's properties: language, size, weight, colour, fonts and, right to left, its direction. */
function runProps(r: PptxRun, p: PptxParagraph, ctx: Ctx, size: number): string {
  const bold = r.bold ?? p.bold ?? false;
  const lang = r.rtl ? ctx.languages.rtl : ctx.languages.ltr;
  const alt = r.rtl ? ctx.languages.ltr : ctx.languages.rtl;
  return `<a:rPr lang="${lang}" altLang="${alt}" sz="${Math.round((p.size ?? size) * 100)}" b="${bold ? 1 : 0}" dirty="0"><a:solidFill><a:srgbClr val="${r.color ?? p.color ?? INK}"/></a:solidFill><a:latin typeface="${escapeXml(ctx.fonts.latin)}"/><a:cs typeface="${escapeXml(ctx.fonts.complex)}"/>${r.rtl ? '<a:rtl val="1"/>' : ''}</a:rPr>`;
}

/** A paragraph: aligned to its reading start unless it says otherwise, a bullet when it is a list item, then its runs. */
function paragraphXml(p: PptxParagraph, ctx: Ctx, size: number): string {
  const bullet = p.bullet ? `<a:buFont typeface="Arial"/><a:buChar char="•"/>` : '<a:buNone/>';
  const indent = p.bullet ? ' marL="228600" indent="-228600"' : ` marL="${points(p.indent ?? 0)}" indent="0"`;
  const start = p.rtl ? 'r' : 'l';
  const align = p.align === 'center' ? 'ctr' : p.align === 'end' ? (p.rtl ? 'l' : 'r') : start;
  const spaced = (tag: string, pt: number | undefined) => (pt === undefined ? '' : `<a:${tag}><a:spcPts val="${Math.round(pt * 100)}"/></a:${tag}>`);
  const runs = p.runs
    .filter((r) => r.text.length > 0)
    .map((r) => {
      const inner = `${runProps(r, p, ctx, size)}<a:t>${escapeXml(r.text)}</a:t>`;
      return r.number ? `<a:fld id="${NUMBER_FIELD}" type="slidenum">${inner}</a:fld>` : `<a:r>${inner}</a:r>`;
    })
    .join('');
  const end = `<a:endParaRPr lang="${p.rtl ? ctx.languages.rtl : ctx.languages.ltr}" sz="${Math.round((p.size ?? size) * 100)}" dirty="0"/>`;
  return `<a:p><a:pPr${indent} algn="${align}" rtl="${p.rtl ? 1 : 0}">${spaced('lnSpc', p.line)}${spaced('spcBef', p.before)}${spaced('spcAft', p.after ?? 0)}${bullet}</a:pPr>${runs}${end}</a:p>`;
}

const xfrm = (x: number, y: number, w: number, h: number, tag = 'a:xfrm') => `<${tag}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></${tag}>`;
const ANCHOR = { middle: 'ctr', bottom: 'b' } as const;
const anchorOf = (anchor: 'middle' | 'bottom' | undefined) => (anchor ? ANCHOR[anchor] : 't');

function textBoxXml(id: number, name: string, paragraphs: string, box: PptxBox, { placeholder, anchor }: { placeholder?: string; anchor?: 'middle' | 'bottom' } = {}): string {
  return (
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${escapeXml(name)}"/><p:cNvSpPr${placeholder ? '><a:spLocks noGrp="1"/></p:cNvSpPr>' : ' txBox="1"/>'}<p:nvPr>${placeholder ? `<p:ph type="${placeholder}"/>` : ''}</p:nvPr></p:nvSpPr>` +
    `<p:spPr>${xfrm(box.x, box.y, box.width, box.height)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>` +
    `<p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${anchorOf(anchor)}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paragraphs}</p:txBody></p:sp>`
  );
}

const edgeXml = (tag: string, edge: PptxEdge | undefined) =>
  edge ? `<a:${tag} w="${points(edge.weight)}" cap="flat" cmpd="sng"><a:solidFill><a:srgbClr val="${edge.color}"/></a:solidFill></a:${tag}>` : `<a:${tag} w="0"><a:noFill/></a:${tag}>`;

export function tableXml(id: number, t: PptxTable, at: { x: number; y: number }, ctx: Ctx): string {
  const cell = (c: PptxCell) => {
    const sides = `${edgeXml('lnL', c.around)}${edgeXml('lnR', c.around)}${edgeXml('lnT', c.around ?? c.top)}${edgeXml('lnB', c.around)}`;
    return (
      `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${c.paragraphs.map((p) => paragraphXml(p, ctx, SIZES.table)).join('')}</a:txBody>` +
      `<a:tcPr marL="${emu(c.pad.x)}" marR="${emu(c.pad.x)}" marT="${emu(c.pad.top)}" marB="${emu(c.pad.bottom)}" anchor="${anchorOf(c.anchor)}">${sides}${c.fill ? `<a:solidFill><a:srgbClr val="${c.fill}"/></a:solidFill>` : '<a:noFill/>'}</a:tcPr></a:tc>`
    );
  };
  const width = t.widths.reduce((sum, w) => sum + w, 0);
  const height = t.rows.reduce((sum, r) => sum + r.height, 0);
  const rows = t.rows.map((r) => `<a:tr h="${emu(r.height)}">${r.cells.map(cell).join('')}</a:tr>`).join('');
  return (
    `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="${escapeXml(t.name)}"${t.description ? ` descr="${escapeXml(t.description)}"` : ''}/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>` +
    `${xfrm(at.x, at.y, width, height, 'p:xfrm')}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">` +
    `<a:tbl><a:tblPr firstRow="${t.head ? 1 : 0}" bandRow="0"${t.rtl ? ' rtl="1"' : ''}/><a:tblGrid>${t.widths.map((w) => `<a:gridCol w="${emu(w)}"/>`).join('')}</a:tblGrid>${rows}</a:tbl>` +
    `</a:graphicData></a:graphic></p:graphicFrame>`
  );
}

/** A plain table with a line round each cell and columns of one width, as an organisation's own template gets it. */
export function plainTable(name: string, t: { header: PptxParagraph[]; rows: PptxParagraph[][]; rtl: boolean }, width: number): PptxTable {
  const cols = Math.max(1, t.header.length, ...t.rows.map((r) => r.length));
  const col = width / cols;
  const cellHeight = (p: PptxParagraph) => linesOf(p, col - 2 * CELL_PAD.x, p.size ?? SIZES.table) * (((p.size ?? SIZES.table) * 96) / 72) * 1.25 + 2 * CELL_PAD.y;
  const row = (r: PptxParagraph[], header: boolean) => ({
    height: Math.max(...r.map(cellHeight), 24),
    cells: Array.from({ length: cols }, (_, i): PptxCell => {
      const p = r[i] ?? { runs: [], rtl: t.rtl };
      return { paragraphs: [{ ...p, bold: header || p.bold }], around: { color: RULE, weight: 0.5 }, pad: { x: CELL_PAD.x, top: CELL_PAD.y, bottom: CELL_PAD.y }, ...(header ? { fill: HEAD_FILL } : {}) };
    }),
  });
  return { name, widths: Array.from({ length: cols }, () => col), head: t.header.length > 0, rows: [...(t.header.length > 0 ? [row(t.header, true)] : []), ...t.rows.map((r) => row(r, false))], rtl: t.rtl };
}

/** A picture: its PNG, with its SVG beside it when it has one, and its alternative text. */
export function pictureXml(id: number, name: string, alt: string, rels: { png: string; svg: string | null }, box: PptxBox): string {
  const svg = rels.svg ? `<a:extLst><a:ext uri="${SVG_EXT}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="${rels.svg}"/></a:ext></a:extLst>` : '';
  return (
    `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${escapeXml(name)}" descr="${escapeXml(alt)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
    `<p:blipFill><a:blip r:embed="${rels.png}">${svg}</a:blip><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr>${xfrm(box.x, box.y, box.width, box.height)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`
  );
}

/** Lines and marks as one group, which whoever hears the slide is not told of. */
function drawingXml(nextId: () => number, { name, marks }: Extract<PptxShape, { kind: 'drawing' }>): string {
  const lineXml = ({ color, weight }: PptxEdge) => `<a:ln w="${points(weight)}"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:miter lim="800000"/></a:ln>`;
  const [left, top] = [Math.min(...marks.map((m) => m.box.x)), Math.min(...marks.map((m) => m.box.y))];
  const [right, bottom] = [Math.max(...marks.map((m) => m.box.x + m.box.width)), Math.max(...marks.map((m) => m.box.y + m.box.height))];
  const at = (tag: 'off' | 'chOff', ext: 'ext' | 'chExt') => `<a:${tag} x="${emu(left)}" y="${emu(top)}"/><a:${ext} cx="${emu(right - left)}" cy="${emu(bottom - top)}"/>`;
  const drawn = marks.map((m) => {
    const id = nextId();
    const geometry = `${xfrm(m.box.x, m.box.y, m.box.width, m.box.height)}<a:prstGeom prst="${m.shape}"><a:avLst/></a:prstGeom>`;
    return m.shape === 'line'
      ? `<p:cxnSp><p:nvCxnSpPr><p:cNvPr id="${id}" name="Line ${id}">${DECORATIVE}</p:cNvPr><p:cNvCxnSpPr/><p:nvPr/></p:nvCxnSpPr><p:spPr>${geometry}${lineXml(m.edge)}</p:spPr></p:cxnSp>`
      : `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Mark ${id}">${DECORATIVE}</p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr>${geometry}<a:solidFill><a:srgbClr val="${m.fill}"/></a:solidFill>${lineXml(m.edge)}</p:spPr></p:sp>`;
  });
  return `<p:grpSp><p:nvGrpSpPr><p:cNvPr id="${nextId()}" name="${escapeXml(name)}">${DECORATIVE}</p:cNvPr><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm>${at('off', 'ext')}${at('chOff', 'chExt')}</a:xfrm></p:grpSpPr>${drawn.join('')}</p:grpSp>`;
}

const SP_TREE_START = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

/** The pictures of a deck by the bytes they are made of, so that one on every slide is in the file once. */
class MediaFiles {
  private readonly names = new Map<Uint8Array | string, string>();
  readonly files: Record<string, Uint8Array> = {};

  put(content: Uint8Array | string): string {
    const known = this.names.get(content);
    if (known) return known;
    const name = `image${this.names.size + 1}.${typeof content === 'string' ? 'svg' : 'png'}`;
    this.names.set(content, name);
    this.files[`ppt/media/${name}`] = typeof content === 'string' ? strToU8(content) : content;
    return name;
  }
  holds(kind: 'png' | 'svg'): boolean {
    return Object.keys(this.files).some((name) => name.endsWith(`.${kind}`));
  }
}

/** One slide's XML, and its links to the pictures it shows. */
function slideXml(slide: PptxSlide, ctx: Ctx, media: MediaFiles): { xml: string; rels: string } {
  const rels: string[] = ['<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>'];
  let last = 1;
  const nextId = () => (last += 1);
  const link = (content: Uint8Array | string) => {
    const id = `rId${rels.length + 1}`;
    rels.push(`<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${media.put(content)}"/>`);
    return id;
  };
  const shapes = [textBoxXml(nextId(), 'Title', paragraphXml({ bold: true, ...slide.title.paragraph }, ctx, SIZES.title), slide.title.box, { placeholder: 'title' })];
  for (const shape of slide.shapes) {
    if (shape.kind === 'text') {
      const id = nextId();
      shapes.push(textBoxXml(id, `Text ${id}`, shape.paragraphs.map((p) => paragraphXml(p, ctx, SIZES.body)).join(''), shape.box, { anchor: shape.anchor }));
    } else if (shape.kind === 'table') shapes.push(tableXml(nextId(), shape.table, shape, ctx));
    else if (shape.kind === 'drawing') shapes.push(drawingXml(nextId, shape));
    else {
      const { image, box, end } = shape;
      const fit = fitImage(image, box.width, box.height);
      const id = nextId();
      const links = { png: link(image.png), svg: image.svg === null ? null : link(image.svg) };
      shapes.push(pictureXml(id, `Picture ${id}`, image.alt, links, { x: end ? box.x + box.width - fit.width : box.x, y: box.y, ...fit }));
    }
  }
  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:sld ${NS}><p:cSld><p:spTree>${SP_TREE_START}${shapes.join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  return { xml, rels: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>` };
}

// ---------------------------------------------------------------------------------------------
// The package.

function theme(accent: string, fonts: { latin: string; complex: string }): string {
  const font = (f: string) => `<a:latin typeface="${escapeXml(f)}"/><a:ea typeface=""/><a:cs typeface="${escapeXml(fonts.complex)}"/><a:font script="Arab" typeface="${escapeXml(fonts.complex)}"/>`;
  const solid = (c: string) => `<a:solidFill><a:schemeClr val="${c}"/></a:solidFill>`;
  const line = (w: number) => `<a:ln w="${w}" cap="flat" cmpd="sng" algn="ctr"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:prstDash val="solid"/></a:ln>`;
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Almodeer"><a:themeElements>` +
    `<a:clrScheme name="Almodeer"><a:dk1><a:srgbClr val="${INK}"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="${MUTED}"/></a:dk2><a:lt2><a:srgbClr val="${HEAD_FILL}"/></a:lt2>` +
    `<a:accent1><a:srgbClr val="${accent}"/></a:accent1><a:accent2><a:srgbClr val="636366"/></a:accent2><a:accent3><a:srgbClr val="0066CC"/></a:accent3><a:accent4><a:srgbClr val="DB1F45"/></a:accent4><a:accent5><a:srgbClr val="9A6700"/></a:accent5><a:accent6><a:srgbClr val="E8E8ED"/></a:accent6>` +
    `<a:hlink><a:srgbClr val="0066CC"/></a:hlink><a:folHlink><a:srgbClr val="0066CC"/></a:folHlink></a:clrScheme>` +
    `<a:fontScheme name="Almodeer"><a:majorFont>${font(fonts.latin)}</a:majorFont><a:minorFont>${font(fonts.latin)}</a:minorFont></a:fontScheme>` +
    `<a:fmtScheme name="Almodeer"><a:fillStyleLst>${solid('phClr')}${solid('phClr')}${solid('phClr')}</a:fillStyleLst>` +
    `<a:lnStyleLst>${line(6350)}${line(12700)}${line(19050)}</a:lnStyleLst>` +
    `<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>` +
    `<a:bgFillStyleLst>${solid('phClr')}${solid('phClr')}${solid('phClr')}</a:bgFillStyleLst></a:fmtScheme>` +
    `</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`
  );
}

const TITLE_PH = `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(TITLE.x, TITLE.y, TITLE.width, TITLE.height)}</p:spPr><p:txBody><a:bodyPr anchor="t"/><a:lstStyle/><a:p><a:endParaRPr lang="en-GB"/></a:p></p:txBody></p:sp>`;

function master(): string {
  const lvl = (sz: number, bold = false) => `<a:lvl1pPr><a:defRPr sz="${sz}" b="${bold ? 1 : 0}"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/><a:cs typeface="+mn-cs"/></a:defRPr></a:lvl1pPr>`;
  return (
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:sldMaster ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree>${SP_TREE_START}${TITLE_PH}</p:spTree></p:cSld>` +
    `<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>` +
    `<p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst>` +
    `<p:txStyles><p:titleStyle>${lvl(SIZES.title * 100, true)}</p:titleStyle><p:bodyStyle>${lvl(SIZES.body * 100)}</p:bodyStyle><p:otherStyle>${lvl(SIZES.body * 100)}</p:otherStyle></p:txStyles></p:sldMaster>`
  );
}

const LAYOUT = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:sldLayout ${NS} type="titleOnly" preserve="1"><p:cSld name="Title Only"><p:spTree>${SP_TREE_START}${TITLE_PH}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;

const rel = (id: string, type: string, target: string) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${target}"/>`;
const relsDoc = (rels: string[]) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`;

/** Writes the deck. */
export function writePptx(deck: PptxDeck): Uint8Array {
  const ctx: Ctx = { fonts: deck.fonts ?? { latin: 'Calibri', complex: 'Arial' }, languages: deck.languages ?? { ltr: 'en-GB', rtl: 'ar-SA' } };
  const media = new MediaFiles();
  const files: Record<string, Uint8Array> = {};
  const overrides: string[] = [];
  const presRels: string[] = [rel('rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'), rel('rId2', 'theme', 'theme/theme1.xml')];
  const ids: string[] = [];
  deck.slides.forEach((s, i) => {
    const n = i + 1;
    const built = slideXml(s, ctx, media);
    files[`ppt/slides/slide${n}.xml`] = strToU8(built.xml);
    files[`ppt/slides/_rels/slide${n}.xml.rels`] = strToU8(built.rels);
    overrides.push(`<Override PartName="/ppt/slides/slide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`);
    presRels.push(rel(`rId${n + 2}`, 'slide', `slides/slide${n}.xml`));
    ids.push(`<p:sldId id="${255 + n}" r:id="rId${n + 2}"/>`);
  });
  Object.assign(files, media.files);
  const more = deck.slides.length + 3;
  presRels.push(rel(`rId${more}`, 'presProps', 'presProps.xml'), rel(`rId${more + 1}`, 'viewProps', 'viewProps.xml'), rel(`rId${more + 2}`, 'tableStyles', 'tableStyles.xml'));
  files['ppt/presentation.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:presentation ${NS} saveSubsetFonts="1"${deck.rtl ? ' rtl="1"' : ''}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${ids.join('')}</p:sldIdLst><p:sldSz cx="${emu(SLIDE.width)}" cy="${emu(SLIDE.height)}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
  );
  files['ppt/_rels/presentation.xml.rels'] = strToU8(relsDoc(presRels));
  files['ppt/slideMasters/slideMaster1.xml'] = strToU8(master());
  files['ppt/slideMasters/_rels/slideMaster1.xml.rels'] = strToU8(relsDoc([rel('rId1', 'slideLayout', '../slideLayouts/slideLayout1.xml'), rel('rId2', 'theme', '../theme/theme1.xml')]));
  files['ppt/slideLayouts/slideLayout1.xml'] = strToU8(LAYOUT);
  files['ppt/slideLayouts/_rels/slideLayout1.xml.rels'] = strToU8(relsDoc([rel('rId1', 'slideMaster', '../slideMasters/slideMaster1.xml')]));
  files['ppt/theme/theme1.xml'] = strToU8(theme(deck.accent ?? INK, ctx.fonts));
  files['ppt/presProps.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:presentationPr ${NS}/>`);
  files['ppt/viewProps.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:viewPr ${NS}><p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr><p:gridSpacing cx="76200" cy="76200"/></p:viewPr>`);
  files['ppt/tableStyles.xml'] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`);
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  files['docProps/core.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${escapeXml(deck.title)}</dc:title><dc:creator>${escapeXml(deck.creator ?? 'Almodeer')}</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`,
  );
  files['docProps/app.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Almodeer</Application><Slides>${deck.slides.length}</Slides></Properties>`,
  );
  files['_rels/.rels'] = strToU8(
    relsDoc([
      `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="ppt/presentation.xml"/>`,
      `<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>`,
      `<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>`,
    ]),
  );
  files['[Content_Types].xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
      `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
      `${media.holds('png') ? '<Default Extension="png" ContentType="image/png"/>' : ''}${media.holds('svg') ? '<Default Extension="svg" ContentType="image/svg+xml"/>' : ''}` +
      `<Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/>` +
      `<Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/>` +
      `<Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/>` +
      `<Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>` +
      `<Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/>` +
      `<Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/>` +
      `<Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/>` +
      `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
      `<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>` +
      `${overrides.join('')}</Types>`,
  );
  return zipSync(files, { level: 6 });
}
