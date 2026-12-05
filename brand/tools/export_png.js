// Renders PNG versions of the logo SVGs with Playwright's Chromium.
// Run: node brand/tools/export_png.js
const { chromium } = require('playwright');
const fs = require('fs'); const path = require('path');
const L = path.join(__dirname, '..', 'logo');
const jobs = [
  ['cairn-app-icon.svg', 'app-icon-1024.png', 1024, 1024],
  ['cairn-app-icon.svg', 'app-icon-512.png', 512, 512],
  ['cairn-app-icon-square.svg', 'app-icon-ios-1024.png', 1024, 1024],
  ['cairn-app-icon-square.svg', 'apple-touch-icon-180.png', 180, 180],
  ['cairn-app-icon.svg', 'icon-192.png', 192, 192],
  ['cairn-app-icon-blaze.svg', 'app-icon-blaze-1024.png', 1024, 1024],
  ['favicon.svg', 'favicon-32.png', 32, 32],
  ['favicon.svg', 'favicon-16.png', 16, 16],
  ['cairn-mark.svg', 'cairn-mark-512.png', 512, 0],
  ['cairn-logo-horizontal.svg', 'cairn-logo-horizontal-1600.png', 1600, 0],
  ['cairn-logo-horizontal-reverse.svg', 'cairn-logo-horizontal-reverse-1600.png', 1600, 0],
  ['cairn-logo-stacked.svg', 'cairn-logo-stacked-800.png', 800, 0],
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
