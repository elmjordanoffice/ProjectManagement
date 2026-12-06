/**
 * Writes the PDF test fixtures in test/fixtures with headless Chromium, the way a word processor
 * exports a digital PDF: embedded fonts, running headers and footers, Arabic shaped right to left.
 * Run with `pnpm --filter @almodeer/documents fixtures`. The fixtures are committed; the tests read them.
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.join(here, '..', 'test', 'fixtures');
const require = createRequire(import.meta.url);

const fontPath = require.resolve('@expo-google-fonts/ibm-plex-sans-arabic/400Regular/IBMPlexSansArabic_400Regular.ttf', {
  paths: [path.join(here, '..', '..', '..', 'apps', 'app')],
});
const arabicFont = readFileSync(fontPath).toString('base64');

const style = `
  @font-face { font-family: 'Plex Arabic'; src: url(data:font/ttf;base64,${arabicFont}) format('truetype'); }
  body { font-family: 'Liberation Serif', 'DejaVu Serif', serif; font-size: 12pt; line-height: 1.45; margin: 0; }
  body[dir=rtl] { font-family: 'Plex Arabic', sans-serif; }
  h1 { font-size: 16pt; text-align: center; }
  h2 { font-size: 13pt; margin: 18pt 0 6pt; }
  p { margin: 0 0 8pt; text-align: justify; }
  .spacer { height: 600pt; }
  .page { break-before: page; }
`;

const ENGLISH = `
<h1>Consulting Services Agreement</h1>
<p>This Agreement is made on 2 February 2027 between Nakhla Water Authority ("the Client") and Wadi Advisory LLC ("the Consultant").</p>
<h2>1. Definitions</h2>
<p>1.1 "Services" means the advisory services described in clause 2 and Annex A.</p>
<p>1.2 "Business day" means a day other than a Friday, a Saturday or a public holiday.</p>
<h2>2. Services</h2>
<p>2.1 The Consultant shall review the Client's asset management practices, interview the operations teams in all four regions, and recommend an asset management framework suited to a utility of the Client's size.</p>
<p>2.2 The Consultant shall deliver an inception report within fifteen (15) business days of the start date.</p>
<div class="spacer"></div>
<p>2.3 The Consultant shall deliver the final report, including a costed implementation roadmap for the following three years, a register of the risks to the roadmap and the owner proposed for each, and a summary for the Client's board of no more than ten pages, no later than 30 June 2027.</p>
<h2>Article 3 – Fees and payment</h2>
<p>3.1 The total fee is USD 180,000, payable as follows:</p>
<p>(a) 30% on acceptance of the inception report; and</p>
<p>(b) 70% on acceptance of the final report.</p>
<p>3.2 The Client shall pay each invoice within thirty (30) days of receipt.</p>
<h2 class="page">Annex A – Reporting</h2>
<p>A.1 The Consultant shall report progress to the Client's project lead every two weeks.</p>
`;

const ARABIC = `
<h1>عقد تقديم خدمات صيانة</h1>
<p>أُبرم هذا العقد في ١ ديسمبر ٢٠٢٦ بين بلدية الواحة ("الجهة") وشركة الريان للصيانة ("المقاول").</p>
<h2>المادة ١: نطاق العمل</h2>
<p>١-١ يلتزم المقاول بصيانة شبكة الإنارة العامة في أحياء الواحة الثلاثة صيانة وقائية وتصحيحية.</p>
<p>١-٢ يلتزم المقاول بالاستجابة لبلاغات الأعطال الطارئة خلال أربع (4) ساعات من تلقيها.</p>
<h2>المادة ٢: قيمة العقد</h2>
<p>٢-١ قيمة العقد الإجمالية 250,000 ريال سعودي، تُدفع على أربع دفعات ربع سنوية متساوية.</p>
<p>٢-٢ تُفرض غرامة تأخير قدرها 1.5% من قيمة الدفعة عن كل يوم تأخير، بحد أقصى 10% من قيمة العقد.</p>
`;

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage();

  const pdf = async (name: string, body: string, opts: { dir?: 'rtl'; title: string; lang: string }) => {
    await page.setContent(`<!doctype html><html lang="${opts.lang}"><head><meta charset="utf-8"><style>${style}</style></head>
      <body${opts.dir ? ` dir="${opts.dir}"` : ''}>${body}</body></html>`);
    await page.evaluate(() => document.fonts.ready);
    const footer = opts.dir
      ? '<div style="font-size:8pt;width:100%;text-align:center;font-family:sans-serif">صفحة <span class="pageNumber"></span> من <span class="totalPages"></span></div>'
      : '<div style="font-size:8pt;width:100%;text-align:center;font-family:serif">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>';
    const header = `<div style="font-size:8pt;width:100%;text-align:center;font-family:serif">${opts.title}</div>`;
    const bytes = await page.pdf({
      format: 'A4',
      margin: { top: '2.2cm', bottom: '2.2cm', left: '2.2cm', right: '2.2cm' },
      displayHeaderFooter: true,
      headerTemplate: header,
      footerTemplate: footer,
    });
    writeFileSync(path.join(out, name), bytes);
  };

  await pdf('contract-en.pdf', ENGLISH, { title: 'Nakhla Water Authority · Confidential', lang: 'en' });
  await pdf('contract-ar.pdf', ARABIC, { dir: 'rtl', title: 'Confidential', lang: 'ar' });

  // An image of a page, with no text layer: what a scanner produces.
  await page.setViewportSize({ width: 600, height: 300 });
  await page.setContent(`<!doctype html><html><body style="font:16px serif;padding:20px">
    <p>2.1 The Supplier shall deliver the equipment within sixty days.</p></body></html>`);
  const picture = (await page.screenshot()).toString('base64');
  const scanned = `<img src="data:image/png;base64,${picture}" style="width:100%">`;
  await page.setContent(`<!doctype html><html><body style="margin:0">${scanned}</body></html>`);
  writeFileSync(path.join(out, 'scan.pdf'), await page.pdf({ format: 'A4' }));

  // A digital first page followed by a scanned second page.
  await page.setContent(`<!doctype html><html><head><style>${style}</style></head><body>
    <h1>Supply Agreement</h1><p>1.1 The Supplier shall supply the equipment listed in Annex A.</p>
    <div class="page">${scanned}</div></body></html>`);
  writeFileSync(path.join(out, 'partly-scanned.pdf'), await page.pdf({ format: 'A4' }));

  await browser.close();
}

await main();
