/**
 * PowerPoint files written by our own code and read back from their slides' XML: titles, text and
 * bullets in their own direction and language, tables that run right to left, pictures that keep the
 * exact SVG they were given beside their PNG, and content too tall for a slide continued on a copy.
 */
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { imageInfo } from './images';
import { readPptx } from './officeRead';
import { columnWidth, paginate, writePptx, type PptxBlock, type PptxParagraph } from './pptx';
import { solidPng } from '../test/png';

const p = (text: string, rtl = false, extra: Partial<PptxParagraph> = {}): PptxParagraph => ({ runs: [{ text, rtl }], rtl, ...extra });
const continued = (t: PptxParagraph): PptxParagraph => ({ ...t, runs: [{ text: `${t.runs.map((r) => r.text).join('')} (continued)`, rtl: t.rtl }] });
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="120" viewBox="0 0 640 120"><title>Likely to finish on 8 December 2027</title><rect width="640" height="120" fill="#FFFFFF"/></svg>';

describe('a deck', () => {
  const png = solidPng(4, 2);
  const bytes = writePptx({
    title: 'Client progress report',
    continued,
    slides: [
      { title: p('Client progress report'), columns: [[{ type: 'text', paragraphs: [p('Qamar patient portal'), p('First point', false, { bullet: true })] }]] },
      { title: p('Finish forecast'), columns: [[{ type: 'image', svg: SVG, png, width: 640, height: 120, alt: 'Likely to finish on 8 December 2027 at the pace so far, after the contract date.' }]] },
      {
        title: p('الملخص', true),
        columns: [
          [{ type: 'text', paragraphs: [p('Summary')] }],
          [
            { type: 'text', paragraphs: [{ runs: [{ text: 'البند ', rtl: true }, { text: '4.4 Go-live', rtl: false }], rtl: true }] },
            { type: 'table', header: [p('الخطر', true), p('المسؤول', true)], rows: [[p('تأخر الاستضافة', true), p('Layla Haddad')]], rtl: true },
          ],
        ],
      },
    ],
  });

  it('reads back each slide in order with its title', () => {
    const slides = readPptx(bytes);
    expect(slides.map((s) => s.title)).toEqual(['Client progress report', 'Finish forecast', 'الملخص']);
  });

  it('keeps each paragraph and run in its own direction, with the Arabic language tag on right-to-left runs', () => {
    const [first, , third] = readPptx(bytes);
    expect(first!.paragraphs.map((x) => [x.text, x.rtl])).toEqual([
      ['Client progress report', false],
      ['Qamar patient portal', false],
      ['First point', false],
    ]);
    const mixed = third!.paragraphs.find((x) => x.text.startsWith('البند'))!;
    expect(mixed.rtl).toBe(true);
    expect(mixed.runs).toEqual([
      { text: 'البند ', rtl: true, lang: 'ar-SA' },
      { text: '4.4 Go-live', rtl: false, lang: 'en-GB' },
    ]);
    expect(third!.tables[0]!.rtl).toBe(true);
    expect(third!.tables[0]!.rows.map((r) => r.map((c) => [c.text, c.rtl]))).toEqual([
      [
        ['الخطر', true],
        ['المسؤول', true],
      ],
      [
        ['تأخر الاستضافة', true],
        ['Layla Haddad', false],
      ],
    ]);
  });

  it('marks list items with a bullet and right-to-left paragraphs aligned right, and names the Arabic font', () => {
    const files = unzipSync(bytes);
    const one = strFromU8(files['ppt/slides/slide1.xml']!);
    expect(one).toMatch(/<a:pPr marL="228600" indent="-228600" algn="l" rtl="0">.*?<a:buChar char="•"\/>/);
    const three = strFromU8(files['ppt/slides/slide3.xml']!);
    expect(three).toContain('algn="r" rtl="1"');
    expect(three).toContain('<a:cs typeface="Arial"/><a:rtl val="1"/>');
    expect(strFromU8(files['ppt/theme/theme1.xml']!)).toContain('<a:font script="Arab" typeface="Arial"/>');
  });

  it('embeds a picture as the exact SVG it was given, with its PNG fallback and its alternative text', () => {
    const picture = readPptx(bytes)[1]!.pictures[0]!;
    expect(picture.svg).toBe(SVG);
    expect(picture.png).toEqual(png);
    expect(imageInfo(picture.png!)).toEqual({ type: 'png', width: 4, height: 2 });
    expect(picture.alt).toBe('Likely to finish on 8 December 2027 at the pace so far, after the contract date.');
    const types = strFromU8(unzipSync(bytes)['[Content_Types].xml']!);
    expect(types).toContain('<Default Extension="svg" ContentType="image/svg+xml"/>');
    expect(types).toContain('<Default Extension="png" ContentType="image/png"/>');
  });
});

describe('content too tall for one slide', () => {
  const rows = Array.from({ length: 40 }, (_, i) => [p(`Risk ${i + 1}`), p('Layla Haddad')]);
  const table: PptxBlock = { type: 'table', header: [p('Risk'), p('Owner')], rows, rtl: false };

  it('splits a table between rows, repeating its header', () => {
    const pages = paginate([table], columnWidth(1));
    expect(pages.length).toBeGreaterThan(1);
    const tables = pages.map((pg) => pg[0] as Extract<PptxBlock, { type: 'table' }>);
    expect(tables.flatMap((t) => t.rows)).toEqual(rows);
    for (const t of tables) expect(t.header).toEqual(table.header);
  });

  it('continues on a copy of the slide with the continuation title', () => {
    const slides = readPptx(writePptx({ title: 'Risks', continued, slides: [{ title: p('Top risks'), columns: [[table]] }] }));
    expect(slides.length).toBeGreaterThan(1);
    expect(slides[0]!.title).toBe('Top risks');
    expect(slides.slice(1).every((s) => s.title === 'Top risks (continued)')).toBe(true);
    expect(slides.flatMap((s) => s.tables.flatMap((t) => t.rows.slice(1))).map((r) => r[0]!.text)).toEqual(rows.map((r) => r[0]!.runs[0]!.text));
  });

  it('puts the logo on every slide when one is given', () => {
    const logo = { svg: null, png: solidPng(6, 2), width: 600, height: 200, alt: 'Sarab Systems' };
    const slides = readPptx(writePptx({ title: 'Risks', continued, logo, slides: [{ title: p('Top risks'), columns: [[table]] }] }));
    for (const s of slides) expect(s.pictures.map((x) => [x.alt, x.svg])).toEqual([['Sarab Systems', null]]);
  });
});

describe('reading an image', () => {
  it('knows a PNG and a JPEG by their bytes and refuses anything else', () => {
    expect(imageInfo(solidPng(600, 200))).toEqual({ type: 'png', width: 600, height: 200 });
    const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x00, 0xc8, 0x02, 0x58, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(imageInfo(jpeg)).toEqual({ type: 'jpeg', width: 600, height: 200 });
    expect(imageInfo(new TextEncoder().encode('%PDF-1.7'))).toBeNull();
  });
});
