/**
 * PowerPoint files (.pptx) written directly as the zipped XML they are, as the Excel writer does, so
 * the server needs no presentation library (docs/architecture.md section 2; docs/reports-and-
 * sponsor.md section 12.7). A deck is a list of slides on a 16:9 page, each with a title and one or
 * two columns of blocks: paragraphs and bullet lists, tables, and pictures. A picture is an SVG with
 * the PNG fallback PowerPoint needs, embedded as Office 2016 and later embed SVG, so a chart keeps the
 * exact drawing it was given. Each paragraph and run carries its own direction: a right-to-left
 * paragraph is aligned to the right, its runs marked right to left, in the language tag and the
 * complex-script font given. Content too tall for its slide continues on a copy of the slide with
 * the title the caller gives for a continuation; a table splits between rows.
 */
import { strToU8, zipSync } from 'fflate';
import { escapeXml } from './xmlTree';

export interface PptxRun {
  text: string;
  rtl: boolean;
  bold?: boolean;
  /** Six hex digits. */
  color?: string;
}

export interface PptxParagraph {
  runs: PptxRun[];
  rtl: boolean;
  bullet?: boolean;
  /** Points. */
  size?: number;
  bold?: boolean;
  color?: string;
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

export type PptxBlock =
  | { type: 'text'; paragraphs: PptxParagraph[] }
  | { type: 'table'; header: PptxParagraph[]; rows: PptxParagraph[][]; rtl: boolean }
  /** `rtl`: in a right-to-left column, so a picture narrower than the column sits at its right. */
  | ({ type: 'image'; rtl?: boolean } & PptxImage);

export interface PptxSlide {
  title: PptxParagraph;
  /** One column, or two side by side, the first on the left. */
  columns: PptxBlock[][];
}

export interface PptxDeck {
  title: string;
  creator?: string;
  slides: PptxSlide[];
  /** The title of a slide that carries on what did not fit on the slide before it. */
  continued: (title: PptxParagraph) => PptxParagraph;
  /** A picture in the top end corner of every slide, such as the organisation's logo. */
  logo?: PptxImage | null;
  /** The theme's accent colour, six hex digits. */
  accent?: string;
  fonts?: { latin: string; complex: string };
  /** Language tags for left-to-right and right-to-left runs. */
  languages?: { ltr: string; rtl: string };
}

// ---------------------------------------------------------------------------------------------
// Geometry, in pixels at 96 to the inch; one pixel is 9525 EMU.

export const SLIDE = { width: 1280, height: 720 } as const;
const EMU = 9525;
const MARGIN = 48;
const TITLE = { top: 32, height: 72 };
const BODY = { top: 120, bottom: 680 };
const GAP = 32;
const BLOCK_GAP = 14;
const LINE = 1.25;
const SIZES = { title: 26, body: 16, table: 12 } as const;
const CELL_PAD = { x: 8, y: 5 };

const px = (pt: number) => (pt * 96) / 72;
const emu = (pixels: number) => Math.round(pixels * EMU);

/** The width of each column of a slide with `count` columns. */
export function columnWidth(count: number): number {
  return count > 1 ? (SLIDE.width - 2 * MARGIN - GAP) / 2 : SLIDE.width - 2 * MARGIN;
}

/** About how many lines a paragraph takes in a width, at its size; it errs on the wide side. */
function linesOf(p: PptxParagraph, width: number, size: number): number {
  const text = p.runs.map((r) => r.text).join('');
  const charWidth = px(size) * 0.53;
  const room = Math.max(1, Math.floor((width - (p.bullet ? 24 : 0)) / charWidth));
  return text.split('\n').reduce((n, part) => n + Math.max(1, Math.ceil(part.length / room)), 0);
}

const paragraphHeight = (p: PptxParagraph, width: number, size: number) => linesOf(p, width, p.size ?? size) * px(p.size ?? size) * LINE + 6;

function cellHeight(p: PptxParagraph, width: number): number {
  return linesOf(p, width - 2 * CELL_PAD.x, p.size ?? SIZES.table) * px(p.size ?? SIZES.table) * LINE + 2 * CELL_PAD.y;
}

function rowHeight(row: PptxParagraph[], width: number): number {
  const col = width / Math.max(1, row.length);
  return Math.max(...row.map((c) => cellHeight(c, col)), 24);
}

function fitImage(img: PptxImage, width: number, height: number): { width: number; height: number } {
  const scale = Math.min(1, width / img.width, height / img.height);
  return { width: img.width * scale, height: img.height * scale };
}

function blockHeight(b: PptxBlock, width: number): number {
  if (b.type === 'text') return b.paragraphs.reduce((h, p) => h + paragraphHeight(p, width, SIZES.body), 0);
  if (b.type === 'table') return [b.header, ...b.rows].reduce((h, r) => h + rowHeight(r, width), 0);
  return fitImage(b, width, BODY.bottom - BODY.top).height;
}

/**
 * Splits a column's blocks into pages that each fit the slide's body: a block that does not fit moves
 * to the next page, a table splits between rows (its header repeated) and a text between paragraphs.
 */
export function paginate(blocks: readonly PptxBlock[], width: number): PptxBlock[][] {
  const room = BODY.bottom - BODY.top;
  const pages: PptxBlock[][] = [[]];
  let used = 0;
  const page = () => pages[pages.length - 1]!;
  const next = () => {
    if (page().length > 0) pages.push([]);
    used = 0;
  };
  const queue = [...blocks];
  while (queue.length > 0) {
    const b = queue.shift()!;
    const gap = page().length > 0 ? BLOCK_GAP : 0;
    const h = blockHeight(b, width);
    if (used + gap + h <= room) {
      page().push(b);
      used += gap + h;
      continue;
    }
    const left = room - used - gap;
    if (b.type === 'table') {
      let h2 = rowHeight(b.header, width);
      let fit = 0;
      while (fit < b.rows.length && h2 + rowHeight(b.rows[fit]!, width) <= left) h2 += rowHeight(b.rows[fit++]!, width);
      if (fit > 0) {
        page().push({ ...b, rows: b.rows.slice(0, fit) });
        queue.unshift({ ...b, rows: b.rows.slice(fit) });
        next();
        continue;
      }
      if (page().length === 0) {
        // A single row taller than a slide still goes on a slide of its own.
        page().push({ ...b, rows: b.rows.slice(0, 1) });
        if (b.rows.length > 1) queue.unshift({ ...b, rows: b.rows.slice(1) });
        next();
        continue;
      }
    } else if (b.type === 'text' && b.paragraphs.length > 1) {
      let h2 = 0;
      let fit = 0;
      while (fit < b.paragraphs.length && h2 + paragraphHeight(b.paragraphs[fit]!, width, SIZES.body) <= left) h2 += paragraphHeight(b.paragraphs[fit++]!, width, SIZES.body);
      if (fit > 0) {
        page().push({ ...b, paragraphs: b.paragraphs.slice(0, fit) });
        queue.unshift({ ...b, paragraphs: b.paragraphs.slice(fit) });
        next();
        continue;
      }
    }
    if (page().length === 0) {
      page().push(b);
      next();
    } else {
      next();
      queue.unshift(b);
    }
  }
  return pages.filter((p, i) => p.length > 0 || i === 0);
}

// ---------------------------------------------------------------------------------------------
// Slide XML.

const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const SVG_EXT = '{96DAC541-7B7A-43D3-8B79-37D633B846F1}';
const INK = '1B1B1F';
const MUTED = '5B5B66';
const RULE = 'D4D4DC';
const HEAD_FILL = 'F1F1F4';

interface Ctx {
  fonts: { latin: string; complex: string };
  languages: { ltr: string; rtl: string };
}

/** A run's properties: language, size, weight, colour, fonts and, right to left, its direction. */
export function runProps(r: PptxRun, p: PptxParagraph, ctx: Ctx, size: number): string {
  const bold = r.bold ?? p.bold ?? false;
  const lang = r.rtl ? ctx.languages.rtl : ctx.languages.ltr;
  const alt = r.rtl ? ctx.languages.ltr : ctx.languages.rtl;
  return `<a:rPr lang="${lang}" altLang="${alt}" sz="${Math.round((p.size ?? size) * 100)}" b="${bold ? 1 : 0}" dirty="0"><a:solidFill><a:srgbClr val="${r.color ?? p.color ?? INK}"/></a:solidFill><a:latin typeface="${escapeXml(ctx.fonts.latin)}"/><a:cs typeface="${escapeXml(ctx.fonts.complex)}"/>${r.rtl ? '<a:rtl val="1"/>' : ''}</a:rPr>`;
}

/** A paragraph: aligned to its reading start, a bullet when it is a list item, then its runs. */
export function paragraphXml(p: PptxParagraph, ctx: Ctx, size: number, spaceAfter = 6): string {
  const bullet = p.bullet ? `<a:buFont typeface="Arial"/><a:buChar char="•"/>` : '<a:buNone/>';
  const indent = p.bullet ? ' marL="228600" indent="-228600"' : ' marL="0" indent="0"';
  const runs = p.runs
    .filter((r) => r.text.length > 0)
    .map((r) => `<a:r>${runProps(r, p, ctx, size)}<a:t>${escapeXml(r.text)}</a:t></a:r>`)
    .join('');
  const end = `<a:endParaRPr lang="${p.rtl ? ctx.languages.rtl : ctx.languages.ltr}" sz="${Math.round((p.size ?? size) * 100)}" dirty="0"/>`;
  return `<a:p><a:pPr${indent} algn="${p.rtl ? 'r' : 'l'}" rtl="${p.rtl ? 1 : 0}"><a:spcAft><a:spcPts val="${spaceAfter * 100}"/></a:spcAft>${bullet}</a:pPr>${runs}${end}</a:p>`;
}

const xfrm = (x: number, y: number, w: number, h: number, tag = 'a:xfrm') => `<${tag}><a:off x="${emu(x)}" y="${emu(y)}"/><a:ext cx="${emu(w)}" cy="${emu(h)}"/></${tag}>`;

export function textBoxXml(id: number, name: string, paragraphs: string, box: { x: number; y: number; width: number; height: number }, placeholder: string | null = null): string {
  return (
    `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${escapeXml(name)}"/><p:cNvSpPr${placeholder ? '><a:spLocks noGrp="1"/></p:cNvSpPr>' : ' txBox="1"/>'}<p:nvPr>${placeholder ? `<p:ph type="${placeholder}"/>` : ''}</p:nvPr></p:nvSpPr>` +
    `<p:spPr>${xfrm(box.x, box.y, box.width, box.height)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>` +
    `<p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="t"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paragraphs}</p:txBody></p:sp>`
  );
}

const border = (side: string) => `<a:${side} w="6350"><a:solidFill><a:srgbClr val="${RULE}"/></a:solidFill></a:${side}>`;

export function tableXml(id: number, name: string, t: { header: PptxParagraph[]; rows: PptxParagraph[][]; rtl: boolean }, box: { x: number; y: number; width: number }, ctx: Ctx): { xml: string; height: number } {
  const cols = Math.max(1, t.header.length, ...t.rows.map((r) => r.length));
  const colW = box.width / cols;
  const cell = (p: PptxParagraph | undefined, header: boolean) =>
    `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/>${paragraphXml({ ...(p ?? { runs: [], rtl: t.rtl }), bold: header || p?.bold }, ctx, SIZES.table, 0)}</a:txBody>` +
    `<a:tcPr marL="${emu(CELL_PAD.x)}" marR="${emu(CELL_PAD.x)}" marT="${emu(CELL_PAD.y)}" marB="${emu(CELL_PAD.y)}">${border('lnL')}${border('lnR')}${border('lnT')}${border('lnB')}${header ? `<a:solidFill><a:srgbClr val="${HEAD_FILL}"/></a:solidFill>` : '<a:noFill/>'}</a:tcPr></a:tc>`;
  let height = 0;
  const rowXml = (r: PptxParagraph[], header: boolean) => {
    const h = rowHeight(r, box.width);
    height += h;
    return `<a:tr h="${emu(h)}">${Array.from({ length: cols }, (_, i) => cell(r[i], header)).join('')}</a:tr>`;
  };
  const rows = [...(t.header.length > 0 ? [rowXml(t.header, true)] : []), ...t.rows.map((r) => rowXml(r, false))].join('');
  const xml =
    `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="${escapeXml(name)}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr>` +
    `${xfrm(box.x, box.y, box.width, height, 'p:xfrm')}<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table">` +
    `<a:tbl><a:tblPr firstRow="${t.header.length > 0 ? 1 : 0}" bandRow="0"${t.rtl ? ' rtl="1"' : ''}/><a:tblGrid>${Array.from({ length: cols }, () => `<a:gridCol w="${emu(colW)}"/>`).join('')}</a:tblGrid>${rows}</a:tbl>` +
    `</a:graphicData></a:graphic></p:graphicFrame>`;
  return { xml, height };
}

/** A picture: its PNG, with its SVG beside it when it has one, and its alternative text. */
export function pictureXml(id: number, name: string, alt: string, rels: { png: string; svg: string | null }, box: { x: number; y: number; width: number; height: number }): string {
  const svg = rels.svg ? `<a:extLst><a:ext uri="${SVG_EXT}"><asvg:svgBlip xmlns:asvg="http://schemas.microsoft.com/office/drawing/2016/SVG/main" r:embed="${rels.svg}"/></a:ext></a:extLst>` : '';
  return (
    `<p:pic><p:nvPicPr><p:cNvPr id="${id}" name="${escapeXml(name)}" descr="${escapeXml(alt)}"/><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
    `<p:blipFill><a:blip r:embed="${rels.png}">${svg}</a:blip><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr>${xfrm(box.x, box.y, box.width, box.height)}<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`
  );
}

export const SP_TREE_START = '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';

interface Media {
  name: string;
  bytes: Uint8Array;
}

/** One slide's XML and the pictures it embeds, numbered from `mediaFrom`. */
function slideXml(slide: { title: PptxParagraph; columns: PptxBlock[][] }, logo: PptxImage | null, ctx: Ctx, mediaFrom: number): { xml: string; rels: string; media: Media[] } {
  const shapes: string[] = [];
  const rels: string[] = ['<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>'];
  const media: Media[] = [];
  let id = 2;
  const embed = (img: PptxImage) => {
    const png = `rId${rels.length + 1}`;
    const pngName = `image${mediaFrom + media.length + 1}.png`;
    rels.push(`<Relationship Id="${png}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${pngName}"/>`);
    media.push({ name: pngName, bytes: img.png });
    let svg: string | null = null;
    if (img.svg !== null) {
      svg = `rId${rels.length + 1}`;
      const svgName = `image${mediaFrom + media.length + 1}.svg`;
      rels.push(`<Relationship Id="${svg}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/${svgName}"/>`);
      media.push({ name: svgName, bytes: strToU8(img.svg) });
    }
    return { png, svg };
  };
  const logoRoom = logo ? fitImage(logo, 200, 56) : null;
  const titleRtl = slide.title.rtl;
  // The logo sits in the top corner on the title's end side, the title in the rest of the row.
  const titleWidth = SLIDE.width - 2 * MARGIN - (logoRoom ? logoRoom.width + GAP : 0);
  const titleX = logoRoom && titleRtl ? MARGIN + logoRoom.width + GAP : MARGIN;
  shapes.push(textBoxXml(id++, 'Title', paragraphXml({ ...slide.title, size: slide.title.size ?? SIZES.title, bold: true }, ctx, SIZES.title, 0), { x: titleX, y: TITLE.top, width: titleWidth, height: TITLE.height }, 'title'));
  if (logo && logoRoom) {
    const x = titleRtl ? MARGIN : SLIDE.width - MARGIN - logoRoom.width;
    shapes.push(pictureXml(id++, 'Logo', logo.alt, embed(logo), { x, y: TITLE.top + (TITLE.height - logoRoom.height) / 2, width: logoRoom.width, height: logoRoom.height }));
  }
  const width = columnWidth(slide.columns.length);
  slide.columns.forEach((blocks, ci) => {
    const x = MARGIN + ci * (width + GAP);
    let y = BODY.top;
    for (const b of blocks) {
      if (b.type === 'text') {
        const h = blockHeight(b, width);
        shapes.push(textBoxXml(id++, `Text ${id}`, b.paragraphs.map((p) => paragraphXml(p, ctx, SIZES.body)).join(''), { x, y, width, height: h }));
        y += h + BLOCK_GAP;
      } else if (b.type === 'table') {
        const t = tableXml(id++, `Table ${id}`, b, { x, y, width }, ctx);
        shapes.push(t.xml);
        y += t.height + BLOCK_GAP;
      } else {
        const fit = fitImage(b, width, BODY.bottom - y);
        // A picture narrower than its column sits at the column's reading start.
        const left = b.rtl ? x + width - fit.width : x;
        shapes.push(pictureXml(id++, `Picture ${id}`, b.alt, embed(b), { x: left, y, width: fit.width, height: fit.height }));
        y += fit.height + BLOCK_GAP;
      }
    }
  });
  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:sld ${NS}><p:cSld><p:spTree>${SP_TREE_START}${shapes.join('')}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${rels.join('')}</Relationships>`;
  return { xml, rels: relsXml, media };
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
    `<a:accent1><a:srgbClr val="${accent}"/></a:accent1><a:accent2><a:srgbClr val="636366"/></a:accent2><a:accent3><a:srgbClr val="0066CC"/></a:accent3><a:accent4><a:srgbClr val="D92D3A"/></a:accent4><a:accent5><a:srgbClr val="9A6700"/></a:accent5><a:accent6><a:srgbClr val="E8E8ED"/></a:accent6>` +
    `<a:hlink><a:srgbClr val="0066CC"/></a:hlink><a:folHlink><a:srgbClr val="0066CC"/></a:folHlink></a:clrScheme>` +
    `<a:fontScheme name="Almodeer"><a:majorFont>${font(fonts.latin)}</a:majorFont><a:minorFont>${font(fonts.latin)}</a:minorFont></a:fontScheme>` +
    `<a:fmtScheme name="Almodeer"><a:fillStyleLst>${solid('phClr')}${solid('phClr')}${solid('phClr')}</a:fillStyleLst>` +
    `<a:lnStyleLst>${line(6350)}${line(12700)}${line(19050)}</a:lnStyleLst>` +
    `<a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst>` +
    `<a:bgFillStyleLst>${solid('phClr')}${solid('phClr')}${solid('phClr')}</a:bgFillStyleLst></a:fmtScheme>` +
    `</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`
  );
}

const TITLE_PH = `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:spPr>${xfrm(MARGIN, TITLE.top, SLIDE.width - 2 * MARGIN, TITLE.height)}</p:spPr><p:txBody><a:bodyPr anchor="t"/><a:lstStyle/><a:p><a:endParaRPr lang="en-GB"/></a:p></p:txBody></p:sp>`;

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

/** Writes the deck. Each slide's content is split over as many slides as it needs. */
export function writePptx(deck: PptxDeck): Uint8Array {
  const ctx: Ctx = { fonts: deck.fonts ?? { latin: 'Calibri', complex: 'Arial' }, languages: deck.languages ?? { ltr: 'en-GB', rtl: 'ar-SA' } };
  // Each slide becomes as many slides as its tallest column needs; a continuation carries the title given for it.
  const slides: { title: PptxParagraph; columns: PptxBlock[][] }[] = [];
  for (const s of deck.slides) {
    const width = columnWidth(s.columns.length);
    const pages = s.columns.map((col) => paginate(col, width));
    const count = Math.max(1, ...pages.map((p) => p.length));
    for (let i = 0; i < count; i++) slides.push({ title: i === 0 ? s.title : deck.continued(s.title), columns: pages.map((p) => p[i] ?? []) });
  }
  const files: Record<string, Uint8Array> = {};
  const overrides: string[] = [];
  const presRels: string[] = [rel('rId1', 'slideMaster', 'slideMasters/slideMaster1.xml'), rel('rId2', 'theme', 'theme/theme1.xml')];
  const ids: string[] = [];
  let mediaCount = 0;
  let svgUsed = false;
  slides.forEach((s, i) => {
    const n = i + 1;
    const built = slideXml(s, deck.logo ?? null, ctx, mediaCount);
    files[`ppt/slides/slide${n}.xml`] = strToU8(built.xml);
    files[`ppt/slides/_rels/slide${n}.xml.rels`] = strToU8(built.rels);
    for (const m of built.media) {
      files[`ppt/media/${m.name}`] = m.bytes;
      if (m.name.endsWith('.svg')) svgUsed = true;
    }
    mediaCount += built.media.length;
    overrides.push(`<Override PartName="/ppt/slides/slide${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`);
    presRels.push(rel(`rId${n + 2}`, 'slide', `slides/slide${n}.xml`));
    ids.push(`<p:sldId id="${255 + n}" r:id="rId${n + 2}"/>`);
  });
  const more = slides.length + 3;
  presRels.push(rel(`rId${more}`, 'presProps', 'presProps.xml'), rel(`rId${more + 1}`, 'viewProps', 'viewProps.xml'), rel(`rId${more + 2}`, 'tableStyles', 'tableStyles.xml'));
  files['ppt/presentation.xml'] = strToU8(
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst>${ids.join('')}</p:sldIdLst><p:sldSz cx="${emu(SLIDE.width)}" cy="${emu(SLIDE.height)}"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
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
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Almodeer</Application><Slides>${slides.length}</Slides></Properties>`,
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
      `${mediaCount > 0 ? '<Default Extension="png" ContentType="image/png"/>' : ''}${svgUsed ? '<Default Extension="svg" ContentType="image/svg+xml"/>' : ''}` +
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
