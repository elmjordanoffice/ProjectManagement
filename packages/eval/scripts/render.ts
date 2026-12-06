/**
 * Renders each evaluation contract to the files in fixtures/, with a fingerprint of its definition
 * so the tests notice a contract edited without rendering it again.
 * Usage: pnpm --filter @almodeer/eval render [contract-id ...]
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { definitionHash, documentHtml, fixtureName, pdfHeaderFooter, renderDocx } from '../src/render';
import { FIXTURES, ROOT, loadContracts } from '../src/run';

const require = createRequire(import.meta.url);
const fontPath = require.resolve('@expo-google-fonts/ibm-plex-sans-arabic/400Regular/IBMPlexSansArabic_400Regular.ttf', {
  paths: [path.join(ROOT, '..', '..', 'apps', 'app')],
});
const arabicFont = readFileSync(fontPath).toString('base64');

const only = process.argv.slice(2);
const contracts = (await loadContracts()).filter((c) => only.length === 0 || only.includes(c.id));
const browser = await chromium.launch();
const page = await browser.newPage();
for (const contract of contracts) {
  for (const [i, doc] of contract.documents.entries()) {
    const file = path.join(FIXTURES, fixtureName(contract, i));
    if (doc.format === 'docx') {
      writeFileSync(file, await renderDocx(doc, contract.language));
    } else {
      await page.setContent(documentHtml(doc, contract.language, arabicFont));
      await page.evaluate(() => document.fonts.ready);
      const bytes = await page.pdf({ format: 'A4', margin: { top: '2.2cm', bottom: '2.2cm', left: '2.2cm', right: '2.2cm' }, displayHeaderFooter: true, ...pdfHeaderFooter(doc, contract.language) });
      writeFileSync(file, bytes);
    }
  }
  writeFileSync(path.join(FIXTURES, `${contract.id}.json`), `${JSON.stringify({ definition: definitionHash(contract) }, null, 2)}\n`);
  process.stdout.write(`rendered ${contract.id}\n`);
}
await browser.close();
