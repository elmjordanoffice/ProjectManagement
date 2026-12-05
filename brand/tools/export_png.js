// Renders PNG versions of the logo SVGs with Playwright's Chromium.
// Run: node brand/tools/export_png.js
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const L = path.join(__dirname, '..', 'logo');
for (const f of fs.readdirSync(path.join(L, 'png'))) fs.unlinkSync(path.join(L, 'png', f));
const jobs = [
  ['almodeer-app-icon.svg', 'app-icon-1024.png', 1024, 1024],
  ['almodeer-app-icon.svg', 'app-icon-512.png', 512, 512],
  ['almodeer-app-icon-square.svg', 'app-icon-ios-1024.png', 1024, 1024],
  ['almodeer-app-icon-dark-square.svg', 'app-icon-ios-dark-1024.png', 1024, 1024],
  ['almodeer-app-icon-tinted-square.svg', 'app-icon-ios-tinted-1024.png', 1024, 1024],
  ['almodeer-app-icon-square.svg', 'apple-touch-icon-180.png', 180, 180],
  ['almodeer-app-icon.svg', 'icon-192.png', 192, 192],
  ['favicon.svg', 'favicon-32.png', 32, 32],
  ['favicon.svg', 'favicon-16.png', 16, 16],
  ['almodeer-mark.svg', 'almodeer-mark-512.png', 512, 0],
  ['almodeer-mark-dimensional.svg', 'almodeer-mark-dimensional-1024.png', 1024, 0],
  ['almodeer-mark-dimensional-reverse.svg', 'almodeer-mark-dimensional-reverse-1024.png', 1024, 0],
  ['almodeer-logo-horizontal.svg', 'almodeer-logo-horizontal-1600.png', 1600, 0],
  ['almodeer-logo-horizontal-reverse.svg', 'almodeer-logo-horizontal-reverse-1600.png', 1600, 0],
  ['almodeer-logo-horizontal-ar.svg', 'almodeer-logo-horizontal-ar-1600.png', 1600, 0],
  ['almodeer-logo-horizontal-ar-reverse.svg', 'almodeer-logo-horizontal-ar-reverse-1600.png', 1600, 0],
  ['almodeer-logo-bilingual.svg', 'almodeer-logo-bilingual-1200.png', 1200, 0],
];
(async () => {
  const b = await chromium.launch(); const p = await b.newPage();
  for (const [src, out, w, h0] of jobs) {
    let s = fs.readFileSync(path.join(L, src), 'utf8');
    const vb = s.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
    const h = h0 || Math.round(w * vb[3] / vb[2]);
    s = s.replace(/ width="[^"]*" height="[^"]*"/, '').replace('<svg ', `<svg width="${w}" height="${h}" `);
    await p.setViewportSize({ width: w, height: h });
    await p.setContent(`<html><body style="margin:0;background:transparent">${s}</body></html>`);
    await p.locator('svg').screenshot({ path: path.join(L, 'png', out), omitBackground: true });
  }
  await b.close(); console.log('exported', jobs.length);
})();
