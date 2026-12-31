/**
 * PowerPoint files written by our own code and read back from their slides' XML: titles, text and
 * bullets in their own direction and language, tables that run right to left, and pictures that keep the
 * exact SVG they were given beside their PNG. What goes on to a further slide is the paper's to say
 * (apps/server/src/exports/paper/slides.test.ts).
 */
import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { imageInfo } from './images';
import { readPptx } from './officeRead';
import { plainTable, writePptx, type PptxBox, type PptxParagraph, type PptxShape } from './pptx';
import { solidPng } from '../test/png';

const p = (text: string, rtl = false, extra: Partial<PptxParagraph> = {}): PptxParagraph => ({ runs: [{ text, rtl }], rtl, ...extra });
const AT: PptxBox = { x: 68, y: 112, width: 1144, height: 48 };
const words = (...paragraphs: PptxParagraph[]): PptxShape => ({ kind: 'text', box: { ...AT, y: 200, height: 200 }, paragraphs });
const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="120" viewBox="0 0 640 120"><title>Likely to finish on 8 December 2027</title><rect width="640" height="120" fill="#FFFFFF"/></svg>';

describe('a deck', () => {
  const png = solidPng(4, 2);
  const bytes = writePptx({
    title: 'Client progress report',
    slides: [
      { title: { paragraph: p('Client progress report'), box: AT }, shapes: [words(p('Qamar patient portal'), p('First point', false, { bullet: true }))] },
      {
        title: { paragraph: p('Finish forecast'), box: AT },
        shapes: [{ kind: 'image', box: { ...AT, y: 200, height: 300 }, image: { svg: SVG, png, width: 640, height: 120, alt: 'Likely to finish on 8 December 2027 at the pace so far, after the contract date.' } }],
      },
      {
        title: { paragraph: p('الملخص', true), box: AT },
        shapes: [
          words(p('Summary')),
          words({ runs: [{ text: 'البند ', rtl: true }, { text: '4.4 Go-live', rtl: false }], rtl: true }),
          { kind: 'table', x: 68, y: 300, table: plainTable('أعلى المخاطر', { header: [p('الخطر', true), p('المسؤول', true)], rows: [[p('تأخر الاستضافة', true), p('Layla Haddad')]], rtl: true }, 540) },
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

describe('what is drawn for the eye and what is there for the ear', () => {
  const edge = { color: '111113', weight: 1 };
  const logo = { svg: null, png: solidPng(6, 2), width: 600, height: 200, alt: 'Sarab Systems' };
  const box = { x: 68, y: 40, width: 300, height: 40 };
  const cell = (text: string, rtl = false) => ({ paragraphs: [p(text, rtl)], pad: { x: 0, top: 12, bottom: 12 }, top: edge });
  const slide = (name: string, shapes: PptxShape[]) => ({ title: { paragraph: p(name), box: AT }, shapes });
  const table: PptxShape = { kind: 'table', x: 68, y: 200, table: { name: 'The dates', description: 'Contract; Work', widths: [216, 400], head: true, rows: [['Contract', 'Work'], ['7 March', 'Solution design accepted']].map((r) => ({ height: 48, cells: r.map((c) => cell(c)) })), rtl: false } };
  const line: PptxShape = { kind: 'drawing', name: 'Line of dates', marks: [{ shape: 'line', box: { x: 290, y: 200, width: 0, height: 96 }, edge }, { shape: 'diamond', box: { x: 283, y: 260, width: 14, height: 14 }, fill: 'FFFFFF', edge }] };
  const number: PptxShape = { kind: 'text', box: { x: 1000, y: 654, width: 200, height: 26 }, paragraphs: [{ runs: [{ text: '2', rtl: false, number: true }, { text: ' of 2', rtl: false }], rtl: false, align: 'end', line: 15 }] };
  const bytes = writePptx({ title: 'Risks', slides: [slide('One', [{ kind: 'image', box, image: logo }]), slide('Two', [{ kind: 'image', box, image: logo, end: true }, table, line, number])] });
  const files = unzipSync(bytes);
  const two = strFromU8(files['ppt/slides/slide2.xml']!);

  it('names a table and says what its columns hold, with its head told apart from its rows', () => {
    const [read] = readPptx(bytes)[1]!.tables;
    expect(read).toMatchObject({ name: 'The dates', description: 'Contract; Work', rtl: false });
    expect(read!.head!.map((c) => c.text)).toEqual(['Contract', 'Work']);
    expect(read!.rows.map((r) => r.map((c) => c.text))).toEqual([['Contract', 'Work'], ['7 March', 'Solution design accepted']]);
  });

  it('marks lines and marks as decoration, each of them and their group, and gives them no words', () => {
    expect(two.match(/<adec:decorative [^>]*val="1"\/>/g)).toHaveLength(3);
    expect(two).toContain('<a:prstGeom prst="diamond">');
    expect(readPptx(bytes)[1]!.paragraphs.map((x) => x.text)).toEqual(['Two', '2 of 2', 'Contract', 'Work', '7 March', 'Solution design accepted']);
  });

  it('keeps a slide’s number as PowerPoint’s own, so that it stays right when slides are moved', () => {
    expect(two).toMatch(/<a:fld id="\{[0-9A-F-]+\}" type="slidenum">.*?<a:t>2<\/a:t><\/a:fld><a:r>.*?<a:t> of 2<\/a:t>/);
  });

  it('shows the logo on every slide it is given to, at its box’s start or its end, and keeps it in the file once', () => {
    for (const s of readPptx(bytes)) expect(s.pictures.map((x) => [x.alt, x.svg])).toEqual([['Sarab Systems', null]]);
    expect(Object.keys(files).filter((f) => f.startsWith('ppt/media/'))).toHaveLength(1);
    const at = (n: number) => Number(/<p:pic>.*?<a:off x="(\d+)"/.exec(strFromU8(files[`ppt/slides/slide${n}.xml`]!))![1]) / 9525;
    expect([at(1), at(2)]).toEqual([68, 68 + 300 - 120]);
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
