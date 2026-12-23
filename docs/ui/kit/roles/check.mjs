/**
 * Holds these pages to the kit's own check: node docs/ui/kit/roles/check.mjs [filter …] [--at=320,720]
 * It reads kit/check.mjs as it is, points it at this set's pictures and pages, and leaves out the parts written for one page (the plan bending, the rehearsal room, the printed brief).
 * So a rule changed there is changed here, and nothing is copied.
 */
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url)); const kit = join(here, '..'); const at = (p) => pathToFileURL(p).href;
let code = readFileSync(join(kit, 'check.mjs'), 'utf8'); const swap = (a, b) => { if (!code.includes(a)) throw new Error(`kit/check.mjs has changed: ${a.slice(0, 60)}`); code = code.split(a).join(b); };
swap("from './pictures.mjs'", `from '${at(join(here, 'pictures.mjs'))}'`); swap("from './lib/project.mjs'", `from '${at(join(kit, 'lib/project.mjs'))}'`); swap('dirname(fileURLToPath(import.meta.url))', JSON.stringify(kit));
swap("join(ui, 'pages', `${p.page}.html`)", "join(ui, 'pages/roles', `${p.page}.html`)");
/* The benefits' names are held by the server's script, and the third of November is another project's own go-live. */
swap("['packages/db/seed', 'apps/e2e/fixtures']", "['packages/db/seed', 'apps/e2e/fixtures', 'apps/server/scripts']"); swap('if (!late.test(node.data)', 'if (/benefit/.test(location.pathname) || !late.test(node.data)');
/* A press that opens another page of the set has nothing left to focus: the new page starts at its top. */
swap("await page.keyboard.press('Enter'); await page.waitForTimeout(120);", "await page.keyboard.press('Enter'); await page.waitForTimeout(120); if (!page.url().includes(`/${p.page}.html`)) continue;");
/* A day of last year is not the go-live, and a handbook has a day of its own. */
swap("closest('.t-lead,.onpaper,.letter,textarea,script,.sr,.said')", "closest('.t-lead,.onpaper,.letter,textarea,script,.sr,.said') || /202[67]/.test(node.data.slice(node.data.search(late)).slice(0, 16)) || /Operations handbook/.test(el.closest('li,div')?.textContent ?? '')");
/* A state's stone or a person's face opens its line, so the line starts at the mark, and a table inside a label has columns. */
swap("const y = edge(b); if (x", "const y = b.querySelector('.st2') ? x : edge(b); if (x"); swap("if (scaled > 1) for (const l of labels) {", "if (scaled > 1) for (const l of labels) { if (l.e.querySelector('.st2,[style*=\"display:flex\"]')) continue;");
/* An area of health and a stage are pressed like any other action. */
swap("main .answers,main .try", "main .area,main .stagebtn,main .answers,main .try");
const from = code.indexOf('/** A change being tried: only marks travel.'); const to = code.lastIndexOf('await browser.close();'); if (from < 0 || to < from) throw new Error('kit/check.mjs has changed: its parts are not where they were'); code = code.slice(0, from) + code.slice(to);
const file = join(mkdtempSync(join(tmpdir(), 'roles-check-')), 'check.mjs'); writeFileSync(file, code); await import(at(file));
/* Then what only this set promises. */
if (!process.argv.slice(2).length) await import('./check-set.mjs');
