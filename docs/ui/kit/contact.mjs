/** Puts every picture on one sheet, docs/ui/pictures/contact-sheet.png. `node docs/ui/kit/contact.mjs` after pictures.mjs. */
import { createRequire } from 'node:module';
import { existsSync, rmSync, writeFileSync } from 'node:fs';
import { setPriority } from 'node:os';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { PICTURES } from './pictures.mjs';

setPriority(15);
const here = dirname(fileURLToPath(import.meta.url)); const root = join(here, '../../..'); const dir = join(here, '../pictures');
const { chromium } = createRequire(join(root, 'apps/e2e/package.json'))('playwright');
const W = { desktop: 400, tablet: 250, phone: 170, text: 120 };
const PAGES = { today: 'Today', plan: 'Plan', rehearsal: 'Rehearsal room', risks: 'Risks and issues', report: 'Report' };
/** What each picture shows besides the page as it opens. A picture without a row of its own would be missed, so the script says so. */
const STATES = { good: 'good news, 28 February', clear: 'nothing to do, 18 April', new: 'a project one day old, 11 January', card2: 'the second card', card3: 'the third card', card4: 'the last card', question: 'one question open', call: 'the brief for the call', callsome: 'the brief, two questions answered', callall: 'the brief, every question answered', callopen: 'the brief, the private part open', callnot: 'the brief, the approval not given yet', list: 'as a list', message: 'a drafted message', early: 'a change tried', tried: 'a change tried', triedlist: 'a change tried, as a list', track: 'on track, a day this project hasn’t had', hosting: 'hosting approved seven weeks late', dates: 'two dates for testing', holidays: 'public holidays', try: 'what can be tried', reason: 'a reason asked for', write: 'a report being written', drafted: 'the message drafted', sums: 'how it is worked out' };
const rows = new Map(); for (const p of PICTURES) { if (p.state && !STATES[p.state]) throw new Error(`Say what ${p.state} shows`); const title = `${PAGES[p.page]}${p.state ? `: ${p.page === 'risks' && p.state === 'list' ? 'the list, a page of its own on a phone' : STATES[p.state]}` : p.text ? ': larger text, 130% and 200%' : p.rail ? ': the sidebar folded' : ''}`; rows.set(title, [...(rows.get(title) ?? []), [p.name, p.text ? 'text' : p.size]]); }
const files = [...rows].sort(([a], [b]) => Object.values(PAGES).findIndex((n) => a.startsWith(n)) - Object.values(PAGES).findIndex((n) => b.startsWith(n)));
const missing = files.flatMap(([, l]) => l).filter(([n]) => !existsSync(join(dir, `${n}.png`))); if (missing.length) { console.log(`Not drawn yet: ${missing.map(([n]) => n).join(', ')}`); process.exit(1); }
const html = `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:40px;background:#d9d9de;font:600 18px/26px Inter,sans-serif;width:2900px}h1{font:600 40px/48px Inter,sans-serif;margin:56px 0 20px}h1:first-child{margin-top:0}main{display:flex;flex-wrap:wrap;gap:36px 44px;align-items:flex-start}div{display:flex;gap:12px;align-items:flex-start;margin-top:10px}img{display:block;border-radius:6px}</style>${Object.values(PAGES).map((name) => `<h1>${name}</h1><main>${files.filter(([t]) => t.startsWith(name)).map(([title, list]) => `<section>${title.replace(`${name}: `, '').replace(/^./, (c) => c.toUpperCase())}<div>${list.map(([n, size]) => `<img src="${n}.png" width="${W[size]}">`).join('')}</div></section>`).join('')}</main>`).join('')}`;
const page = join(dir, '.contact.html'); writeFileSync(page, html);
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2980, height: 1000 } });
await p.goto(`file://${page}`); await p.waitForLoadState('load'); await p.screenshot({ path: join(dir, 'contact-sheet.png'), fullPage: true }); await b.close(); rmSync(page);
console.log(`${files.flatMap(([, l]) => l).length} pictures on one sheet`);
