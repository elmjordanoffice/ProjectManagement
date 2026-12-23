/**
 * A file, shown as its own first page: never a grey tile with an icon. A picture or a PDF is its first page as stored; a document the app composed itself is that document
 * set at a quarter of its size, so a letter looks like a letter and a contract like a contract. It is a picture: its words are beside it, and a screen reader hears only those.
 * In the app every one of these is an image from `archive.thumbnails`; the ones drawn here are what the server would render.
 */
import { env, L, date, typed } from '../lib/env.mjs';
import { attrs, icon } from '../lib/html.mjs';

const A4 = 1.414;
/** How many pages of about `want` stand on a line, and how wide each is, so that the first and the last touch the margins. */
export const fit = (total, want, gap = 20) => { const n = Math.max(1, Math.floor((total + gap) / (want + gap))); return { n, gap, w: (total - (n - 1) * gap) / n }; };
/**
 * `src` a stored page, or `body` the composed one, 420 wide inside and scaled to `w`. `peek` [x, y, wide, high] shows one part of the page instead, larger: where its title and
 * its one figure are, so that a small cover can be read. The four numbers are in the page's own 420.
 */
export const page = (w, { src, body, crop = 1, tone = '', shade = false, peek } = {}) => {
  const [x, y, ww, hh] = peek ?? [0, 0, 420, 420 * A4 * crop]; const k = w / ww; const move = `transform:translate(${(-x * k).toFixed(2)}px,${(-y * k).toFixed(2)}px) scale(${k.toFixed(4)})`;
  return `<span class="cov ${tone}${peek ? ' peek' : ''}" aria-hidden="true" style="--w:${w.toFixed(2)}px;--h:${(hh * k).toFixed(2)}px">${src ? `<img src="files/${src}" alt="" loading="lazy"${peek ? ` style="position:absolute;top:0;left:0;width:420px;max-width:none;transform-origin:0 0;${move}"` : ''}>` : `<span class="mini" lang="en" dir="ltr" style="${move}">${body}</span>`}${shade ? '<i class="fadeout"></i>' : ''}</span>`;
};
/** A picture keeps its own shape, on the same foot as the pages beside it. */
export const picture = (w, h, src) => `<span class="cov pic" aria-hidden="true" style="--w:${w}px;--h:${h}px"><img src="files/${src}" alt="" loading="lazy"></span>`;
/** The page the contract names and nobody has sent. */
export const missing = (w, name) => `<span class="cov none" aria-hidden="true" style="--w:${w}px;--h:${Math.round(w * A4)}px"><span class="t-note b">${name}</span></span>`;

/* ---- composed documents, as the server would print them ---- */
const head = (kind) => `<p class="lh"><b>Sarab Systems</b><span>${kind}</span></p>`;
const LAB = 'Qamar lab results app';
export const letter = {
  request: (n, amount, what, on) => `${head('Payment request')}<h3>Payment request ${n}</h3><p>${on}</p><p class="big">${amount}</p><p>${what}, under clause 8.1 of the agreement of 1 March 2026.</p><p>To Qamar Health Cluster, for the ${LAB}. Payable within thirty days, clause 8.2.</p><p class="sg">Hana Aziz<br>Sarab Systems</p>`,
  change: (n, what, on) => `${head('Change request')}<h3>CR-${n}</h3><p>${on}</p><p class="mid0">${what}</p><h4>Dates</h4><p>None.</p><h4>Fee</h4><p>None.</p><p>Clause 5.1: a change binds both parties once both have signed it.</p><p class="sg2"><span>For Qamar Health Cluster</span><span>For Sarab Systems</span></p>`,
  /** The five parts the app composes, and nothing of ours: what we learned is never in a paper the client holds. */
  report: (title, on) => `${head('Report')}<h3>${title}</h3><p>${on}</p><h4>About</h4><p>${LAB}, for Qamar Health Cluster.</p><h4>Summary</h4><p>Go-live was delivered on 28 October 2026 and accepted on 3 November 2026.</p><h4>The milestone</h4><p>Go-live, due 30 September 2026 under clause 4.3.</p><h4>Deliveries and acceptances</h4><p>Go-live, accepted by Salma Rahman.</p><h4>Payments</h4><p>Payment request 1, SAR 360,000, 15 March 2026.<br>Payment request 2, SAR 840,000, 10 November 2026.</p>`,
  plan: (title, lines, project = 'Qamar patient portal') => `${head(project)}<h3>${title}</h3>${lines.map((l) => (l.startsWith('#') ? `<h4>${l.slice(1)}</h4>` : `<p>${l}</p>`)).join('')}`,
};
/** The finished project's own agreement: one page, eight clauses, as it is kept. */
export const labAgreement = () => { const c = (n, t) => `<p>${n}&ensp;${t}</p>`; const h = (t) => `<h4>${t}</h4>`; return `<h3>Services agreement:<br>${LAB}</h3>${h('Parties')}${c('1.1', 'This Agreement is made between Sarab Systems (“the Supplier”) and Qamar Health Cluster (“the Customer”) for the Qamar lab results app.')}${h('Term')}${c('2.1', 'The Agreement starts on 1 March 2026.')}${h('Scope')}${c('3.1', 'The Supplier shall deliver a lab results app through which Qamar’s patients see their results.')}${h('Delivery')}${c('4.1', 'The Customer shall approve the hosting environment within ten working days of the Supplier’s request.')}${c('4.2', 'The Supplier shall train the clinic staff who release results before the app goes live.')}${c('4.3', 'The Supplier shall deliver the lab results app to Qamar’s patients by 30 September 2026.')}${h('Changes')}${c('5.1', 'Either party may ask for a change in writing; a change binds both parties once both have signed it.')}`; };
/** A spreadsheet is a sheet of its own rows. */
export const testSheet = () => `<table class="xls"><thead><tr><th>Test</th><th>Clinic</th><th>Result</th><th>Notes</th></tr></thead><tbody>${[['Sign in with a phone number', 'Clinic 1', 'Passed', ''], ['Read a released result', 'Clinic 1', 'Passed', ''], ['Results shown in Arabic first', 'Clinic 2', 'Passed', 'After CR-1'], ['Hold a result back with a note', 'Clinic 2', 'Passed', '']].map((r) => `<tr>${r.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
export const contractPage = () => `<h3>Services agreement</h3><p>This Services Agreement is made on 1 December 2026 between Qamar Health Cluster (“the Client”) and Sarab Systems (“the Supplier”) for the Qamar patient portal.</p><h4>1&ensp;Definitions</h4><p>1.1&ensp;“Portal” means the web and mobile patient portal described in Annex A.</p><p>1.2&ensp;“Go-live” means the date on which the Portal is available to patients in production after acceptance under clause 7.</p><p>1.3&ensp;“Working day” means Sunday to Thursday, excluding public holidays in the Kingdom of Saudi Arabia.</p><h4>2&ensp;Scope of services</h4><p>2.1&ensp;The Supplier shall design, build, test and deploy the Portal, including appointment booking, test results, prescription renewal requests and secure messaging with care teams.</p><p>2.2&ensp;The Supplier shall integrate the Portal with the Client’s hospital information system through the interfaces listed in Annex A.</p><p>2.3&ensp;The Supplier shall train up to forty (40) Client staff as trainers before Go-live.</p>`;
export const annexPage = () => `<h3>Annex B: delivery schedule</h3><h4>Milestones</h4><p>B.1&ensp;M1 Project kick-off: 17 January 2027. M2 Solution design document accepted: 7 March 2027. M3 Integration with the hospital information system complete: 30 April 2027.</p><p>B.2&ensp;M4 Release for user acceptance testing: 22 June 2027. M5 User acceptance testing complete: 3 August 2027. M6 Go-live: 31 August 2027.</p><h4>Reporting</h4><p>B.3&ensp;The Supplier reports progress to the steering committee monthly.</p><h4>Hosting</h4><p>B.4&ensp;The production environment will be hosted by Bayan Hosting in its Riyadh data centre, subject to the Client’s written approval under clause 11.2.</p><p>B.5&ensp;The hosting subcontractor shall have the production environment ready by 15 May 2027.</p>`;

/** What happened to a file and when. The day never breaks; in Arabic each has its own line, so no word is left waiting for its date. */
export const when = (words, on) => `${env.rtl ? `<span class="st0">${words}</span>` : words} <span class="nb">${date(on)}</span>`;
/** Under a page narrower than a full date, the month is short, so a day never runs into the page beside it. */
export const short = (note, w) => (w > 64 && w < 132 ? note.replace(/(\d+\s)([A-Z][a-z]{2})[a-z]*(?=\s\d{4})/g, '$1$2') : note);
/**
 * A file with its name under it: name, what happened to it, when. `pick` makes the page a thing to choose, with a tick in its corner: the same page stands in the pack its reader
 * gets, so what is picked is what is handed over. `at` is where a note beside the sheet finds it.
 */
export const file = ({ cover, name, note = '', to = '#', pick, picked, label, plain, on, at = '' }) => {
  const words = `<span class="fw">${at}<span class="nm">${plain ? name : `<bdi lang="en">${name}</bdi>`}</span>${note ? `<span class="t-note mute" style="display:block">${note}</span>` : ''}</span>`;
  if (pick) return `<button class="file pickable" role="checkbox" aria-checked="${!!picked}" data-do="${pick}" data-key="${pick}"${attrs({ 'aria-label': label })}><span class="stand">${cover}<span class="tk0">${icon('CheckBold', { size: 14 })}</span></span>${words}</button>`;
  return on ? `<button class="file" data-do="${on}" data-key="${on}"><span class="stand">${cover}</span>${words}</button>` : `<a class="file" href="${to}"><span class="stand">${cover}</span>${words}</a>`;
};
/** Files on their shelf: `n` to a line from margin to margin, or rows where a line has no room for them (a phone, or text at half again its size). */
export const shelf = (items, o = {}) => `<ul class="shelf${o.rows ? ' asrows' : ''}" style="--n:${o.n ?? 4};--gap:${o.gap ?? 20}px">${items.map((i) => (i.startsWith('<li') ? i : `<li>${i}</li>`)).join('')}</ul>`;
/** What a file is, before its name, in Arabic, where a typed name can't carry it. */
export const kind = (en, ar) => L(en, ar);
export { typed, env };
