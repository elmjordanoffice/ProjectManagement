import { afterAll, describe, expect, it } from 'vitest';
import { readDocxLayout, readPdf, readPptx } from '@almodeer/documents';
import type { Locale } from '@almodeer/i18n';
import { titleIn } from '../../reports/frozen';
import { layoutReport, reportTitle } from '../../reports/layout';
import { papersOf } from '../../reports/onPaper';
import { inItsFirstDays, sponsorSample } from '../../reports/paperSample';
import { PdfRenderer } from '../render';
import { pagesIn, paperPdf } from './pdf';
import { paperPptx } from './slides';
import { paperDocx } from './word';

const pdf = new PdfRenderer();
afterAll(() => pdf.stop());

const DRESS = { organisation: 'Sarab Systems', project: 'Qamar patient portal', logo: null, accent: null, header: null, footer: null };
/** Words as a reader compares them: a PDF gives back Arabic's vowel marks and its ligatures in forms of its own. */
const plain = (text: string) =>
  text
    .normalize('NFKC')
    .replace(/[\u200e\u200f\u2060\u2066-\u2069\u064b-\u0652]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const SAID: Readonly<Record<Locale, readonly string[]>> = {
  en: ['No status yet.', 'Go-live lands 26 days after its contract date.', 'If that stays so, the status is At risk from 24 March 2027.'],
  ar: ['لا حالة بعد.', 'يقع موعد Go-live بعد موعد العقد بـ26 يومًا.', 'وإذا بقي الأمر كذلك، تصبح الحالة «معرّض للخطر» من 24 مارس 2027.'],
};

/** Decision E185: the sponsor's report of a project in its first days, in each of its files. */
describe('a report on a project that has no status yet', { timeout: 60_000 }, () => {
  for (const language of ['en', 'ar'] as const) {
    it(`says so in ${language === 'en' ? 'English' : 'Arabic'}, with the reason and the day it starts to count, on the PDF, in the Word file and on the slides alike`, async () => {
      const content = sponsorSample(inItsFirstDays);
      const layouts = (['en', 'ar'] as const).map((locale) => layoutReport(content, { locale, title: titleIn(content, reportTitle('en', content.reportKind, content.date, null), locale) }));
      const of = [{ paper: papersOf(content, layouts)[language]!, approved: 'Approved by Layla Haddad on 10 March 2027' }];
      const printed = (await paperPdf(of, DRESS, true, pdf)).bytes;
      expect(pagesIn(printed)).toBe(1);
      const read = await readPdf(new Uint8Array(printed));
      if (!('paragraphs' in read)) throw new Error('The PDF holds no words.');
      const files = {
        pdf: read.paragraphs.map((p) => p.text).join(' '),
        word: readDocxLayout(new Uint8Array(await paperDocx(of, DRESS, true, pdf))).paragraphs.map((p) => p.text).join(' '),
        slides: readPptx(await paperPptx(of, DRESS, pdf)).flatMap((s) => s.paragraphs.map((p) => p.text)).join(' '),
      };
      for (const [file, text] of Object.entries(files)) {
        for (const words of SAID[language]) expect(plain(text), file).toContain(plain(words));
        expect(plain(text), file).not.toMatch(/On track|في المسار الصحيح/);
      }
    });
  }
});
