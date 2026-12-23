/**
 * Holds these pages to the kit's own check: node docs/ui/kit/sheets-states/check.mjs [filter …] [--at=320,720]
 * It reads kit/check.mjs as it is and points it at this set's pictures and pages, so a rule changed there is changed here. The parts written for one page (the plan bending,
 * the rehearsal room, the printed brief) are left out.
 */
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url)); const kit = join(here, '..'); const at = (p) => pathToFileURL(p).href;
let code = readFileSync(join(kit, 'check.mjs'), 'utf8'); const swap = (a, b) => { if (!code.includes(a)) throw new Error(`kit/check.mjs has changed: ${a.slice(0, 60)}`); code = code.split(a).join(b); };
swap("from './pictures.mjs'", `from '${at(join(here, 'pictures.mjs'))}'`); swap("from './lib/project.mjs'", `from '${at(join(kit, 'lib/project.mjs'))}'`); swap('dirname(fileURLToPath(import.meta.url))', JSON.stringify(kit));
swap("join(ui, 'pages', `${p.page}.html`)", "join(ui, 'pages/sheets-states', `${p.page}.html`)");
swap("['packages/db/seed', 'apps/e2e/fixtures']", "['packages/db/seed', 'apps/e2e/fixtures', 'apps/server/scripts']");
/* What Deputy proposes from a message, a word typed into search and an invitation's link are not the project's records. */
swap("if (n && !HELD.includes(n))", "if (n && !HELD.includes(n) && !['Send the interface list', 'When do the clinicians see the booking flow?', 'Before the design review', 'telehealth', 'The clinicians cannot give the time for another design round.', 'home-delivery-contract.docx', 'Wadi Ghaim home delivery', `Hosting needs the Client's written approval`, 'Each review may take ten working days'].includes(n) && !/\\/invite\\//.test(n))");
/* What an open menu covers isn't too small: a press anywhere closes the menu. A page being fetched, a page of its own and a page's tabs start where they start. */
swap("return !!(d && r && r.bottom > d.top); });", "return !!(d && r && r.bottom > d.top) || !!(r && !document.querySelector(q).closest('.menu') && [...document.querySelectorAll('.menu:not([hidden])')].some((m) => { const b = m.getBoundingClientRect(); return b.bottom > r.top && b.top < r.bottom && b.right > r.left && b.left < r.right; })); });");
/* Three pages have a layout of their own; the others start at one of two heights, a large thing's or a compact line's. */
swap("el.closest('.mvw') ??", "el.closest('.mvw,.mv,[data-draw=moving]') ??"); swap("e.dataset.do !== 'print'", "!['print', 'account'].includes(e.dataset.do)");
swap("p.page !== 'risks'", "!['new-project', 'invite', 'sign-in'].includes(p.page)"); swap('tops[p.lang]', "tops[p.lang + (['settings', 'conversation'].includes(p.page) || ['empty', 'deleted'].includes(p.state) ? ', a compact line' : '')]");
swap("find((e) => e.dataset.do === k)", "find((e) => e.dataset.do === k && e.getBoundingClientRect().width && !e.closest('[inert],[aria-hidden=true]'))");
const from = code.indexOf('/** A change being tried: only marks travel.'); const to = code.lastIndexOf('await browser.close();'); if (from < 0 || to < from) throw new Error('kit/check.mjs has changed: its parts are not where they were'); code = code.slice(0, from) + readFileSync(join(here, 'rules.mjs'), 'utf8').split('/* ---- */')[1].replace('PICS', JSON.stringify(at(join(here, 'pictures.mjs')))) + code.slice(to);
const file = join(mkdtempSync(join(tmpdir(), 'sheets-check-')), 'check.mjs'); writeFileSync(file, code); await import(at(file));
