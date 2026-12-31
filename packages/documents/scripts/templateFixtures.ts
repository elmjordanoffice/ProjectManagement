/**
 * Writes the organisation template fixtures of docs/reports-and-sponsor.md section 18.2 into
 * apps/e2e/fixtures/templates. They are hand-made and fictional: Sarab Systems is the demo's own
 * fictional vendor, its wordmark is drawn here in plain type, and every file says it was made for
 * Almodeer's tests. Run with `pnpm --filter @almodeer/documents template-fixtures`; the files are
 * committed and the tests read them.
 *
 * - sarab-logo.png: the wordmark, 600 by 200 pixels.
 * - sarab-report.docx: a Word template as Word stores one, with the fields of section 18.2, one of
 *   them typed in two formats across runs with a spelling mark between, a header reading
 *   "Sarab Systems: {{report.title}}", a footer, and the vendor's colour in its theme.
 * - sarab-steering.pptx: a title slide and one slide each for the milestones, top risks, decisions
 *   and budget forecast, with {{report.date}} split over two runs.
 * - sarab-report.pdf: the same template printed to PDF, which is refused.
 * - sarab-unknown.docx: a Word template holding {{project.margin}}, which is refused by that name.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { chromium } from 'playwright-core';
import { writePptx, type PptxParagraph, type PptxSlide } from '../src/pptx';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '..', '..', '..', 'apps', 'e2e', 'fixtures', 'templates');
const require = createRequire(import.meta.url);
const font = (file: string) =>
  readFileSync(require.resolve(`@expo-google-fonts/ibm-plex-sans-arabic/${file}`, { paths: [path.join(here, '..', '..', '..', 'apps', 'app')] })).toString('base64');

/** The vendor's colour: a deep teal, 6.3:1 on white, so a PDF may set headings in it. */
const SARAB = '0F6E6E';
const LABEL = 'Fictional template made by hand for Almodeer’s tests. Sarab Systems is a fictional vendor.';

// ---------------------------------------------------------------------------------------------
// The logo.

/** Adds a text chunk to a PNG, before its image data, saying what the picture is. */
function withComment(png: Uint8Array, comment: string): Uint8Array {
  const body = Buffer.concat([Buffer.from('tEXt', 'latin1'), Buffer.from('Comment\0', 'latin1'), Buffer.from(comment, 'latin1')]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(body.length - 4);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  const at = 8 + 25; // The signature, then the IHDR chunk.
  return new Uint8Array(Buffer.concat([Buffer.from(png.subarray(0, at)), length, body, crc, Buffer.from(png.subarray(at))]));
}

const LOGO_HTML = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'Plex';font-weight:600;src:url(data:font/ttf;base64,${font('600SemiBold/IBMPlexSansArabic_600SemiBold.ttf')}) format('truetype');}
@font-face{font-family:'Plex';font-weight:400;src:url(data:font/ttf;base64,${font('400Regular/IBMPlexSansArabic_400Regular.ttf')}) format('truetype');}
html,body{margin:0;width:600px;height:200px;background:#fff;overflow:hidden}
.mark{position:absolute;left:44px;top:58px;width:84px;height:84px}
.name{position:absolute;left:150px;top:46px;font:600 54px/1 'Plex';color:#${SARAB};letter-spacing:0.5px}
.line{position:absolute;left:152px;top:118px;font:400 22px/1 'Plex';color:#3A4A4A;letter-spacing:4px}
</style></head><body>
<svg class="mark" viewBox="0 0 84 84"><rect x="0" y="14" width="84" height="10" rx="5" fill="#${SARAB}"/><rect x="12" y="37" width="60" height="10" rx="5" fill="#${SARAB}"/><rect x="24" y="60" width="36" height="10" rx="5" fill="#${SARAB}"/></svg>
<div class="name">Sarab Systems</div><div class="line">FICTIONAL VENDOR</div>
</body></html>`;

// ---------------------------------------------------------------------------------------------
// Word.

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:w14="http://schemas.microsoft.com/office/word/2010/wordml" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" mc:Ignorable="w14"';
const xml = (body: string) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n${body}`;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** A run as Word writes it, with revision marks. */
const run = (text: string, props = '') => `<w:r w:rsidR="00A1B2C3">${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${esc(text)}</w:t></w:r>`;
const para = (runs: string, style?: string, extra = '') => `<w:p w:rsidR="00A1B2C3" w:rsidRDefault="00A1B2C3">${style || extra ? `<w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${extra}</w:pPr>` : ''}${runs}</w:p>`;

function wordTemplate(body: string[], options: { header: string; footer: string; title: string }): Uint8Array {
  const sect = `<w:sectPr w:rsidR="00A1B2C3"><w:headerReference w:type="default" r:id="rId4"/><w:footerReference w:type="default" r:id="rId5"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1440" w:right="1304" w:bottom="1440" w:left="1304" w:header="708" w:footer="708" w:gutter="0"/><w:cols w:space="708"/><w:docGrid w:linePitch="360"/></w:sectPr>`;
  const files: Record<string, Uint8Array> = {
    '[Content_Types].xml': strToU8(
      xml(
        `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
          `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
          `<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>` +
          `<Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/>` +
          `<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>` +
          `<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>` +
          `<Override PartName="/word/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/>` +
          `<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>` +
          `<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`,
      ),
    ),
    '_rels/.rels': strToU8(
      xml(
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`,
      ),
    ),
    'word/_rels/document.xml.rels': strToU8(
      xml(
        `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rId5" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>`,
      ),
    ),
    'word/document.xml': strToU8(xml(`<w:document ${W}><w:body>${body.join('')}${sect}</w:body></w:document>`)),
    'word/header1.xml': strToU8(xml(`<w:hdr ${W}>${options.header}</w:hdr>`)),
    'word/footer1.xml': strToU8(xml(`<w:ftr ${W}>${options.footer}</w:ftr>`)),
    'word/styles.xml': strToU8(
      xml(
        `<w:styles ${W}><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Arial"/><w:sz w:val="22"/><w:szCs w:val="22"/><w:lang w:val="en-GB" w:bidi="ar-SA"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="160" w:line="259" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>` +
          `<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>` +
          `<w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/><w:rPr><w:b/><w:bCs/><w:color w:val="${SARAB}" w:themeColor="accent1"/><w:sz w:val="44"/><w:szCs w:val="44"/></w:rPr></w:style>` +
          `<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:bCs/><w:color w:val="${SARAB}" w:themeColor="accent1"/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>` +
          `<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:basedOn w:val="Normal"/><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr><w:spacing w:after="60"/></w:pPr></w:style>` +
          `<w:style w:type="paragraph" w:styleId="Header"><w:name w:val="header"/><w:basedOn w:val="Normal"/><w:rPr><w:color w:val="3A4A4A"/><w:sz w:val="18"/></w:rPr></w:style></w:styles>`,
      ),
    ),
    'word/numbering.xml': strToU8(
      xml(
        `<w:numbering ${W}><w:abstractNum w:abstractNumId="0"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="•"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="360" w:hanging="360"/></w:pPr><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr></w:lvl></w:abstractNum><w:num w:numId="1"><w:abstractNumId w:val="0"/></w:num></w:numbering>`,
      ),
    ),
    'word/theme/theme1.xml': strToU8(theme()),
    'docProps/core.xml': strToU8(
      xml(
        `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(options.title)}</dc:title><dc:creator>Almodeer test fixtures</dc:creator><dc:description>${esc(LABEL)}</dc:description><dcterms:created xsi:type="dcterms:W3CDTF">2027-03-01T09:00:00Z</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">2027-03-01T09:00:00Z</dcterms:modified></cp:coreProperties>`,
      ),
    ),
    'docProps/app.xml': strToU8(xml(`<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Office Word</Application><Pages>1</Pages></Properties>`)),
  };
  return zipSync(files, { level: 6, mtime: new Date('2027-03-01T09:00:00Z') });
}

function theme(): string {
  const solid = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const line = (w: number) => `<a:ln w="${w}"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln>`;
  return xml(
    `<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Sarab"><a:themeElements><a:clrScheme name="Sarab">` +
      `<a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="1F2A2A"/></a:dk2><a:lt2><a:srgbClr val="EEF4F4"/></a:lt2>` +
      `<a:accent1><a:srgbClr val="${SARAB}"/></a:accent1><a:accent2><a:srgbClr val="C9A227"/></a:accent2><a:accent3><a:srgbClr val="5B7F95"/></a:accent3><a:accent4><a:srgbClr val="8C6D62"/></a:accent4><a:accent5><a:srgbClr val="6B8E23"/></a:accent5><a:accent6><a:srgbClr val="7A7A7A"/></a:accent6>` +
      `<a:hlink><a:srgbClr val="0F6E6E"/></a:hlink><a:folHlink><a:srgbClr val="5B7F95"/></a:folHlink></a:clrScheme>` +
      `<a:fontScheme name="Sarab"><a:majorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface="Arial"/></a:majorFont><a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface="Arial"/></a:minorFont></a:fontScheme>` +
      `<a:fmtScheme name="Sarab"><a:fillStyleLst>${solid}${solid}${solid}</a:fillStyleLst><a:lnStyleLst>${line(6350)}${line(12700)}${line(19050)}</a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst>${solid}${solid}${solid}</a:bgFillStyleLst></a:fmtScheme>` +
      `</a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`,
  );
}

const REPORT_BODY = [
  para(run('{{org.logo}}')),
  para(run('{{report.title}}'), 'Title'),
  para(run('Project: ') + run('{{project.name}}')),
  // Typed in two formats: the field's first half plain, its second half bold, with a spelling mark between, as Word stores it.
  para(run('Period: ') + run('{{report.') + '<w:proofErr w:type="spellStart"/>' + run('period}}', '<w:b/><w:bCs/>') + '<w:proofErr w:type="spellEnd"/>'),
  para(run('Where the project stands'), 'Heading1'),
  para(run('{{status.sentence}}')),
  para(run('Summary'), 'Heading1'),
  para(run('{{summary}}')),
  para(run('Next milestones'), 'Heading1'),
  para(run('{{milestones.next}}'), 'ListBullet'),
  para(run('Top risks'), 'Heading1'),
  para(run('{{risks.top}}')),
  para(run('Finish forecast'), 'Heading1'),
  para(run('{{chart.forecast}}')),
];

const HEADER = para(run('Sarab Systems: ') + run('{{report.title}}'), 'Header');
const FOOTER = para(run(LABEL), 'Header');

// ---------------------------------------------------------------------------------------------
// PowerPoint.

const text = (words: string, extra: Partial<PptxParagraph> = {}): PptxParagraph => ({ runs: [{ text: words, rtl: false }], rtl: false, ...extra });
/** A slide with its title, and text boxes under each other, each a line high but the last, which goes as far down as the slide. */
const slide = (title: string, ...boxes: PptxParagraph[]): PptxSlide => ({
  title: { paragraph: text(title), box: { x: 48, y: 32, width: 1184, height: 72 } },
  shapes: boxes.map((p, i) => ({ kind: 'text', box: { x: 48, y: 124 + 56 * i, width: 1184, height: i === boxes.length - 1 ? 548 - 56 * i : 40 }, paragraphs: [p] })),
});

function steeringDeck(): Uint8Array {
  const deck = writePptx({
    title: 'Sarab Systems steering committee template',
    creator: 'Almodeer test fixtures',
    accent: SARAB,
    slides: [
      slide('{{project.name}}', text('Steering committee, {{report.date}}', { size: 20 }), text(LABEL, { size: 10, color: '3A4A4A' })),
      slide('Milestones', text('{{chart.milestones}}')),
      slide('Top risks', text('{{risks.top}}')),
      slide('Decisions for the committee', text('{{decisions}}')),
      slide('Budget forecast', text('{{budget.forecast}}')),
    ],
  });
  // As PowerPoint stores a field typed in two formats: {{report.date}} split over two runs, its second half bold.
  const files = unzipSync(deck);
  const first = strFromU8(files['ppt/slides/slide1.xml']!);
  const split = first.replace(/<a:r>(<a:rPr [^>]*?) b="0"([^>]*>.*?<\/a:rPr>)<a:t>Steering committee, \{\{report\.date\}\}<\/a:t><\/a:r>/, (_, open: string, rest: string) => `<a:r>${open} b="0"${rest}<a:t>Steering committee, {{report.</a:t></a:r><a:r>${open} b="1"${rest}<a:t>date}}</a:t></a:r>`);
  if (split === first) throw new Error('The date field was not split');
  files['ppt/slides/slide1.xml'] = strToU8(split);
  return zipSync(files, { level: 6, mtime: new Date('2027-03-01T09:00:00Z') });
}

// ---------------------------------------------------------------------------------------------

async function main() {
  mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 600, height: 200 } });
    await page.setContent(LOGO_HTML);
    await page.evaluate(() => document.fonts.ready);
    const logo = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: 600, height: 200 } });
    writeFileSync(path.join(out, 'sarab-logo.png'), withComment(new Uint8Array(logo), 'Sarab Systems wordmark: a fictional vendor, drawn by hand for Almodeer tests'));

    writeFileSync(path.join(out, 'sarab-report.docx'), wordTemplate(REPORT_BODY, { header: HEADER, footer: FOOTER, title: 'Sarab Systems report template' }));
    writeFileSync(
      path.join(out, 'sarab-unknown.docx'),
      wordTemplate([para(run('{{report.title}}'), 'Title'), para(run('Project: ') + run('{{project.name}}')), para(run('Margin: ') + run('{{project.margin}}'))], { header: HEADER, footer: FOOTER, title: 'Sarab Systems template with an unknown field' }),
    );
    writeFileSync(path.join(out, 'sarab-steering.pptx'), steeringDeck());

    // The report template as someone would print it to PDF: refused, since a PDF cannot be filled.
    const pdfPage = await browser.newPage();
    await pdfPage.setContent(
      `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:'Plex';src:url(data:font/ttf;base64,${font('400Regular/IBMPlexSansArabic_400Regular.ttf')}) format('truetype');}body{font:11pt 'Plex';margin:0}h1{color:#${SARAB}}</style></head><body>` +
        `<h1>{{report.title}}</h1><p>Project: {{project.name}}</p><p>Period: {{report.period}}</p><h2>Summary</h2><p>{{summary}}</p><p style="font-size:8pt;color:#3A4A4A">${esc(LABEL)}</p></body></html>`,
    );
    const pdf = await pdfPage.pdf({ format: 'A4', margin: { top: '20mm', bottom: '20mm', left: '20mm', right: '20mm' } });
    writeFileSync(path.join(out, 'sarab-report.pdf'), pdf);
  } finally {
    await browser.close();
  }
}

await main();
