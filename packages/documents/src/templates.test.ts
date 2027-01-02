/**
 * Organisation templates read for their fields and filled in place (docs/reports-and-sponsor.md
 * section 12.6), on small Word and PowerPoint files built here the way each program stores them.
 */
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { solidPng } from '../test/png';
import { readDocxLayout, readPptx } from './officeRead';
import { writePptx, type PptxParagraph, type PptxSlide } from './pptx';
import { fillPlainText, fillTemplate, MAX_TEMPLATE_BYTES, readTemplate, type FillValue, type TemplateInfo } from './templates';
import { applyEdits, parseXml, textContent } from './xmlTree';

const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
const run = (text: string, props = '') => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${text}</w:t></w:r>`;
const para = (runs: string, pPr = '') => `<w:p>${pPr ? `<w:pPr>${pPr}</w:pPr>` : ''}${runs}</w:p>`;

function word(body: string, opts: { header?: string; mainType?: string; extra?: Record<string, string> } = {}): Uint8Array {
  const mainType = opts.mainType ?? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml';
  const files: Record<string, string> = {
    '[Content_Types].xml': `<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${mainType}"/><Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/><Override PartName="/word/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/></Types>`,
    '_rels/.rels': `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
    'word/_rels/document.xml.rels': `<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/theme" Target="theme/theme1.xml"/></Relationships>`,
    'word/document.xml': `<?xml version="1.0"?><w:document ${W}><w:body>${body}<w:sectPr><w:headerReference w:type="default" r:id="rId1"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:left="1440" w:right="1440" w:top="1440" w:bottom="1440"/></w:sectPr></w:body></w:document>`,
    'word/header1.xml': `<?xml version="1.0"?><w:hdr ${W}>${opts.header ?? para(run('Sarab Systems: ') + run('{{report.title}}'))}</w:hdr>`,
    'word/theme/theme1.xml': `<?xml version="1.0"?><a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:themeElements><a:clrScheme name="x"><a:accent1><a:srgbClr val="0f6e6e"/></a:accent1></a:clrScheme></a:themeElements></a:theme>`,
    ...opts.extra,
  };
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
}

const BODY = [
  para(run('{{org.logo}}')),
  para(run('{{report.title}}'), '<w:pStyle w:val="Title"/>'),
  // A field typed in two formats, with a spelling mark between its halves.
  para(run('Period: ') + run('{{report.') + '<w:proofErr w:type="spellStart"/>' + run('period}}', '<w:b/>') + '<w:proofErr w:type="spellEnd"/>'),
  para(run('{{ summary }}')),
  para(run('{{risks.top}}'), '<w:pStyle w:val="ListBullet"/>'),
  para(run('{{budget.forecast}}')),
  `<w:tbl><w:tr><w:tc>${para(run('{{budget.spent}}'))}</w:tc></w:tr></w:tbl>`,
  `<w:p><w:r><w:br w:type="page"/></w:r></w:p>`,
  para(run('{{chart.forecast}}')),
].join('');

const isInfo = (r: ReturnType<typeof readTemplate>): r is TemplateInfo => !('refused' in r);

describe('reading a Word template', () => {
  const info = readTemplate(word(BODY));

  it('finds every field, the one split over runs in two formats and the one with spaces included', () => {
    if (!isInfo(info)) throw new Error('refused');
    expect(info.format).toBe('docx');
    expect(info.fields.map((f) => f.name)).toEqual(['org.logo', 'report.title', 'report.period', 'summary', 'risks.top', 'budget.forecast', 'budget.spent', 'chart.forecast', 'report.title']);
    expect(info.fields.find((f) => f.name === 'summary')!.written).toBe('{{ summary }}');
  });

  it('says where each sits and whether it stands alone in its paragraph', () => {
    if (!isInfo(info)) throw new Error('refused');
    const at = (name: string, part = 'page') => info.fields.find((f) => f.name === name && f.place.part === part)!;
    expect(at('report.period')).toMatchObject({ alone: false, place: { part: 'page', number: 1 } });
    expect(at('risks.top').alone).toBe(true);
    expect(at('chart.forecast').place).toEqual({ part: 'page', number: 2 });
    expect(at('report.title', 'header')).toMatchObject({ alone: false, place: { part: 'header', number: 0 } });
  });

  it('reads the theme accent and the plain text of the first header', () => {
    if (!isInfo(info)) throw new Error('refused');
    expect(info.accent).toBe('0F6E6E');
    expect(info.header).toBe('Sarab Systems: {{report.title}}');
    expect(info.footer).toBeNull();
  });
});

describe('refusing what cannot be filled', () => {
  it('refuses a PDF, an encrypted file, macros, an old binary file and a file over 10 MB, by their content', () => {
    expect(readTemplate(new TextEncoder().encode('%PDF-1.7\n'))).toEqual({ refused: 'pdf' });
    const ole = new Uint8Array(4096);
    ole.set([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    expect(readTemplate(ole)).toEqual({ refused: 'unsupported' });
    ole.set([...'EncryptionInfo'].flatMap((c) => [c.charCodeAt(0), 0]), 1024);
    expect(readTemplate(ole)).toEqual({ refused: 'encrypted' });
    expect(readTemplate(word(BODY, { mainType: 'application/vnd.ms-word.document.macroEnabled.main+xml' }))).toEqual({ refused: 'macros' });
    expect(readTemplate(word(BODY, { extra: { 'word/vbaProject.bin': 'x' } }))).toEqual({ refused: 'macros' });
    expect(readTemplate(word(BODY, { mainType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.template.main+xml' }))).toEqual({ refused: 'unsupported' });
    expect(readTemplate(new Uint8Array(MAX_TEMPLATE_BYTES + 1))).toEqual({ refused: 'too_large' });
    expect(readTemplate(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3]))).toEqual({ refused: 'unreadable' });
  });
});

const png = solidPng(6, 2);
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="600" height="120"><title>Forecast</title></svg>';
const text = (t: string, rtl = false): FillValue => ({ kind: 'text', text: t, rtl });
const VALUES: Record<string, FillValue> = {
  'org.logo': { kind: 'image', png, svg: null, width: 180, height: 60, alt: 'Sarab Systems' },
  'report.title': text('تقرير التقدّم للعميل', true),
  'report.period': text('25 February to 10 March 2027'),
  summary: text('اكتمل انطلاق المشروع في 17 يناير 2027.', true),
  'risks.top': { kind: 'list', items: [text('Hosting is not approved.') as { text: string; rtl: boolean }, { text: 'المرفق أ غير موجود.', rtl: true }] },
  'budget.forecast': { kind: 'omit' },
  'budget.spent': { kind: 'omit' },
  'chart.forecast': { kind: 'image', png, svg: SVG, width: 600, height: 120, alt: 'Likely to finish on 8 December 2027 at the pace so far, after the contract date.' },
};
const continued = (t: string) => `${t} (continued)`;

describe('filling a Word template', () => {
  const filled = fillTemplate(word(BODY), VALUES, { continued });
  const files = unzipSync(filled);
  const doc = strFromU8(files['word/document.xml']!);
  const layout = readDocxLayout(filled);

  it('leaves no field in braces, in the body or the header', () => {
    expect(doc).not.toMatch(/\{\{|\}\}/);
    expect(strFromU8(files['word/header1.xml']!)).not.toMatch(/\{\{|\}\}/);
    expect(layout.headers[0]!.map((p) => p.text)).toEqual(['Sarab Systems: تقرير التقدّم للعميل']);
  });

  it('puts a field typed in two formats in the run where it starts, keeping that run plain', () => {
    const period = layout.paragraphs.find((p) => p.text.startsWith('Period'))!;
    expect(period.text).toBe('Period: 25 February to 10 March 2027');
    expect(doc).toContain('<w:t xml:space="preserve">25 February to 10 March 2027</w:t>');
  });

  it('gives an Arabic value its own right-to-left run in a left-to-right line, and a right-to-left paragraph when it stands alone', () => {
    const header = layout.headers[0]![0]!;
    expect(header.rtl).toBe(false);
    expect(header.runs).toEqual([
      { text: 'Sarab Systems: ', rtl: false, lang: null },
      { text: 'تقرير التقدّم للعميل', rtl: true, lang: null },
    ]);
    const summary = layout.paragraphs.find((p) => p.text.startsWith('اكتمل'))!;
    expect(summary.rtl).toBe(true);
    expect(summary.runs.every((r) => r.rtl)).toBe(true);
  });

  it('writes a list as paragraphs in the field paragraph’s own style, each in its own direction', () => {
    expect(doc.match(/<w:pStyle w:val="ListBullet"\/>/g)).toHaveLength(2);
    const items = layout.paragraphs.filter((p) => p.text === 'Hosting is not approved.' || p.text === 'المرفق أ غير موجود.');
    expect(items.map((p) => p.rtl)).toEqual([false, true]);
  });

  it('removes a paragraph whose block the audience leaves out, keeping an empty one where a cell needs it', () => {
    expect(layout.paragraphs.some((p) => p.text.includes('budget'))).toBe(false);
    expect(doc).toMatch(/<w:tc><w:p><\/w:p><\/w:tc>/);
    // Two left out of one cell still leave the one paragraph a cell must hold.
    const two = fillTemplate(word(`<w:tbl><w:tr><w:tc>${para(run('{{budget.spent}}'))}${para(run('{{budget.total}}'))}</w:tc></w:tr></w:tbl>`), { 'report.title': text('x'), 'budget.spent': { kind: 'omit' }, 'budget.total': { kind: 'omit' } }, { continued });
    expect(strFromU8(unzipSync(two)['word/document.xml']!)).toMatch(/<w:tc><w:p><\/w:p><\/w:tc>/);
  });

  it('embeds a chart as its SVG with the PNG fallback and alternative text, and the logo as a picture', () => {
    expect(layout.pictures.map((p) => [p.alt, p.svg])).toEqual([
      ['Sarab Systems', null],
      ['Likely to finish on 8 December 2027 at the pace so far, after the contract date.', SVG],
    ]);
    expect(layout.pictures.every((p) => p.png && p.png.length === png.length)).toBe(true);
    const types = strFromU8(files['[Content_Types].xml']!);
    expect(types).toContain('Extension="png"');
    expect(types).toContain('Extension="svg"');
  });

  it('writes a table in place of a field that stands alone, right to left when the table is', () => {
    const t = fillTemplate(word(para(run('{{risks.top}}'))), { 'report.title': text('x'), 'risks.top': { kind: 'table', header: [text('الخطر', true) as { text: string; rtl: boolean }], rows: [[{ text: 'تأخر الاستضافة', rtl: true }]], rtl: true } }, { continued });
    const xml = strFromU8(unzipSync(t)['word/document.xml']!);
    expect(xml).toContain('<w:tblPr><w:bidiVisual/>');
    expect(readDocxLayout(t).paragraphs.filter((p) => p.rtl).map((p) => p.text)).toEqual(['الخطر', 'تأخر الاستضافة']);
  });

  it('refuses to fill a field it has no value for, or a list that shares its paragraph', () => {
    expect(() => fillTemplate(word(BODY), { ...VALUES, summary: undefined as unknown as FillValue }, { continued })).toThrow('{{ summary }}');
    expect(() => fillTemplate(word(para(run('Risks: {{risks.top}}'))), { 'report.title': text('x'), 'risks.top': { kind: 'list', items: [] } }, { continued })).toThrow('must stand alone');
  });
});

const p = (t: string): PptxParagraph => ({ runs: [{ text: t, rtl: false }], rtl: false });
/** A slide with its title, and a text box under it as far down as the slide goes. */
const slide = (title: string, body: string): PptxSlide => ({ title: { paragraph: p(title), box: { x: 48, y: 32, width: 1184, height: 72 } }, shapes: [{ kind: 'text', box: { x: 48, y: 124, width: 1184, height: 548 }, paragraphs: [p(body)] }] });

function deck(): Uint8Array {
  const bytes = writePptx({
    title: 'Steering',
    slides: [
      slide('{{project.name}}', 'Steering committee, {{report.date}}'),
      slide('Top risks', '{{risks.top}}'),
      slide('Milestones', '{{chart.milestones}}'),
      slide('Budget forecast', '{{budget.forecast}}'),
    ],
  });
  const files = unzipSync(bytes);
  // The date split over two runs, its second half bold, as PowerPoint stores a field typed in two formats.
  const one = strFromU8(files['ppt/slides/slide1.xml']!).replace(/<a:r>(<a:rPr[^>]*?) b="0"([^>]*>.*?<\/a:rPr>)<a:t>Steering committee, \{\{report\.date\}\}<\/a:t><\/a:r>/, (_, a: string, b: string) => `<a:r>${a} b="0"${b}<a:t>Steering committee, {{report.</a:t></a:r><a:r>${a} b="1"${b}<a:t>date}}</a:t></a:r>`);
  files['ppt/slides/slide1.xml'] = strToU8(one);
  return zipSync(files);
}

describe('a PowerPoint template', () => {
  const rows = Array.from({ length: 40 }, (_, i) => [{ text: `Risk ${i + 1}`, rtl: false }, { text: 'Layla Haddad', rtl: false }]);
  const values: Record<string, FillValue> = {
    'project.name': text('بوابة قمر للمرضى', true),
    'report.date': text('10 March 2027'),
    'risks.top': { kind: 'table', header: [{ text: 'Risk', rtl: false }, { text: 'Owner', rtl: false }], rows, rtl: false },
    'chart.milestones': { kind: 'image', png, svg: SVG, width: 600, height: 120, alt: 'Solution design accepted is late.' },
    'budget.forecast': { kind: 'omit' },
  };

  it('finds the split field and knows which stand alone in their text boxes', () => {
    const info = readTemplate(deck());
    if (!isInfo(info)) throw new Error('refused');
    expect(info.fields.map((f) => [f.name, f.place.number, f.alone])).toEqual([
      ['project.name', 1, true],
      ['report.date', 1, false],
      ['risks.top', 2, true],
      ['chart.milestones', 3, true],
      ['budget.forecast', 4, true],
    ]);
  });

  const slides = readPptx(fillTemplate(deck(), values, { continued }));

  it('fills text in place, an Arabic title right to left, and leaves no braces', () => {
    expect(slides[0]!.title).toBe('بوابة قمر للمرضى');
    const title = slides[0]!.paragraphs[0]!;
    expect(title.rtl).toBe(true);
    expect(title.runs[0]).toMatchObject({ rtl: true, lang: 'ar-SA' });
    expect(slides[0]!.paragraphs[1]!.text).toBe('Steering committee, 10 March 2027');
    expect(JSON.stringify(slides)).not.toMatch(/\{\{|\}\}/);
  });

  it('drops the slide whose only field the audience leaves out', () => {
    expect(slides.map((s) => s.title)).not.toContain('Budget forecast');
  });

  it('continues a long table on copies of its slide titled as continued, every row placed once', () => {
    const risks = slides.filter((s) => s.title?.startsWith('Top risks'));
    expect(risks.length).toBeGreaterThan(1);
    expect(risks.slice(1).every((s) => s.title === 'Top risks (continued)')).toBe(true);
    expect(risks.flatMap((s) => s.tables[0]!.rows.slice(1).map((r) => r[0]!.text))).toEqual(rows.map((r) => r[0]!.text));
    expect(slides.at(-1)!.title).toBe('Milestones');
  });

  it('puts a chart in place of its text box as its SVG with the PNG fallback', () => {
    const pic = slides.find((s) => s.title === 'Milestones')!.pictures[0]!;
    expect(pic).toMatchObject({ alt: 'Solution design accepted is late.', svg: SVG });
  });

  it('fills a .potx into a presentation', () => {
    const files = unzipSync(deck());
    files['[Content_Types].xml'] = strToU8(strFromU8(files['[Content_Types].xml']!).replace('presentationml.presentation.main+xml', 'presentationml.template.main+xml'));
    const potx = zipSync(files);
    expect(readTemplate(potx)).toMatchObject({ format: 'potx' });
    const out = fillTemplate(potx, values, { continued });
    expect(strFromU8(unzipSync(out)['[Content_Types].xml']!)).toContain('presentationml.presentation.main+xml');
  });
});

describe('plain text for a PDF header', () => {
  it('fills text fields and drops any other', () => {
    expect(fillPlainText('Sarab Systems: {{report.title}} {{org.logo}}', { 'report.title': text('Monthly report'), 'org.logo': { kind: 'image', png, svg: null, width: 1, height: 1, alt: '' } })).toBe('Sarab Systems: Monthly report');
  });
});

describe('the XML reader', () => {
  it('keeps each element’s place in the source, so an edit leaves the rest as written', () => {
    const source = '<?xml version="1.0"?>\r\n<a:p xmlns:a="x"><a:r b="1"><a:t>A &amp; B</a:t></a:r><!-- note --><a:t><![CDATA[<raw>]]></a:t></a:p>';
    const root = parseXml(source);
    expect(textContent(root)).toBe('A & B<raw>');
    const t = root.children[0]!;
    if (t.kind !== 'element') throw new Error('element expected');
    expect(source.slice(t.start, t.end)).toBe('<a:r b="1"><a:t>A &amp; B</a:t></a:r>');
    expect(applyEdits(source, [{ start: t.start, end: t.end, text: '<a:r/>' }])).toBe('<?xml version="1.0"?>\r\n<a:p xmlns:a="x"><a:r/><!-- note --><a:t><![CDATA[<raw>]]></a:t></a:p>');
    expect(() => parseXml('<a><b></a>')).toThrow();
  });
});

it('a tag without an end is gone through once, by its attributes and by its spaces', () => {
  const spent = process.cpuUsage();
  const tag = (inside: string) => parseXml(`<w:p ${inside} w:a = "1" w:b='2'/>`).attrs;
  expect(tag('x'.repeat(100_000))).toEqual({ 'w:a': '1', 'w:b': '2' });
  expect(tag(' '.repeat(100_000))).toEqual({ 'w:a': '1', 'w:b': '2' });
  const filled = word(`<w:p w:rsidR="1"${' '.repeat(100_000)}/>${para(run('{{report.title}}'))}`);
  expect(strFromU8(unzipSync(fillTemplate(filled, { 'report.title': text('Qamar') }, { continued }))['word/document.xml']!)).toContain('Qamar');
  expect(process.cpuUsage(spent).user / 1_000_000).toBeLessThan(5);
});
