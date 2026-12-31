/**
 * Writes the two contracts of the first-project journeys into apps/e2e/fixtures/contracts (docs/delivery-and-agile.md section 4.2),
 * one in English and one in Arabic with the same dates: two in figures that can be read two ways, and one that names no day. They are
 * fictional, written by us for Almodeer's tests. Run with `pnpm --filter @almodeer/documents open-dates-fixtures`; the files are committed.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Document, Packer, Paragraph } from 'docx';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

const out = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../../apps/e2e/fixtures/contracts');
const WRITTEN = '2027-03-01T09:00:00Z';

const CONTRACTS = {
  'rimal-clinic-fit-out.docx': [
    'Fit-out agreement: Rimal clinic, second floor',
    'This Agreement is made on 1 March 2027 between Rimal Clinics (“the Client”) and Sarab Systems (“the Supplier”).',
    '1. Dates',
    '1.1 The Supplier shall take over the second floor on 05/04/2027.',
    '1.2 The Supplier shall submit the design drawings on 21 April 2027.',
    '1.3 The Client shall answer the drawings on or before 06/05/2027.',
    '1.4 The furniture shall be delivered by 18 July 2027, with its guarantees.',
    '1.5 The floor shall be handed over, clean and ready for use, no later than 30 August 2027.',
    '1.6 The Supplier shall train the staff of the clinic before the end of September 2027.',
    '2. Payment',
    '2.1 The Client shall pay the last instalment within 30 days of the handover.',
  ],
  'rimal-clinic-fit-out-ar.docx': [
    'اتفاقية تجهيز الطابق الثاني في عيادة الرمال',
    'أُبرمت هذه الاتفاقية في 1 مارس 2027 بين عيادات الرمال («العميل») وشركة سراب للأنظمة («المورّد»).',
    '1. المواعيد',
    '1.1 يستلم المورّد الطابق الثاني في ٠٥/٠٤/٢٠٢٧.',
    '1.2 يقدّم المورّد المخططات التصميمية في ٢١ أبريل ٢٠٢٧.',
    '1.3 يردّ العميل على المخططات في موعد أقصاه ٠٦/٠٥/٢٠٢٧.',
    '1.4 يُورَّد الأثاث مع ضماناته بحلول ١٨ يوليو ٢٠٢٧.',
    '1.5 يُسلَّم الطابق نظيفًا جاهزًا للاستخدام في موعد أقصاه ٣٠ أغسطس ٢٠٢٧.',
    '1.6 يدرّب المورّد موظفي العيادة قبل نهاية سبتمبر ٢٠٢٧.',
    '2. الدفع',
    '2.1 يدفع العميل الدفعة الأخيرة خلال ٣٠ يومًا من التسليم.',
  ],
};

for (const [name, lines] of Object.entries(CONTRACTS)) {
  const files = unzipSync(await Packer.toBuffer(new Document({ creator: 'Almodeer tests', title: lines[0]!, sections: [{ children: lines.map((text) => new Paragraph({ text })) }] })));
  // Fixed times, so writing them again gives the same bytes.
  files['docProps/core.xml'] = strToU8(strFromU8(files['docProps/core.xml']!).replace(/(<dcterms:(?:created|modified)[^>]*>)[^<]*/g, `$1${WRITTEN}`));
  writeFileSync(path.join(out, name), zipSync(files, { mtime: new Date(WRITTEN) }));
}
