/**
 * Writes the archive's fixture files (docs/knowledge-and-archive.md section 21.2) into
 * apps/e2e/fixtures/archive and the Qamar lab results app agreement into apps/e2e/fixtures/contracts.
 * Every file is fictional, written by us for Almodeer's tests and demo, and says so on its face or in
 * its properties. Run with `pnpm --filter @almodeer/documents archive-fixtures`; the files are
 * committed and the fixtures and tests read them.
 *
 * - contracts/qamar-lab-contract.docx: a short Word agreement between Sarab Systems and Qamar Health
 *   Cluster, numbered as Word numbers clauses, in the Wadi Ghaim agreement's own package.
 * - qlr-user-guide.pdf and qlr-user-guide-v2.pdf: digital PDFs of six pages with a text layer.
 * - qlr-hosting-approval.pdf: a digital letter.
 * - qlr-acceptance-certificate-scan.pdf, qlr-cr1-signed-scan.pdf, qlr-cr2-signed-scan.pdf and
 *   qpp-contract-scan.pdf: pictures of pages with no text layer, as a scanner makes them.
 * - qlr-go-live.jpg and qlr-results-screen.png: pictures.
 * - qlr-test-report.xlsx: a workbook.
 * - handover-certificate.docx: a Word form to download and reuse.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';
import { chromium, type Page } from 'playwright-core';
import { writeXlsx } from '../src/xlsx';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.join(here, '..', '..', '..', 'apps', 'e2e', 'fixtures');
const out = path.join(fixtures, 'archive');
const LABEL = 'Fictional, written by us for Almodeer’s tests and demo.';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

// ---------------------------------------------------------------------------------------------
// Word, in the package the Wadi Ghaim agreement was written in: its styles and its clause numbering.

type Block = { heading: string } | { clause: string } | { title: string } | { text: string };

const paragraph = (style: string | null, level: number | null, text: string) =>
  `<w:p><w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${level !== null ? `<w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="2"/></w:numPr>` : ''}<w:bidi w:val="false"/></w:pPr><w:r><w:rPr><w:rtl w:val="false"/></w:rPr><w:t xml:space="preserve">${esc(text)}</w:t></w:r></w:p>`;

function word(blocks: Block[], title: string): Uint8Array {
  const base = unzipSync(readFileSync(path.join(fixtures, 'contracts', 'wadi-ghaim-contract.docx')));
  const document = strFromU8(base['word/document.xml']!);
  const open = document.slice(0, document.indexOf('<w:body>') + '<w:body>'.length);
  const sect = document.slice(document.indexOf('<w:sectPr>'));
  const body = blocks
    .map((b) => ('title' in b ? paragraph('Title', null, b.title) : 'heading' in b ? paragraph('Heading1', 0, b.heading) : 'clause' in b ? paragraph('ListParagraph', 1, b.clause) : paragraph(null, null, b.text)))
    .join('');
  const core = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(title)}</dc:title><dc:description>${esc(LABEL)}</dc:description><dc:creator>Almodeer tests</dc:creator><cp:lastModifiedBy>Almodeer tests</cp:lastModifiedBy><cp:revision>1</cp:revision><dcterms:created xsi:type="dcterms:W3CDTF">2026-12-19T09:00:00Z</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">2026-12-19T09:00:00Z</dcterms:modified></cp:coreProperties>`;
  const files = { ...base, 'word/document.xml': strToU8(`${open}${body}${sect}`), 'docProps/core.xml': strToU8(core) };
  // A fixed time for every entry, so writing the fixtures again gives the same bytes.
  return zipSync(files, { mtime: new Date('2026-12-19T09:00:00Z') });
}

/** The Qamar lab results app agreement (section 21.2): clauses 4.1, 4.3, 6.2 and 8.1 are the ones the journeys and Ask cite. */
const CONTRACT: Block[] = [
  { title: 'Services agreement: Qamar lab results app' },
  { heading: 'Parties' },
  { clause: 'This Agreement is made between Sarab Systems ("the Supplier") and Qamar Health Cluster ("the Customer") for the Qamar lab results app.' },
  { heading: 'Term' },
  { clause: 'The Agreement starts on 1 March 2026.' },
  { heading: 'Scope' },
  { clause: "The Supplier shall deliver a lab results app through which Qamar's patients see their results." },
  { heading: 'Delivery' },
  { clause: "The Customer shall approve the hosting environment within ten working days of the Supplier's request." },
  { clause: 'The Supplier shall train the clinic staff who release results before the app goes live.' },
  { clause: "The Supplier shall deliver the lab results app to Qamar's patients by 30 September 2026." },
  { heading: 'Changes' },
  { clause: 'Either party may ask for a change in writing; a change binds both parties once both have signed it.' },
  { heading: 'Acceptance' },
  { clause: 'The Supplier shall give the Customer an acceptance certificate with each delivery.' },
  { clause: 'The Customer shall return the signed acceptance certificate within ten working days of each delivery.' },
  { heading: 'Reporting' },
  { clause: 'The Supplier shall send the Customer a milestone and closure report once the app is accepted.' },
  { heading: 'Fees' },
  { clause: 'The Customer shall pay the fee of SAR 1,200,000.00 in two instalments: 30% on signing and 70% on acceptance of the delivery under clause 4.3.' },
  { clause: 'The Customer shall pay each invoice within thirty days of receiving it.' },
];

const HANDOVER: Block[] = [
  { title: 'Handover certificate' },
  { text: LABEL },
  { text: 'Project: ______________________________' },
  { text: 'Delivered by: ______________________________' },
  { text: 'Received by: ______________________________' },
  { text: 'What is handed over: ______________________________' },
  { text: 'Date: ____________   Signature: ______________________________' },
];

// ---------------------------------------------------------------------------------------------
// PDFs and pictures, drawn by headless Chromium.

const STYLE = `
  body { font-family: 'Liberation Sans', 'DejaVu Sans', sans-serif; font-size: 11pt; line-height: 1.5; margin: 0; color: #1d2626; }
  h1 { font-size: 18pt; margin: 0 0 10pt; }
  h2 { font-size: 13pt; margin: 16pt 0 6pt; }
  p { margin: 0 0 8pt; }
  .page { break-before: page; }
  .note { font-size: 9pt; color: #55605f; }
`;

/** The user guide: six pages, one subject each; the second version adds what changed with CR-2. */
function guide(version: 1 | 2): string {
  const pages = [
    ['Qamar lab results app: user guide', `Version ${version}. ${LABEL} This guide is for the clinic staff who release results and for the patients who read them.`],
    ['Signing in', 'Patients sign in with the phone number their clinic holds. A code arrives by text message and works once.'],
    ['Reading a result', 'Results are released after the doctor reviews them. Each result shows the test, the date it was taken, the value and the range that is usual for it.'],
    ['Arabic and English', 'The app opens in Arabic first and keeps the language each patient chooses.'],
    version === 1
      ? ['Getting help', 'Patients call their clinic with any question about a result. The clinic staff answer from the clinic screen.']
      : ['Results history', 'Patients see every earlier result of the same test, newest first, with the date each was taken.'],
    ['For clinic staff', 'Staff release a result once the doctor has reviewed it, and can hold it back with a note the patient does not see.'],
  ];
  return pages.map(([h, p], i) => `<div${i ? ' class="page"' : ''}><h1>${h}</h1><p>${p}</p></div>`).join('');
}

const HOSTING = `
  <p class="note">${LABEL}</p>
  <p>Qamar Health Cluster · IT security office</p>
  <p>24 May 2026</p>
  <h1>Hosting environment approved</h1>
  <p>To Sarab Systems, for the Qamar lab results app.</p>
  <p>We approve the hosting environment you described in your request of 5 April 2026, for the test and production use of the Qamar lab results app.</p>
  <p>IT security office, Qamar Health Cluster</p>
`;

async function pdf(page: Page, body: string): Promise<Uint8Array> {
  await page.setContent(`<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${STYLE}</style></head><body>${body}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  return page.pdf({ format: 'A4', margin: { top: '2cm', bottom: '2cm', left: '2cm', right: '2cm' } });
}

/** A picture of a page with no text layer, as a scanner makes it: the page drawn, photographed, then printed as an image. */
async function scan(page: Page, body: string): Promise<Uint8Array> {
  await page.setViewportSize({ width: 794, height: 1123 });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>${STYLE} body { padding: 60px; background: #f7f5ef; filter: grayscale(1) contrast(1.1); transform: rotate(-0.6deg); }</style></head><body>${body}</body></html>`);
  const picture = (await page.screenshot({ type: 'jpeg', quality: 70 })).toString('base64');
  await page.setContent(`<!doctype html><html><body style="margin:0"><img src="data:image/jpeg;base64,${picture}" style="display:block;width:210mm;height:296mm"></body></html>`);
  return page.pdf({ format: 'A4', margin: { top: '0', bottom: '0', left: '0', right: '0' } });
}

const SIGNED = (title: string, lines: string[]) => `
  <p class="note">${LABEL}</p>
  <h1>${title}</h1>
  ${lines.map((l) => `<p>${l}</p>`).join('')}
  <p style="margin-top:40px">For Qamar Health Cluster: <span style="font-family:cursive;font-size:20pt">S. Rahman</span></p>
  <p>For Sarab Systems: <span style="font-family:cursive;font-size:20pt">H. Aziz</span></p>
`;

async function picture(page: Page, html: string, size: { width: number; height: number }, type: 'png' | 'jpeg'): Promise<Uint8Array> {
  await page.setViewportSize(size);
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:${size.width}px;height:${size.height}px;overflow:hidden;font-family:'Liberation Sans','DejaVu Sans',sans-serif}</style></head><body>${html}</body></html>`);
  return page.screenshot(type === 'jpeg' ? { type, quality: 82 } : { type });
}

const RESULTS_SCREEN = `
  <div style="background:#eef3f2;width:100%;height:100%;display:flex;align-items:center;justify-content:center">
    <div style="width:300px;height:600px;background:#fff;border-radius:28px;box-shadow:0 2px 14px #0002;padding:26px;box-sizing:border-box">
      <div style="font-size:13px;color:#55605f">Qamar lab results app · fictional</div>
      <div style="font-size:22px;font-weight:600;margin:14px 0">Your results</div>
      ${['Full blood count · 21 Oct 2026', 'Vitamin D · 12 Sep 2026', 'HbA1c · 3 Aug 2026']
        .map((r) => `<div style="border-top:1px solid #dde3e2;padding:14px 0;font-size:15px">${r}<div style="font-size:12px;color:#55605f">Released after the doctor's review</div></div>`)
        .join('')}
    </div>
  </div>`;

const GO_LIVE = `
  <div style="width:100%;height:100%;background:linear-gradient(#c9d6d4,#8fa5a2);position:relative">
    <div style="position:absolute;left:80px;top:120px;width:380px;height:260px;background:#f4f1ea;border-radius:6px;box-shadow:0 4px 20px #0003"></div>
    <div style="position:absolute;left:110px;top:150px;width:320px;height:200px;background:#fff;border:8px solid #2b3533;border-radius:10px">
      <div style="padding:16px;font-size:16px;font-weight:600">Your results</div>
      <div style="padding:0 16px;font-size:12px;color:#55605f">Full blood count · released</div>
    </div>
    <div style="position:absolute;right:120px;bottom:0;width:200px;height:340px;background:#3d5a57;border-radius:100px 100px 0 0"></div>
    <div style="position:absolute;left:24px;bottom:18px;color:#fff;font-size:14px">Go-live day at the first clinic · fictional picture made for Almodeer’s demo</div>
  </div>`;

async function main() {
  mkdirSync(out, { recursive: true });
  writeFileSync(path.join(fixtures, 'contracts', 'qamar-lab-contract.docx'), word(CONTRACT, 'Services agreement: Qamar lab results app'));
  writeFileSync(path.join(out, 'handover-certificate.docx'), word(HANDOVER, 'Handover certificate'));
  writeFileSync(
    path.join(out, 'qlr-test-report.xlsx'),
    writeXlsx(
      [
        {
          name: 'Test report',
          rows: [
            ['Test', 'Clinic', 'Result', 'Notes'],
            ['Sign in with a phone number', 'Clinic 1', 'Passed', ''],
            ['Read a released result', 'Clinic 1', 'Passed', ''],
            ['Results shown in Arabic first', 'Clinic 2', 'Passed', 'After CR-1'],
            ['Hold a result back with a note', 'Clinic 2', 'Passed', ''],
          ],
          widths: [36, 12, 10, 20],
        },
      ],
      { title: 'Test with clinic staff', creator: LABEL },
    ),
  );

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    writeFileSync(path.join(out, 'qlr-user-guide.pdf'), await pdf(page, guide(1)));
    writeFileSync(path.join(out, 'qlr-user-guide-v2.pdf'), await pdf(page, guide(2)));
    writeFileSync(path.join(out, 'qlr-hosting-approval.pdf'), await pdf(page, HOSTING));
    writeFileSync(
      path.join(out, 'qlr-acceptance-certificate-scan.pdf'),
      await scan(page, SIGNED('Acceptance certificate', ['Project: Qamar lab results app.', 'Delivery: go-live of the lab results app, 28 October 2026.', 'Qamar Health Cluster accepts the delivery.'])),
    );
    writeFileSync(path.join(out, 'qlr-cr1-signed-scan.pdf'), await scan(page, SIGNED('Change request CR-1, signed', ['Show results in Arabic first.', 'Agreed by both parties.'])));
    writeFileSync(path.join(out, 'qlr-cr2-signed-scan.pdf'), await scan(page, SIGNED('Change request CR-2, signed', ['Add a results history screen.', 'Agreed by both parties.'])));
    writeFileSync(
      path.join(out, 'qpp-contract-scan.pdf'),
      await scan(page, `<p class="note">${LABEL}</p><h1>Agreement: Qamar patient portal</h1><p>2.1 The Supplier shall deliver the patient portal in the stages of Annex A.</p>`),
    );
    writeFileSync(path.join(out, 'qlr-go-live.jpg'), await picture(page, GO_LIVE, { width: 960, height: 640 }, 'jpeg'));
    writeFileSync(path.join(out, 'qlr-results-screen.png'), await picture(page, RESULTS_SCREEN, { width: 480, height: 680 }, 'png'));
  } finally {
    await browser.close();
  }
}

await main();
