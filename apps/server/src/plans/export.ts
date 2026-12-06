/**
 * Plans as Word and PDF files (docs/plan-set.md section 8). A version is first laid out as plain
 * blocks with headings in the chosen language, then written as a .docx with the `docx` library or
 * printed to PDF by headless Chromium, which shapes Arabic correctly, with IBM Plex Sans Arabic
 * embedded. Each paragraph and cell takes its direction from its own text, so an English fact in an
 * Arabic plan, or the reverse, reads correctly.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { chromium, type Browser } from 'playwright-core';
import { isIsoDate, sectionsOf, type ColumnType, type PlanContent, type PlanKind, type PlanRef } from '@almodeer/domain';
import { formatDate, interpolate, messages, type Locale } from '@almodeer/i18n';
import { LINK_LIFETIME_MS } from '../files';

export const EXPORT_FORMATS = ['docx', 'pdf'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const MEDIA_TYPES: Record<ExportFormat, string> = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pdf: 'application/pdf',
};

// ---------------------------------------------------------------------------------------------
// Download links: signed for one person, one version, one format and language, for five minutes.

export interface ExportGrant {
  versionId: string;
  format: ExportFormat;
  language: Locale;
  userId: string;
  orgId: string;
}

function signature(secret: string, g: ExportGrant, expires: number): Buffer {
  return createHmac('sha256', secret).update(`plan:${g.versionId}:${g.format}:${g.language}:${g.userId}:${g.orgId}:${expires}`).digest();
}

export function signExportLink(secret: string, grant: ExportGrant, now = Date.now()): string {
  const expires = now + LINK_LIFETIME_MS;
  const params = new URLSearchParams({ f: grant.format, l: grant.language, u: grant.userId, o: grant.orgId, e: String(expires), s: signature(secret, grant, expires).toString('base64url') });
  return `/api/plans/${grant.versionId}/export?${params}`;
}

/** The grant a link carries, or null if it was altered or has expired. */
export function verifyExportLink(secret: string, versionId: string, query: Record<string, string | undefined>, now = Date.now()): ExportGrant | null {
  const { f, l, u, o, e, s } = query;
  if (!f || !l || !u || !o || !e || !s || !/^\d{1,15}$/.test(e)) return null;
  if (!(EXPORT_FORMATS as readonly string[]).includes(f) || (l !== 'en' && l !== 'ar')) return null;
  const expires = Number(e);
  if (expires < now || expires > now + LINK_LIFETIME_MS) return null;
  const grant: ExportGrant = { versionId, format: f as ExportFormat, language: l, userId: u, orgId: o };
  const expected = signature(secret, grant, expires);
  const given = Buffer.from(s, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  return grant;
}

// ---------------------------------------------------------------------------------------------
// Layout: the plan as headings, paragraphs, lists and tables, in the chosen language.

export type ExportBlock =
  | { type: 'paragraph'; text: string; sources: string | null }
  | { type: 'list'; items: { text: string; sources: string | null }[] }
  | { type: 'table'; header: string[]; rows: string[][] }
  | { type: 'note'; text: string };

export interface ExportDoc {
  language: Locale;
  title: string;
  meta: string[];
  sections: { heading: string; blocks: ExportBlock[] }[];
  footer: string;
  /** Printed across the page, for a table too wide to read upright (a matrix with many people). */
  landscape: boolean;
}

/** Tables with more columns than this are printed in a smaller type, across the page. */
const WIDE_TABLE = 8;

export interface ExportSource {
  kind: PlanKind;
  content: PlanContent;
  number: number;
  status: 'draft' | 'approved' | 'superseded';
  approvedBy: string | null;
  approvedAt: Date | null;
  project: { name: string; code: string; client: string | null };
  /** The date the export is made, as YYYY-MM-DD. */
  today: string;
}

const STRONG_RTL = /[֐-ࣿיִ-﷿ﹰ-﻿]/;
const STRONG_LTR = /[A-Za-zÀ-ɏ]/;

/** The direction of a piece of text: that of its first letter, or the document's when it has none. */
export function textDirection(text: string, fallback: 'ltr' | 'rtl'): 'ltr' | 'rtl' {
  for (const ch of text) {
    if (STRONG_RTL.test(ch)) return 'rtl';
    if (STRONG_LTR.test(ch)) return 'ltr';
  }
  return fallback;
}

const sourcesOf = (refs: readonly PlanRef[]) => (refs.length > 0 ? refs.map((r) => r.label).join('; ') : null);

export function layoutPlan(src: ExportSource, language: Locale): ExportDoc {
  const m = messages(language);
  const words = m.planSections[src.kind] as Record<string, { title: string; columns?: Record<string, string> }>;
  const cell = (type: ColumnType, value: string) => {
    if (value === '') return '';
    if (type === 'level') return m.plans.levels[value as keyof typeof m.plans.levels] ?? value;
    if ((type === 'when' || type === 'date') && isIsoDate(value)) return formatDate(language, value);
    return value;
  };
  const sections = sectionsOf(src.kind).map((def) => {
    const value = src.content.sections[def.key]!;
    const heading = words[def.key]!.title;
    const empty = { type: 'note' as const, text: m.plans.emptySection };
    let blocks: ExportBlock[];
    switch (value.block) {
      case 'text': {
        const paragraphs = value.text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
        blocks = paragraphs.length === 0 ? [empty] : paragraphs.map((text, i) => ({ type: 'paragraph', text, sources: i === paragraphs.length - 1 ? sourcesOf(value.refs) : null }));
        break;
      }
      case 'list':
        blocks = value.items.length === 0 ? [empty] : [{ type: 'list', items: value.items.map((item) => ({ text: item.text, sources: sourcesOf(item.refs) })) }];
        break;
      case 'table': {
        if (value.rows.length === 0 || def.block !== 'table') {
          blocks = [empty];
          break;
        }
        const withSources = value.rows.some((r) => r.refs.length > 0);
        const header = def.columns.map((c) => words[def.key]!.columns?.[c.key] ?? c.key);
        blocks = [
          {
            type: 'table',
            header: withSources ? [...header, m.exports.source] : header,
            rows: value.rows.map((r) => {
              const cells = def.columns.map((c) => cell(c.type, r.cells[c.key] ?? ''));
              return withSources ? [...cells, sourcesOf(r.refs) ?? ''] : cells;
            }),
          },
        ];
        break;
      }
      case 'matrix': {
        if (value.rows.length === 0) {
          blocks = [empty];
          break;
        }
        blocks = [
          {
            type: 'table',
            header: [m.exports.activity, ...value.columns.map((c) => c.name)],
            rows: value.rows.map((r) => [r.activity, ...value.columns.map((c) => (r.cells[c.id] ? m.plans.raci[r.cells[c.id]!].short : ''))]),
          },
          { type: 'note', text: m.exports.legend },
        ];
        break;
      }
    }
    return { heading, blocks };
  });
  const status =
    src.status === 'approved' && src.approvedAt
      ? interpolate(m.exports.approvedBy, { name: src.approvedBy ?? '', date: formatDate(language, src.approvedAt) })
      : src.status === 'superseded'
        ? m.exports.superseded
        : m.exports.draftNotice;
  return {
    language,
    title: m.planKinds[src.kind],
    meta: [
      `${m.exports.project}: ${src.project.name} (${src.project.code})`,
      ...(src.project.client ? [`${m.exports.client}: ${src.project.client}`] : []),
      `${interpolate(m.plans.version, { number: src.number })} · ${status}`,
      interpolate(m.exports.exportedOn, { date: formatDate(language, src.today) }),
    ],
    sections,
    footer: m.exports.preparedWith,
    landscape: sections.some((s) => s.blocks.some((b) => b.type === 'table' && b.header.length > WIDE_TABLE)),
  };
}

// ---------------------------------------------------------------------------------------------
// Word.

const INK = '1B1B1F';
const MUTED = '5B5B66';
const RULE = 'D4D4DC';
const HEAD_FILL = 'F1F1F4';

function run(text: string, rtl: boolean, opts: { bold?: boolean; color?: string; size?: number } = {}) {
  const size = opts.size ?? 21;
  return new TextRun({
    text,
    rightToLeft: rtl,
    bold: opts.bold,
    boldComplexScript: opts.bold,
    color: opts.color ?? INK,
    size,
    sizeComplexScript: size + 2,
    font: { ascii: 'Calibri', hAnsi: 'Calibri', cs: 'Arial' },
    language: { value: 'en-GB', bidirectional: 'ar-SA' },
  });
}

function para(text: string, base: 'ltr' | 'rtl', opts: { bold?: boolean; color?: string; size?: number; heading?: (typeof HeadingLevel)[keyof typeof HeadingLevel]; bullet?: boolean; before?: number; after?: number } = {}) {
  const rtl = textDirection(text, base) === 'rtl';
  return new Paragraph({
    bidirectional: rtl,
    heading: opts.heading,
    bullet: opts.bullet ? { level: 0 } : undefined,
    spacing: { before: opts.before ?? 0, after: opts.after ?? 120 },
    children: [run(text, rtl, opts)],
  });
}

function sourcesPara(sources: string, base: 'ltr' | 'rtl', label: string) {
  return para(`${label}: ${sources}`, base, { color: MUTED, size: 17 });
}

function docxTable(block: Extract<ExportBlock, { type: 'table' }>, base: 'ltr' | 'rtl') {
  const border = { style: BorderStyle.SINGLE, size: 4, color: RULE };
  const borders = { top: border, bottom: border, left: border, right: border };
  const cellOf = (text: string, header: boolean) =>
    new TableCell({
      borders,
      shading: header ? { type: ShadingType.CLEAR, fill: HEAD_FILL, color: 'auto' } : undefined,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [para(text, base, { bold: header, size: 19, after: 0 })],
    });
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    visuallyRightToLeft: base === 'rtl',
    rows: [
      new TableRow({ tableHeader: true, children: block.header.map((h) => cellOf(h, true)) }),
      ...block.rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c) => cellOf(c, false)) })),
    ],
  });
}

export async function renderDocx(doc: ExportDoc): Promise<Buffer> {
  const base = doc.language === 'ar' ? 'rtl' : 'ltr';
  const sourceLabel = messages(doc.language).exports.source;
  const children: (Paragraph | Table)[] = [
    para(doc.title, base, { heading: HeadingLevel.TITLE, bold: true, size: 40, after: 160 }),
    ...doc.meta.map((line) => para(line, base, { color: MUTED, size: 19, after: 40 })),
  ];
  for (const section of doc.sections) {
    children.push(para(section.heading, base, { heading: HeadingLevel.HEADING_1, bold: true, size: 28, before: 280, after: 100 }));
    for (const block of section.blocks) {
      switch (block.type) {
        case 'paragraph':
          children.push(para(block.text, base));
          if (block.sources) children.push(sourcesPara(block.sources, base, sourceLabel));
          break;
        case 'list':
          for (const item of block.items) {
            children.push(para(item.text, base, { bullet: true, after: item.sources ? 20 : 80 }));
            if (item.sources) children.push(sourcesPara(item.sources, base, sourceLabel));
          }
          break;
        case 'table':
          children.push(docxTable(block, base), new Paragraph({ spacing: { after: 80 } }));
          break;
        case 'note':
          children.push(para(block.text, base, { color: MUTED, size: 19 }));
          break;
      }
    }
  }
  const document = new Document({
    creator: 'Almodeer',
    title: doc.title,
    styles: { default: { document: { run: { font: { ascii: 'Calibri', hAnsi: 'Calibri', cs: 'Arial' } } } } },
    sections: [
      {
        properties: {
          page: {
            size: { orientation: doc.landscape ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT },
            margin: { top: 1134, bottom: 1134, left: 1077, right: 1077 },
          },
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                bidirectional: base === 'rtl',
                alignment: AlignmentType.CENTER,
                children: [run(`${doc.footer} · `, base === 'rtl', { color: MUTED, size: 16 }), new TextRun({ children: [PageNumber.CURRENT], color: MUTED, size: 16 })],
              }),
            ],
          }),
        },
        children,
      },
    ],
  });
  return Packer.toBuffer(document);
}

// ---------------------------------------------------------------------------------------------
// PDF.

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const resolveModule = createRequire(import.meta.url);
let fontFaces: string | null = null;

/** IBM Plex Sans Arabic (SIL Open Font License), embedded so the PDF looks the same on every machine. It carries Latin letters too. */
function fonts(): string {
  if (fontFaces) return fontFaces;
  const face = (weight: number, file: string) => {
    const data = readFileSync(resolveModule.resolve(`@expo-google-fonts/ibm-plex-sans-arabic/${file}`)).toString('base64');
    return `@font-face{font-family:'Plex Arabic';font-weight:${weight};src:url(data:font/ttf;base64,${data}) format('truetype');}`;
  };
  fontFaces = face(400, '400Regular/IBMPlexSansArabic_400Regular.ttf') + face(600, '600SemiBold/IBMPlexSansArabic_600SemiBold.ttf');
  return fontFaces;
}

export function renderHtml(doc: ExportDoc): string {
  const base = doc.language === 'ar' ? 'rtl' : 'ltr';
  const sourceLabel = messages(doc.language).exports.source;
  const dir = (text: string) => textDirection(text, base);
  const p = (text: string, cls = '') => `<p dir="${dir(text)}"${cls ? ` class="${cls}"` : ''}>${escapeHtml(text)}</p>`;
  const sources = (s: string | null) => (s ? `<p class="src" dir="${dir(s)}">${escapeHtml(sourceLabel)}: <span dir="${dir(s)}">${escapeHtml(s)}</span></p>` : '');
  const body = doc.sections
    .map((section) => {
      const blocks = section.blocks
        .map((b) => {
          switch (b.type) {
            case 'paragraph':
              return p(b.text) + sources(b.sources);
            case 'list':
              return `<ul>${b.items.map((i) => `<li dir="${dir(i.text)}">${escapeHtml(i.text)}${sources(i.sources)}</li>`).join('')}</ul>`;
            case 'table':
              return `<table${b.header.length > WIDE_TABLE ? ' class="wide"' : ''}><thead><tr>${b.header.map((h) => `<th dir="${dir(h)}">${escapeHtml(h)}</th>`).join('')}</tr></thead><tbody>${b.rows
                .map((r) => `<tr>${r.map((c) => `<td dir="${dir(c)}">${escapeHtml(c)}</td>`).join('')}</tr>`)
                .join('')}</tbody></table>`;
            case 'note':
              return p(b.text, 'note');
          }
        })
        .join('');
      return `<section><h2 dir="${dir(section.heading)}">${escapeHtml(section.heading)}</h2>${blocks}</section>`;
    })
    .join('');
  return `<!doctype html><html lang="${doc.language}" dir="${base}"><head><meta charset="utf-8"><title>${escapeHtml(doc.title)}</title><style>
${fonts()}
@page{size:A4${doc.landscape ? ' landscape' : ''};margin:18mm 17mm 20mm}
*{box-sizing:border-box}
body{margin:0;font-family:'Plex Arabic',sans-serif;font-size:10.5pt;line-height:1.6;color:#${INK}}
h1{font-size:22pt;font-weight:600;margin:0 0 6pt}
h2{font-size:13.5pt;font-weight:600;margin:16pt 0 6pt;padding-bottom:3pt;border-bottom:1px solid #${RULE};break-after:avoid}
p{margin:0 0 6pt;text-align:start}
.meta{color:#${MUTED};font-size:9.5pt;margin:0 0 2pt}
.note{color:#${MUTED}}
.src{color:#${MUTED};font-size:8.5pt;margin:2pt 0 4pt}
ul{margin:0 0 6pt;padding-inline-start:16pt}
li{margin:0 0 4pt;text-align:start}
table{width:100%;border-collapse:collapse;margin:4pt 0 8pt;font-size:9.5pt}
th,td{border:1px solid #${RULE};padding:4pt 6pt;vertical-align:top;text-align:start}
th{background:#${HEAD_FILL};font-weight:600}
tr{break-inside:avoid}
table.wide{font-size:8.5pt}
table.wide th,table.wide td{padding:3pt 4pt;overflow-wrap:anywhere}
footer{margin-top:18pt;color:#${MUTED};font-size:8.5pt}
</style></head><body><h1 dir="${dir(doc.title)}">${escapeHtml(doc.title)}</h1>${doc.meta.map((line) => p(line, 'meta')).join('')}${body}<footer dir="${base}">${escapeHtml(doc.footer)}</footer></body></html>`;
}

/**
 * Prints HTML to PDF in headless Chromium. One browser is started on first use and kept; each
 * export gets its own page, with scripts off and every network request refused, so the page can
 * only show what it was given. A browser that crashes or is killed is forgotten, and the next
 * export starts another, so one lost browser does not stop every export until the server restarts.
 */
export class PdfRenderer {
  private browser: Promise<Browser> | null = null;

  constructor(private readonly executablePath?: string) {}

  private launch(): Promise<Browser> {
    if (this.browser) return this.browser;
    const launching: Promise<Browser> = chromium.launch({ executablePath: this.executablePath, args: ['--no-sandbox'] }).then(
      (browser) => {
        browser.on('disconnected', () => this.forget(launching));
        return browser;
      },
      (error: unknown) => {
        this.forget(launching);
        throw error;
      },
    );
    this.browser = launching;
    return launching;
  }

  /** Drops a browser that is gone, unless another has already taken its place. */
  private forget(browser: Promise<Browser>) {
    if (this.browser === browser) this.browser = null;
  }

  /** The kept browser, or a new one when the kept one is no longer connected. */
  private async connected(): Promise<Browser> {
    const launching = this.launch();
    const browser = await launching;
    if (browser.isConnected()) return browser;
    this.forget(launching);
    return this.launch();
  }

  async render(html: string): Promise<Buffer> {
    const browser = await this.connected();
    const context = await browser.newContext({ javaScriptEnabled: false, offline: true });
    try {
      const page = await context.newPage();
      await page.route('**/*', (route) => route.abort());
      await page.setContent(html, { waitUntil: 'load' });
      return await page.pdf({
        format: 'A4',
        // The page's own @page rule decides between upright and across (renderHtml).
        preferCSSPageSize: true,
        printBackground: true,
        displayHeaderFooter: true,
        headerTemplate: '<span></span>',
        footerTemplate: '<div style="width:100%;font-size:8px;color:#5b5b66;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span></div>',
        margin: { top: '18mm', bottom: '20mm', left: '17mm', right: '17mm' },
      });
    } finally {
      await context.close();
    }
  }

  async stop(): Promise<void> {
    const browser = this.browser;
    this.browser = null;
    if (browser) await (await browser.catch(() => null))?.close();
  }
}
